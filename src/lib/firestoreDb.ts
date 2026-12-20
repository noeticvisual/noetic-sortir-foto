import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import {
  DEFAULT_ADMIN_WHATSAPP,
  PhotoItem,
  ProofingSession,
  SessionSummary,
  WatermarkStyle
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

const MAX_BATCH_OPS = 400;
const VALID_WM_STYLES: WatermarkStyle[] = [
  'diagonal-tiled',
  'editorial-center',
  'diagonal-single',
  'corner-signature'
];

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `id_${Date.now().toString(36)}`;
}

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as any).toDate === 'function') {
    try {
      return (val as any).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function toOptionalIso(val: unknown): string | undefined {
  if (!val) return undefined;
  return toIso(val);
}

function safeTimestampFromIso(iso: unknown): Timestamp | ReturnType<typeof serverTimestamp> {
  if (typeof iso === 'string' && iso.trim()) {
    const parsed = new Date(iso);
    if (Number.isFinite(parsed.getTime())) {
      return Timestamp.fromDate(parsed);
    }
  }
  return serverTimestamp();
}

function normalizeWmStyle(val: unknown): WatermarkStyle {
  return VALID_WM_STYLES.includes(val as WatermarkStyle)
    ? (val as WatermarkStyle)
    : 'diagonal-tiled';
}

function clampUrlForCloud(url: unknown): { url: string; skippedInline: boolean } {
  const str = String(url ?? '').trim();
  if (!str) return { url: '', skippedInline: false };
  // Never write large base64 data URLs into Firestore documents
  if (str.startsWith('data:') && str.length > 2048) {
    return { url: '', skippedInline: true };
  }
  return { url: str.slice(0, 2048), skippedInline: false };
}

function docToSummary(id: string, data: Record<string, any>, privateData?: Record<string, any>): SessionSummary {
  return {
    id,
    title: String(data.title || 'Galeri Kurasi'),
    clientName: String(data.clientName || 'Klien'),
    clientEmail: privateData ? String(privateData.clientEmail || '') : '',
    clientPhone: privateData ? String(privateData.clientPhone || '') : '',
    adminPhone: String(data.adminPhone || DEFAULT_ADMIN_WHATSAPP),
    folderId: privateData ? String(privateData.folderId || '') : '',
    gasUrl: privateData ? String(privateData.gasUrl || '') : '',
    targetQuota: Number.isFinite(Number(data.targetQuota)) ? Number(data.targetQuota) : 20,
    maxQuota: Number.isFinite(Number(data.maxQuota)) ? Number(data.maxQuota) : undefined,
    status: data.status === 'submitted' || data.status === 'locked' ? data.status : 'active',
    watermarkEnabled: Boolean(data.watermarkEnabled),
    watermarkText: String(data.watermarkText || 'noetic.visual'),
    watermarkStyle: normalizeWmStyle(data.watermarkStyle),
    watermarkOpacity: Number.isFinite(Number(data.watermarkOpacity)) ? Number(data.watermarkOpacity) : 35,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    submittedAt: toOptionalIso(data.submittedAt),
    totalPhotos: Number.isFinite(Number(data.totalPhotos)) ? Number(data.totalPhotos) : 0,
    selectedCount: Number.isFinite(Number(data.selectedCount)) ? Number(data.selectedCount) : 0,
    favoriteCount: Number.isFinite(Number(data.favoriteCount)) ? Number(data.favoriteCount) : 0,
    notesCount: Number.isFinite(Number(data.notesCount)) ? Number(data.notesCount) : 0
  };
}

function docToPhoto(id: string, data: Record<string, any>): PhotoItem & { order: number } {
  return {
    id,
    name: String(data.name || `${id}.jpg`),
    thumbnailUrl: String(data.thumbnailUrl || ''),
    fullUrl: String(data.fullUrl || data.thumbnailUrl || ''),
    downloadUrl: data.downloadUrl ? String(data.downloadUrl) : undefined,
    size: data.size ? String(data.size) : undefined,
    selected: Boolean(data.selected),
    favorite: Boolean(data.favorite),
    clientNote: String(data.clientNote || ''),
    adminTag: data.adminTag ? String(data.adminTag) : undefined,
    selectedAt: toOptionalIso(data.selectedAt),
    updatedAt: toIso(data.updatedAt),
    order: Number.isFinite(Number(data.order)) ? Number(data.order) : 0
  };
}

function buildPhotoPayload(photo: PhotoItem, order: number): { payload: Record<string, any>; skippedInline: boolean } {
  const thumb = clampUrlForCloud(photo.thumbnailUrl);
  const full = clampUrlForCloud(photo.fullUrl || photo.thumbnailUrl);
  const download = clampUrlForCloud(photo.downloadUrl);

  const payload: Record<string, any> = {
    name: clampString(photo.name || `${photo.id}.jpg`, 260) || 'photo.jpg',
    thumbnailUrl: thumb.url || full.url,
    fullUrl: full.url || thumb.url,
    downloadUrl: download.url,
    size: clampString(photo.size || '', 64),
    selected: Boolean(photo.selected),
    favorite: Boolean(photo.favorite),
    clientNote: clampString(photo.clientNote || '', 1000),
    adminTag: clampString(photo.adminTag || '', 80),
    order: Math.max(0, Math.min(1000000, Math.floor(order))),
    selectedAt: photo.selected ? safeTimestampFromIso(photo.selectedAt) : null,
    updatedAt: serverTimestamp()
  };

  return { payload, skippedInline: thumb.skippedInline || full.skippedInline };
}

function computeCounts(photos: PhotoItem[]) {
  return {
    totalPhotos: photos.length,
    selectedCount: photos.filter((p) => p.selected).length,
    favoriteCount: photos.filter((p) => p.favorite).length,
    notesCount: photos.filter((p) => p.clientNote && p.clientNote.trim().length > 0).length
  };
}

export interface FirestoreSessionResult {
  session: ProofingSession | null;
  notFound: boolean;
  networkError: boolean;
  errorMessage?: string;
}

export async function listSessionsForAdmin(): Promise<SessionSummary[]> {
  const path = 'sessions';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => docToSummary(d.id, d.data()));
    items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAdminSessions(
  onUpdate: (summaries: SessionSummary[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const path = 'sessions';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => docToSummary(d.id, d.data()));
      items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function fetchSessionFromFirestore(
  rawSessionId: string,
  isClientMode = false
): Promise<FirestoreSessionResult> {
  const sessionId = sanitizeFirestoreId(rawSessionId);
  const sessionPath = `sessions/${sessionId}`;
  try {
    const sessionSnap = await getDoc(doc(db, 'sessions', sessionId));
    if (!sessionSnap.exists()) {
      return {
        session: null,
        notFound: true,
        networkError: false,
        errorMessage: 'Sesi galeri tidak ditemukan di cloud.'
      };
    }

    const sessionData = sessionSnap.data();
    let privateData: Record<string, any> | undefined;
    if (!isClientMode) {
      try {
        const privateSnap = await getDoc(doc(db, 'sessions', sessionId, 'private', 'config'));
        if (privateSnap.exists()) privateData = privateSnap.data();
      } catch {
        // Private config optional if not created yet
      }
    }

    const photosPath = `sessions/${sessionId}/photos`;
    let photos: PhotoItem[] = [];
    try {
      const photosSnap = await getDocs(query(collection(db, photosPath), limit(1000)));
      const parsed = photosSnap.docs.map((d) => docToPhoto(d.id, d.data()));
      parsed.sort((a, b) => a.order - b.order);
      photos = parsed.map(({ order: _order, ...rest }) => rest);
    } catch (photoErr) {
      handleFirestoreError(photoErr, OperationType.LIST, photosPath);
    }

    const summary = docToSummary(sessionId, sessionData, privateData);
    return {
      session: {
        id: summary.id,
        title: summary.title,
        clientName: summary.clientName,
        clientEmail: summary.clientEmail,
        clientPhone: summary.clientPhone,
        adminPhone: summary.adminPhone,
        folderId: summary.folderId,
        gasUrl: summary.gasUrl,
        targetQuota: summary.targetQuota,
        maxQuota: summary.maxQuota,
        status: summary.status,
        clientNoteGeneral: String(sessionData.clientNoteGeneral || ''),
        watermarkEnabled: summary.watermarkEnabled,
        watermarkText: summary.watermarkText,
        watermarkStyle: summary.watermarkStyle,
        watermarkOpacity: summary.watermarkOpacity,
        createdAt: summary.createdAt,
        updatedAt: summary.updatedAt,
        submittedAt: summary.submittedAt,
        photos
      },
      notFound: false,
      networkError: false
    };
  } catch (error: any) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
      try {
        handleFirestoreError(error, OperationType.GET, sessionPath);
      } catch {
        // Already logged
      }
    }
    return {
      session: null,
      notFound: false,
      networkError: true,
      errorMessage: 'Tidak dapat terhubung ke database cloud.'
    };
  }
}

export function subscribeToSession(
  rawSessionId: string,
  isClientMode: boolean,
  onUpdate: (session: ProofingSession | null, notFound: boolean) => void,
  onError?: (error: unknown) => void
): () => void {
  const sessionId = sanitizeFirestoreId(rawSessionId);
  const sessionRef = doc(db, 'sessions', sessionId);
  const photosColRef = query(collection(db, 'sessions', sessionId, 'photos'), limit(1000));

  let latestMeta: Record<string, any> | null = null;
  let latestPrivate: Record<string, any> | undefined;
  let latestPhotos: PhotoItem[] = [];
  let hasMeta = false;
  let hasPhotos = false;
  let disposed = false;

  const emit = () => {
    if (disposed || !hasMeta) return;
    if (!latestMeta) {
      onUpdate(null, true);
      return;
    }
    const summary = docToSummary(sessionId, latestMeta, latestPrivate);
    onUpdate(
      {
        id: summary.id,
        title: summary.title,
        clientName: summary.clientName,
        clientEmail: summary.clientEmail,
        clientPhone: summary.clientPhone,
        adminPhone: summary.adminPhone,
        folderId: summary.folderId,
        gasUrl: summary.gasUrl,
        targetQuota: summary.targetQuota,
        maxQuota: summary.maxQuota,
        status: summary.status,
        clientNoteGeneral: String(latestMeta.clientNoteGeneral || ''),
        watermarkEnabled: summary.watermarkEnabled,
        watermarkText: summary.watermarkText,
        watermarkStyle: summary.watermarkStyle,
        watermarkOpacity: summary.watermarkOpacity,
        createdAt: summary.createdAt,
        updatedAt: summary.updatedAt,
        submittedAt: summary.submittedAt,
        photos: hasPhotos ? latestPhotos : []
      },
      false
    );
  };

  if (!isClientMode) {
    getDoc(doc(db, 'sessions', sessionId, 'private', 'config'))
      .then((snap) => {
        if (!disposed && snap.exists()) {
          latestPrivate = snap.data();
          emit();
        }
      })
      .catch(() => {});
  }

  let unsubPhotos: (() => void) | null = null;
  const startPhotosListener = () => {
    if (unsubPhotos || disposed) return;
    unsubPhotos = onSnapshot(
      photosColRef,
      (snap) => {
        const parsed = snap.docs.map((d) => docToPhoto(d.id, d.data()));
        parsed.sort((a, b) => a.order - b.order);
        latestPhotos = parsed.map(({ order: _order, ...rest }) => rest);
        hasPhotos = true;
        emit();
      },
      (error) => {
        if (onError) onError(error);
        try {
          handleFirestoreError(error, OperationType.LIST, `sessions/${sessionId}/photos`);
        } catch {
          // Logged
        }
      }
    );
  };

  const unsubMeta = onSnapshot(
    sessionRef,
    (snap) => {
      hasMeta = true;
      if (!snap.exists()) {
        latestMeta = null;
        emit();
        return;
      }
      latestMeta = snap.data();
      startPhotosListener();
      emit();
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, `sessions/${sessionId}`);
      } catch {
        // Logged
      }
    }
  );

  return () => {
    disposed = true;
    unsubMeta();
    if (unsubPhotos) unsubPhotos();
  };
}

