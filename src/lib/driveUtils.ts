/**
 * Utilities for extracting Google Drive file IDs and generating
 * ultra-fast, CDN-cached, downscaled thumbnail & preview URLs.
 */

const INTERNAL_ID_PREFIXES = ['upload-', 'drive-', 'photo-', 'preset-', 'session-', 'test-', 'wed-', 'prewed-', 'grad-'];

export function extractDriveFileId(urlOrId: string): string | null {
  if (!urlOrId) return null;
  const str = urlOrId.trim();
  if (!str) return null;

  // https://drive.google.com/file/d/{id}/view
  const matchFileD = str.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFileD && matchFileD[1]) return matchFileD[1];

  // https://drive.google.com/open?id={id} or uc?id={id} or thumbnail?id={id}
  const matchIdParam = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchIdParam && matchIdParam[1]) return matchIdParam[1];

  // https://lh3.googleusercontent.com/d/{id}
  const matchLh3 = str.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (matchLh3 && matchLh3[1]) return matchLh3[1];

  // Ignore relative app URLs and internally generated photo/session IDs
  if (str.startsWith('/') || str.startsWith('data:') || str.startsWith('blob:') || str.startsWith('http://') || str.startsWith('https://')) {
    return null;
  }
  const lower = str.toLowerCase();
  if (INTERNAL_ID_PREFIXES.some(prefix => lower.startsWith(prefix))) {
    return null;
  }

  // Raw Google Drive file ID (alphanumeric with - and _, typically 25-50 chars)
  if (/^[a-zA-Z0-9_-]{25,50}$/.test(str)) {
    return str;
  }

  return null;
}

export interface DriveImageSources {
  thumbnailUrl: string; // Fast CDN 400px (~30KB)
  previewUrl: string;   // Lightbox 1400px
  fullUrl: string;      // High-res 2000px+
  proxyThumbnail: string; // Server-side cached proxy fallback
  allThumbnailSources: string[];
}

export function getOptimizedDriveSources(urlOrId: string, originalUrl?: string): DriveImageSources {
  const fileId = extractDriveFileId(urlOrId) || (originalUrl ? extractDriveFileId(originalUrl) : null);

  if (!fileId) {
    // Non-Google Drive URL (e.g. Unsplash demo image or local /api/uploads/*)
    const primary = (urlOrId || '').trim();
    const secondary = (originalUrl || '').trim();
    const base = primary || secondary;
    const allSources = [primary, secondary].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);
    return {
      thumbnailUrl: base,
      previewUrl: secondary || base,
      fullUrl: secondary || base,
      proxyThumbnail: base,
      allThumbnailSources: allSources
    };
  }

  // Google Drive official thumbnail sz=w400 is the most consistent and fast (~30KB)
  const gdriveThumb = `https://drive.google.com/thumbnail?id=${fileId}&sz=w400`;
  const lh3Thumb = `https://lh3.googleusercontent.com/d/${fileId}=w400`;
  const proxyThumb = `/api/drive-image?id=${fileId}&sz=w400`;
  const ucDirect = `https://drive.google.com/uc?export=view&id=${fileId}`;

  const previewUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`;
  const fullUrl = `https://lh3.googleusercontent.com/d/${fileId}=w2400`;

  return {
    thumbnailUrl: gdriveThumb,
    previewUrl,
    fullUrl,
    proxyThumbnail: proxyThumb,
    allThumbnailSources: [gdriveThumb, lh3Thumb, proxyThumb, ucDirect]
  };
}
