import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  fetchSessions, 
  fetchSessionsDetailed,
  fetchSession, 
  fetchSessionDetailed,
  saveSessionConfig, 
  updateSessionPhotos, 
  updateSelection, 
  bulkSelect, 
  submitClientSelection,
  checkSyncStatus,
  deleteSession,
  syncSessionsBackup
} from './lib/api';
import { 
  ProofingSession, 
  SessionSummary, 
  PhotoItem, 
  FilterCategory, 
  SortOption, 
  ViewMode,
  GalleryLayoutMode
} from './types';
import { 
  getStoredSessions, 
  getStoredSessionsAsync,
  getStoredSessionByIdAsync,
  cacheClientSession,
  upsertStoredSession, 
  removeStoredSession, 
  getActiveSessionId, 
  setActiveSessionId, 
  convertToSummaries,
  getDeletedSessionIds
} from './lib/storage';
import { getOptimizedDriveSources } from './lib/driveUtils';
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
import { ClientEditorialHero } from './components/ClientEditorialHero';
import { EditorialGallery } from './components/EditorialGallery';
import { AlbumBookView } from './components/AlbumBookView';
import { 
  Camera, 
  CheckCircle2, 
  Layers, 
  SearchX, 
  RefreshCw,
  FolderOpen,
  Settings,
  Compass,
  FileText,
  ExternalLink,
  Send,
  Download,
  Plus,
  Upload
} from 'lucide-react';

