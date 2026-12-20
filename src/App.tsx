import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { fetchSessions as fetchLegacyServerSessions, fetchSession as fetchLegacyServerSession } from './lib/api';
import { auth, googleProvider, ADMIN_EMAIL } from './lib/firebase';
import {
  listSessionsForAdmin,
  subscribeAdminSessions,
  fetchSessionFromFirestore,
  subscribeToSession,
  upsertFullSessionInFirestore,
  updateSessionMetadataInFirestore,
  updatePhotoSelectionInFirestore,
  submitClientSelectionBatchInFirestore,
  bulkUpdatePhotosInFirestore,
  deleteSessionInFirestore,
  migrateMissingSessionsToFirestore,
  sanitizeFirestoreId
} from './lib/firestoreDb';
import {
  ProofingSession,
  SessionSummary,
  PhotoItem,
  FilterCategory,
  SortOption,
  ViewMode
} from './types';
import {
  getStoredSessionsAsync,
  getStoredSessionByIdAsync,
  cacheClientSession,
  upsertStoredSession,
  removeStoredSession,
  getActiveSessionId,
  setActiveSessionId,
  getDeletedSessionIds
} from './lib/storage';
import { getOptimizedDriveSources } from './lib/driveUtils';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminHeader } from './components/AdminHeader';
import { ClientHeader } from './components/ClientHeader';
import { FilterBar } from './components/FilterBar';
import { PhotoCard } from './components/PhotoCard';
import { LightboxModal } from './components/LightboxModal';
import { ClientFloatingBar } from './components/ClientFloatingBar';
import { AdminConfigModal } from './components/AdminConfigModal';
import { ExportModal } from './components/ExportModal';
import { NoteModal } from './components/NoteModal';
import { ClientSubmitModal } from './components/ClientSubmitModal';
import { ClientShareModal } from './components/ClientShareModal';
import { ClientManagerModal } from './components/ClientManagerModal';
import { CreateClientModal } from './components/CreateClientModal';
import { UploadPhotosModal } from './components/UploadPhotosModal';
import { WatermarkModal } from './components/WatermarkModal';
import {
  Camera,
  CheckCircle2,
  SearchX,
  RefreshCw,
  FolderOpen,
  Settings,
  Download,
  Plus
} from 'lucide-react';

function computePhotoCounts(photos: PhotoItem[]) {
  return {
    selectedCount: photos.filter((p) => p.selected).length,
    favoriteCount: photos.filter((p) => p.favorite).length,
    notesCount: photos.filter((p) => p.clientNote && p.clientNote.trim().length > 0).length
  };
}

