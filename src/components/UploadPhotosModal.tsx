import React, { useState, useRef } from 'react';
import { 
  X, 
  Upload, 
  Link2, 
  FolderSync, 
  Camera, 
  Check, 
  AlertCircle, 
  Image as ImageIcon,
  CheckCircle2,
  Trash2,
  Plus
} from 'lucide-react';
import { PhotoItem, ProofingSession } from '../types';
import { PRESET_ALBUMS } from '../data/presets';
import { uploadPhotoFiles, updateSessionPhotos, importPhotoLinks, fetchPhotosFromGAS } from '../lib/api';
import { getOptimizedDriveSources } from '../lib/driveUtils';

interface UploadPhotosModalProps {
  session: ProofingSession;
  isOpen: boolean;
  onClose: () => void;
  onPhotosUpdated: (updatedSession: ProofingSession) => void;
}

export const UploadPhotosModal: React.FC<UploadPhotosModalProps> = ({
  session,
  isOpen,
  onClose,
  onPhotosUpdated
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'links' | 'gas' | 'presets'>('upload');

  // Tab 1: Local Files Upload State
  const [selectedFiles, setSelectedFiles] = useState<{ file: File; preview: string; name: string }[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Tab 2: Paste Links State
  const [linksText, setLinksText] = useState('');
  const [isImportingLinks, setIsImportingLinks] = useState(false);

  // Tab 3: GAS State
  const [gasUrl, setGasUrl] = useState(session.gasUrl || '');
  const [folderId, setFolderId] = useState(session.folderId || '');
  const [isTestingGAS, setIsTestingGAS] = useState(false);
  const [gasResult, setGasResult] = useState<{ success: boolean; message: string; files?: any[] } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  if (!isOpen) return null;

  // 1. Handle Local File Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newEntries: { file: File; preview: string; name: string }[] = [];
    Array.from(files).forEach((file) => {
      const preview = URL.createObjectURL(file);
      newEntries.push({ file, preview, name: file.name });
    });

    setSelectedFiles((prev) => [...prev, ...newEntries]);
    setFeedback(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveFile = (idx: number) => {
    setSelectedFiles((prev) => {
      const removed = prev[idx];
      if (removed) URL.revokeObjectURL(removed.preview);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleUploadFiles = async () => {
    if (selectedFiles.length === 0) return;
    setIsUploading(true);
    setFeedback(null);

    try {
      // Read files as base64
      const fileDataPromises = selectedFiles.map((item) => {
        return new Promise<{ name: string; data: string; size?: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              name: item.name,
              data: reader.result as string,
              size: `${(item.file.size / (1024 * 1024)).toFixed(1)} MB`
            });
          };
          reader.onerror = () => reject(new Error(`Gagal membaca file ${item.name}`));
          reader.readAsDataURL(item.file);
        });
      });

      const fileData = await Promise.all(fileDataPromises);
      const updated = await uploadPhotoFiles(session.id, fileData, true);
      onPhotosUpdated(updated);
      selectedFiles.forEach((item) => URL.revokeObjectURL(item.preview));
      setSelectedFiles([]);
      onClose();
    } catch (err: any) {
      setFeedback({ type: 'error', message: 'Gagal mengunggah foto: ' + (err?.message || 'Terjadi kesalahan') });
    } finally {
      setIsUploading(false);
    }
  };

  // 2. Handle Paste Links Import
  const handleImportLinks = async () => {
    if (!linksText.trim()) {
      setFeedback({ type: 'error', message: 'Silakan tempel link foto atau link Google Drive terlebih dahulu.' });
      return;
    }

    setIsImportingLinks(true);
    setFeedback(null);
    try {
      const lines = linksText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const updated = await importPhotoLinks(session.id, lines, true);
      onPhotosUpdated(updated);
      setLinksText('');
      onClose();
    } catch (err: any) {
      setFeedback({ type: 'error', message: 'Gagal mengimpor link: ' + (err?.message || 'Terjadi kesalahan') });
    } finally {
      setIsImportingLinks(false);
    }
  };

  // 3. Handle GAS Fetch
  const handleFetchGAS = async () => {
    if (!gasUrl.trim()) {
      setFeedback({ type: 'error', message: 'Masukkan URL Google Apps Script Web App terlebih dahulu.' });
      return;
    }

    setIsTestingGAS(true);
    setGasResult(null);
    setFeedback(null);

    try {
      const result = await fetchPhotosFromGAS(gasUrl, folderId);
      if (result && Array.isArray(result.files) && result.files.length > 0) {
        setGasResult({
          success: true,
          message: `Ditemukan ${result.files.length} foto dari Google Drive.`,
          files: result.files
        });
      } else {
        setGasResult({
          success: false,
          message: 'Terhubung, namun tidak ada foto ditemukan di folder tersebut.'
        });
      }
    } catch (err: any) {
      setGasResult({
        success: false,
        message: err.message
      });
    } finally {
      setIsTestingGAS(false);
    }
  };

  const handleApplyGAS = async () => {
    if (!gasResult?.files) return;
    setFeedback(null);
    try {
      const normalizedFiles: PhotoItem[] = gasResult.files.map((file: any) => {
        const sources = getOptimizedDriveSources(file.id || file.thumbnailUrl || file.fullUrl, file.fullUrl);
        return {
          id: file.id || 'photo-' + Math.random().toString(36).slice(2, 9),
          name: file.name || 'Untitled.jpg',
          thumbnailUrl: sources.thumbnailUrl || file.thumbnailUrl || file.fullUrl,
          fullUrl: sources.fullUrl || file.fullUrl || file.thumbnailUrl,
          size: file.size || '',
          selected: false,
          favorite: false,
          clientNote: ''
        };
      });

      const updated = await updateSessionPhotos(session.id, normalizedFiles, true);
      onPhotosUpdated(updated);
      onClose();
    } catch (err: any) {
      setFeedback({ type: 'error', message: 'Gagal memuat foto dari Apps Script: ' + (err?.message || 'Terjadi kesalahan') });
    }
  };

  // 4. Handle Demo Preset Apply
  const handleApplyPreset = async (presetId: string) => {
    const preset = PRESET_ALBUMS.find((p) => p.id === presetId);
    if (!preset) return;
    setFeedback(null);

    try {
      const now = Date.now();
      const presetPhotos: PhotoItem[] = preset.photos.map((p, idx) => ({
        ...p,
        id: `${preset.id}-${p.id}-${now}-${idx}`
      }));
      const updated = await updateSessionPhotos(session.id, presetPhotos, true);
      onPhotosUpdated(updated);
      onClose();
    } catch (err: any) {
      setFeedback({ type: 'error', message: 'Gagal menambahkan preset: ' + (err?.message || 'Terjadi kesalahan') });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-2xl w-full text-neutral-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif text-white tracking-wide truncate">
                Tambah & Impor Foto ke Sesi
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                Sesi: <span className="text-white font-medium">{session.title}</span> ({session.photos.length} foto)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white transition-studio shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-white/[0.06] px-4 sm:px-5 bg-[#08080A] text-xs font-medium gap-2 pt-2 shrink-0 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('upload')}
            className={`pb-3 px-2.5 border-b-2 transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'upload'
                ? 'border-[#C5A059] text-[#C5A059]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload dari Perangkat</span>
          </button>

          <button
            onClick={() => setActiveTab('links')}
            className={`pb-3 px-2.5 border-b-2 transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'links'
                ? 'border-[#C5A059] text-[#C5A059]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Tempel Link Drive</span>
          </button>

          <button
            onClick={() => setActiveTab('gas')}
            className={`pb-3 px-2.5 border-b-2 transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'gas'
                ? 'border-[#C5A059] text-[#C5A059]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <FolderSync className="w-3.5 h-3.5" />
            <span>Apps Script</span>
          </button>

          <button
            onClick={() => setActiveTab('presets')}
            className={`pb-3 px-2.5 border-b-2 transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'presets'
                ? 'border-[#C5A059] text-[#C5A059]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>Preset Demo</span>
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {feedback && (
            <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 leading-relaxed ${
              feedback.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
            }`}>
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              )}
              <span className="flex-1">{feedback.message}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-neutral-400 hover:text-white shrink-0"
                aria-label="Tutup pesan"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          
          {/* TAB 1: DIRECT FILE UPLOAD */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-white/[0.12] hover:border-[#C5A059]/60 rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition bg-[#0E0E12] group"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#141418] border border-white/[0.08] text-[#C5A059] flex items-center justify-center mx-auto mb-3 group-hover:scale-105 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-serif font-bold text-white mb-1">
                  Klik untuk Memilih Foto dari Komputer atau HP
                </h3>
                <p className="text-xs text-neutral-400 max-w-sm mx-auto font-sans">
                  Mendukung file JPEG, PNG, WEBP, dan foto kamera lainnya. Anda dapat memilih puluhan foto sekaligus.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {/* Selected Files Preview List */}
              {selectedFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-neutral-400">
                    <span className="font-serif uppercase tracking-wider text-white">
                      {selectedFiles.length} Foto Siap Diunggah:
                    </span>
                    <button
                      onClick={() => setSelectedFiles([])}
                      className="text-rose-400 hover:underline"
                    >
                      Hapus Semua
                    </button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-48 overflow-y-auto p-1 border border-white/[0.06] rounded-xl bg-[#0E0E12]">
                    {selectedFiles.map((item, idx) => (
                      <div key={idx} className="relative group rounded-lg overflow-hidden border border-white/[0.08] aspect-square bg-[#08080A]">
                        <img src={item.preview} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        <button
                          onClick={() => handleRemoveFile(idx)}
                          className="absolute top-1 right-1 p-1 rounded-md bg-black/80 text-white hover:text-rose-400 opacity-0 group-hover:opacity-100 transition"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-neutral-300 px-1 truncate font-mono">
                          {item.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={handleUploadFiles}
                      disabled={isUploading}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-50 text-[#0B0B0C] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow-lg"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{isUploading ? 'Sedang Mengunggah & Menyimpan ke Server...' : `Simpan & Masukkan ${selectedFiles.length} Foto ke Sesi`}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PASTE GOOGLE DRIVE LINKS */}
          {activeTab === 'links' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-2xl bg-[#0E0E12] border border-[#C5A059]/30 text-xs text-neutral-300">
                <span className="font-serif font-bold text-white block mb-0.5">
                  Impor Langsung Tanpa Google Apps Script
                </span>
                <p className="text-neutral-400 text-[11px] leading-relaxed">
                  Tempel link foto Google Drive Anda (pisahkan dengan baris baru atau koma). Sistem otomatis mengubahnya menjadi thumbnail Google Edge CDN berkecepatan tinggi!
                </p>
              </div>

              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                  Tempel Link Foto Google Drive / URL Gambar
                </label>
                <textarea
                  value={linksText}
                  onChange={(e) => setLinksText(e.target.value)}
                  placeholder={`Contoh:\nhttps://drive.google.com/file/d/1A2B3C4D5E6F/view\nhttps://drive.google.com/open?id=1X2Y3Z...\n1G2H3I4J5K... (atau tempel ID file langsung)`}
                  rows={6}
                  className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl p-3 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none transition leading-relaxed resize-none"
                />
              </div>

              <div className="pt-1">
                <button
                  onClick={handleImportLinks}
                  disabled={isImportingLinks || !linksText.trim()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-50 text-[#0B0B0C] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow-lg"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isImportingLinks ? 'Sedang Memproses Link...' : 'Impor Link ke Galeri Foto Sesi'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: GOOGLE APPS SCRIPT */}
          {activeTab === 'gas' && (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1">
                  Google Apps Script Web App URL
                </label>
                <input
                  type="url"
                  value={gasUrl}
                  onChange={(e) => setGasUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none transition font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1">
                  Google Drive Folder ID
                </label>
                <input
                  type="text"
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  placeholder="Contoh: 1A2B3C4D5E6F7G8H9I0J"
                  className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none transition font-mono"
                />
              </div>

              <button
                onClick={handleFetchGAS}
                disabled={isTestingGAS || !gasUrl.trim()}
                className="w-full py-2.5 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] disabled:opacity-50 text-white font-medium text-xs transition flex items-center justify-center gap-2"
              >
                <FolderSync className={`w-3.5 h-3.5 ${isTestingGAS ? 'animate-spin' : ''}`} />
                <span>{isTestingGAS ? 'Menghubungkan ke Google Drive...' : 'Tarik Daftar Foto dari Folder'}</span>
              </button>

              {gasResult && (
                <div className={`p-3.5 rounded-2xl border text-xs leading-relaxed space-y-2 ${
                  gasResult.success 
                    ? 'bg-[#0E0E12] border-[#C5A059]/40 text-neutral-200' 
                    : 'bg-[#0E0E12] border-rose-500/40 text-rose-300'
                }`}>
                  <div className="flex items-center gap-2 font-serif font-bold">
                    {gasResult.success ? <CheckCircle2 className="w-4 h-4 text-[#C5A059]" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
                    <span>{gasResult.message}</span>
                  </div>

                  {gasResult.success && gasResult.files && (
                    <button
                      onClick={handleApplyGAS}
                      className="w-full py-2 px-3 rounded-xl bg-[#C5A059] hover:bg-[#D4AF37] text-[#0B0B0C] font-semibold text-xs transition shadow"
                    >
                      Masukkan {gasResult.files.length} Foto ke Sesi Ini Sekarang
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: DEMO PRESETS */}
          {activeTab === 'presets' && (
            <div className="space-y-3">
              <p className="text-xs text-neutral-400 font-sans">
                Pilih salah satu album demo di bawah untuk menambahkan contoh foto ke sesi ini:
              </p>

              <div className="grid grid-cols-1 gap-2.5">
                {PRESET_ALBUMS.map((preset) => (
                  <div
                    key={preset.id}
                    className="p-3.5 rounded-2xl bg-[#0E0E12] border border-white/[0.06] hover:border-white/[0.15] transition flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#08080A] shrink-0 border border-white/[0.06]">
                        <img src={preset.photos[0].thumbnailUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <h4 className="text-xs font-serif font-bold text-white">{preset.name}</h4>
                        <p className="text-[11px] text-neutral-400">{preset.count} foto editorial tajam</p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleApplyPreset(preset.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs transition-studio shrink-0"
                    >
                      Tambahkan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.06] bg-[#08080A] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-neutral-400 font-sans truncate">
            Foto disimpan permanen di server & browser.
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-neutral-300 font-medium text-xs transition-studio shrink-0"
          >
            Tutup
          </button>
        </div>

      </div>
    </div>
  );
};
