/**
 * Persistent Client-Side Storage for noetic.visual
 * Dual-layer IndexedDB + LocalStorage with strict per-session partitioning.
 */

import { ProofingSession, SessionSummary } from '../types';

const STORAGE_KEY_SESSIONS = 'noetic_visual_proofing_sessions_v2';
const STORAGE_KEY_ACTIVE_ID = 'noetic_visual_active_session_id';
const STORAGE_KEY_DELETED_IDS = 'noetic_visual_deleted_session_ids';
const STORAGE_KEY_LAST_BACKUP = 'noetic_visual_last_backup_time';
const DB_NAME = 'NoeticStudioStorageDB';
const DB_STORE = 'sessions';

function getTime(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

// Prefer strictly newer updatedAt; only compare photo count when timestamps tie or are missing.
function isNewerSession(curr: ProofingSession, candidate: ProofingSession): boolean {
  const currTime = getTime(curr.updatedAt);
  const candTime = getTime(candidate.updatedAt);
  if (candTime > currTime) return true;
  if (candTime < currTime) return false;
  return (candidate.photos?.length || 0) >= (curr.photos?.length || 0);
}

// Open or initialize IndexedDB
function openDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return resolve(null);
    }
    try {
      const request = indexedDB.open(DB_NAME, 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getDeletedSessionIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DELETED_IDS);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function markSessionDeleted(sessionId: string): void {
  try {
    const deleted = getDeletedSessionIds();
    deleted.add(sessionId);
    localStorage.setItem(STORAGE_KEY_DELETED_IDS, JSON.stringify(Array.from(deleted)));
    localStorage.removeItem(`noetic_session_part_${sessionId}`);

    openDB().then(db => {
      if (!db) return;
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(sessionId);
      } catch {}
    });
  } catch (err) {
    console.warn('Failed to mark session as deleted:', err);
  }
}

function unmarkSessionDeleted(sessionId: string): void {
  try {
    const deleted = getDeletedSessionIds();
    if (deleted.delete(sessionId)) {
      localStorage.setItem(STORAGE_KEY_DELETED_IDS, JSON.stringify(Array.from(deleted)));
    }
  } catch {}
}

function sanitizeSessionForLocalStorage(session: ProofingSession): ProofingSession {
  const photos = (session.photos || []).map(p => {
    const isHugeBase64Full = typeof p.fullUrl === 'string' && p.fullUrl.startsWith('data:') && p.fullUrl.length > 40000;
    const isHugeBase64Thumb = typeof p.thumbnailUrl === 'string' && p.thumbnailUrl.startsWith('data:') && p.thumbnailUrl.length > 40000;
    if (!isHugeBase64Full && !isHugeBase64Thumb) return p;
    return {
      ...p,
      thumbnailUrl: isHugeBase64Thumb ? '' : p.thumbnailUrl,
      fullUrl: isHugeBase64Full ? (isHugeBase64Thumb ? '' : p.thumbnailUrl) : p.fullUrl
    };
  });
  return { ...session, photos };
}

function sanitizeSessionsForLocalStorage(sessions: ProofingSession[]): ProofingSession[] {
  return sessions.map(sanitizeSessionForLocalStorage);
}

/**
 * Isolated lookup for a single session ID (used in client mode so no other session can bleed in)
 */
export async function getStoredSessionByIdAsync(sessionId: string): Promise<ProofingSession | null> {
  if (!sessionId) return null;

  let localMatch: ProofingSession | null = null;
  try {
    const partRaw = localStorage.getItem(`noetic_session_part_${sessionId}`);
    if (partRaw) {
      const parsed = JSON.parse(partRaw);
      if (parsed && parsed.id === sessionId) {
        localMatch = parsed;
      }
    }
  } catch {}

  const db = await openDB();
  if (!db) return localMatch;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(sessionId);
      req.onsuccess = () => {
        const idbMatch: ProofingSession | undefined = req.result;
        if (idbMatch && idbMatch.id === sessionId) {
          if (!localMatch || isNewerSession(localMatch, idbMatch)) {
            resolve(idbMatch);
            return;
          }
        }
        resolve(localMatch);
      };
      req.onerror = () => resolve(localMatch);
    } catch {
      resolve(localMatch);
    }
  });
}

/**
 * Isolated cache write for client mode (does not touch admin's active ID or session bundle)
 */
export function cacheClientSession(session: ProofingSession): void {
  if (!session || !session.id) return;

  openDB().then(db => {
    if (!db) return;
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(session);
    } catch {}
  });

  try {
    const sanitized = sanitizeSessionForLocalStorage(session);
    localStorage.setItem(`noetic_session_part_${session.id}`, JSON.stringify(sanitized));
  } catch {}
}

/**
 * Get all sessions saved locally in browser localStorage (synchronous)
 */
export function getStoredSessions(): ProofingSession[] {
  try {
    const deleted = getDeletedSessionIds();
    const map = new Map<string, ProofingSession>();

    const raw = localStorage.getItem(STORAGE_KEY_SESSIONS);
    if (raw && raw.trim()) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((item: ProofingSession) => {
          if (item && item.id && !deleted.has(item.id)) {
            map.set(item.id, item);
          }
        });
      }
    }

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('noetic_session_part_')) {
        try {
          const item = JSON.parse(localStorage.getItem(key) || '');
          if (item && item.id && !deleted.has(item.id)) {
            const existing = map.get(item.id);
            if (!existing || isNewerSession(existing, item)) {
              map.set(item.id, item);
            }
          }
        } catch {}
      }
    }

    return Array.from(map.values());
  } catch (err) {
    console.warn('Failed to read stored sessions from localStorage:', err);
    return [];
  }
}