export default function App() {
  // Capture URL parameters once so mode/session switching cannot accidentally drift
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
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [currentSession, setCurrentSession] = useState<ProofingSession | null>(null);
  const [sessionLoadError, setSessionLoadError] = useState<'not-found' | 'missing-id' | 'network' | null>(null);
  const [sessionLoadErrorMsg, setSessionLoadErrorMsg] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(new Date());

  // Concurrency guards so background polling never overwrites active clicks or notes
  const inFlightMutationsRef = useRef(0);
  const lastLocalMutationAtRef = useRef(0);
  const pendingSelectionQueueRef = useRef<
    Map<string, { selected?: boolean; favorite?: boolean; clientNote?: string; photoName?: string }>
  >(new Map());
  const pollTickRef = useRef(0);
  const [syncPendingCount, setSyncPendingCount] = useState(0);

  // Filter & Search & View controls
  const [currentFilter, setCurrentFilter] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentSort, setCurrentSort] = useState<SortOption>('default');
  const [gridDensity, setGridDensity] = useState<'normal' | 'compact' | 'large'>('normal');
  const [galleryLayoutMode, setGalleryLayoutMode] = useState<GalleryLayoutMode>(
    initialMode === 'client' ? 'editorial' : 'grid'
  );
  const [isAlbumOpen, setIsAlbumOpen] = useState(false);
  const [albumStartPhotoId, setAlbumStartPhotoId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(36);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const galleryStartRef = useRef<HTMLDivElement>(null);

  const openAlbumAt = useCallback((photoId?: string | null) => {
    setAlbumStartPhotoId(photoId || null);
    setIsAlbumOpen(true);
  }, []);

  // Reset pagination limit when filter or search changes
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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => prev === msg ? null : prev);
    }, 2800);
  };

  // Persist pending queue per session in localStorage so mobile tab reloads (e.g. after switching to WA) never lose unsent choices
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

  // Helper to persist session changes into the right isolated store
  const persistSessionLocally = useCallback((session: ProofingSession) => {
    if (initialMode === 'client') {
      cacheClientSession(session);
    } else {
      upsertStoredSession(session);
    }
  }, [initialMode]);

  // Flush any offline-queued selection edits back to the server
  const flushPendingSelections = useCallback(async (sessionId: string) => {
    const queue = pendingSelectionQueueRef.current;
    if (queue.size === 0) {
      setSyncPendingCount(0);
      return;
    }

    const entries = Array.from(queue.entries());
    for (const [photoId, update] of entries) {
      try {
        const res = await updateSelection(sessionId, photoId, update);
        queue.delete(photoId);
        savePendingQueueToStorage(sessionId);
        if (res.updatedAt) {
          setCurrentSession(prev => {
            if (!prev || prev.id !== sessionId) return prev;
            if (inFlightMutationsRef.current > 0) return prev;
            return { ...prev, updatedAt: res.updatedAt! };
          });
        }
        setLastSyncTime(new Date());
      } catch {
        savePendingQueueToStorage(sessionId);
        break;
      }
    }
  }, [savePendingQueueToStorage]);

  // 1. Initial Load: STRICTLY isolated in client mode; full hydration & recovery in admin mode
  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    setSessionLoadError(null);
    setSessionLoadErrorMsg('');

    // ==========================
    // CLIENT MODE (STRICT LOCK)
    // ==========================
    if (initialMode === 'client') {
      if (!initialSessionId) {
        setCurrentSession(null);
        setSessionLoadError('missing-id');
        setSessionLoadErrorMsg('Tautan galeri tidak menyertakan ID sesi klien yang valid.');
        setIsLoading(false);
        return;
      }

      // Restore any unsent offline selections for THIS exact session ID first
      loadPendingQueueFromStorage(initialSessionId);

      // Only check cache for THIS exact session ID — never load any other client's session
      let cachedForThisId: ProofingSession | null = null;
      try {
        cachedForThisId = await getStoredSessionByIdAsync(initialSessionId);
        if (cachedForThisId && cachedForThisId.id === initialSessionId) {
          setCurrentSession(cachedForThisId);
          setIsLoading(false);
        }
      } catch {
        // Ignore cache errors and proceed to server fetch
      }

      // Fetch authoritative session data from server with retry on transient network failure
      let result = await fetchSessionDetailed(initialSessionId, true);
      if (!result.session && result.networkError) {
        await new Promise(resolve => setTimeout(resolve, 900));
        result = await fetchSessionDetailed(initialSessionId, true);
      }

      if (result.session && result.session.id === initialSessionId) {
        if (pendingSelectionQueueRef.current.size > 0) {
          // Apply queued unsent changes on top of the server session, then flush them to server
          const queue = pendingSelectionQueueRef.current;
          const mergedSession: ProofingSession = {
            ...result.session,
            photos: result.session.photos.map(p => {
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
          cacheClientSession(mergedSession);
          await flushPendingSelections(initialSessionId);
        } else {
          setCurrentSession(result.session);
          cacheClientSession(result.session);
        }
        setLastSyncTime(new Date());
        setSessionLoadError(null);
      } else if (result.notFound) {
        // Server explicitly confirmed this exact link does not exist
        setCurrentSession(null);
        setSessionLoadError('not-found');
        setSessionLoadErrorMsg('Tautan galeri klien tidak ditemukan di server atau belum tersinkron.');
      } else if (!cachedForThisId) {
        setCurrentSession(null);
        setSessionLoadError('network');
        setSessionLoadErrorMsg(result.errorMessage || 'Tidak dapat terhubung ke server galeri.');
      }

      setIsLoading(false);
      return;
    }

    // ==========================
    // ADMIN MODE
    // ==========================
    let localSessions = getStoredSessions();
    const deletedIds = getDeletedSessionIds();

    if (localSessions.length > 0) {
      setSessions(convertToSummaries(localSessions));
      const targetId = initialSessionId || getActiveSessionId();
      const matched = targetId
        ? localSessions.find(s => s.id === targetId)
        : (localSessions.find(s => s.id !== 'session-demo-wedding') || localSessions[0]);
      if (matched) {
        setCurrentSession(matched);
        setActiveSessionId(matched.id);
        setIsLoading(false);
      }
    }

    try {
      const asyncSessions = await getStoredSessionsAsync();
      if (asyncSessions.length > 0) {
        localSessions = asyncSessions;
        setSessions(convertToSummaries(asyncSessions));
        const targetId = initialSessionId || getActiveSessionId();
        const matched = targetId
          ? asyncSessions.find(s => s.id === targetId)
          : (asyncSessions.find(s => s.id !== 'session-demo-wedding') || asyncSessions[0]);
        if (matched) {
          setCurrentSession(matched);
          setActiveSessionId(matched.id);
          setIsLoading(false);
        }
      }
    } catch (e) {
      console.warn('IndexedDB initial read notice:', e);
    }

    let loadedAnySession = false;
    try {
      let listResult = await fetchSessionsDetailed();
      if (!listResult.ok) {
        await new Promise(resolve => setTimeout(resolve, 800));
        listResult = await fetchSessionsDetailed();
      }
      const serverSummaries = listResult.sessions;
      const serverSessionIds = new Set(serverSummaries.map(s => s.id));

      const localHasUnsyncedSessions = localSessions.some(s => !deletedIds.has(s.id) && !serverSessionIds.has(s.id));
      const serverHasOnlyDemo = serverSummaries.length <= 1 && serverSummaries[0]?.id === 'session-demo-wedding';
      const localHasCustomSessions = localSessions.some(s => s.id !== 'session-demo-wedding' && !deletedIds.has(s.id));

      let effectiveSummaries = serverSummaries;
      if (listResult.ok && (localHasUnsyncedSessions || (serverHasOnlyDemo && localHasCustomSessions))) {
        const cleanSessionsToRestore = localSessions.filter(s => !deletedIds.has(s.id));
        if (cleanSessionsToRestore.length > 0) {
          await syncSessionsBackup(cleanSessionsToRestore);
        }
        const rehydrated = await fetchSessionsDetailed();
        if (rehydrated.ok) {
          effectiveSummaries = rehydrated.sessions;
        }
      }

      if (effectiveSummaries.length > 0) {
        const combinedSummariesMap = new Map<string, SessionSummary>();
        convertToSummaries(localSessions).forEach(s => {
          if (!deletedIds.has(s.id)) combinedSummariesMap.set(s.id, s);
        });
        effectiveSummaries.forEach(s => {
          combinedSummariesMap.set(s.id, s);
        });
        setSessions(Array.from(combinedSummariesMap.values()));
      } else if (localSessions.length > 0) {
        setSessions(convertToSummaries(localSessions));
      }

      const lastActiveId = initialSessionId || getActiveSessionId();
      const candidateIds: string[] = [];
      if (lastActiveId) candidateIds.push(lastActiveId);
      const customLocal = localSessions.find(s => s.id !== 'session-demo-wedding' && !deletedIds.has(s.id));
      if (customLocal && !candidateIds.includes(customLocal.id)) candidateIds.push(customLocal.id);
      effectiveSummaries.forEach(s => {
        if (!candidateIds.includes(s.id)) candidateIds.push(s.id);
      });
      localSessions.forEach(s => {
        if (!deletedIds.has(s.id) && !candidateIds.includes(s.id)) candidateIds.push(s.id);
      });

      for (const candidateId of candidateIds) {
        const result = await fetchSessionDetailed(candidateId, false);
        if (result.session) {
          setCurrentSession(result.session);
          setActiveSessionId(result.session.id);
          upsertStoredSession(result.session, true);
          loadedAnySession = true;
          break;
        }
        const localFallback = localSessions.find(s => s.id === candidateId);
        if (localFallback) {
          setCurrentSession(localFallback);
          setActiveSessionId(localFallback.id);
          loadedAnySession = true;
          if (result.notFound && listResult.ok) {
            await syncSessionsBackup([localFallback]);
          }
          break;
        }
      }

      if (!loadedAnySession && localSessions.length > 0) {
        const fallbackLocal = localSessions[0];
        setCurrentSession(fallbackLocal);
        setActiveSessionId(fallbackLocal.id);
        loadedAnySession = true;
      }

      if (!loadedAnySession && !listResult.ok) {
        setSessionLoadError('network');
        setSessionLoadErrorMsg(
          listResult.errorMessage || 'Tidak dapat memuat daftar sesi galeri dari server.'
        );
      }
    } catch (err: any) {
      console.warn('Network sync notice (using local storage):', err);
      if (!loadedAnySession && localSessions.length === 0) {
        setSessionLoadError('network');
        setSessionLoadErrorMsg(err?.message || 'Terjadi gangguan jaringan saat memuat galeri.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [initialMode, initialSessionId, flushPendingSelections, loadPendingQueueFromStorage]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Retry queued offline selections as soon as browser regains internet
  useEffect(() => {
    const onOnline = () => {
      if (currentSession) {
        flushPendingSelections(currentSession.id);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [currentSession, flushPendingSelections]);

  // 2. Real-time background sync polling (every 3 seconds, safe against in-flight clicks)
  useEffect(() => {
    if (!currentSession) return;
    const activeId = currentSession.id;
    const activeUpdatedAt = currentSession.updatedAt;

    const interval = setInterval(async () => {
      try {
        if (pendingSelectionQueueRef.current.size > 0) {
          await flushPendingSelections(activeId);
          return;
        }
        if (inFlightMutationsRef.current > 0 || Date.now() - lastLocalMutationAtRef.current < 1500) {
          return;
        }
        const status = await checkSyncStatus(activeId);
        if (status && status.updatedAt && status.updatedAt !== activeUpdatedAt) {
          if (inFlightMutationsRef.current > 0 || Date.now() - lastLocalMutationAtRef.current < 1500) {
            return;
          }
          setIsSyncing(true);
          const fresh = await fetchSession(activeId, viewMode === 'client');
          if (fresh && fresh.id === activeId && inFlightMutationsRef.current === 0) {
            setCurrentSession(fresh);
            persistSessionLocally(fresh);
            setLastSyncTime(new Date());
            if (viewMode === 'admin') {
              const refreshedSummaries = await fetchSessions();
              if (refreshedSummaries.length > 0) setSessions(refreshedSummaries);
            }
          }
          setIsSyncing(false);
        } else if (viewMode === 'admin') {
          // Periodically refresh all client summaries so Submitted status & counts update live in Admin list
          pollTickRef.current += 1;
          if (pollTickRef.current % 3 === 0) {
            const refreshedSummaries = await fetchSessions();
            if (refreshedSummaries.length > 0) setSessions(refreshedSummaries);
          }
        }
      } catch {
        // Silent background check
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [currentSession?.id, currentSession?.updatedAt, viewMode, flushPendingSelections, persistSessionLocally]);

  // Switch session handler
  const handleSelectSession = async (id: string) => {
    setIsLoading(true);
    setActiveSessionId(id);
    setCurrentFilter('all');
    setSearchQuery('');
    try {
      const sessionData = await fetchSession(id, viewMode === 'client');
      if (sessionData) {
        setCurrentSession(sessionData);
        upsertStoredSession(sessionData);
      } else {
        // Fallback to local session if server is slow
        const local = getStoredSessions().find(s => s.id === id);
        if (local) setCurrentSession(local);
      }

      // Update URL query param cleanly without reload
      const url = new URL(window.location.href);
      url.searchParams.set('session', id);
      window.history.replaceState({}, '', url.toString());
    } finally {
      setIsLoading(false);
    }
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

  // Toggle photo select (functional state update guarantees rapid multi-taps never drop selections)
  const handleToggleSelect = async (photoId: string) => {
    if (!currentSession) return;
    const sessionId = currentSession.id;
    let nextSelected = false;
    let photoName = '';
    const nowIso = new Date().toISOString();

    setCurrentSession(prev => {
      if (!prev || prev.id !== sessionId) return prev;
      const target = prev.photos.find(p => p.id === photoId);
      if (!target) return prev;
      nextSelected = !target.selected;
      photoName = target.name;
      const updatedSession: ProofingSession = {
        ...prev,
        updatedAt: nowIso,
        photos: prev.photos.map(p =>
          p.id === photoId
            ? { ...p, selected: nextSelected, selectedAt: nextSelected ? nowIso : undefined, updatedAt: nowIso }
            : p
        )
      };
      persistSessionLocally(updatedSession);
      return updatedSession;
    });

    if (!photoName && !currentSession.photos.some(p => p.id === photoId)) return;

    setIsAutoSaving(true);
    inFlightMutationsRef.current += 1;
    lastLocalMutationAtRef.current = Date.now();

    try {
      const res = await updateSelection(sessionId, photoId, { selected: nextSelected, photoName });
      pendingSelectionQueueRef.current.delete(photoId);
      savePendingQueueToStorage(sessionId);
      if (res.updatedAt && inFlightMutationsRef.current <= 1) {
        setCurrentSession(prev => prev && prev.id === sessionId ? { ...prev, updatedAt: res.updatedAt! } : prev);
      }
      setLastSyncTime(new Date());
    } catch {
      queuePhotoUpdate(sessionId, photoId, { selected: nextSelected, photoName });
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      lastLocalMutationAtRef.current = Date.now();
      setIsAutoSaving(false);
    }
  };

  // Toggle photo favorite (functional state update)
  const handleToggleFavorite = async (photoId: string) => {
    if (!currentSession) return;
    const sessionId = currentSession.id;
    let nextFav = false;
    let photoName = '';
    const nowIso = new Date().toISOString();

    setCurrentSession(prev => {
      if (!prev || prev.id !== sessionId) return prev;
      const target = prev.photos.find(p => p.id === photoId);
      if (!target) return prev;
      nextFav = !target.favorite;
      photoName = target.name;
      const updatedSession: ProofingSession = {
        ...prev,
        updatedAt: nowIso,
        photos: prev.photos.map(p =>
          p.id === photoId ? { ...p, favorite: nextFav, updatedAt: nowIso } : p
        )
      };
      persistSessionLocally(updatedSession);
      return updatedSession;
    });

    if (!photoName && !currentSession.photos.some(p => p.id === photoId)) return;

    setIsAutoSaving(true);
    inFlightMutationsRef.current += 1;
    lastLocalMutationAtRef.current = Date.now();

    try {
      const res = await updateSelection(sessionId, photoId, { favorite: nextFav, photoName });
      pendingSelectionQueueRef.current.delete(photoId);
      savePendingQueueToStorage(sessionId);
      if (res.updatedAt && inFlightMutationsRef.current <= 1) {
        setCurrentSession(prev => prev && prev.id === sessionId ? { ...prev, updatedAt: res.updatedAt! } : prev);
      }
      setLastSyncTime(new Date());
    } catch {
      queuePhotoUpdate(sessionId, photoId, { favorite: nextFav, photoName });
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      lastLocalMutationAtRef.current = Date.now();
      setIsAutoSaving(false);
    }
  };

  // Save note on a photo (functional state update)
  const handleSaveNote = async (photoId: string, noteText: string) => {
    if (!currentSession) return;
    const sessionId = currentSession.id;
    let photoName = '';
    const nowIso = new Date().toISOString();

    setCurrentSession(prev => {
      if (!prev || prev.id !== sessionId) return prev;
      const target = prev.photos.find(p => p.id === photoId);
      photoName = target?.name || '';
      const updatedSession: ProofingSession = {
        ...prev,
        updatedAt: nowIso,
        photos: prev.photos.map(p =>
          p.id === photoId ? { ...p, clientNote: noteText, updatedAt: nowIso } : p
        )
      };
      persistSessionLocally(updatedSession);
      return updatedSession;
    });

    if (activePhotoLightbox && activePhotoLightbox.id === photoId) {
      setActivePhotoLightbox(prev => prev ? { ...prev, clientNote: noteText } : null);
    }

    setIsAutoSaving(true);
    inFlightMutationsRef.current += 1;
    lastLocalMutationAtRef.current = Date.now();

    try {
      const res = await updateSelection(sessionId, photoId, { clientNote: noteText, photoName });
      pendingSelectionQueueRef.current.delete(photoId);
      savePendingQueueToStorage(sessionId);
      if (res.updatedAt && inFlightMutationsRef.current <= 1) {
        setCurrentSession(prev => prev && prev.id === sessionId ? { ...prev, updatedAt: res.updatedAt! } : prev);
      }
      setLastSyncTime(new Date());
      showToast('Catatan revisi tersimpan');
    } catch {
      queuePhotoUpdate(sessionId, photoId, { clientNote: noteText, photoName });
      showToast('Catatan tersimpan sementara, akan dikirim ulang otomatis');
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
      lastLocalMutationAtRef.current = Date.now();
      setIsAutoSaving(false);
    }
  };

  // Bulk select handlers
  const handleSelectAll = async () => {
    if (!currentSession) return;
    if (confirm('Tandai semua foto yang tampil sebagai terpilih?')) {
      const updated = await bulkSelect(currentSession.id, 'select-all');
      setCurrentSession(updated);
      persistSessionLocally(updated);
      showToast('Semua foto ditandai terpilih');
    }
  };

  const handleClearAll = async () => {
    if (!currentSession) return;
    if (confirm('Kosongkan semua tanda kurasi foto?')) {
      const updated = await bulkSelect(currentSession.id, 'clear-all');
      setCurrentSession(updated);
      persistSessionLocally(updated);
      showToast('Semua pilihan dikosongkan');
    }
  };

  // Client submit selection: atomically sends FULL selection/favorite/note snapshot to server
  // so every chosen photo is guaranteed saved BEFORE WhatsApp opens!
  const handleClientSubmit = async (generalNote: string) => {
    if (!currentSession) return;
    const sessionId = currentSession.id;
    const selectedPhotoIds = currentSession.photos.filter(p => p.selected).map(p => p.id);
    const favoritePhotoIds = currentSession.photos.filter(p => p.favorite).map(p => p.id);
    const notes = currentSession.photos
      .filter(p => p.clientNote && p.clientNote.trim().length > 0)
      .map(p => ({ photoId: p.id, clientNote: p.clientNote }));

    const result = await submitClientSelection(sessionId, {
      clientNoteGeneral: generalNote,
      selectedPhotoIds,
      favoritePhotoIds,
      notes
    });

    if (selectedPhotoIds.length > 0 && result.selectedCount !== selectedPhotoIds.length) {
      throw new Error(
        `Server baru menyimpan ${result.selectedCount} dari ${selectedPhotoIds.length} foto pilihan. Silakan tekan tombol simpan ulang.`
      );
    }

    pendingSelectionQueueRef.current.clear();
    savePendingQueueToStorage(sessionId);

    const updated: ProofingSession = result.session && result.session.id === sessionId
      ? result.session
      : {
          ...currentSession,
          status: 'submitted',
          clientNoteGeneral: generalNote,
          submittedAt: result.submittedAt || new Date().toISOString(),
          updatedAt: result.updatedAt || new Date().toISOString()
        };
    setCurrentSession(updated);
    persistSessionLocally(updated);
    setLastSyncTime(new Date());
    showToast(`${result.selectedCount} foto pilihan tersimpan di server studio!`);
  };

  // Save session configuration (AdminConfigModal)
  const handleSaveConfig = async (updated: Partial<ProofingSession>) => {
    if (!currentSession) return;
    const res = await saveSessionConfig({ ...updated, id: currentSession.id });
    setCurrentSession(res);
    upsertStoredSession(res);

    const all = await fetchSessions();
    setSessions(all);
    showToast('Pengaturan sesi berhasil disimpan');
  };

  // Load photos (from GAS or Presets) with optimized URLs
  const handleLoadPhotos = async (photos: PhotoItem[], append = false) => {
    if (!currentSession) return;
    const optimized = photos.map(p => {
      const sources = getOptimizedDriveSources(p.thumbnailUrl || p.fullUrl, p.fullUrl);
      return {
        ...p,
        thumbnailUrl: sources.thumbnailUrl || p.thumbnailUrl || p.fullUrl,
        fullUrl: sources.fullUrl || p.fullUrl || p.thumbnailUrl
      };
    });

    const res = await updateSessionPhotos(currentSession.id, optimized, append);
    setCurrentSession(res);
    upsertStoredSession(res);
    showToast(`Berhasil memuat ${optimized.length} foto ke sesi`);
  };

  // Manual refresh sync
  const handleManualRefresh = async () => {
    if (!currentSession) return;
    setIsSyncing(true);
    try {
      if (pendingSelectionQueueRef.current.size > 0) {
        await flushPendingSelections(currentSession.id);
      }
      const res = await fetchSessionDetailed(currentSession.id, viewMode === 'client');
      if (res.session && res.session.id === currentSession.id) {
        setCurrentSession(res.session);
        persistSessionLocally(res.session);
        setLastSyncTime(new Date());
        showToast('Data tersinkronisasi dengan server');
      } else {
        showToast(res.errorMessage || 'Gagal menyinkronkan dengan server');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Create new client session (throws on failure so modal stays open cleanly)
  const handleCreateClient = async (newSessionData: Partial<ProofingSession>) => {
    const res = await saveSessionConfig(newSessionData);
    upsertStoredSession(res, true);
    setActiveSessionId(res.id);

    const all = await fetchSessions();
    setSessions(all);
    setCurrentSession(res);

    const url = new URL(window.location.href);
    url.searchParams.set('session', res.id);
    window.history.replaceState({}, '', url.toString());
    showToast(`Sesi klien "${res.clientName}" berhasil dibuat & tersinkron!`);
  };

  // Delete client session
  const handleDeleteClient = async (sessionId: string) => {
    try {
      removeStoredSession(sessionId);
      await deleteSession(sessionId);
      const all = await fetchSessions();
      setSessions(all);
      if (currentSession?.id === sessionId) {
        if (all.length > 0) {
          const nextSession = await fetchSession(all[0].id, viewMode === 'client');
          setCurrentSession(nextSession);
          if (nextSession) {
            setActiveSessionId(nextSession.id);
            upsertStoredSession(nextSession);
          }
          const url = new URL(window.location.href);
          url.searchParams.set('session', all[0].id);
          window.history.replaceState({}, '', url.toString());
        } else {
          setCurrentSession(null);
        }
      }
      showToast('Sesi klien berhasil dihapus');
    } catch (err: any) {
      showToast('Gagal menghapus sesi: ' + err.message);
    }
  };

  // Filter & Search & Sort computation
  const filteredAndSortedPhotos = useMemo(() => {
    if (!currentSession) return [];

    let result = [...currentSession.photos];

    // Filter by Category
    if (currentFilter === 'selected') {
      result = result.filter(p => p.selected);
    } else if (currentFilter === 'notes') {
      result = result.filter(p => p.clientNote && p.clientNote.trim().length > 0);
    } else if (currentFilter === 'favorite') {
      result = result.filter(p => p.favorite);
    } else if (currentFilter === 'unselected') {
      result = result.filter(p => !p.selected);
    }

    // Search query filter
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(p => 
        p.name.toLowerCase().includes(q) || 
        (p.clientNote && p.clientNote.toLowerCase().includes(q))
      );
    }

    // Sort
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

  // Progressive batch loading for fast rendering (avoids choking DOM with hundreds of images)
  const displayedPhotos = useMemo(() => {
    return filteredAndSortedPhotos.slice(0, visibleLimit);
  }, [filteredAndSortedPhotos, visibleLimit]);

  // Intersection observer to automatically load more as user scrolls down
  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && visibleLimit < filteredAndSortedPhotos.length) {
        setVisibleLimit(prev => Math.min(prev + 36, filteredAndSortedPhotos.length));
      }
    }, { rootMargin: '400px' });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleLimit, filteredAndSortedPhotos.length]);

  // Counts for tabs
  const counts = useMemo(() => {
    if (!currentSession) return { all: 0, selected: 0, notes: 0, favorite: 0, unselected: 0 };
    return {
      all: currentSession.photos.length,
      selected: currentSession.photos.filter(p => p.selected).length,
      notes: currentSession.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length,
      favorite: currentSession.photos.filter(p => p.favorite).length,
      unselected: currentSession.photos.filter(p => !p.selected).length,
    };
  }, [currentSession]);

  // Responsive Grid column class based on density
  const gridClasses = useMemo(() => {
    if (gridDensity === 'compact') {
      return 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3';
    } else if (gridDensity === 'large') {
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6';
    }
    // Normal density: comfortable 2 columns on mobile, scaling up cleanly
    return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4';
  }, [gridDensity]);

  if (isLoading && !currentSession) {
    return (
      <div className="min-h-screen bg-[#08080A] flex flex-col items-center justify-center text-white px-4">
        <p className="text-lg font-serif italic text-[#C5A059] tracking-wider">noetic.visual</p>
        <p className="text-[11px] text-neutral-400 mt-1.5 font-mono">Memuat galeri kurasi foto...</p>
      </div>
    );
  }

  // Dedicated recovery / empty screen whenever no session is loaded (NEVER falls into "Tidak Ada Foto yang Cocok")
  if (!currentSession) {
    const isClient = initialMode === 'client';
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
                : isClient
                  ? 'Tautan Galeri Tidak Ditemukan'
                  : 'Belum Ada Sesi Klien Aktif'}
            </h1>
            <p className="text-xs text-neutral-400 leading-relaxed">
              {sessionLoadErrorMsg ||
                (isClient
                  ? 'Galeri foto untuk tautan ini belum tersedia atau tidak dapat diakses saat ini.'
                  : 'Buat sesi klien baru atau muat ulang untuk menampilkan koleksi galeri Anda.')}
            </p>
          </div>
          {initialSessionId && (
            <p className="text-[10px] font-mono text-neutral-500 break-all bg-[#08080A] border border-white/[0.06] rounded-lg px-3 py-2">
              ID Sesi: {initialSessionId}
            </p>
          )}
          <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => loadInitialData()}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-studio"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Coba Muat Ulang</span>
            </button>
            {!isClient && (
              <button
                type="button"
                onClick={() => setIsCreateClientOpen(true)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#08080A] hover:bg-[#18181D] text-neutral-200 border border-white/[0.1] font-medium text-xs inline-flex items-center justify-center gap-2 transition-studio"
              >
                <Plus className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Buat Sesi Baru</span>
              </button>
            )}
          </div>
        </div>
        {!isClient && (
          <CreateClientModal
            isOpen={isCreateClientOpen}
            onClose={() => setIsCreateClientOpen(false)}
            onCreateSession={async (newData) => {
              setSessionLoadError(null);
              setSessionLoadErrorMsg('');
              await handleCreateClient(newData);
            }}
          />
        )}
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

      {/* HEADER SECTION: ADMIN VS CLIENT MODE */}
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
              setGalleryLayoutMode('editorial');
              const url = new URL(window.location.href);
              url.searchParams.set('mode', 'client');
              window.history.replaceState({}, '', url.toString());
              showToast('Beralih ke Tampilan Klien');
            }}
            onRefreshSync={handleManualRefresh}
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

      {/* EDITORIAL OPENING COVER (Client Mode when browsing all photos) */}
      {currentSession && viewMode === 'client' && currentSession.photos.length > 0 && currentFilter === 'all' && !searchQuery.trim() && (
        <ClientEditorialHero
          session={currentSession}
          onOpenAlbum={() => openAlbumAt(null)}
          onScrollToGallery={() => {
            galleryStartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
      )}

      {/* Scroll anchor keeps FilterBar a direct child of the page wrapper so sticky stays pinned while scrolling */}
      <div ref={galleryStartRef} className="h-0 scroll-mt-1" />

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
          layoutMode={galleryLayoutMode}
          onLayoutModeChange={(mode) => {
            setGalleryLayoutMode(mode);
            setIsAlbumOpen(false);
          }}
          onOpenAlbum={() => openAlbumAt(null)}
          counts={counts}
          viewMode={viewMode}
          onSelectAll={handleSelectAll}
          onClearAll={handleClearAll}
        />
      )}

      {/* MAIN GALLERY VIEWPORT */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 sm:pb-28">
        {currentSession && currentSession.photos.length === 0 ? (
          /* Empty Session State (when no photos uploaded yet) */
          <div className="text-center py-12 sm:py-16 px-4 bg-[#111114] rounded-xl border border-white/[0.08] my-6 sm:my-8 max-w-xl mx-auto shadow-2xl">
            <div className="w-12 h-12 rounded-lg bg-[#08080A] text-[#C5A059] border border-white/[0.08] flex items-center justify-center mx-auto mb-4">
              <Camera className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-serif font-bold text-white mb-1 tracking-wide">
              Belum Ada Foto dalam Sesi Ini
            </h3>
            <p className="text-xs text-neutral-400 max-w-md mx-auto mb-6 leading-relaxed font-sans">
              {viewMode === 'admin' 
                ? 'Unggah foto langsung atau hubungkan folder Google Drive via Google Apps Script untuk memulai kurasi klien.' 
                : 'Foto sedang dipersiapkan oleh studio noetic.visual. Silakan buka kembali tautan ini beberapa saat lagi.'}
            </p>

            {viewMode === 'admin' && (
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                <button
                  onClick={() => setIsUploadPhotosOpen(true)}
                  className="px-4 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-studio"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah / Upload Foto</span>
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
          /* Filter/Search yielded no results */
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
          /* Grid Gallery */
          <>
            {/* Admin Banner when viewing Client Selected Photos */}
            {currentSession && viewMode === 'admin' && currentFilter === 'selected' && (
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

            {galleryLayoutMode === 'editorial' ? (
              <EditorialGallery
                photos={displayedPhotos}
                onToggleSelect={handleToggleSelect}
                onToggleFavorite={handleToggleFavorite}
                onOpenNotes={(p) => setActivePhotoNote(p)}
                onOpenLightbox={(p) => setActivePhotoLightbox(p)}
                onOpenAlbumAt={(photoId) => openAlbumAt(photoId)}
                watermarkEnabled={Boolean(currentSession?.watermarkEnabled)}
                watermarkText={currentSession?.watermarkText || 'noetic.visual'}
                watermarkStyle={currentSession?.watermarkStyle || 'diagonal-tiled'}
                watermarkOpacity={currentSession?.watermarkOpacity ?? 35}
              />
            ) : (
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
            )}

            {/* Load More Controls if folder has many photos */}
            {visibleLimit < filteredAndSortedPhotos.length && (
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => setVisibleLimit(prev => Math.min(prev + 36, filteredAndSortedPhotos.length))}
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

            {/* Invisible scroll sentinel for automatic background load */}
            <div ref={loadMoreSentinelRef} className="h-6 w-full pointer-events-none mt-4" />
          </>
        )}
      </main>

      {/* STUDIO COMMAND BAR: CLIENT STICKY FLOATING BOTTOM BAR (hidden during Album Book view to prevent overlapping bars) */}
      {currentSession && viewMode === 'client' && currentSession.photos.length > 0 && !isAlbumOpen && (
        <ClientFloatingBar
          session={currentSession}
          onSubmit={() => setIsSubmitModalOpen(true)}
          onFilterSelected={() => setCurrentFilter('selected')}
          onFilterNotes={() => setCurrentFilter('notes')}
          isAutoSaving={isAutoSaving}
          syncPendingCount={syncPendingCount}
        />
      )}

      {/* INTERACTIVE ALBUM BOOK / SPREAD VIEW */}
      {currentSession && (
        <AlbumBookView
          isOpen={isAlbumOpen}
          session={currentSession}
          photos={filteredAndSortedPhotos.length > 0 ? filteredAndSortedPhotos : currentSession.photos}
          initialPhotoId={albumStartPhotoId}
          viewMode={viewMode}
          onClose={() => {
            setIsAlbumOpen(false);
            setAlbumStartPhotoId(null);
          }}
          onToggleSelect={handleToggleSelect}
          onToggleFavorite={handleToggleFavorite}
          onOpenNotes={(p) => setActivePhotoNote(p)}
          onOpenLightbox={(p) => setActivePhotoLightbox(p)}
          onSubmitSelection={() => setIsSubmitModalOpen(true)}
          watermarkEnabled={Boolean(currentSession?.watermarkEnabled)}
          watermarkText={currentSession?.watermarkText || 'noetic.visual'}
          watermarkStyle={currentSession?.watermarkStyle || 'diagonal-tiled'}
          watermarkOpacity={currentSession?.watermarkOpacity ?? 35}
          disableKeyboard={Boolean(activePhotoLightbox || activePhotoNote || isSubmitModalOpen)}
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

      {/* ADMIN CONFIGURATION MODAL (Google Drive, Apps Script, Quota) */}
      {currentSession && (
        <AdminConfigModal
          session={currentSession}
          isOpen={isConfigOpen}
          onClose={() => setIsConfigOpen(false)}
          onSaveConfig={handleSaveConfig}
          onLoadPhotos={handleLoadPhotos}
        />
      )}

      {/* ADMIN WATERMARK MODAL (Optional Web Watermark — Non-destructive to Google Drive) */}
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

      {/* ADMIN EXPORT MODAL (Copy Lightroom filenames, Download CSV, Sync to GAS) */}
      {currentSession && (
        <ExportModal
          session={currentSession}
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
        />
      )}

      {/* UPLOAD / IMPORT PHOTOS MODAL (Upload Local Files, Paste Drive Links, GAS, Presets) */}
      {currentSession && (
        <UploadPhotosModal
          session={currentSession}
          isOpen={isUploadPhotosOpen}
          onClose={() => setIsUploadPhotosOpen(false)}
          onPhotosUpdated={(updatedSession) => {
            setCurrentSession(updatedSession);
            upsertStoredSession(updatedSession);
            setSessions(prev => prev.map(s => s.id === updatedSession.id ? {
              ...s,
              totalPhotos: updatedSession.photos.length,
              selectedCount: updatedSession.photos.filter(p => p.selected).length,
              favoriteCount: updatedSession.photos.filter(p => p.favorite).length,
              notesCount: updatedSession.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length
            } : s));
            showToast(`Foto berhasil diperbarui (${updatedSession.photos.length} total foto)`);
          }}
        />
      )}

      {/* CLIENT SUBMIT MODAL */}
      {currentSession && (
        <ClientSubmitModal
          session={currentSession}
          isOpen={isSubmitModalOpen}
          onClose={() => setIsSubmitModalOpen(false)}
          onSubmit={handleClientSubmit}
        />
      )}

      {/* CLIENT SHARE MODAL (For admin to share dedicated link to client) */}
      {currentSession && (
        <ClientShareModal
          session={currentSession}
          isOpen={isClientShareOpen}
          onClose={() => setIsClientShareOpen(false)}
        />
      )}

      {/* MULTI-CLIENT MANAGER MODAL */}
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

      {/* CREATE NEW CLIENT MODAL */}
      <CreateClientModal
        isOpen={isCreateClientOpen}
        onClose={() => setIsCreateClientOpen(false)}
        onCreateSession={handleCreateClient}
      />

    </div>
  );
}
