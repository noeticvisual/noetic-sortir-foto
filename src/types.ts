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

export type WatermarkStyle = 'diagonal-tiled' | 'editorial-center' | 'diagonal-single' | 'corner-signature';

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
  watermarkStyle?: WatermarkStyle;
  watermarkOpacity?: number;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  photos: PhotoItem[];
}

export interface SessionSummary {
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
  watermarkEnabled?: boolean;
  watermarkText?: string;
  watermarkStyle?: WatermarkStyle;
  watermarkOpacity?: number;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  totalPhotos: number;
  selectedCount: number;
  favoriteCount: number;
  notesCount: number;
}

export const DEFAULT_ADMIN_WHATSAPP = '089504693849';

export type FilterCategory = 'all' | 'selected' | 'notes' | 'favorite' | 'unselected';
export type SortOption = 'default' | 'name-asc' | 'name-desc' | 'selected-first' | 'notes-first';
export type ViewMode = 'admin' | 'client';
export type GalleryLayoutMode = 'editorial' | 'grid' | 'album';

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * Google Apps Script (GAS) untuk FotoProof
 * Deploy sebagai: Web App (Deploy > New Deployment > Web App)
 * Execute as: Me (akun Anda)
 * Who has access: Anyone (Siapa saja, bahkan anonim)
 */

function doGet(e) {
  try {
    var folderId = e.parameter.folderId;
    var action = e.parameter.action || 'getFiles';
    
    if (!folderId) {
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'error', message: 'Parameter folderId wajib diisi!' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    var folder = DriveApp.getFolderById(folderId);
    var filesIter = folder.getFiles();
    var files = [];
    
    while (filesIter.hasNext()) {
      var file = filesIter.next();
      var mimeType = file.getMimeType();
      
      // Ambil file foto (JPEG, PNG, HEIC, WEBP)
      if (mimeType.indexOf('image/') !== -1 || /\\.(jpe?g|png|webp|heic)$/i.test(file.getName())) {
        var fileId = file.getId();
        files.push({
          id: fileId,
          name: file.getName(),
          // Thumbnail cepat (~30KB) dari Google Edge CDN
          thumbnailUrl: 'https://lh3.googleusercontent.com/d/' + fileId + '=w450',
          previewUrl: 'https://lh3.googleusercontent.com/d/' + fileId + '=w1600',
          fullUrl: 'https://lh3.googleusercontent.com/d/' + fileId + '=w2400',
          downloadUrl: file.getDownloadUrl(),
          size: formatBytes(file.getSize()),
          mimeType: mimeType
        });
      }
    }
    
    // Urutkan berdasarkan nama file
    files.sort(function(a, b) {
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });
    
    return ContentService
      .createTextOutput(JSON.stringify({
        status: 'success',
        folderId: folderId,
        folderName: folder.getName(),
        totalFiles: files.length,
        files: files
      }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var rawData = e.postData.contents;
    var data = JSON.parse(rawData);
    
    // Menyimpan rekap seleksi klien ke folder Google Drive atau spreadsheet
    if (data.action === 'saveSelection') {
      var folderId = data.folderId;
      var clientName = data.clientName || 'Klien';
      var selectedPhotos = data.selectedPhotos || [];
      
      var targetFolder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.getRootFolder();
      var fileName = 'HASIL_SELEKSI_' + clientName.replace(/[^a-zA-Z0-9]/g, '_') + '_' + new Date().getTime() + '.txt';
      
      var contentLines = [
        '=== HASIL SELEKSI FOTO KLIEN ===',
        'Sesi: ' + (data.sessionTitle || '-'),
        'Nama Klien: ' + clientName,
        'Tanggal Submit: ' + (data.submittedAt || new Date().toISOString()),
        'Total Foto Dipilih: ' + selectedPhotos.length,
        '',
        '--- DAFTAR NAMA FILE (Bisa dicopy ke Lightroom / Explorer) ---',
        selectedPhotos.map(function(p) { return p.name; }).join('\\n'),
        '',
        '--- DETAIL CATATAN REVISI / RETOUCH ---'
      ];
      
      selectedPhotos.forEach(function(p, i) {
        if (p.clientNote) {
          contentLines.push((i + 1) + '. ' + p.name + ' [Favorit: ' + (p.favorite ? 'Ya' : 'Tidak') + ']');
          contentLines.push('   Catatan: ' + p.clientNote);
        }
      });
      
      var textFile = targetFolder.createFile(fileName, contentLines.join('\\n'), MimeType.PLAIN_TEXT);
      
      return ContentService
        .createTextOutput(JSON.stringify({
          status: 'success',
          message: 'Berhasil membuat file rekap di Google Drive: ' + fileName,
          fileId: textFile.getId(),
          fileUrl: textFile.getUrl()
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'success', message: 'Data diterima' }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  var k = 1024;
  var sizes = ['Bytes', 'KB', 'MB', 'GB'];
  var i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
`;