export async function upsertFullSessionInFirestore(
  session: ProofingSession,
  ownerId: string,
  options?: { replacePhotos?: boolean }
): Promise<{ session: ProofingSession; skippedInlineCount: number }> {
  const sessionId = sanitizeFirestoreId(session.id);
  const cleanOwnerId = sanitizeFirestoreId(ownerId);
  const sessionRef = doc(db, 'sessions', sessionId);
  const privateRef = doc(db, 'sessions', sessionId, 'private', 'config');

  const safePhotos = Array.isArray(session.photos) ? session.photos : [];
  const counts = computeCounts(safePhotos);

  const sessionPath = `sessions/${sessionId}`;
  try {
    const existingSnap = await getDoc(sessionRef);
    const exists = existingSnap.exists();

    const metaPayload: Record<string, any> = {
      title: clampString(session.title || 'Galeri Kurasi', 160) || 'Galeri Kurasi',
      clientName: clampString(session.clientName || 'Klien', 120) || 'Klien',
      adminPhone: clampString(session.adminPhone || DEFAULT_ADMIN_WHATSAPP, 32),
      targetQuota: Math.max(0, Math.min(100000, Math.floor(Number(session.targetQuota) || 20))),
      maxQuota:
        session.maxQuota !== undefined && session.maxQuota !== null && Number.isFinite(Number(session.maxQuota))
          ? Math.max(0, Math.min(100000, Math.floor(Number(session.maxQuota))))
          : null,
      status: session.status === 'submitted' || session.status === 'locked' ? session.status : 'active',
      clientNoteGeneral: clampString(session.clientNoteGeneral || '', 2000),
      watermarkEnabled: Boolean(session.watermarkEnabled),
      watermarkText: clampString(session.watermarkText || 'noetic.visual', 80),
      watermarkStyle: normalizeWmStyle(session.watermarkStyle),
      watermarkOpacity: Math.max(5, Math.min(100, Math.round(Number(session.watermarkOpacity ?? 35)))),
      totalPhotos: counts.totalPhotos,
      selectedCount: counts.selectedCount,
      favoriteCount: counts.favoriteCount,
      notesCount: counts.notesCount,
      ownerId: exists ? String(existingSnap.data().ownerId || cleanOwnerId) : cleanOwnerId,
      createdAt: exists ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
      submittedAt:
        session.status === 'submitted'
          ? safeTimestampFromIso(session.submittedAt)
          : null
    };

    const existingPrivateSnap = exists ? await getDoc(privateRef) : null;
    const privateExists = Boolean(existingPrivateSnap?.exists());

    const privatePayload: Record<string, any> = {
      ownerId: exists ? String(existingSnap.data().ownerId || cleanOwnerId) : cleanOwnerId,
      clientEmail: clampString(session.clientEmail || '', 200),
      clientPhone: clampString(session.clientPhone || '', 32),
      folderId: clampString(session.folderId || '', 200),
      gasUrl: clampString(session.gasUrl || '', 1000),
      createdAt: privateExists ? existingPrivateSnap!.data()!.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const firstBatch = writeBatch(db);
    if (exists) {
      firstBatch.update(sessionRef, metaPayload);
    } else {
      firstBatch.set(sessionRef, metaPayload);
    }

    if (privateExists) {
      firstBatch.update(privateRef, privatePayload);
    } else {
      firstBatch.set(privateRef, privatePayload);
    }

    let skippedInlineCount = 0;
    const normalizedPhotos: PhotoItem[] = [];
    const seenIds = new Set<string>();

    const firstChunk = safePhotos.slice(0, MAX_BATCH_OPS - 2);
    firstChunk.forEach((photo, idx) => {
      let pid = sanitizeFirestoreId(photo.id || `photo_${idx + 1}`);
      if (seenIds.has(pid)) pid = `${pid}_${idx}`;
      seenIds.add(pid);

      const { payload, skippedInline } = buildPhotoPayload(photo, idx);
      if (skippedInline) skippedInlineCount += 1;
      firstBatch.set(doc(db, 'sessions', sessionId, 'photos', pid), payload);
      normalizedPhotos.push({ ...photo, id: pid });
    });

    await firstBatch.commit();

    // Remaining photo chunks if session has > 398 photos
    for (let i = firstChunk.length; i < safePhotos.length; i += MAX_BATCH_OPS) {
      const chunk = safePhotos.slice(i, i + MAX_BATCH_OPS);
      const batch = writeBatch(db);
      chunk.forEach((photo, offset) => {
        const idx = i + offset;
        let pid = sanitizeFirestoreId(photo.id || `photo_${idx + 1}`);
        if (seenIds.has(pid)) pid = `${pid}_${idx}`;
        seenIds.add(pid);

        const { payload, skippedInline } = buildPhotoPayload(photo, idx);
        if (skippedInline) skippedInlineCount += 1;
        batch.set(doc(db, 'sessions', sessionId, 'photos', pid), payload);
        normalizedPhotos.push({ ...photo, id: pid });
      });
      await batch.commit();
    }

    // If replacing photos, delete removed docs no longer in the list
    if (options?.replacePhotos && exists) {
      const existingPhotosSnap = await getDocs(query(collection(db, 'sessions', sessionId, 'photos'), limit(1000)));
      const toDelete = existingPhotosSnap.docs.filter((d) => !seenIds.has(d.id));
      for (let i = 0; i < toDelete.length; i += MAX_BATCH_OPS) {
        const batch = writeBatch(db);
        toDelete.slice(i, i + MAX_BATCH_OPS).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    return {
      session: {
        ...session,
        id: sessionId,
        photos: normalizedPhotos,
        updatedAt: new Date().toISOString()
      },
      skippedInlineCount
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}

export async function updateSessionMetadataInFirestore(
  sessionIdRaw: string,
  currentSession: ProofingSession,
  patch: Partial<ProofingSession>,
  ownerId: string
): Promise<ProofingSession> {
  const merged: ProofingSession = {
    ...currentSession,
    ...patch,
    id: sanitizeFirestoreId(sessionIdRaw),
    updatedAt: new Date().toISOString()
  };

  const sessionId = merged.id;
  const sessionRef = doc(db, 'sessions', sessionId);
  const privateRef = doc(db, 'sessions', sessionId, 'private', 'config');

  try {
    const existingSnap = await getDoc(sessionRef);
    if (!existingSnap.exists()) {
      const res = await upsertFullSessionInFirestore(merged, ownerId);
      return res.session;
    }

    const counts = computeCounts(merged.photos || []);
    const batch = writeBatch(db);

    batch.update(sessionRef, {
      title: clampString(merged.title || 'Galeri Kurasi', 160) || 'Galeri Kurasi',
      clientName: clampString(merged.clientName || 'Klien', 120) || 'Klien',
      adminPhone: clampString(merged.adminPhone || DEFAULT_ADMIN_WHATSAPP, 32),
      targetQuota: Math.max(0, Math.min(100000, Math.floor(Number(merged.targetQuota) || 20))),
      maxQuota:
        merged.maxQuota !== undefined && merged.maxQuota !== null && Number.isFinite(Number(merged.maxQuota))
          ? Math.max(0, Math.min(100000, Math.floor(Number(merged.maxQuota))))
          : null,
      status: merged.status === 'submitted' || merged.status === 'locked' ? merged.status : 'active',
      clientNoteGeneral: clampString(merged.clientNoteGeneral || '', 2000),
      watermarkEnabled: Boolean(merged.watermarkEnabled),
      watermarkText: clampString(merged.watermarkText || 'noetic.visual', 80),
      watermarkStyle: normalizeWmStyle(merged.watermarkStyle),
      watermarkOpacity: Math.max(5, Math.min(100, Math.round(Number(merged.watermarkOpacity ?? 35)))),
      totalPhotos: counts.totalPhotos,
      selectedCount: counts.selectedCount,
      favoriteCount: counts.favoriteCount,
      notesCount: counts.notesCount,
      updatedAt: serverTimestamp()
    });

    const privateSnap = await getDoc(privateRef);
    const privatePayload = {
      ownerId: String(existingSnap.data().ownerId || sanitizeFirestoreId(ownerId)),
      clientEmail: clampString(merged.clientEmail || '', 200),
      clientPhone: clampString(merged.clientPhone || '', 32),
      folderId: clampString(merged.folderId || '', 200),
      gasUrl: clampString(merged.gasUrl || '', 1000),
      createdAt: privateSnap.exists() ? privateSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    if (privateSnap.exists()) {
      batch.update(privateRef, privatePayload);
    } else {
      batch.set(privateRef, privatePayload);
    }

    await batch.commit();
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sessions/${sessionId}`);
  }
}

export async function updatePhotoSelectionInFirestore(
  rawSessionId: string,
  rawPhotoId: string,
  patch: { selected?: boolean; favorite?: boolean; clientNote?: string },
  nextCounts?: { selectedCount: number; favoriteCount: number; notesCount: number }
): Promise<void> {
  const sessionId = sanitizeFirestoreId(rawSessionId);
  const photoId = sanitizeFirestoreId(rawPhotoId);
  const photoRef = doc(db, 'sessions', sessionId, 'photos', photoId);
  const sessionRef = doc(db, 'sessions', sessionId);

  try {
    const batch = writeBatch(db);
    const photoUpdate: Record<string, any> = {
      updatedAt: serverTimestamp()
    };
    if (patch.selected !== undefined) {
      photoUpdate.selected = Boolean(patch.selected);
      photoUpdate.selectedAt = patch.selected ? serverTimestamp() : null;
    }
    if (patch.favorite !== undefined) {
      photoUpdate.favorite = Boolean(patch.favorite);
    }
    if (patch.clientNote !== undefined) {
      photoUpdate.clientNote = clampString(patch.clientNote, 1000);
    }

    batch.update(photoRef, photoUpdate);

    if (nextCounts) {
      batch.update(sessionRef, {
        selectedCount: Math.max(0, Math.min(100000, nextCounts.selectedCount)),
        favoriteCount: Math.max(0, Math.min(100000, nextCounts.favoriteCount)),
        notesCount: Math.max(0, Math.min(100000, nextCounts.notesCount)),
        updatedAt: serverTimestamp()
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sessions/${sessionId}/photos/${photoId}`);
  }
}

export async function submitClientSelectionBatchInFirestore(
  rawSessionId: string,
  clientNoteGeneral: string,
  photos: PhotoItem[]
): Promise<{ selectedCount: number; notesCount: number; submittedAt: string }> {
  const sessionId = sanitizeFirestoreId(rawSessionId);
  const sessionRef = doc(db, 'sessions', sessionId);
  const counts = computeCounts(photos);

  try {
    // Commit photo updates in safe chunks of 395 ops (reserving room for parent session update)
    const firstChunk = photos.slice(0, MAX_BATCH_OPS - 5);
    const firstBatch = writeBatch(db);

    firstChunk.forEach((p) => {
      const pid = sanitizeFirestoreId(p.id);
      firstBatch.update(doc(db, 'sessions', sessionId, 'photos', pid), {
        selected: Boolean(p.selected),
        favorite: Boolean(p.favorite),
        clientNote: clampString(p.clientNote || '', 1000),
        selectedAt: p.selected ? safeTimestampFromIso(p.selectedAt) : null,
        updatedAt: serverTimestamp()
      });
    });

    firstBatch.update(sessionRef, {
      status: 'submitted',
      clientNoteGeneral: clampString(clientNoteGeneral || '', 2000),
      submittedAt: serverTimestamp(),
      selectedCount: counts.selectedCount,
      favoriteCount: counts.favoriteCount,
      notesCount: counts.notesCount,
      updatedAt: serverTimestamp()
    });

    await firstBatch.commit();

    for (let i = firstChunk.length; i < photos.length; i += MAX_BATCH_OPS) {
      const batch = writeBatch(db);
      photos.slice(i, i + MAX_BATCH_OPS).forEach((p) => {
        const pid = sanitizeFirestoreId(p.id);
        batch.update(doc(db, 'sessions', sessionId, 'photos', pid), {
          selected: Boolean(p.selected),
          favorite: Boolean(p.favorite),
          clientNote: clampString(p.clientNote || '', 1000),
          selectedAt: p.selected ? safeTimestampFromIso(p.selectedAt) : null,
          updatedAt: serverTimestamp()
        });
      });
      await batch.commit();
    }

    return {
      selectedCount: counts.selectedCount,
      notesCount: counts.notesCount,
      submittedAt: new Date().toISOString()
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sessions/${sessionId}`);
  }
}

export async function bulkUpdatePhotosInFirestore(
  rawSessionId: string,
  photos: PhotoItem[],
  action: 'select-all' | 'clear-all'
): Promise<ProofingSession['photos']> {
  const sessionId = sanitizeFirestoreId(rawSessionId);
  const nextSelected = action === 'select-all';
  const nowIso = new Date().toISOString();

  const updatedPhotos = photos.map((p) => ({
    ...p,
    selected: nextSelected,
    selectedAt: nextSelected ? (p.selectedAt || nowIso) : undefined,
    updatedAt: nowIso
  }));

  const counts = computeCounts(updatedPhotos);

  try {
    const firstChunk = updatedPhotos.slice(0, MAX_BATCH_OPS - 5);
    const firstBatch = writeBatch(db);
    firstChunk.forEach((p) => {
      const pid = sanitizeFirestoreId(p.id);
      firstBatch.update(doc(db, 'sessions', sessionId, 'photos', pid), {
        selected: nextSelected,
        selectedAt: nextSelected ? serverTimestamp() : null,
        updatedAt: serverTimestamp()
      });
    });

    firstBatch.update(doc(db, 'sessions', sessionId), {
      selectedCount: counts.selectedCount,
      favoriteCount: counts.favoriteCount,
      notesCount: counts.notesCount,
      updatedAt: serverTimestamp()
    });

    await firstBatch.commit();

    for (let i = firstChunk.length; i < updatedPhotos.length; i += MAX_BATCH_OPS) {
      const batch = writeBatch(db);
      updatedPhotos.slice(i, i + MAX_BATCH_OPS).forEach((p) => {
        const pid = sanitizeFirestoreId(p.id);
        batch.update(doc(db, 'sessions', sessionId, 'photos', pid), {
          selected: nextSelected,
          selectedAt: nextSelected ? serverTimestamp() : null,
          updatedAt: serverTimestamp()
        });
      });
      await batch.commit();
    }

    return updatedPhotos;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sessions/${sessionId}`);
  }
}

export async function deleteSessionInFirestore(rawSessionId: string): Promise<void> {
  const sessionId = sanitizeFirestoreId(rawSessionId);
  try {
    const photosSnap = await getDocs(query(collection(db, 'sessions', sessionId, 'photos'), limit(1000)));
    for (let i = 0; i < photosSnap.docs.length; i += MAX_BATCH_OPS) {
      const batch = writeBatch(db);
      photosSnap.docs.slice(i, i + MAX_BATCH_OPS).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }

    const finalBatch = writeBatch(db);
    finalBatch.delete(doc(db, 'sessions', sessionId, 'private', 'config'));
    finalBatch.delete(doc(db, 'sessions', sessionId));
    await finalBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sessions/${sessionId}`);
  }
}

export async function migrateMissingSessionsToFirestore(
  localSessions: ProofingSession[],
  ownerId: string
): Promise<number> {
  if (!localSessions.length) return 0;
  try {
    const existing = await listSessionsForAdmin();
    const existingIds = new Set(existing.map((s) => s.id));
    let migrated = 0;

    for (const sess of localSessions) {
      const sid = sanitizeFirestoreId(sess.id);
      if (existingIds.has(sid)) continue;
      await upsertFullSessionInFirestore({ ...sess, id: sid }, ownerId);
      migrated += 1;
    }

    return migrated;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'sessions');
  }
}
