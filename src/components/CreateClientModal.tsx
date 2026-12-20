import React, { useState, useRef } from 'react';
import { X, UserPlus, FolderSync, Camera, Upload, Check, Trash2, Shield, ShieldCheck } from 'lucide-react';
import { PRESET_ALBUMS } from '../data/presets';
import { PhotoItem, ProofingSession } from '../types';

interface CreateClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateSession: (newSession: Partial<ProofingSession>) => Promise<void>;
}

export const CreateClientModal: React.FC<CreateClientModalProps> = ({
  isOpen,
  onClose,
  onCreateSession
}) => {
  const [clientName, setClientName] = useState('');
  const [title, setTitle] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [targetQuota, setTargetQuota] = useState(20);
  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('wedding-grand');
  const [sourceType, setSourceType] = useState<'preset' | 'drive' | 'upload'>('preset');
  const [folderId, setFolderId] = useState('');
  const [gasUrl, setGasUrl] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<{ file: File; preview: string; name: string }[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleClientNameChange = (val: string) => {
    setClientName(val);
    if (!title || title.startsWith('Sesi Foto ')) {
      setTitle(val ? `Sesi Foto ${val}` : '');
    }
  };

  const handleFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newEntries: { file: File; preview: string; name: string }[] = [];
    Array.from(files).forEach((file) => {
      const preview = URL.createObjectURL(file);
      newEntries.push({ file, preview, name: file.name });
    });

    setSelectedFiles((prev) => [...prev, ...newEntries]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveFile = (idx: number) => {
    setSelectedFiles((prev) => {
      const removed = prev[idx];
      if (removed) URL.revokeObjectURL(removed.preview);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!clientName.trim()) {
      setFormError('Nama klien wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      let initialPhotos: PhotoItem[] = [];

      if (sourceType === 'preset') {
        const preset = PRESET_ALBUMS.find(p => p.id === selectedPresetId);
        if (preset) {
          initialPhotos = preset.photos.map(p => ({
            ...p,
            id: p.id + '-' + Math.random().toString(36).substring(2, 7),
            selected: false,
            favorite: false,
            clientNote: ''
          }));
        }
      } else if (sourceType === 'upload' && selectedFiles.length > 0) {
        // Convert selected files to data URLs for immediate viewing
        const filePromises = selectedFiles.map((item, idx) => {
          return new Promise<PhotoItem>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = reader.result as string;
              resolve({
                id: `upload-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
                name: item.name,
                thumbnailUrl: dataUrl,
                fullUrl: dataUrl,
                size: `${(item.file.size / (1024 * 1024)).toFixed(1)} MB`,
                selected: false,
                favorite: false,
                clientNote: ''
              });
            };
            reader.readAsDataURL(item.file);
          });
        });

        initialPhotos = await Promise.all(filePromises);
      }

      const newId = 'session-' + Date.now();
      await onCreateSession({
        id: newId,
        title: title || `Sesi Foto ${clientName}`,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: clientEmail.trim(),
        adminPhone: '089504693849',
        targetQuota: Number(targetQuota) || 20,
        folderId: folderId.trim(),
        gasUrl: gasUrl.trim(),
        watermarkEnabled,
        watermarkText: 'noetic.visual',
        watermarkStyle: 'diagonal-tiled',
        watermarkOpacity: 35,
        status: 'active',
        photos: initialPhotos
      });

      onClose();
    } catch (err: any) {
      setFormError('Gagal membuat klien baru: ' + (err?.message || 'Terjadi kesalahan'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-lg w-full text-neutral-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif text-white tracking-wide truncate">
                Tambah Klien / Sesi Baru
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                Buat tautan kurasi khusus yang terisolasi untuk klien ini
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {formError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-300 text-xs">
              {formError}
            </div>
          )}
          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                Nama Klien <span className="text-[#C5A059]">*</span>
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => handleClientNameChange(e.target.value)}
                placeholder="Contoh: Dinda & Reza / Sarah Dimas / Anisa"
                className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2.5 text-base sm:text-xs text-white focus:outline-none transition-studio font-sans"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                Judul Sesi Acara / Paket
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: The Wedding of Dinda & Reza / Prewedding Bromo"
                className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2.5 text-base sm:text-xs text-white focus:outline-none transition-studio font-sans"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                  No. WhatsApp Klien
                </label>
                <input
                  type="text"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2.5 text-base sm:text-xs text-white focus:outline-none transition-studio font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                  Target Kuota Foto Dipilih
                </label>
                <input
                  type="number"
                  min={1}
                  value={targetQuota}
                  onChange={(e) => setTargetQuota(Number(e.target.value))}
                  className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2.5 text-base sm:text-xs text-white focus:outline-none transition-studio font-mono"
                />
              </div>
            </div>

            {/* Optional Web Watermark Toggle */}
            <div className="p-3 rounded-xl bg-[#08080A] border border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {watermarkEnabled ? (
                  <ShieldCheck className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                ) : (
                  <Shield className="w-4 h-4 text-neutral-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="text-xs font-medium text-white block">
                    Opsi Watermark Web <span className="font-serif italic text-[#C5A059]">noetic.visual</span>
                  </span>
                  <span className="text-[10px] text-neutral-400 block leading-snug mt-0.5">
                    Hanya tampil di web klien. File asli di Google Drive tetap bersih tanpa watermark.
                  </span>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={watermarkEnabled}
                onClick={() => setWatermarkEnabled(!watermarkEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 items-center px-0.5 ${
                  watermarkEnabled
                    ? 'bg-[#C5A059] border-[#C5A059]'
                    : 'bg-[#1A1A20] border-white/[0.12]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform duration-200 ${
                    watermarkEnabled
                      ? 'translate-x-5 bg-[#0B0B0C]'
                      : 'translate-x-0 bg-neutral-400'
                  }`}
                />
              </button>
            </div>

            {/* Source Photo Selection */}
            <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
              <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300">
                Pilihan Foto Awal:
              </label>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSourceType('upload')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    sourceType === 'upload'
                      ? 'bg-[#C5A059]/10 border-[#C5A059] text-white'
                      : 'bg-[#0E0E12] border-white/[0.08] text-neutral-400 hover:text-white'
                  }`}
                >
                  <Upload className="w-4 h-4 mb-1 text-[#C5A059]" />
                  <span className="block font-medium text-[11px]">Upload Foto</span>
                  <span className="text-[9px] text-neutral-500 font-normal">Dari PC / HP</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSourceType('preset')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    sourceType === 'preset'
                      ? 'bg-[#C5A059]/10 border-[#C5A059] text-white'
                      : 'bg-[#0E0E12] border-white/[0.08] text-neutral-400 hover:text-white'
                  }`}
                >
                  <Camera className="w-4 h-4 mb-1 text-[#C5A059]" />
                  <span className="block font-medium text-[11px]">Preset Studio</span>
                  <span className="text-[9px] text-neutral-500 font-normal">Galeri Demo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSourceType('drive')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    sourceType === 'drive'
                      ? 'bg-[#C5A059]/10 border-[#C5A059] text-white'
                      : 'bg-[#0E0E12] border-white/[0.08] text-neutral-400 hover:text-white'
                  }`}
                >
                  <FolderSync className="w-4 h-4 mb-1 text-[#C5A059]" />
                  <span className="block font-medium text-[11px]">Google Drive</span>
                  <span className="text-[9px] text-neutral-500 font-normal">Kosong / Link</span>
                </button>
              </div>

              {/* Source Option: Upload Local Files */}
              {sourceType === 'upload' && (
                <div className="space-y-2 pt-1">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border border-dashed border-white/[0.15] hover:border-[#C5A059] rounded-xl p-4 text-center cursor-pointer transition bg-[#0E0E12]"
                  >
                    <Upload className="w-5 h-5 text-[#C5A059] mx-auto mb-1.5" />
                    <p className="text-xs text-white font-medium">Klik untuk Pilih Foto Klien</p>
                    <p className="text-[10px] text-neutral-500">Pilih file foto dari laptop atau HP Anda</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleFilesSelect}
                      className="hidden"
                    />
                  </div>

                  {selectedFiles.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
                        <span>{selectedFiles.length} foto dipilih</span>
                        <button type="button" onClick={() => setSelectedFiles([])} className="text-rose-400 hover:underline">Hapus</button>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 max-h-28 overflow-y-auto p-1 bg-[#0E0E12] rounded-lg border border-white/[0.05]">
                        {selectedFiles.map((item, idx) => (
                          <div key={idx} className="relative aspect-square rounded overflow-hidden group">
                            <img src={item.preview} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => handleRemoveFile(idx)}
                              className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Source Option: Preset Albums */}
              {sourceType === 'preset' && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] text-neutral-400 block font-medium">Pilih Koleksi Foto:</span>
                  <div className="space-y-1.5">
                    {PRESET_ALBUMS.map(p => (
                      <label
                        key={p.id}
                        className={`p-2.5 rounded-lg border flex items-center justify-between cursor-pointer transition-studio text-xs ${
                          selectedPresetId === p.id 
                            ? 'bg-[#111114] border-[#C5A059]/60 text-white' 
                            : 'bg-[#08080A] border-white/[0.06] text-neutral-400 hover:bg-[#111114]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="preset"
                            checked={selectedPresetId === p.id}
                            onChange={() => setSelectedPresetId(p.id)}
                            className="text-[#C5A059] focus:ring-[#C5A059]"
                          />
                          <span className="font-medium text-neutral-200">{p.name}</span>
                        </div>
                        <span className="text-[11px] text-neutral-400 font-mono tabular-nums">
                          {p.count} Foto
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Source Option: Google Drive Blank */}
              {sourceType === 'drive' && (
                <div className="p-3 bg-[#08080A] border border-white/[0.06] rounded-lg text-xs text-neutral-400">
                  <p className="text-neutral-300 font-medium mb-1">Folder Google Drive</p>
                  <p className="text-[11px] leading-relaxed">
                    Sesi akan dibuat tanpa foto demo. Anda dapat langsung mengunggah foto atau menghubungkan Google Drive folder via tombol <span className="text-[#C5A059]">Tambah Foto</span> di galeri.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-[#08080A] hover:bg-white/[0.04] text-neutral-400 hover:text-white text-xs rounded-lg transition-studio border border-white/[0.08]"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !clientName.trim()}
              className="px-5 py-2.5 bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-50 text-[#08080A] font-semibold text-xs rounded-lg transition-studio flex items-center gap-2 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'Membuat Sesi...' : 'Buat Sesi Klien Baru'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