/**
 * Asynchronously retrieve all sessions from IndexedDB + localStorage combined
 */
export async function getStoredSessionsAsync(): Promise<ProofingSession[]> {
  const local = getStoredSessions();
  const db = await openDB();
  if (!db) return local;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const store = tx.objectStore(DB_STORE);
      const request = store.getAll();
      const deleted = getDeletedSessionIds();

      request.onsuccess = () => {
        const idbSessions: ProofingSession[] = request.result || [];
        const mergedMap = new Map<string, ProofingSession>();

        local.forEach(s => {
          if (s && s.id && !deleted.has(s.id)) {
            mergedMap.set(s.id, s);
          }
        });

        idbSessions.forEach(s => {
          if (!s || !s.id || deleted.has(s.id)) return;
          const curr = mergedMap.get(s.id);
          if (!curr || isNewerSession(curr, s)) {
            mergedMap.set(s.id, s);
          }
        });

        resolve(Array.from(mergedMap.values()));
      };
      request.onerror = () => resolve(local);
    } catch {
      resolve(local);
    }
  });
}

/**
 * Save all sessions to browser local storage and IndexedDB
 */
export function setStoredSessions(sessions: ProofingSession[]): void {
  try {
    if (!Array.isArray(sessions)) return;
    const deleted = getDeletedSessionIds();
    const clean = sessions.filter(s => s && s.id && !deleted.has(s.id));

    openDB().then(db => {
      if (!db) return;
      try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        const store = tx.objectStore(DB_STORE);
        clean.forEach(s => store.put(s));
      } catch (e) {
        console.warn('Error writing to IndexedDB:', e);
      }
    });

    try {
      const sanitized = sanitizeSessionsForLocalStorage(clean);
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sanitized));
      localStorage.setItem(STORAGE_KEY_LAST_BACKUP, new Date().toISOString());
    } catch {
      console.warn('Session bundle exceeded localStorage quota; relying on IndexedDB.');
    }
  } catch (err) {
    console.warn('Failed to save sessions:', err);
  }
}

/**
 * Upsert a single session into persistent storage (both LocalStorage partition and IndexedDB)
 */
export function upsertStoredSession(session: ProofingSession, allowRevive = false): void {
  if (!session || !session.id) return;
  if (allowRevive) {
    unmarkSessionDeleted(session.id);
  } else {
    const deleted = getDeletedSessionIds();
    if (deleted.has(session.id)) return;
  }

  openDB().then(db => {
    if (!db) return;
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(session);
    } catch (e) {
      console.warn('Error writing single session to IndexedDB:', e);
    }
  });

  // Update individual partition key first (fast, isolated)
  try {
    const sanitized = sanitizeSessionForLocalStorage(session);
    localStorage.setItem(`noetic_session_part_${session.id}`, JSON.stringify(sanitized));
  } catch {}

  const current = getStoredSessions();
  const index = current.findIndex(s => s.id === session.id);

  if (index >= 0) {
    current[index] = { ...current[index], ...session };
  } else {
    current.unshift(session);
  }

  try {
    const sanitizedAll = sanitizeSessionsForLocalStorage(current);
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sanitizedAll));
    localStorage.setItem(STORAGE_KEY_LAST_BACKUP, new Date().toISOString());
  } catch {}
}

/**
 * Remove a session from persistent storage
 */
export function removeStoredSession(sessionId: string): void {
  markSessionDeleted(sessionId);
  const current = getStoredSessions();
  const filtered = current.filter(s => s.id !== sessionId);
  setStoredSessions(filtered);
}

export function getActiveSessionId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
  } catch {
    return null;
  }
}

export function setActiveSessionId(id: string): void {
  try {
    if (id) {
      localStorage.setItem(STORAGE_KEY_ACTIVE_ID, id);
    }
  } catch {}
}

export function convertToSummaries(sessions: ProofingSession[]): SessionSummary[] {
  return sessions.map(s => {
    const photos = Array.isArray(s.photos) ? s.photos : [];
    const selectedCount = photos.filter(p => p.selected).length;
    const favoriteCount = photos.filter(p => p.favorite).length;
    const notesCount = photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;

    return {
      id: s.id,
      title: s.title,
      clientName: s.clientName,
      clientEmail: s.clientEmail,
      clientPhone: s.clientPhone,
      adminPhone: s.adminPhone || '089504693849',
      folderId: s.folderId,
      gasUrl: s.gasUrl,
      targetQuota: s.targetQuota,
      maxQuota: s.maxQuota,
      status: s.status,
      watermarkEnabled: Boolean(s.watermarkEnabled),
      watermarkText: s.watermarkText || 'noetic.visual',
      watermarkStyle: s.watermarkStyle || 'diagonal-tiled',
      watermarkOpacity: s.watermarkOpacity ?? 35,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      submittedAt: s.submittedAt,
      totalPhotos: photos.length,
      selectedCount,
      favoriteCount,
      notesCount
    };
  });
}
