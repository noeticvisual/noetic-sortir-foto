import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// Data storage file path
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'sessions.json');
const BACKUP_FILE = path.join(DATA_DIR, 'sessions_backup.json');
const ROOT_BACKUP_FILE = path.join(__dirname, 'sessions_store_backup.json');
const PERMANENT_BACKUP_FILE = path.join(__dirname, 'sessions_permanent.json');
const DELETED_FILE = path.join(DATA_DIR, 'deleted_sessions.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Ensure data directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Prevent browsers and proxies from caching dynamic session API responses
app.use('/api/sessions', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Serve uploaded photos statically
app.use('/api/uploads', express.static(UPLOADS_DIR));

export interface PhotoItem {
  id: string;
  name: string;
  thumbnailUrl: string;
  fullUrl: string;
  downloadUrl?: string;
  size?: string;
  dimensions?: { width: number; height: number };
  selected: boolean;
  favorite: boolean;
  clientNote: string;
  adminTag?: string;
  selectedAt?: string;
  updatedAt?: string;
}

export interface ProofingSession {
  id: string;
  title: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  adminPhone?: string;
  folderId: string;
  gasUrl: string;
  targetQuota: number;
  maxQuota?: number;
  status: 'active' | 'submitted' | 'locked';
  clientNoteGeneral?: string;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  watermarkStyle?: 'diagonal-tiled' | 'editorial-center' | 'diagonal-single' | 'corner-signature';
  watermarkOpacity?: number;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  photos: PhotoItem[];
}

// Initial demo sessions if data file does not exist
const DEMO_PHOTOS: PhotoItem[] = [
  {
    id: "photo-1",
    name: "WED_0012_Prewedding_Sunset.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=90",
    size: "8.4 MB",
    selected: true,
    favorite: true,
    clientNote: "Suka banget pencahayaannya, tolong crop sedikit lebih rapat ke tengah.",
    selectedAt: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: "photo-2",
    name: "WED_0019_Akad_Cincin.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=2000&q=90",
    size: "7.9 MB",
    selected: true,
    favorite: false,
    clientNote: "Fokus ke cincin & ekspresi senyum.",
    selectedAt: new Date(Date.now() - 3600000 * 3).toISOString()
  },
  {
    id: "photo-3",
    name: "WED_0034_Resepsi_Pelaminan.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=2000&q=90",
    size: "9.1 MB",
    selected: true,
    favorite: true,
    clientNote: "Bagus untuk cover album bagian dalam.",
    selectedAt: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: "photo-4",
    name: "WED_0045_Tatap_Mata.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=2000&q=90",
    size: "8.7 MB",
    selected: false,
    favorite: false,
    clientNote: ""
  },
  {
    id: "photo-5",
    name: "WED_0058_Senyum_Bahagia.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1591604466107-ec97de577aff?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1591604466107-ec97de577aff?auto=format&fit=crop&w=2000&q=90",
    size: "8.2 MB",
    selected: true,
    favorite: false,
    clientNote: "Tolong hilangkan sedikit pantulan flash di dahi.",
    selectedAt: new Date(Date.now() - 3600000 * 1).toISOString()
  },
  {
    id: "photo-6",
    name: "WED_0072_Gaun_Pengantin.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1544078751-58fee2d8a03b?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1544078751-58fee2d8a03b?auto=format&fit=crop&w=2000&q=90",
    size: "10.4 MB",
    selected: false,
    favorite: false,
    clientNote: ""
  },
  {
    id: "photo-7",
    name: "WED_0083_Keluarga_Inti.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=2000&q=90",
    size: "9.8 MB",
    selected: true,
    favorite: false,
    clientNote: "Wajib masuk album utama cetak 20R.",
    selectedAt: new Date().toISOString()
  },
  {
    id: "photo-8",
    name: "WED_0099_Detail_Dekorasi.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=2000&q=90",
    size: "7.1 MB",
    selected: false,
    favorite: false,
    clientNote: ""
  },
  {
    id: "photo-9",
    name: "WED_0114_First_Dance.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1509927083803-4bd519298ac4?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1509927083803-4bd519298ac4?auto=format&fit=crop&w=2000&q=90",
    size: "8.9 MB",
    selected: true,
    favorite: true,
    clientNote: "Tone warna tolong dibuat moody cinematic.",
    selectedAt: new Date().toISOString()
  },
  {
    id: "photo-10",
    name: "WED_0128_Lempar_Bunga.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=2000&q=90",
    size: "8.3 MB",
    selected: false,
    favorite: false,
    clientNote: ""
  },
  {
    id: "photo-11",
    name: "WED_0142_Romantic_Walk.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=2000&q=90",
    size: "9.5 MB",
    selected: true,
    favorite: true,
    clientNote: "Sangat romantis, tolong warna langit dibikin lebih hangat.",
    selectedAt: new Date().toISOString()
  },
  {
    id: "photo-12",
    name: "WED_0155_Tawa_Ceria.jpg",
    thumbnailUrl: "https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=800&q=80",
    fullUrl: "https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=2000&q=90",
    size: "8.0 MB",
    selected: false,
    favorite: false,
    clientNote: ""
  }
];

const CANDIDATE_FILES = [DATA_FILE, BACKUP_FILE, ROOT_BACKUP_FILE, PERMANENT_BACKUP_FILE];

let sessionsCache: ProofingSession[] | null = null;
let deletedIdsCache: Set<string> | null = null;

function sanitizeSegment(input: string, fallback = 'item'): string {
  const cleaned = String(input || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return cleaned || fallback;
}

function safeResolveUploadPath(fileName: string): string | null {
  const baseName = path.basename(fileName);
  const resolved = path.resolve(UPLOADS_DIR, baseName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function writeFileAtomic(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readDeletedIds(): Set<string> {
  if (deletedIdsCache) return deletedIdsCache;
  const set = new Set<string>();
  if (fs.existsSync(DELETED_FILE)) {
    try {
      const raw = fs.readFileSync(DELETED_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(id => {
          if (typeof id === 'string' && id.trim()) set.add(id.trim());
        });
      }
    } catch (err) {
      console.warn('Error reading deleted sessions file:', err);
    }
  }
  deletedIdsCache = set;
  return set;
}

function addDeletedId(sessionId: string): void {
  const deleted = readDeletedIds();
  deleted.add(sessionId);
  try {
    writeFileAtomic(DELETED_FILE, JSON.stringify(Array.from(deleted), null, 2));
  } catch (err) {
    console.warn('Error saving deleted sessions file:', err);
  }
}

function removeDeletedId(sessionId: string): void {
  const deleted = readDeletedIds();
  if (deleted.delete(sessionId)) {
    try {
      writeFileAtomic(DELETED_FILE, JSON.stringify(Array.from(deleted), null, 2));
    } catch (err) {
      console.warn('Error updating deleted sessions file:', err);
    }
  }
}

function getTimestamp(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

// Prefer strictly newer updatedAt; only fall back to photo count when timestamps tie or are missing.
function shouldReplaceSession(existing: ProofingSession, candidate: ProofingSession): boolean {
  const existingTime = getTimestamp(existing.updatedAt);
  const candidateTime = getTimestamp(candidate.updatedAt);
  if (candidateTime > existingTime) return true;
  if (candidateTime < existingTime) return false;
  return (candidate.photos?.length || 0) > (existing.photos?.length || 0);
}

// Merge per-photo selections/favorites/notes using the latest photo timestamp so an older admin tab
// never erases newer choices made by a client (and vice versa).
function mergeSessionPhotos(existingPhotos: PhotoItem[], incomingPhotos: PhotoItem[]): PhotoItem[] {
  if (!Array.isArray(incomingPhotos) || incomingPhotos.length === 0) return existingPhotos;
  if (!Array.isArray(existingPhotos) || existingPhotos.length === 0) return incomingPhotos;

  const existingById = new Map<string, PhotoItem>();
  existingPhotos.forEach(p => {
    if (p && p.id) existingById.set(p.id, p);
  });

  const merged = incomingPhotos.map(inc => {
    const curr = existingById.get(inc.id);
    if (!curr) return inc;
    const currTime = Math.max(getTimestamp(curr.updatedAt), getTimestamp(curr.selectedAt));
    const incTime = Math.max(getTimestamp(inc.updatedAt), getTimestamp(inc.selectedAt));
    if (currTime > incTime) {
      return {
        ...inc,
        selected: curr.selected,
        favorite: curr.favorite,
        clientNote: curr.clientNote,
        selectedAt: curr.selectedAt,
        updatedAt: curr.updatedAt
      };
    }
    return inc;
  });

  // Preserve any photo added on the server that wasn't present in the stale incoming array
  const incomingIds = new Set(incomingPhotos.map(p => p.id));
  existingPhotos.forEach(curr => {
    if (!incomingIds.has(curr.id)) {
      merged.push(curr);
    }
  });

  return merged;
}

function guessImageExt(dataUrl: string, name?: string): string {
  const header = dataUrl.slice(0, 64).toLowerCase();
  if (header.includes('image/png')) return '.png';
  if (header.includes('image/webp')) return '.webp';
  if (header.includes('image/gif')) return '.gif';
  if (name) {
    const ext = path.extname(name).toLowerCase();
    if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) return ext;
  }
  return '.jpg';
}

// Extract inline data:image/* base64 strings into data/uploads/ so sessions.json stays small and fast
function persistInlineDataUrls(sessionId: string, photos: PhotoItem[]): { photos: PhotoItem[]; changed: boolean } {
  if (!Array.isArray(photos)) return { photos: [], changed: false };
  const safeSessionId = sanitizeSegment(sessionId, 'session');
  const now = Date.now();
  let changed = false;

  const processed = photos.map((p, idx) => {
    const item = { ...p };
    const candidates: Array<{ field: 'fullUrl' | 'thumbnailUrl'; value: string }> = [
      { field: 'fullUrl', value: item.fullUrl },
      { field: 'thumbnailUrl', value: item.thumbnailUrl }
    ];

    let savedUrlForThisPhoto: string | null = null;
    for (const entry of candidates) {
      if (typeof entry.value === 'string' && entry.value.startsWith('data:image/') && entry.value.includes(';base64,')) {
        // Reuse the same saved file if thumbnailUrl and fullUrl share identical data
        if (savedUrlForThisPhoto && entry.value === item.fullUrl) {
          item[entry.field] = savedUrlForThisPhoto;
          changed = true;
          continue;
        }
        try {
          const base64Data = entry.value.split(';base64,').pop() || '';
          if (!base64Data) continue;
          const ext = guessImageExt(entry.value, item.name);
          const safeBase = sanitizeSegment((item.name || `foto_${idx + 1}`).replace(/\.[^/.]+$/, ''), `foto_${idx + 1}`);
          const fileName = `${safeSessionId}_${now}_${idx}_${entry.field}_${safeBase}${ext}`;
          const filePath = safeResolveUploadPath(fileName);
          if (!filePath) continue;
          fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
          const publicUrl = `/api/uploads/${fileName}`;
          item[entry.field] = publicUrl;
          if (!savedUrlForThisPhoto) savedUrlForThisPhoto = publicUrl;
          changed = true;
        } catch (err) {
          console.warn('Failed to persist inline image to disk:', err);
        }
      }
    }

    if (item.thumbnailUrl === item.fullUrl && savedUrlForThisPhoto) {
      item.thumbnailUrl = savedUrlForThisPhoto;
      item.fullUrl = savedUrlForThisPhoto;
    }

    return item;
  });

  return { photos: processed, changed };
}

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local')) return true;
  if (/^127\./.test(h)) return true;
  if (/^10\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (isBlockedHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function loadSessionsFromDisk(): ProofingSession[] {
  const deleted = readDeletedIds();
  const candidateSessionsMap = new Map<string, ProofingSession>();

  for (const filePath of CANDIDATE_FILES) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      if (!raw || !raw.trim()) continue;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) continue;
      for (const session of parsed) {
        if (!session || typeof session.id !== 'string' || !session.id.trim()) continue;
        if (deleted.has(session.id)) continue;
        const normalized: ProofingSession = {
          ...session,
          adminPhone: session.adminPhone || '089504693849',
          photos: Array.isArray(session.photos) ? session.photos : []
        };
        const existing = candidateSessionsMap.get(normalized.id);
        if (!existing || shouldReplaceSession(existing, normalized)) {
          candidateSessionsMap.set(normalized.id, normalized);
        }
      }
    } catch (e) {
      console.warn(`Error reading candidate file ${filePath}:`, e);
    }
  }

  if (candidateSessionsMap.size > 0) {
    let anyInlineExtracted = false;
    const merged = Array.from(candidateSessionsMap.values()).map(s => {
      const extracted = persistInlineDataUrls(s.id, s.photos);
      if (extracted.changed) {
        anyInlineExtracted = true;
        return { ...s, photos: extracted.photos };
      }
      return s;
    });
    if (anyInlineExtracted) {
      saveSessions(merged);
    }
    return merged;
  }

  // Only seed the demo session on a truly fresh store where no session was ever saved/deleted
  if (!deleted.has('session-demo-wedding')) {
    const initial: ProofingSession[] = [
      {
        id: 'session-demo-wedding',
        title: 'The Wedding of Dinda & Reza',
        clientName: 'Dinda & Reza',
        clientEmail: 'dinda.reza@gmail.com',
        clientPhone: '081234567890',
        adminPhone: '089504693849',
        folderId: '1A2B3C4D5E6F7G8H9I0J',
        gasUrl: 'https://script.google.com/macros/s/AKfycbz_example_gas_script_url/exec',
        targetQuota: 20,
        maxQuota: 25,
        status: 'active',
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        updatedAt: new Date().toISOString(),
        photos: DEMO_PHOTOS
      }
    ];
    saveSessions(initial);
    return initial;
  }

  return [];
}

function readSessions(): ProofingSession[] {
  if (!sessionsCache || sessionsCache.length === 0) {
    try {
      const loaded = loadSessionsFromDisk();
      if (loaded.length > 0) {
        sessionsCache = loaded;
        return loaded;
      }
      return loaded;
    } catch (err) {
      console.error('Error reading sessions:', err);
      return [];
    }
  }
  return sessionsCache;
}

function saveSessions(sessions: ProofingSession[]) {
  try {
    sessionsCache = sessions;
    const payload = JSON.stringify(sessions, null, 2);
    for (const filePath of CANDIDATE_FILES) {
      try {
        writeFileAtomic(filePath, payload);
      } catch (err) {
        console.warn(`Failed writing to ${filePath}:`, err);
      }
    }
  } catch (err) {
    console.error('Error saving sessions:', err);
  }
}

// REST API Endpoints

// 0. Sync full sessions from admin localStorage/IndexedDB backup (Prevents loss after server restart)
app.post('/api/sessions/sync-all', (req, res) => {
  const { sessions: incomingSessions } = req.body;
  if (!Array.isArray(incomingSessions) || incomingSessions.length === 0) {
    return res.status(400).json({ success: false, message: 'Daftar sesi tidak valid' });
  }

  try {
    const existing = readSessions();
    const deleted = readDeletedIds();
    const sessionMap = new Map<string, ProofingSession>();

    existing.forEach(s => {
      if (!deleted.has(s.id)) sessionMap.set(s.id, s);
    });

    let mutated = false;
    incomingSessions.forEach((inc: ProofingSession) => {
      if (!inc || typeof inc.id !== 'string' || !inc.id.trim()) return;
      if (deleted.has(inc.id)) return;

      const extracted = persistInlineDataUrls(inc.id, Array.isArray(inc.photos) ? inc.photos : []);
      const cleanInc: ProofingSession = {
        ...inc,
        adminPhone: inc.adminPhone || '089504693849',
        photos: extracted.photos
      };

      const current = sessionMap.get(cleanInc.id);
      if (!current) {
        sessionMap.set(cleanInc.id, cleanInc);
        mutated = true;
      } else {
        const currTime = getTimestamp(current.updatedAt);
        const incTime = getTimestamp(cleanInc.updatedAt);
        const mergedPhotos = mergeSessionPhotos(current.photos, cleanInc.photos);
        const mergedSubmitted = current.status === 'submitted' || cleanInc.status === 'submitted';
        const mergedSelectedCount = mergedPhotos.filter(p => p.selected).length;
        const currSelectedCount = current.photos.filter(p => p.selected).length;
        const mergedNotesCount = mergedPhotos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;
        const currNotesCount = current.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;

        if (
          incTime > currTime ||
          mergedPhotos.length !== current.photos.length ||
          mergedSelectedCount !== currSelectedCount ||
          mergedNotesCount !== currNotesCount ||
          (mergedSubmitted && current.status !== 'submitted')
        ) {
          sessionMap.set(cleanInc.id, {
            ...(incTime >= currTime ? { ...current, ...cleanInc } : { ...cleanInc, ...current }),
            adminPhone: current.adminPhone || cleanInc.adminPhone || '089504693849',
            status: mergedSubmitted ? 'submitted' : (incTime >= currTime ? cleanInc.status : current.status),
            submittedAt: current.submittedAt || cleanInc.submittedAt,
            clientNoteGeneral: (incTime >= currTime ? cleanInc.clientNoteGeneral : current.clientNoteGeneral) || current.clientNoteGeneral || cleanInc.clientNoteGeneral,
            updatedAt: new Date(Math.max(currTime, incTime)).toISOString(),
            photos: mergedPhotos
          });
          mutated = true;
        }
      }
    });

    const merged = Array.from(sessionMap.values());
    if (mutated) {
      saveSessions(merged);
    }
    res.json({ success: true, count: merged.length, mutated, message: 'Sesi berhasil dipulihkan & disinkronkan' });
  } catch (err: any) {
    console.error('Error syncing sessions backup:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// 1. Get all sessions list (for Admin)
app.get('/api/sessions', (req, res) => {
  try {
    const sessions = readSessions();
    const summaries = sessions.map(s => {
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
    res.json({ success: true, sessions: summaries });
  } catch (err: any) {
    console.error('Error listing sessions:', err);
    res.status(500).json({ success: false, message: err?.message || 'Gagal membaca data sesi' });
  }
});

// 2. Get single session details (for Admin or Client)
app.get('/api/sessions/:id', (req, res) => {
  const { id } = req.params;
  const sessions = readSessions();
  const session = sessions.find(s => s.id === id);

  if (!session) {
    return res.status(404).json({ success: false, notFound: true, message: 'Session tidak ditemukan' });
  }

  // If request is from client view, we do NOT expose gasUrl or internal folder credentials unless needed
  const isClientMode = req.query.mode === 'client';
  if (isClientMode) {
    const sanitized = {
      ...session,
      gasUrl: '', // Hide Apps Script from client!
      folderId: '' // Hide Google Drive folder ID from client!
    };
    return res.json({ success: true, session: sanitized });
  }

  res.json({ success: true, session });
});

// 3. Create or update session config (Admin only)
app.post('/api/sessions', (req, res) => {
  const {
    id,
    title,
    clientName,
    clientEmail,
    clientPhone,
    adminPhone,
    folderId,
    gasUrl,
    targetQuota,
    maxQuota,
    watermarkEnabled,
    watermarkText,
    watermarkStyle,
    watermarkOpacity,
    photos
  } = req.body;
  const sessions = readSessions();

  let targetId = typeof id === 'string' && id.trim() ? sanitizeSegment(id.trim(), 'session-' + Date.now()) : 'session-' + Date.now();
  removeDeletedId(targetId);

  const existingIndex = sessions.findIndex(s => s.id === targetId);
  const sanitizedPhotos = Array.isArray(photos)
    ? persistInlineDataUrls(targetId, photos).photos
    : undefined;

  if (existingIndex >= 0) {
    // Update existing session
    const existing = sessions[existingIndex];
    const updated: ProofingSession = {
      ...existing,
      title: title ?? existing.title,
      clientName: clientName ?? existing.clientName,
      clientEmail: clientEmail ?? existing.clientEmail,
      clientPhone: clientPhone ?? existing.clientPhone,
      adminPhone: adminPhone ?? existing.adminPhone ?? '089504693849',
      folderId: folderId ?? existing.folderId,
      gasUrl: gasUrl ?? existing.gasUrl,
      targetQuota: targetQuota ? Number(targetQuota) : existing.targetQuota,
      maxQuota: maxQuota !== undefined ? (maxQuota ? Number(maxQuota) : undefined) : existing.maxQuota,
      watermarkEnabled: watermarkEnabled !== undefined ? Boolean(watermarkEnabled) : Boolean(existing.watermarkEnabled),
      watermarkText: watermarkText !== undefined ? (String(watermarkText).trim() || 'noetic.visual') : (existing.watermarkText || 'noetic.visual'),
      watermarkStyle: watermarkStyle ?? existing.watermarkStyle ?? 'diagonal-tiled',
      watermarkOpacity: watermarkOpacity !== undefined ? Number(watermarkOpacity) : (existing.watermarkOpacity ?? 35),
      updatedAt: new Date().toISOString(),
      photos: sanitizedPhotos !== undefined ? sanitizedPhotos : existing.photos
    };
    sessions[existingIndex] = updated;
    saveSessions(sessions);
    return res.json({ success: true, session: updated, message: 'Pengaturan sesi berhasil diperbarui' });
  } else {
    // Create new session
    const now = new Date().toISOString();
    const newSession: ProofingSession = {
      id: targetId,
      title: title || 'Sesi Seleksi Foto Baru',
      clientName: clientName || 'Klien Baru',
      clientEmail: clientEmail || '',
      clientPhone: clientPhone || '',
      adminPhone: adminPhone || '089504693849',
      folderId: folderId || '',
      gasUrl: gasUrl || '',
      targetQuota: Number(targetQuota) || 20,
      maxQuota: maxQuota ? Number(maxQuota) : undefined,
      status: 'active',
      watermarkEnabled: watermarkEnabled !== undefined ? Boolean(watermarkEnabled) : false,
      watermarkText: watermarkText ? String(watermarkText).trim() : 'noetic.visual',
      watermarkStyle: watermarkStyle || 'diagonal-tiled',
      watermarkOpacity: watermarkOpacity !== undefined ? Number(watermarkOpacity) : 35,
      createdAt: now,
      updatedAt: now,
      photos: sanitizedPhotos ?? []
    };
    sessions.unshift(newSession);
    saveSessions(sessions);
    return res.json({ success: true, session: newSession, message: 'Sesi baru berhasil dibuat' });
  }
});

// 4. Update photos in session (Admin load from GAS or upload or manual photos)
app.post('/api/sessions/:id/photos', (req, res) => {
  const { id } = req.params;
  const { photos, append } = req.body;
  const sessions = readSessions();
  let index = sessions.findIndex(s => s.id === id);

  let session: ProofingSession;
  if (index === -1) {
    // Resilient fallback: auto-create session rather than failing with 404
    session = {
      id,
      title: 'Sesi Foto Klien',
      clientName: 'Klien',
      folderId: '',
      gasUrl: '',
      targetQuota: 20,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      photos: []
    };
    sessions.unshift(session);
    index = 0;
  } else {
    session = sessions[index];
  }

  if (append) {
    // Append and deduplicate by ID or name
    const existingIds = new Set(session.photos.map(p => p.id));
    const toAdd = (photos as PhotoItem[]).filter(p => !existingIds.has(p.id));
    session.photos = [...session.photos, ...toAdd];
  } else {
    // If replacing photo list, preserve previous selections/notes if photo ID matches!
    const oldPhotoMap = new Map<string, PhotoItem>();
    session.photos.forEach(p => {
      oldPhotoMap.set(p.id, p);
      if (p.name) oldPhotoMap.set(p.name, p);
    });

    session.photos = (photos as PhotoItem[]).map(p => {
      const match = oldPhotoMap.get(p.id) || oldPhotoMap.get(p.name);
      if (match) {
        return {
          ...p,
          selected: match.selected,
          favorite: match.favorite,
          clientNote: match.clientNote || '',
          adminTag: match.adminTag || p.adminTag,
          selectedAt: match.selectedAt
        };
      }
      return p;
    });
  }

  session.updatedAt = new Date().toISOString();
  sessions[index] = session;
  saveSessions(sessions);

  res.json({ success: true, session, message: `Berhasil memperbarui ${session.photos.length} foto dalam sesi` });
});

// 4b. Direct File Upload Endpoint (Upload from local PC / Phone)
app.post('/api/sessions/:id/upload', (req, res) => {
  const { id } = req.params;
  const { files, append = true } = req.body; // Array of { name: string, data: string, size?: string }

  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ success: false, message: 'Tidak ada file yang diunggah' });
  }

  const sessions = readSessions();
  let session = sessions.find(s => s.id === id);

  if (!session) {
    session = {
      id,
      title: 'Sesi Foto Klien',
      clientName: 'Klien',
      folderId: '',
      gasUrl: '',
      targetQuota: 20,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      photos: []
    };
    sessions.unshift(session);
  }

  const newPhotos: PhotoItem[] = [];
  const now = Date.now();

  const safeSessionId = sanitizeSegment(id, 'session');
  files.forEach((file: { name: string; data: string; size?: string }, idx: number) => {
    try {
      const safeName = file.name ? file.name.replace(/[^a-zA-Z0-9._-]/g, '_') : `foto_${idx + 1}.jpg`;
      const fileName = `${safeSessionId}_${now}_${idx}_${safeName}`;
      const filePath = safeResolveUploadPath(fileName);
      if (!filePath) return;

      const rawData = typeof file.data === 'string' ? file.data.trim() : '';
      if (!rawData) return;

      // If caller passed a direct URL instead of base64 image data, store the URL directly rather than writing corrupted bytes
      if (rawData.startsWith('http://') || rawData.startsWith('https://') || rawData.startsWith('/api/uploads/')) {
        newPhotos.push({
          id: `url-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || safeName,
          thumbnailUrl: rawData,
          fullUrl: rawData,
          size: file.size || '',
          selected: false,
          favorite: false,
          clientNote: ''
        });
        return;
      }

      if (!rawData.startsWith('data:image/') || !rawData.includes(';base64,')) {
        return;
      }

      const base64Data = rawData.split(';base64,').pop() || '';
      if (!base64Data) return;

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length < 64) return;

      fs.writeFileSync(filePath, buffer);
      const publicUrl = `/api/uploads/${fileName}`;

      newPhotos.push({
        id: `upload-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || safeName,
        thumbnailUrl: publicUrl,
        fullUrl: publicUrl,
        size: file.size || '',
        selected: false,
        favorite: false,
        clientNote: ''
      });
    } catch (err) {
      console.error('Error saving uploaded file to disk:', err);
    }
  });

  if (newPhotos.length === 0) {
    return res.status(400).json({ success: false, message: 'Gagal memproses file foto yang diunggah' });
  }

  if (append) {
    session.photos = [...session.photos, ...newPhotos];
  } else {
    session.photos = newPhotos;
  }
  session.updatedAt = new Date().toISOString();
  saveSessions(sessions);

  res.json({
    success: true,
    count: newPhotos.length,
    session,
    message: `Berhasil mengunggah & menyimpan ${newPhotos.length} foto ke disk server!`
  });
});

// 4c. Direct Link Importer (Paste Google Drive Links / Image URLs)
app.post('/api/sessions/:id/import-links', (req, res) => {
  const { id } = req.params;
  const { links, append = true } = req.body;

  if (!links) {
    return res.status(400).json({ success: false, message: 'Link tidak boleh kosong' });
  }

  const sessions = readSessions();
  let session = sessions.find(s => s.id === id);

  if (!session) {
    session = {
      id,
      title: 'Sesi Foto Klien',
      clientName: 'Klien',
      folderId: '',
      gasUrl: '',
      targetQuota: 20,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      photos: []
    };
    sessions.unshift(session);
  }

  let linkList: string[] = [];
  if (Array.isArray(links)) {
    linkList = links;
  } else if (typeof links === 'string') {
    linkList = links.split(/[\n,\s]+/).map(s => s.trim()).filter(Boolean);
  }

  const newPhotos: PhotoItem[] = [];
  const now = Date.now();

  let hasFolderLink = false;
  linkList.forEach((rawLink, idx) => {
    const link = rawLink.trim();
    if (!link) return;

    if (link.includes('drive.google.com/drive/folders/')) {
      hasFolderLink = true;
      return;
    }

    let driveId: string | null = null;
    const match1 = link.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    const match2 = link.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    const match3 = link.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
    const match4 = /^[a-zA-Z0-9_-]{25,50}$/.test(link) ? link : null;

    driveId = (match1 && match1[1]) || (match2 && match2[1]) || (match3 && match3[1]) || match4;

    const photoId = `drive-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
    const photoName = `Foto_${String(session!.photos.length + newPhotos.length + 1).padStart(3, '0')}.jpg`;

    if (driveId) {
      newPhotos.push({
        id: photoId,
        name: photoName,
        thumbnailUrl: `https://drive.google.com/thumbnail?id=${driveId}&sz=w400`,
        fullUrl: `https://lh3.googleusercontent.com/d/${driveId}=w2000`,
        selected: false,
        favorite: false,
        clientNote: ''
      });
    } else if (link.startsWith('http://') || link.startsWith('https://')) {
      newPhotos.push({
        id: photoId,
        name: photoName,
        thumbnailUrl: link,
        fullUrl: link,
        selected: false,
        favorite: false,
        clientNote: ''
      });
    }
  });

  if (newPhotos.length === 0) {
    return res.status(400).json({
      success: false,
      message: hasFolderLink
        ? 'Link yang Anda tempel adalah link FOLDER Google Drive. Gunakan tab "Apps Script" untuk menarik semua foto dalam folder, atau tempel link per-file foto.'
        : 'Tidak ada link foto valid yang dapat diimpor.'
    });
  }

  if (append) {
    session.photos = [...session.photos, ...newPhotos];
  } else {
    session.photos = newPhotos;
  }
  session.updatedAt = new Date().toISOString();
  saveSessions(sessions);

  res.json({
    success: true,
    count: newPhotos.length,
    session,
    message: `Berhasil mengimpor & menyimpan ${newPhotos.length} foto ke sesi!`
  });
});

// 5. Real-time selection update (Client or Admin selects/unselects photo, toggles favorite, or adds note)
app.post('/api/sessions/:id/selection', (req, res) => {
  const { id } = req.params;
  const { photoId, photoName, selected, favorite, clientNote, adminTag } = req.body;
  const sessions = readSessions();
  const session = sessions.find(s => s.id === id);

  if (!session) {
    return res.status(404).json({ success: false, message: 'Sesi tidak ditemukan' });
  }

  let photo = session.photos.find(p => p.id === photoId);
  if (!photo && photoName) {
    photo = session.photos.find(p => p.name === photoName);
  }
  if (!photo) {
    return res.status(404).json({ success: false, message: 'Foto tidak ditemukan' });
  }

  const now = new Date().toISOString();
  if (selected !== undefined) {
    photo.selected = Boolean(selected);
    photo.selectedAt = photo.selected ? now : undefined;
  }
  if (favorite !== undefined) {
    photo.favorite = Boolean(favorite);
  }
  if (clientNote !== undefined) {
    photo.clientNote = String(clientNote);
  }
  if (adminTag !== undefined) {
    photo.adminTag = String(adminTag);
  }
  photo.updatedAt = now;
  session.updatedAt = now;

  saveSessions(sessions);

  const selectedCount = session.photos.filter(p => p.selected).length;
  const notesCount = session.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;

  res.json({
    success: true,
    updatedAt: session.updatedAt,
    photo,
    stats: {
      total: session.photos.length,
      selectedCount,
      notesCount,
      targetQuota: session.targetQuota
    }
  });
});

// 6. Bulk select / clear selection
app.post('/api/sessions/:id/bulk-select', (req, res) => {
  const { id } = req.params;
  const { action, photoIds } = req.body; // 'select-all' | 'clear-all' | 'select-ids'
  const sessions = readSessions();
  const session = sessions.find(s => s.id === id);

  if (!session) {
    return res.status(404).json({ success: false, message: 'Sesi tidak ditemukan' });
  }

  const now = new Date().toISOString();
  if (action === 'clear-all') {
    session.photos.forEach(p => {
      p.selected = false;
      p.selectedAt = undefined;
      p.updatedAt = now;
    });
  } else if (action === 'select-all') {
    session.photos.forEach(p => {
      p.selected = true;
      p.selectedAt = p.selectedAt || now;
      p.updatedAt = now;
    });
  } else if (action === 'select-ids' && Array.isArray(photoIds)) {
    const idSet = new Set(photoIds);
    session.photos.forEach(p => {
      if (idSet.has(p.id)) {
        p.selected = true;
        p.selectedAt = p.selectedAt || now;
        p.updatedAt = now;
      }
    });
  }

  session.updatedAt = now;
  saveSessions(sessions);

  const selectedCount = session.photos.filter(p => p.selected).length;
  res.json({ success: true, session, selectedCount });
});

// 7. Client submits final selection (atomically applies full selection/favorite/note snapshot!)
app.post('/api/sessions/:id/submit', (req, res) => {
  const { id } = req.params;
  const { clientNoteGeneral, selectedPhotoIds, favoritePhotoIds, notes } = req.body;
  const sessions = readSessions();
  const session = sessions.find(s => s.id === id);

  if (!session) {
    return res.status(404).json({ success: false, message: 'Sesi tidak ditemukan' });
  }

  const now = new Date().toISOString();

  // Atomically sync client's authoritative selection state so even if an earlier per-photo request
  // dropped on flaky mobile internet, EVERY chosen photo, favorite, and note is 100% saved!
  if (Array.isArray(selectedPhotoIds)) {
    const selectedSet = new Set(selectedPhotoIds.map(String));
    session.photos.forEach(p => {
      const shouldBeSelected = selectedSet.has(p.id);
      if (p.selected !== shouldBeSelected) {
        p.selected = shouldBeSelected;
        p.selectedAt = shouldBeSelected ? (p.selectedAt || now) : undefined;
        p.updatedAt = now;
      }
    });
  }

  if (Array.isArray(favoritePhotoIds)) {
    const favSet = new Set(favoritePhotoIds.map(String));
    session.photos.forEach(p => {
      const shouldBeFav = favSet.has(p.id);
      if (p.favorite !== shouldBeFav) {
        p.favorite = shouldBeFav;
        p.updatedAt = now;
      }
    });
  }

  if (Array.isArray(notes)) {
    const noteMap = new Map<string, string>();
    notes.forEach((n: any) => {
      if (n && typeof n.photoId === 'string') {
        noteMap.set(n.photoId, String(n.clientNote ?? ''));
      }
    });
    session.photos.forEach(p => {
      if (noteMap.has(p.id)) {
        const nextNote = noteMap.get(p.id)!;
        if ((p.clientNote || '') !== nextNote) {
          p.clientNote = nextNote;
          p.updatedAt = now;
        }
      }
    });
  }

  session.status = 'submitted';
  session.submittedAt = now;
  session.updatedAt = now;
  if (clientNoteGeneral !== undefined) {
    session.clientNoteGeneral = String(clientNoteGeneral);
  }

  saveSessions(sessions);

  const selectedCount = session.photos.filter(p => p.selected).length;
  const notesCount = session.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;

  const sanitizedSession = {
    ...session,
    gasUrl: '',
    folderId: ''
  };

  res.json({
    success: true,
    message: 'Seleksi foto berhasil disimpan & dikirim ke Admin Studio!',
    submittedAt: session.submittedAt,
    updatedAt: session.updatedAt,
    selectedCount,
    notesCount,
    session: sanitizedSession
  });
});

// 8. Delete session (Admin)
app.delete('/api/sessions/:id', (req, res) => {
  const { id } = req.params;
  const sessions = readSessions();
  const filtered = sessions.filter(s => s.id !== id);

  addDeletedId(id);

  if (filtered.length === sessions.length) {
    return res.status(404).json({ success: false, message: 'Sesi tidak ditemukan' });
  }

  saveSessions(filtered);
  res.json({ success: true, message: 'Sesi berhasil dihapus' });
});

// 9. Proxy fetch from Google Apps Script Web App URL to avoid CORS and parse folder files
app.post('/api/proxy-gas', async (req, res) => {
  const { gasUrl, folderId } = req.body;

  if (!gasUrl || !isSafeExternalUrl(gasUrl)) {
    return res.status(400).json({ success: false, message: 'URL Google Apps Script tidak valid' });
  }

  // Detect if user mistakenly pasted a Google Drive link into GAS URL field
  if (gasUrl.includes('drive.google.com/drive/folders/') || gasUrl.includes('drive.google.com')) {
    return res.status(400).json({
      success: false,
      message: 'Link yang Anda masukkan adalah link Google Drive, bukan URL Web App Google Apps Script. Silakan gunakan tab "Tempel Link Google Drive" untuk langsung memasukkan foto.'
    });
  }

  try {
    const urlObj = new URL(gasUrl);
    if (folderId) {
      urlObj.searchParams.set('folderId', folderId);
      urlObj.searchParams.set('action', 'getFiles');
    }

    const response = await fetch(urlObj.toString(), {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    });

    const text = await response.text();

    // Check if Google redirected to HTML login page or error
    if (text.trim().startsWith('<') || text.includes('<!DOCTYPE') || text.includes('<html')) {
      return res.status(400).json({
        success: false,
        message: 'Google Apps Script mengembalikan halaman HTML/Login. Pastikan di script.google.com: Deploy > New deployment > Web app, disetel "Execute as: Me" dan "Who has access: Anyone".'
      });
    }

    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      return res.status(500).json({
        success: false,
        message: 'Respon dari Google Apps Script tidak valid (bukan JSON): ' + text.slice(0, 150)
      });
    }

    res.json({ success: true, data });
  } catch (err: any) {
    console.error('Error fetching from GAS:', err);
    res.status(500).json({
      success: false,
      message: 'Gagal menghubungi Google Apps Script: ' + (err.message || String(err))
    });
  }
});

// 10. High-speed Google Drive Image Caching Proxy
// Greatly speeds up loading, avoids CORS, downscales for thumbnail, and caches in memory
const imageMemoryCache = new Map<string, { buffer: Buffer; contentType: string; timestamp: number }>();
const MAX_CACHE_ITEMS = 300;

app.get('/api/drive-image', async (req, res) => {
  const fileId = req.query.id as string;
  const rawSz = String(req.query.sz || 'w500');
  const sz = /^w\d{2,4}$/.test(rawSz) ? rawSz : 'w500';

  if (!fileId || !/^[a-zA-Z0-9_-]{8,100}$/.test(fileId)) {
    return res.status(400).send('Invalid file ID');
  }

  const cacheKey = `${fileId}_${sz}`;
  const cached = imageMemoryCache.get(cacheKey);

  // Return from memory cache if available (super fast ~1ms!)
  if (cached && (Date.now() - cached.timestamp < 3600000 * 24)) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    return res.send(cached.buffer);
  }

  // Google Drive CDN thumbnail endpoints
  const urlsToTry = [
    `https://lh3.googleusercontent.com/d/${fileId}=${sz}`,
    `https://drive.google.com/thumbnail?id=${fileId}&sz=${sz}`,
    `https://drive.google.com/uc?export=view&id=${fileId}`
  ];

  for (const targetUrl of urlsToTry) {
    try {
      const response = await fetch(targetUrl, {
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
        }
      });

      if (response.ok) {
        const contentType = response.headers.get('content-type') || 'image/jpeg';
        // Check if it's actually an image, not an HTML error/login page
        if (contentType.startsWith('image/')) {
          const arrayBuffer = await response.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);

          // Save to cache
          if (imageMemoryCache.size > MAX_CACHE_ITEMS) {
            const firstKey = imageMemoryCache.keys().next().value;
            if (firstKey) imageMemoryCache.delete(firstKey);
          }
          imageMemoryCache.set(cacheKey, { buffer, contentType, timestamp: Date.now() });

          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
          return res.send(buffer);
        }
      }
    } catch {
      // try next url
    }
  }

  // If all failed, redirect to thumbnail
  res.redirect(`https://drive.google.com/thumbnail?id=${fileId}&sz=${sz}`);
});

// 11. Sync selection back to Google Apps Script (e.g. creating selection spreadsheet or subfolder in Google Drive)
app.post('/api/sync-to-gas', async (req, res) => {
  const { gasUrl, sessionId, folderId } = req.body;
  const sessions = readSessions();
  const session = sessions.find(s => s.id === sessionId);

  if (!session) {
    return res.status(404).json({ success: false, message: 'Sesi tidak ditemukan' });
  }

  const effectiveGasUrl = gasUrl || session.gasUrl;
  if (!effectiveGasUrl || !isSafeExternalUrl(effectiveGasUrl)) {
    return res.status(400).json({ success: false, message: 'URL Google Apps Script belum disetel atau tidak valid pada sesi ini' });
  }

  const selectedPhotos = session.photos.filter(p => p.selected).map(p => ({
    id: p.id,
    name: p.name,
    favorite: p.favorite,
    clientNote: p.clientNote || '',
    adminTag: p.adminTag || ''
  }));

  const payload = {
    action: 'saveSelection',
    sessionId: session.id,
    sessionTitle: session.title,
    clientName: session.clientName,
    clientEmail: session.clientEmail || '',
    folderId: folderId || session.folderId,
    totalSelected: selectedPhotos.length,
    selectedPhotos: selectedPhotos,
    submittedAt: session.submittedAt || new Date().toISOString()
  };

  try {
    const response = await fetch(effectiveGasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const respText = await response.text();
    let respJson: any = null;
    try {
      respJson = JSON.parse(respText);
    } catch {
      // It's plain text from GAS
    }

    res.json({
      success: true,
      message: 'Pilihan foto berhasil disinkronkan ke Google Drive / Google Apps Script!',
      result: respJson || respText
    });
  } catch (err: any) {
    console.error('Error syncing to GAS:', err);
    res.status(500).json({
      success: false,
      message: 'Gagal menyinkronkan ke Google Apps Script: ' + (err.message || String(err))
    });
  }
});

// 11. Real-time updates check (Lightweight polling for synchronization between client & admin)
app.get('/api/sessions/:id/sync-status', (req, res) => {
  const { id } = req.params;
  const sessions = readSessions();
  const session = sessions.find(s => s.id === id);

  if (!session) {
    return res.status(404).json({ success: false, message: 'Session not found' });
  }

  const selectedCount = session.photos.filter(p => p.selected).length;
  const favoriteCount = session.photos.filter(p => p.favorite).length;
  const notesCount = session.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;

  res.json({
    success: true,
    updatedAt: session.updatedAt,
    submittedAt: session.submittedAt,
    status: session.status,
    totalPhotos: session.photos.length,
    selectedCount,
    favoriteCount,
    notesCount
  });
});

// Mount Vite or serve static files
async function startServer() {
  if (process.env.NODE_ENV === 'production' || process.env.PROD === 'true') {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    // In dev, use Vite's dev server as middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`FotoProof Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