export default function App() {
  // Capture URL parameters once so client/admin mode and session ID cannot accidentally drift
  const [initialParams] = useState<{ mode: ViewMode; sessionId: string }>(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      mode: params.get('mode') === 'client' ? 'client' : 'admin',
      sessionId: (params.get('session') || '').trim()
    };
  });
  const initialMode = initialParams.mode;
  const initialSessionId = initialParams.sessionId;

  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const [authReady, setAuthReady] = useState(initialMode === 'client');
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const isAuthorizedAdmin = Boolean(
    adminUser &&
      adminUser.emailVerified &&
      adminUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [currentSession, setCurrentSession] = useState<ProofingSession | null>(null);
  const [activeSessionIdState, setActiveSessionIdState] = useState<string>(
    initialMode === 'client' ? initialSessionId : ''
  );
  const [sessionLoadError, setSessionLoadError] = useState<'not-found' | 'missing-id' | 'network' | null>(null);
  const [sessionLoadErrorMsg, setSessionLoadErrorMsg] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  // Concurrency guards so live snapshots never overwrite rapid taps or unsent notes
  const currentSessionRef = useRef<ProofingSession | null>(null);
  currentSessionRef.current = currentSession;
  const inFlightMutationsRef = useRef(0);
  const lastLocalMutationAtRef = useRef(0);
  const migrationStartedRef = useRef(false);
  const pendingSelectionQueueRef = useRef<
    Map<string, { selected?: boolean; favorite?: boolean; clientNote?: string; photoName?: string }>
  >(new Map());
  const [syncPendingCount, setSyncPendingCount] = useState(0);

  // Filter & Search & View controls
  const [currentFilter, setCurrentFilter] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentSort, setCurrentSort] = useState<SortOption>('default');
  const [gridDensity, setGridDensity] = useState<'normal' | 'compact' | 'large'>('normal');
  const [visibleLimit, setVisibleLimit] = useState(36);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleLimit(36);
  }, [currentFilter, searchQuery, currentSort]);

  // Modal states
  const [activePhotoLightbox, setActivePhotoLightbox] = useState<PhotoItem | null>(null);
  const [activePhotoNote, setActivePhotoNote] = useState<PhotoItem | null>(null);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isWatermarkOpen, setIsWatermarkOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isClientShareOpen, setIsClientShareOpen] = useState(false);
  const [isClientManagerOpen, setIsClientManagerOpen] = useState(false);
  const [isCreateClientOpen, setIsCreateClientOpen] = useState(false);
  const [isUploadPhotosOpen, setIsUploadPhotosOpen] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Offline queue persistence per session ID
  const savePendingQueueToStorage = useCallback((sessionId: string) => {
    const queue = pendingSelectionQueueRef.current;
    setSyncPendingCount(queue.size);
    try {
      if (queue.size === 0) {
        localStorage.removeItem(`noetic_pending_queue_${sessionId}`);
      } else {
        localStorage.setItem(
          `noetic_pending_queue_${sessionId}`,
          JSON.stringify(Array.from(queue.entries()))
        );
      }
    } catch {}
  }, []);

  const loadPendingQueueFromStorage = useCallback((sessionId: string) => {
    try {
      const raw = localStorage.getItem(`noetic_pending_queue_${sessionId}`);
      if (!raw) return;
      const entries = JSON.parse(raw);
      if (Array.isArray(entries)) {
        const nextMap = new Map<string, { selected?: boolean; favorite?: boolean; clientNote?: string; photoName?: string }>();
        entries.forEach((entry: any) => {
          if (Array.isArray(entry) && typeof entry[0] === 'string' && entry[1] && typeof entry[1] === 'object') {
            nextMap.set(entry[0], entry[1]);
          }
        });
        pendingSelectionQueueRef.current = nextMap;
        setSyncPendingCount(nextMap.size);
      }
    } catch {}
  }, []);

  const persistSessionLocally = useCallback(
    (session: ProofingSession) => {
      if (initialMode === 'client') {
        cacheClientSession(session);
      } else {
        upsertStoredSession(session);
      }
    },
    [initialMode]
  );

  // Flush offline-queued selection edits to Firestore
  const flushPendingSelections = useCallback(
    async (sessionId: string, basePhotos?: PhotoItem[]) => {
      const queue = pendingSelectionQueueRef.current;
      if (queue.size === 0) {
        setSyncPendingCount(0);
        return;
      }

      const entries = Array.from(queue.entries());
      for (const [photoId, update] of entries) {
        try {
          const patch: { selected?: boolean; favorite?: boolean; clientNote?: string } = {};
          if (update.selected !== undefined) patch.selected = update.selected;
          if (update.favorite !== undefined) patch.favorite = update.favorite;
          if (update.clientNote !== undefined) patch.clientNote = update.clientNote;

          const photosForCount = basePhotos || currentSession?.photos || [];
          const nextCounts = photosForCount.length > 0 ? computePhotoCounts(photosForCount) : undefined;
          await updatePhotoSelectionInFirestore(sessionId, photoId, patch, nextCounts);
          queue.delete(photoId);
          savePendingQueueToStorage(sessionId);
          setLastSyncTime(new Date());
        } catch {
          savePendingQueueToStorage(sessionId);
          break;
        }
      }
    },
    [currentSession?.photos, savePendingQueueToStorage]
  );

  // 1. Auth listener (ADMIN mode only; client share links NEVER require login)
  useEffect(() => {
    if (initialMode === 'client') {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setAdminUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, [initialMode]);

  const handleAdminSignIn = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    setAdminUser(result.user);
    if (result.user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      throw new Error(`Gunakan akun Google studio (${ADMIN_EMAIL}) untuk akses panel admin.`);
    }
  }, []);

  const handleAdminSignOut = useCallback(async () => {
    await signOut(auth);
    migrationStartedRef.current = false;
    setSessions([]);
    setCurrentSession(null);
    setActiveSessionIdState('');
  }, []);

  // 2. Admin real-time session list + guarded one-time migration from legacy disk/local storage
  useEffect(() => {
    if (initialMode !== 'admin' || !authReady || !isAuthorizedAdmin || !adminUser) return;

    let cancelled = false;
    setIsLoading(true);

    const bootstrapAdmin = async () => {
      try {
        // One-time import of legacy /api/sessions or IndexedDB sessions missing from Firestore
        if (!migrationStartedRef.current) {
          migrationStartedRef.current = true;
          try {
            const deletedIds = getDeletedSessionIds();
            const [localList, legacySummaries] = await Promise.all([
              getStoredSessionsAsync(),
              fetchLegacyServerSessions()
            ]);

            const candidateMap = new Map<string, ProofingSession>();
            localList.forEach((s) => {
              if (s && s.id && !deletedIds.has(s.id)) candidateMap.set(sanitizeFirestoreId(s.id), s);
            });

            for (const summary of legacySummaries) {
              if (!summary?.id || deletedIds.has(summary.id)) continue;
              const sid = sanitizeFirestoreId(summary.id);
              if (!candidateMap.has(sid)) {
                const full = await fetchLegacyServerSession(summary.id, false);
                if (full) candidateMap.set(sid, full);
              }
            }

            if (candidateMap.size > 0) {
              const migratedCount = await migrateMissingSessionsToFirestore(
                Array.from(candidateMap.values()),
                adminUser.uid
              );
              if (!cancelled && migratedCount > 0) {
                showToast(`${migratedCount} sesi lama berhasil disinkronkan ke cloud`);
              }
            }
          } catch (migErr) {
            console.warn('Legacy migration notice:', migErr);
          }
        }

        const cloudList = await listSessionsForAdmin();
        if (cancelled) return;
        setSessions(cloudList);

        const targetId = initialSessionId || getActiveSessionId();
        let chosen = targetId ? cloudList.find((s) => s.id === targetId || s.id === sanitizeFirestoreId(targetId)) : undefined;
        if (!chosen) {
          chosen = cloudList.find((s) => s.id !== 'session-demo-wedding') || cloudList[0];
        }

        if (chosen) {
          setActiveSessionIdState(chosen.id);
          setActiveSessionId(chosen.id);
        } else {
          setIsLoading(false);
        }
      } catch (err: any) {
        console.warn('Admin bootstrap error:', err);
        setIsLoading(false);
      }
    };

    bootstrapAdmin();

    const unsubList = subscribeAdminSessions(
      (summaries) => {
        if (cancelled) return;
        setSessions(summaries);
        setLastSyncTime(new Date());
      },
      (err) => console.warn('Admin sessions subscription notice:', err)
    );

    return () => {
      cancelled = true;
      unsubList();
    };
  }, [initialMode, authReady, isAuthorizedAdmin, adminUser, initialSessionId, showToast]);

  // 3. Client mode strict initial cache + ID validation
  useEffect(() => {
    if (initialMode !== 'client') return;

    if (!initialSessionId) {
      setCurrentSession(null);
      setSessionLoadError('missing-id');
      setSessionLoadErrorMsg('Tautan galeri tidak menyertakan ID sesi klien yang valid.');
      setIsLoading(false);
      return;
    }

    loadPendingQueueFromStorage(initialSessionId);
    setActiveSessionIdState(initialSessionId);

    getStoredSessionByIdAsync(initialSessionId)
      .then((cached) => {
        if (cached && cached.id === initialSessionId) {
          setCurrentSession(cached);
          setIsLoading(false);
        }
      })
      .catch(() => {});
  }, [initialMode, initialSessionId, loadPendingQueueFromStorage]);

  // 4. Real-time Firestore listener for the active session (both admin & no-login client!)
  useEffect(() => {
    if (!activeSessionIdState) return;
    if (initialMode === 'admin' && !isAuthorizedAdmin) return;

    const isClient = initialMode === 'client';
    let cancelled = false;

    const unsub = subscribeToSession(
      activeSessionIdState,
      isClient,
      (liveSession, notFound) => {
        if (cancelled) return;

        if (notFound) {
          if (isClient) {
            setCurrentSession(null);
            setSessionLoadError('not-found');
            setSessionLoadErrorMsg('Tautan galeri klien tidak ditemukan atau belum tersinkron ke cloud.');
          }
          setIsLoading(false);
          return;
        }

        if (!liveSession) return;

        // Avoid clobbering optimistic local taps during an active mutation
        if (inFlightMutationsRef.current > 0 || Date.now() - lastLocalMutationAtRef.current < 1000) {
          return;
        }

        const queue = pendingSelectionQueueRef.current;
        if (queue.size > 0) {
          const mergedSession: ProofingSession = {
            ...liveSession,
            photos: liveSession.photos.map((p) => {
              const patch = queue.get(p.id);
              if (!patch) return p;
              return {
                ...p,
                selected: patch.selected !== undefined ? patch.selected : p.selected,
                favorite: patch.favorite !== undefined ? patch.favorite : p.favorite,
                clientNote: patch.clientNote !== undefined ? patch.clientNote : p.clientNote
              };
            })
          };
          setCurrentSession(mergedSession);
          persistSessionLocally(mergedSession);
          flushPendingSelections(liveSession.id, mergedSession.photos);
        } else {
          setCurrentSession(liveSession);
          persistSessionLocally(liveSession);
          // Keep lightbox photo synced with live changes
          setActivePhotoLightbox((prev) => {
            if (!prev) return null;
            return liveSession.photos.find((p) => p.id === prev.id) || prev;
          });
        }

        setSessionLoadError(null);
        setLastSyncTime(new Date());
        setIsLoading(false);
      },
      () => {
        if (!cancelled && !currentSessionRef.current && isClient) {
          setSessionLoadError('network');
          setSessionLoadErrorMsg('Tidak dapat terhubung ke galeri cloud. Periksa koneksi internet Anda.');
          setIsLoading(false);
        }
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeSessionIdState, initialMode, isAuthorizedAdmin, persistSessionLocally, flushPendingSelections]);

  // Retry queued offline selections as soon as browser regains internet
  useEffect(() => {
    const onOnline = () => {
      if (currentSession) {
        flushPendingSelections(currentSession.id, currentSession.photos);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [currentSession, flushPendingSelections]);

  // Switch active session (Admin only)
  const handleSelectSession = async (id: string) => {
    const cleanId = sanitizeFirestoreId(id);
    setIsLoading(true);
    setActiveSessionId(cleanId);
    setActiveSessionIdState(cleanId);
    const url = new URL(window.location.href);
    url.searchParams.set('session', cleanId);
    window.history.replaceState({}, '', url.toString());
  };

  // Queue helper for offline/flaky mobile connections
  const queuePhotoUpdate = (
    sessionId: string,
    photoId: string,
    patch: { selected?: boolean; favorite?: boolean; clientNote?: string; photoName?: string }
  ) => {
    const prev = pendingSelectionQueueRef.current.get(photoId) || {};
    pendingSelectionQueueRef.current.set(photoId, { ...prev, ...patch });
    savePendingQueueToStorage(sessionId);
  };

  // Toggle photo select (compute synchronously from ref so React batching never writes stale values)
  const handleToggleSelect = async (photoId: string) => {
    const base = currentSessionRef.current;
    if (!base) return;
    const sessionId = base.id;
    const target = base.photos.find((p) => p.id === photoId);
    if (!target) return;

    const nextSelected = !target.selected;
    const photoName = target.name;
    const nowIso = new Date().toISOString();
    const nextPhotos = base.photos.map((p) =>
      p.id === photoId
        ? { ...p, selected: nextSelected, selectedAt: nextSelected ? nowIso : undefined, updatedAt: nowIso }
        : p
    );
    const nextCounts = computePhotoCounts(nextPhotos);
    const updatedSession: ProofingSession = {
      ...base,
      updatedAt: nowIso,
      photos: nextPhotos
    };
    currentSessionRef.current = updatedSession;
    setCurrentSession(updatedSession);
    persistSessionLocally(updatedSession);

    setIsAutoSaving(true);
    inFlightMutationsRef.current += 1;
    lastLocalMutationAtRef.current = Date.now();

    try {
      await updatePhotoSelectionInFirestore(sessionId, photoId, { selected: nextSelected }, nextCounts);
      pendingSelectionQueueRef.current.delete(photoId);
      savePendingQueueToStorage(sessionId);
      setLastSyncTime(new Date());
    } catch {
      queuePhotoUpdate(sessionId, photoId, { selected: nextSelected, photoName });
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      lastLocalMutationAtRef.current = Date.now();
      setIsAutoSaving(false);
    }
  };

  // Toggle photo favorite
  const handleToggleFavorite = async (photoId: string) => {
    const base = currentSessionRef.current;
    if (!base) return;
    const sessionId = base.id;
    const target = base.photos.find((p) => p.id === photoId);
    if (!target) return;

    const nextFav = !target.favorite;
    const photoName = target.name;
    const nowIso = new Date().toISOString();
    const nextPhotos = base.photos.map((p) =>
      p.id === photoId ? { ...p, favorite: nextFav, updatedAt: nowIso } : p
    );
    const nextCounts = computePhotoCounts(nextPhotos);
    const updatedSession: ProofingSession = {
      ...base,
      updatedAt: nowIso,
      photos: nextPhotos
    };
    currentSessionRef.current = updatedSession;
    setCurrentSession(updatedSession);
    persistSessionLocally(updatedSession);

    setIsAutoSaving(true);
    inFlightMutationsRef.current += 1;
    lastLocalMutationAtRef.current = Date.now();

    try {
      await updatePhotoSelectionInFirestore(sessionId, photoId, { favorite: nextFav }, nextCounts);
      pendingSelectionQueueRef.current.delete(photoId);
      savePendingQueueToStorage(sessionId);
      setLastSyncTime(new Date());
    } catch {
      queuePhotoUpdate(sessionId, photoId, { favorite: nextFav, photoName });
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      lastLocalMutationAtRef.current = Date.now();
      setIsAutoSaving(false);
    }
  };

  // Save revision note on a photo
  const handleSaveNote = async (photoId: string, noteText: string) => {
    const base = currentSessionRef.current;
    if (!base) return;
    const sessionId = base.id;
    const target = base.photos.find((p) => p.id === photoId);
    const photoName = target?.name || '';
    const nowIso = new Date().toISOString();
    const nextPhotos = base.photos.map((p) =>
      p.id === photoId ? { ...p, clientNote: noteText, updatedAt: nowIso } : p
    );
    const nextCounts = computePhotoCounts(nextPhotos);
    const updatedSession: ProofingSession = {
      ...base,
      updatedAt: nowIso,
      photos: nextPhotos
    };
    currentSessionRef.current = updatedSession;
    setCurrentSession(updatedSession);
    persistSessionLocally(updatedSession);

    if (activePhotoLightbox && activePhotoLightbox.id === photoId) {
      setActivePhotoLightbox((prev) => (prev ? { ...prev, clientNote: noteText } : null));
    }

    setIsAutoSaving(true);
    inFlightMutationsRef.current += 1;
    lastLocalMutationAtRef.current = Date.now();

    try {
      await updatePhotoSelectionInFirestore(sessionId, photoId, { clientNote: noteText }, nextCounts);
      pendingSelectionQueueRef.current.delete(photoId);
      savePendingQueueToStorage(sessionId);
      setLastSyncTime(new Date());
      showToast('Catatan revisi tersimpan di cloud');
    } catch {
      queuePhotoUpdate(sessionId, photoId, { clientNote: noteText, photoName });
      showToast('Catatan disimpan sementara, akan dikirim ulang otomatis');
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      lastLocalMutationAtRef.current = Date.now();
      setIsAutoSaving(false);
    }
  };

  // Bulk select handlers (Admin)
  const handleSelectAll = async () => {
    if (!currentSession) return;
    const updatedPhotos = await bulkUpdatePhotosInFirestore(currentSession.id, currentSession.photos, 'select-all');
    const updated = { ...currentSession, photos: updatedPhotos, updatedAt: new Date().toISOString() };
    setCurrentSession(updated);
    persistSessionLocally(updated);
    showToast('Semua foto ditandai terpilih');
  };

  const handleClearAll = async () => {
    if (!currentSession) return;
    const updatedPhotos = await bulkUpdatePhotosInFirestore(currentSession.id, currentSession.photos, 'clear-all');
    const updated = { ...currentSession, photos: updatedPhotos, updatedAt: new Date().toISOString() };
    setCurrentSession(updated);
    persistSessionLocally(updated);
    showToast('Semua pilihan dikosongkan');
  };

  // Atomic client submit: commits EVERY photo's selection/favorite/note + parent session 'submitted' BEFORE WhatsApp opens
  const handleClientSubmit = async (generalNote: string) => {
    if (!currentSession) return;
    const sessionId = currentSession.id;
    const expectedCount = currentSession.photos.filter((p) => p.selected).length;

    inFlightMutationsRef.current += 1;
    lastLocalMutationAtRef.current = Date.now();
    try {
      const result = await submitClientSelectionBatchInFirestore(
        sessionId,
        generalNote,
        currentSession.photos
      );

      if (expectedCount > 0 && result.selectedCount !== expectedCount) {
        throw new Error(
          `Cloud baru menyimpan ${result.selectedCount} dari ${expectedCount} foto pilihan. Silakan tekan simpan ulang.`
        );
      }

      pendingSelectionQueueRef.current.clear();
      savePendingQueueToStorage(sessionId);

      const updated: ProofingSession = {
        ...currentSession,
        status: 'submitted',
        clientNoteGeneral: generalNote,
        submittedAt: result.submittedAt,
        updatedAt: result.submittedAt
      };
      setCurrentSession(updated);
      persistSessionLocally(updated);
      setLastSyncTime(new Date());
      showToast(`${result.selectedCount} foto pilihan tersimpan di cloud studio!`);
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      lastLocalMutationAtRef.current = Date.now();
    }
  };

  // Save session configuration (Admin)
  const handleSaveConfig = async (updated: Partial<ProofingSession>) => {
    if (!currentSession || !adminUser) return;
    const res = await updateSessionMetadataInFirestore(
      currentSession.id,
      currentSession,
      updated,
      adminUser.uid
    );
    setCurrentSession(res);
    upsertStoredSession(res);
    showToast('Pengaturan sesi tersimpan di cloud');
  };

  // Load photos (from GAS / Presets) into Firestore
  const handleLoadPhotos = async (photos: PhotoItem[], append = false) => {
    if (!currentSession || !adminUser) return;
    const optimized = photos.map((p) => {
      const sources = getOptimizedDriveSources(p.thumbnailUrl || p.id, p.fullUrl);
      return {
        ...p,
        thumbnailUrl: sources.thumbnailUrl || p.thumbnailUrl,
        fullUrl: sources.fullUrl || p.fullUrl || p.thumbnailUrl
      };
    });

    const nextPhotos = append ? [...currentSession.photos, ...optimized] : optimized;
    const res = await upsertFullSessionInFirestore(
      { ...currentSession, photos: nextPhotos, updatedAt: new Date().toISOString() },
      adminUser.uid,
      { replacePhotos: !append }
    );
    setCurrentSession(res.session);
    upsertStoredSession(res.session);
    showToast(
      res.skippedInlineCount > 0
        ? `${optimized.length} foto dimuat (${res.skippedInlineCount} file lokal terlalu besar untuk cloud)`
        : `Berhasil memuat ${optimized.length} foto ke cloud`
    );
  };

  // Manual refresh sync
  const handleManualRefresh = async () => {
    if (!currentSession) return;
    setIsSyncing(true);
    try {
      if (pendingSelectionQueueRef.current.size > 0) {
        await flushPendingSelections(currentSession.id, currentSession.photos);
      }
      const res = await fetchSessionFromFirestore(currentSession.id, viewMode === 'client');
      if (res.session && res.session.id === currentSession.id) {
        setCurrentSession(res.session);
        persistSessionLocally(res.session);
        setLastSyncTime(new Date());
        showToast('Data tersinkronisasi dengan cloud');
      } else {
        showToast(res.errorMessage || 'Gagal menyinkronkan dengan cloud');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Create new client session in Firestore
  const handleCreateClient = async (newSessionData: Partial<ProofingSession>) => {
    if (!adminUser) throw new Error('Silakan masuk sebagai admin terlebih dahulu.');
    const id = sanitizeFirestoreId(newSessionData.id || `session-${Date.now()}`);
    const nowIso = new Date().toISOString();
    const newSession: ProofingSession = {
      id,
      title: newSessionData.title || 'Sesi Foto Baru',
      clientName: newSessionData.clientName || 'Klien',
      clientEmail: newSessionData.clientEmail || '',
      clientPhone: newSessionData.clientPhone || '',
      adminPhone: newSessionData.adminPhone || '089504693849',
      folderId: newSessionData.folderId || '',
      gasUrl: newSessionData.gasUrl || '',
      targetQuota: Number(newSessionData.targetQuota) || 20,
      maxQuota: newSessionData.maxQuota,
      status: 'active',
      clientNoteGeneral: '',
      watermarkEnabled: Boolean(newSessionData.watermarkEnabled),
      watermarkText: newSessionData.watermarkText || 'noetic.visual',
      watermarkStyle: newSessionData.watermarkStyle || 'diagonal-tiled',
      watermarkOpacity: newSessionData.watermarkOpacity ?? 35,
      createdAt: nowIso,
      updatedAt: nowIso,
      photos: Array.isArray(newSessionData.photos) ? newSessionData.photos : []
    };

    const res = await upsertFullSessionInFirestore(newSession, adminUser.uid);
    upsertStoredSession(res.session, true);
    setActiveSessionId(res.session.id);
    setActiveSessionIdState(res.session.id);
    setCurrentSession(res.session);

    const url = new URL(window.location.href);
    url.searchParams.set('session', res.session.id);
    window.history.replaceState({}, '', url.toString());
    showToast(`Sesi klien "${res.session.clientName}" tersimpan di cloud!`);
  };

  // Delete client session from Firestore
  const handleDeleteClient = async (sessionId: string) => {
    try {
      await deleteSessionInFirestore(sessionId);
      removeStoredSession(sessionId);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (currentSession?.id === sessionId) {
        if (remaining.length > 0) {
          await handleSelectSession(remaining[0].id);
        } else {
          setCurrentSession(null);
          setActiveSessionIdState('');
        }
      }
      showToast('Sesi klien berhasil dihapus dari cloud');
    } catch (err: any) {
      showToast('Gagal menghapus sesi: ' + (err?.message || 'Kesalahan cloud'));
    }
  };

  // Filter & Search & Sort computation
  const filteredAndSortedPhotos = useMemo(() => {
    if (!currentSession) return [];

    let result = [...currentSession.photos];

    if (currentFilter === 'selected') {
      result = result.filter((p) => p.selected);
    } else if (currentFilter === 'notes') {
      result = result.filter((p) => p.clientNote && p.clientNote.trim().length > 0);
    } else if (currentFilter === 'favorite') {
      result = result.filter((p) => p.favorite);
    } else if (currentFilter === 'unselected') {
      result = result.filter((p) => !p.selected);
    }

    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.clientNote && p.clientNote.toLowerCase().includes(q))
      );
    }

    if (currentSort === 'name-asc') {
      result.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    } else if (currentSort === 'name-desc') {
      result.sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));
    } else if (currentSort === 'selected-first') {
      result.sort((a, b) => (b.selected ? 1 : 0) - (a.selected ? 1 : 0));
    } else if (currentSort === 'notes-first') {
      result.sort((a, b) => {
        const aHasNote = a.clientNote && a.clientNote.trim().length > 0 ? 1 : 0;
        const bHasNote = b.clientNote && b.clientNote.trim().length > 0 ? 1 : 0;
        return bHasNote - aHasNote;
      });
    }

    return result;
  }, [currentSession, currentFilter, searchQuery, currentSort]);

  const displayedPhotos = useMemo(
    () => filteredAndSortedPhotos.slice(0, visibleLimit),
    [filteredAndSortedPhotos, visibleLimit]
  );

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && visibleLimit < filteredAndSortedPhotos.length) {
          setVisibleLimit((prev) => Math.min(prev + 36, filteredAndSortedPhotos.length));
        }
      },
      { rootMargin: '400px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleLimit, filteredAndSortedPhotos.length]);

  const counts = useMemo(() => {
    if (!currentSession) return { all: 0, selected: 0, notes: 0, favorite: 0, unselected: 0 };
    return {
      all: currentSession.photos.length,
      selected: currentSession.photos.filter((p) => p.selected).length,
      notes: currentSession.photos.filter((p) => p.clientNote && p.clientNote.trim().length > 0).length,
      favorite: currentSession.photos.filter((p) => p.favorite).length,
      unselected: currentSession.photos.filter((p) => !p.selected).length
    };
  }, [currentSession]);

  const gridClasses = useMemo(() => {
    if (gridDensity === 'compact') {
      return 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3';
    } else if (gridDensity === 'large') {
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6';
    }
    return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4';
  }, [gridDensity]);

  // Admin auth loading state
  if (initialMode === 'admin' && !authReady) {
    return (
      <div className="min-h-screen bg-[#08080A] flex flex-col items-center justify-center text-white px-4">
        <p className="text-lg font-serif italic text-[#C5A059] tracking-wider">noetic.visual</p>
        <p className="text-[11px] text-neutral-400 mt-1.5 font-mono">Memeriksa sesi studio...</p>
      </div>
    );
  }

  // Admin Google Sign-In Gate (never rendered in client share-link mode!)
  if (initialMode === 'admin' && !isAuthorizedAdmin) {
    return (
      <AdminAuthGate
        wrongAccountEmail={adminUser ? adminUser.email : null}
        onSignIn={handleAdminSignIn}
        onSignOut={handleAdminSignOut}
      />
    );
  }

  if (isLoading && !currentSession) {
    return (
      <div className="min-h-screen bg-[#08080A] flex flex-col items-center justify-center text-white px-4">
        <p className="text-lg font-serif italic text-[#C5A059] tracking-wider">noetic.visual</p>
        <p className="text-[11px] text-neutral-400 mt-1.5 font-mono">Memuat galeri kurasi foto...</p>
      </div>
    );
  }

  // Dedicated isolated error screen in client mode (NEVER shows another client's photos!)
  if (!currentSession && sessionLoadError) {
    return (
      <div className="min-h-screen bg-[#08080A] flex flex-col items-center justify-center text-white px-4 py-10">
        <div className="max-w-md w-full bg-[#111114] border border-white/[0.08] rounded-xl p-6 sm:p-8 text-center space-y-4">
          <p className="text-lg font-serif italic text-[#C5A059] tracking-wider">noetic.visual</p>
          <div className="w-11 h-11 rounded-lg bg-[#08080A] border border-white/[0.08] flex items-center justify-center mx-auto text-[#C5A059]">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-serif font-bold text-white">
              {sessionLoadError === 'network'
                ? 'Koneksi ke Galeri Terputus'
                : 'Tautan Galeri Tidak Ditemukan'}
            </h1>
            <p className="text-xs text-neutral-400 leading-relaxed">
              {sessionLoadErrorMsg || 'Galeri foto untuk tautan ini belum tersedia atau tidak dapat diakses saat ini.'}
            </p>
          </div>
          {initialSessionId && (
            <p className="text-[10px] font-mono text-neutral-500 break-all bg-[#08080A] border border-white/[0.06] rounded-lg px-3 py-2">
              ID Sesi: {initialSessionId}
            </p>
          )}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs inline-flex items-center gap-2 transition-studio"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Coba Muat Ulang</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080A] text-[#EDEDED] flex flex-col font-sans selection:bg-[#C5A059] selection:text-[#08080A]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#111114] border border-[#C5A059]/40 text-[#C5A059] text-xs font-medium px-4 py-2.5 rounded-lg shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#C5A059] shrink-0" />
          <span className="whitespace-nowrap">{toastMessage}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      {currentSession && (
        viewMode === 'admin' ? (
          <AdminHeader
            session={currentSession}
            sessions={sessions}
            onSelectSession={handleSelectSession}
            onOpenNewSession={() => setIsCreateClientOpen(true)}
            onOpenClientManager={() => setIsClientManagerOpen(true)}
            onOpenUploadPhotos={() => setIsUploadPhotosOpen(true)}
            onOpenConfig={() => setIsConfigOpen(true)}
            onOpenWatermark={() => setIsWatermarkOpen(true)}
            onOpenExport={() => setIsExportOpen(true)}
            onOpenClientShare={() => setIsClientShareOpen(true)}
            onSwitchToClient={() => {
              setViewMode('client');
              const url = new URL(window.location.href);
              url.searchParams.set('mode', 'client');
              window.history.replaceState({}, '', url.toString());
              showToast('Beralih ke Tampilan Klien');
            }}
            onRefreshSync={handleManualRefresh}
            onSignOut={handleAdminSignOut}
            adminEmail={adminUser?.email}
            isSyncing={isSyncing}
            lastSyncTime={lastSyncTime}
          />
        ) : (
          <ClientHeader
            session={currentSession}
            onSubmitSelection={() => setIsSubmitModalOpen(true)}
            isAutoSaving={isAutoSaving}
            syncPendingCount={syncPendingCount}
          />
        )
      )}

      {/* Empty studio prompt for Admin with 0 sessions */}
      {!currentSession && initialMode === 'admin' && isAuthorizedAdmin && (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111114] border border-white/[0.08] rounded-xl p-8 text-center space-y-4">
            <p className="text-lg font-serif italic text-[#C5A059]">noetic.visual</p>
            <h1 className="text-xl font-serif font-bold text-white">Belum Ada Sesi Klien</h1>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Buat sesi klien pertama Anda untuk mulai mengunggah foto dan membagikan tautan kurasi cloud.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateClientOpen(true)}
              className="px-5 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs inline-flex items-center gap-2 transition-studio"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Sesi Klien Baru</span>
            </button>
          </div>
        </main>
      )}

      {/* STICKY FILTER & SEARCH BAR */}
      {currentSession && (
        <FilterBar
          currentFilter={currentFilter}
          onFilterChange={setCurrentFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          currentSort={currentSort}
          onSortChange={setCurrentSort}
          gridDensity={gridDensity}
          onGridDensityChange={setGridDensity}
          counts={counts}
          viewMode={viewMode}
          onSelectAll={handleSelectAll}
          onClearAll={handleClearAll}
        />
      )}

      {/* MAIN GALLERY VIEWPORT */}
      {currentSession && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 sm:pb-28">
          {currentSession.photos.length === 0 ? (
            <div className="text-center py-12 sm:py-16 px-4 bg-[#111114] rounded-xl border border-white/[0.08] my-6 sm:my-8 max-w-xl mx-auto shadow-2xl">
              <div className="w-12 h-12 rounded-lg bg-[#08080A] text-[#C5A059] border border-white/[0.08] flex items-center justify-center mx-auto mb-4">
                <Camera className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-white mb-1 tracking-wide">
                Belum Ada Foto dalam Sesi Ini
              </h3>
              <p className="text-xs text-neutral-400 max-w-md mx-auto mb-6 leading-relaxed font-sans">
                {viewMode === 'admin'
                  ? 'Impor link Google Drive atau hubungkan Google Apps Script untuk memulai kurasi klien di cloud.'
                  : 'Foto sedang dipersiapkan oleh studio noetic.visual. Silakan buka kembali tautan ini beberapa saat lagi.'}
              </p>

              {viewMode === 'admin' && (
                <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                  <button
                    onClick={() => setIsUploadPhotosOpen(true)}
                    className="px-4 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-studio"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah / Impor Foto</span>
                  </button>
                  <button
                    onClick={() => setIsConfigOpen(true)}
                    className="px-4 py-2.5 rounded-lg bg-[#08080A] hover:bg-[#18181D] text-neutral-300 hover:text-white font-medium text-xs sm:text-sm border border-white/[0.08] flex items-center justify-center gap-2 transition-studio"
                  >
                    <Settings className="w-4 h-4 text-[#C5A059]" />
                    <span>Atur Google Drive & GAS</span>
                  </button>
                </div>
              )}
            </div>
          ) : filteredAndSortedPhotos.length === 0 ? (
            <div className="text-center py-12 px-4 bg-[#111114] rounded-xl border border-white/[0.08] my-6 sm:my-8 max-w-md mx-auto">
              <div className="w-11 h-11 rounded-lg bg-[#08080A] text-neutral-400 flex items-center justify-center mx-auto mb-3 border border-white/[0.08]">
                <SearchX className="w-5 h-5 text-[#C5A059]" />
              </div>
              <h4 className="text-sm font-serif font-bold text-white mb-1">Tidak Ada Foto yang Cocok</h4>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto mb-4 font-sans">
                {searchQuery
                  ? `Tidak ditemukan file dengan kata kunci "${searchQuery}".`
                  : `Belum ada foto dalam kategori filter "${currentFilter}".`}
              </p>
              <button
                onClick={() => {
                  setCurrentFilter('all');
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-[#C5A059] hover:underline"
              >
                Reset Filter & Tampilkan Semua Foto
              </button>
            </div>
          ) : (
            <>
              {viewMode === 'admin' && currentFilter === 'selected' && (
                <div className="mb-4 sm:mb-5 p-3.5 sm:p-4 rounded-xl bg-[#111114] border border-[#C5A059]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#08080A] text-[#C5A059] border border-[#C5A059]/30 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-serif font-bold text-white flex flex-wrap items-center gap-2">
                        <span>{counts.selected} Foto Dipilih Klien ({currentSession.clientName})</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#C5A059]">
                          · Target {currentSession.targetQuota} Foto
                        </span>
                      </h3>
                      <p className="text-xs text-neutral-400 font-sans mt-0.5">
                        Daftar foto yang dipilih klien untuk proses retouching dan album studio.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setIsExportOpen(true)}
                      className="px-3.5 py-2 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs flex items-center gap-1.5 transition-studio whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tarik RAW/JPEG & Ekspor</span>
                    </button>
                  </div>
                </div>
              )}

              <div className={`grid ${gridClasses}`}>
                {displayedPhotos.map((photo, idx) => (
                  <PhotoCard
                    key={photo.id}
                    photo={photo}
                    viewMode={viewMode}
                    onToggleSelect={handleToggleSelect}
                    onToggleFavorite={handleToggleFavorite}
                    onOpenNotes={(p) => setActivePhotoNote(p)}
                    onOpenLightbox={(p) => setActivePhotoLightbox(p)}
                    index={idx}
                    watermarkEnabled={Boolean(currentSession?.watermarkEnabled)}
                    watermarkText={currentSession?.watermarkText || 'noetic.visual'}
                    watermarkStyle={currentSession?.watermarkStyle || 'diagonal-tiled'}
                    watermarkOpacity={currentSession?.watermarkOpacity ?? 35}
                  />
                ))}
              </div>

              {visibleLimit < filteredAndSortedPhotos.length && (
                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    onClick={() => setVisibleLimit((prev) => Math.min(prev + 36, filteredAndSortedPhotos.length))}
                    className="px-5 py-2.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-[#C5A059] font-medium text-xs sm:text-sm border border-white/[0.08] transition-studio flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Muat Lebih Banyak ({displayedPhotos.length} dari {filteredAndSortedPhotos.length} foto)</span>
                  </button>
                  <button
                    onClick={() => setVisibleLimit(filteredAndSortedPhotos.length)}
                    className="px-4 py-2.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-neutral-400 hover:text-white text-xs border border-white/[0.08] transition-studio"
                  >
                    Tampilkan Semua ({filteredAndSortedPhotos.length} Foto)
                  </button>
                </div>
              )}

              <div ref={loadMoreSentinelRef} className="h-6 w-full pointer-events-none mt-4" />
            </>
          )}
        </main>
      )}

      {/* CLIENT STICKY FLOATING BOTTOM BAR */}
      {currentSession && viewMode === 'client' && currentSession.photos.length > 0 && (
        <ClientFloatingBar
          session={currentSession}
          onSubmit={() => setIsSubmitModalOpen(true)}
          onFilterSelected={() => setCurrentFilter('selected')}
          onFilterNotes={() => setCurrentFilter('notes')}
          isAutoSaving={isAutoSaving}
          syncPendingCount={syncPendingCount}
        />
      )}

      {/* LIGHTBOX MODAL */}
      <LightboxModal
        photo={activePhotoLightbox}
        photos={filteredAndSortedPhotos}
        isOpen={Boolean(activePhotoLightbox)}
        onClose={() => setActivePhotoLightbox(null)}
        viewMode={viewMode}
        onToggleSelect={handleToggleSelect}
        onToggleFavorite={handleToggleFavorite}
        onSaveNote={handleSaveNote}
        onSelectPhoto={(p) => setActivePhotoLightbox(p)}
        watermarkEnabled={Boolean(currentSession?.watermarkEnabled)}
        watermarkText={currentSession?.watermarkText || 'noetic.visual'}
        watermarkStyle={currentSession?.watermarkStyle || 'diagonal-tiled'}
        watermarkOpacity={currentSession?.watermarkOpacity ?? 35}
      />

      {/* QUICK NOTE MODAL */}
      <NoteModal
        photo={activePhotoNote}
        isOpen={Boolean(activePhotoNote)}
        onClose={() => setActivePhotoNote(null)}
        viewMode={viewMode}
        onSaveNote={handleSaveNote}
      />

      {/* ADMIN MODALS */}
      {currentSession && (
        <AdminConfigModal
          session={currentSession}
          isOpen={isConfigOpen}
          onClose={() => setIsConfigOpen(false)}
          onSaveConfig={handleSaveConfig}
          onLoadPhotos={handleLoadPhotos}
        />
      )}

      {currentSession && (
        <WatermarkModal
          session={currentSession}
          isOpen={isWatermarkOpen}
          onClose={() => setIsWatermarkOpen(false)}
          onSaveWatermark={async (wmConfig) => {
            await handleSaveConfig(wmConfig);
            showToast(
              wmConfig.watermarkEnabled
                ? `Watermark "${wmConfig.watermarkText}" diaktifkan pada web`
                : 'Watermark web dinonaktifkan'
            );
          }}
        />
      )}

      {currentSession && (
        <ExportModal
          session={currentSession}
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
        />
      )}

      {currentSession && (
        <UploadPhotosModal
          session={currentSession}
          isOpen={isUploadPhotosOpen}
          onClose={() => setIsUploadPhotosOpen(false)}
          onPhotosUpdated={async (updatedSession) => {
            if (!adminUser) return;
            try {
              const res = await upsertFullSessionInFirestore(updatedSession, adminUser.uid);
              setCurrentSession(res.session);
              upsertStoredSession(res.session);
              showToast(
                res.skippedInlineCount > 0
                  ? `${res.session.photos.length} foto tersimpan (${res.skippedInlineCount} file lokal terlalu besar untuk cloud)`
                  : `Foto berhasil tersimpan di cloud (${res.session.photos.length} total foto)`
              );
            } catch (err: any) {
              showToast('Gagal menyimpan foto ke cloud: ' + (err?.message || 'Kesalahan cloud'));
            }
          }}
        />
      )}

      {currentSession && (
        <ClientSubmitModal
          session={currentSession}
          isOpen={isSubmitModalOpen}
          onClose={() => setIsSubmitModalOpen(false)}
          onSubmit={handleClientSubmit}
        />
      )}

      {currentSession && (
        <ClientShareModal
          session={currentSession}
          isOpen={isClientShareOpen}
          onClose={() => setIsClientShareOpen(false)}
        />
      )}

      <ClientManagerModal
        sessions={sessions}
        activeSessionId={currentSession?.id || ''}
        isOpen={isClientManagerOpen}
        onClose={() => setIsClientManagerOpen(false)}
        onSelectSession={handleSelectSession}
        onOpenCreateClient={() => setIsCreateClientOpen(true)}
        onOpenShareModal={async (s) => {
          if (s.id !== currentSession?.id) {
            await handleSelectSession(s.id);
          }
          setIsClientShareOpen(true);
        }}
        onDeleteSession={handleDeleteClient}
      />

      <CreateClientModal
        isOpen={isCreateClientOpen}
        onClose={() => setIsCreateClientOpen(false)}
        onCreateSession={handleCreateClient}
      />
    </div>
  );
}
