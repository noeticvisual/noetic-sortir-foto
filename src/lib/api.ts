import { PhotoItem, ProofingSession, SessionSummary } from '../types';

export interface FetchSessionResult {
  session: ProofingSession | null;
  notFound: boolean;
  networkError: boolean;
  errorMessage?: string;
}

async function parseJsonSafe(res: Response): Promise<any> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Respon server tidak valid (${res.status})`);
  }
}

export interface FetchSessionsListResult {
  sessions: SessionSummary[];
  ok: boolean;
  errorMessage?: string;
}

export async function fetchSessionsDetailed(): Promise<FetchSessionsListResult> {
  try {
    const res = await fetch('/api/sessions', {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    });
    if (!res.ok) {
      return {
        sessions: [],
        ok: false,
        errorMessage: `Server merespons status ${res.status}.`
      };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        sessions: [],
        ok: false,
        errorMessage: 'Respon server bukan JSON yang valid. Pastikan server API aktif.'
      };
    }
    const data = await parseJsonSafe(res);
    return {
      sessions: Array.isArray(data.sessions) ? data.sessions : [],
      ok: Boolean(data.success !== false)
    };
  } catch (err: any) {
    console.error('Failed to fetch sessions:', err);
    return {
      sessions: [],
      ok: false,
      errorMessage: err?.message || 'Tidak dapat terhubung ke server studio.'
    };
  }
}

export async function fetchSessions(): Promise<SessionSummary[]> {
  const result = await fetchSessionsDetailed();
  return result.sessions;
}

export async function syncSessionsBackup(sessions: ProofingSession[]): Promise<boolean> {
  try {
    const res = await fetch('/api/sessions/sync-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessions })
    });
    if (!res.ok) return false;
    const data = await parseJsonSafe(res);
    return Boolean(data.success);
  } catch (err) {
    console.error('Failed to sync sessions backup:', err);
    return false;
  }
}

export async function fetchSessionDetailed(id: string, isClientMode = false): Promise<FetchSessionResult> {
  const encodedId = encodeURIComponent(id);
  const url = isClientMode
    ? `/api/sessions/${encodedId}?mode=client`
    : `/api/sessions/${encodedId}`;

  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    });

    if (res.status === 404) {
      return {
        session: null,
        notFound: true,
        networkError: false,
        errorMessage: 'Sesi galeri tidak ditemukan di server.'
      };
    }

    if (!res.ok) {
      return {
        session: null,
        notFound: false,
        networkError: true,
        errorMessage: `Server mengalami gangguan sementara (${res.status}).`
      };
    }

    const data = await parseJsonSafe(res);
    if (data.success && data.session) {
      return { session: data.session, notFound: false, networkError: false };
    }

    return {
      session: null,
      notFound: Boolean(data.notFound),
      networkError: !data.notFound,
      errorMessage: data.message || 'Gagal memuat data sesi.'
    };
  } catch (err: any) {
    console.error(`Failed to fetch session ${id}:`, err);
    return {
      session: null,
      notFound: false,
      networkError: true,
      errorMessage: err?.message || 'Tidak dapat terhubung ke server.'
    };
  }
}

export async function fetchSession(id: string, isClientMode = false): Promise<ProofingSession | null> {
  const result = await fetchSessionDetailed(id, isClientMode);
  return result.session;
}

export async function saveSessionConfig(session: Partial<ProofingSession>): Promise<ProofingSession> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(session)
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal menyimpan sesi');
  }
  return data.session;
}

export async function updateSessionPhotos(sessionId: string, photos: PhotoItem[], append = false): Promise<ProofingSession> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/photos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ photos, append })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal memperbarui foto');
  }
  return data.session;
}

export async function uploadPhotoFiles(
  sessionId: string,
  files: { name: string; data: string; size?: string }[],
  append = true
): Promise<ProofingSession> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files, append })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal mengunggah foto');
  }
  return data.session;
}

export async function importPhotoLinks(
  sessionId: string,
  links: string[],
  append = true
): Promise<ProofingSession> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/import-links`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ links, append })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal mengimpor link foto');
  }
  return data.session;
}

export async function updateSelection(
  sessionId: string,
  photoId: string,
  update: { selected?: boolean; favorite?: boolean; clientNote?: string; adminTag?: string; photoName?: string }
): Promise<{ photo: PhotoItem; stats: any; updatedAt?: string }> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/selection`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ photoId, ...update })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal memperbarui seleksi');
  }
  return { photo: data.photo, stats: data.stats, updatedAt: data.updatedAt };
}

export async function bulkSelect(
  sessionId: string,
  action: 'select-all' | 'clear-all' | 'select-ids',
  photoIds?: string[]
): Promise<ProofingSession> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/bulk-select`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, photoIds })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal melakukan bulk update');
  }
  return data.session;
}

export interface SubmitSelectionPayload {
  clientNoteGeneral?: string;
  selectedPhotoIds?: string[];
  favoritePhotoIds?: string[];
  notes?: { photoId: string; clientNote: string }[];
}

export async function submitClientSelection(
  sessionId: string,
  payload: string | SubmitSelectionPayload
): Promise<{
  message: string;
  selectedCount: number;
  notesCount?: number;
  submittedAt?: string;
  updatedAt?: string;
  session?: ProofingSession;
}> {
  const body: SubmitSelectionPayload =
    typeof payload === 'string' ? { clientNoteGeneral: payload } : payload;

  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal mengirim seleksi');
  }
  return data;
}

export async function deleteSession(sessionId: string): Promise<boolean> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE'
  });
  const data = await parseJsonSafe(res);
  return Boolean(res.ok && data.success);
}

export async function fetchPhotosFromGAS(gasUrl: string, folderId?: string): Promise<{ folderName?: string; files: any[] }> {
  const res = await fetch('/api/proxy-gas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gasUrl, folderId })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal mengambil foto dari Google Apps Script');
  }
  return data.data;
}

export async function syncSelectionToGAS(sessionId: string, gasUrl?: string, folderId?: string): Promise<any> {
  const res = await fetch('/api/sync-to-gas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, gasUrl, folderId })
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Gagal menyinkronkan ke Google Apps Script');
  }
  return data;
}

export async function checkSyncStatus(sessionId: string): Promise<{
  updatedAt?: string;
  submittedAt?: string;
  status?: string;
  totalPhotos?: number;
  selectedCount?: number;
  favoriteCount?: number;
  notesCount?: number;
} | null> {
  try {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/sync-status`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    });
    if (!res.ok) return null;
    const data = await parseJsonSafe(res);
    return data.success ? data : null;
  } catch {
    return null;
  }
}
