/**
 * Utilities for extracting Google Drive file IDs and generating
 * ultra-fast, CDN-cached, downscaled thumbnail & preview URLs.
 */

export function extractDriveFileId(urlOrId: string): string | null {
  if (!urlOrId) return null;
  const str = urlOrId.trim();

  // If it's already an ID (alphanumeric with - and _, typically 28-44 chars)
  if (/^[a-zA-Z0-9_-]{25,50}$/.test(str)) {
    return str;
  }

  // https://drive.google.com/file/d/{id}/view
  const matchFileD = str.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFileD && matchFileD[1]) return matchFileD[1];

  // https://drive.google.com/open?id={id} or uc?id={id} or thumbnail?id={id}
  const matchIdParam = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchIdParam && matchIdParam[1]) return matchIdParam[1];

  // https://lh3.googleusercontent.com/d/{id}
  const matchLh3 = str.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (matchLh3 && matchLh3[1]) return matchLh3[1];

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
    // Non-Google Drive URL (e.g. Unsplash demo image)
    const base = urlOrId || originalUrl || '';
    return {
      thumbnailUrl: base,
      previewUrl: base,
      fullUrl: base,
      proxyThumbnail: base,
      allThumbnailSources: [base]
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
