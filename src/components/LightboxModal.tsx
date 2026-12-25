import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  Heart, 
  MessageSquare, 
  ExternalLink, 
  Copy,
  CheckCheck
} from 'lucide-react';
import { PhotoItem, ViewMode, WatermarkStyle } from '../types';
import { getOptimizedDriveSources } from '../lib/driveUtils';
import { WatermarkOverlay } from './WatermarkOverlay';

interface LightboxModalProps {
  photo: PhotoItem | null;
  photos: PhotoItem[];
  isOpen: boolean;
  onClose: () => void;
  viewMode: ViewMode;
  onToggleSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSaveNote: (photoId: string, note: string) => void;
  onSelectPhoto: (photo: PhotoItem) => void;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  watermarkStyle?: WatermarkStyle;
  watermarkOpacity?: number;
}

const QUICK_NOTE_SUGGESTIONS = [
  'Retouch halus wajah & kulit',
  'Hilangkan objek mengganggu di background',
  'Tone hangat / editorial',
  'Jadikan hitam putih (B&W)',
  'Prioritas cetak album utama'
];

export const LightboxModal: React.FC<LightboxModalProps> = ({
  photo,
  photos,
  isOpen,
  onClose,
  viewMode,
  onToggleSelect,
  onToggleFavorite,
  onSaveNote,
  onSelectPhoto,
  watermarkEnabled = false,
  watermarkText = 'noetic.visual',
  watermarkStyle = 'diagonal-tiled',
  watermarkOpacity = 35
}) => {
  const currentIndex = photo ? photos.findIndex(p => p.id === photo.id) : -1;
  const [localNote, setLocalNote] = useState(photo?.clientNote || '');
  const [isCopied, setIsCopied] = useState(false);
  const [isSavedNoteToast, setIsSavedNoteToast] = useState(false);
  const [mobileNoteOpen, setMobileNoteOpen] = useState(false);
  const [imgFallbackIdx, setImgFallbackIdx] = useState(0);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    setLocalNote(photo?.clientNote || '');
    setImgFallbackIdx(0);
  }, [photo?.id, photo?.clientNote]);

  const flushDirtyNote = () => {
    if (!photo) return;
    const trimmedOriginal = photo.clientNote || '';
    if (localNote !== trimmedOriginal) {
      onSaveNote(photo.id, localNote);
    }
  };

  const handleCloseSafely = () => {
    flushDirtyNote();
    setMobileNoteOpen(false);
    onClose();
  };

  const handlePrev = () => {
    if (!photo || photos.length <= 1) return;
    flushDirtyNote();
    if (currentIndex > 0) {
      onSelectPhoto(photos[currentIndex - 1]);
    } else {
      onSelectPhoto(photos[photos.length - 1]);
    }
  };

  const handleNext = () => {
    if (!photo || photos.length <= 1) return;
    flushDirtyNote();
    if (currentIndex < photos.length - 1) {
      onSelectPhoto(photos[currentIndex + 1]);
    } else {
      onSelectPhoto(photos[0]);
    }
  };

  const handleJumpPhoto = (target: PhotoItem) => {
    if (!photo || target.id === photo.id) return;
    flushDirtyNote();
    onSelectPhoto(target);
  };

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen || !photo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'TEXTAREA' || document.activeElement?.tagName === 'INPUT') {
        if (e.key === 'Escape') {
          (document.activeElement as HTMLElement).blur();
        }
        return;
      }

      if (e.key === 'Escape') {
        handleCloseSafely();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        onToggleSelect(photo.id);
      } else if (e.key.toLowerCase() === 'f') {
        onToggleFavorite(photo.id);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setMobileNoteOpen(true);
        noteInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, photo, currentIndex, photos, localNote]);

  if (!isOpen || !photo) return null;

  const handleNoteSave = () => {
    onSaveNote(photo.id, localNote);
    setIsSavedNoteToast(true);
    setTimeout(() => setIsSavedNoteToast(false), 1800);
  };

  const handleAddQuickSuggestion = (text: string) => {
    setLocalNote(prev => (prev.trim().length === 0 ? text : `${prev.trim()}. ${text}`));
  };

  const handleCopyFileName = () => {
    navigator.clipboard.writeText(photo.name);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1800);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (mobileNoteOpen) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (mobileNoteOpen || touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  const hasSavedNote = Boolean((localNote || photo.clientNote || '').trim().length > 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#08080A] flex flex-col select-none">
      
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-3 sm:px-6 h-12 sm:h-14 border-b border-white/[0.08] bg-[#08080A] z-20 shrink-0 gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="text-xs font-mono tabular-nums text-[#C5A059] font-semibold shrink-0">
            {currentIndex + 1} / {photos.length}
          </span>
          <span className="text-neutral-700 shrink-0" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="text-xs sm:text-sm font-mono text-neutral-200 truncate">
              {photo.name}
            </h2>
            <button
              type="button"
              onClick={handleCopyFileName}
              className="text-neutral-400 hover:text-white p-1.5 rounded hover:bg-white/[0.06] transition-studio shrink-0"
              title="Salin nama file"
            >
              {isCopied ? <CheckCheck className="w-3.5 h-3.5 text-[#C5A059]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {photo.fullUrl && (!watermarkEnabled || viewMode === 'admin') && (
            <a
              href={photo.fullUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-neutral-300 hover:text-white border border-white/[0.08] transition-studio text-xs flex items-center gap-1.5 whitespace-nowrap"
              title="Buka file asli resolusi penuh di tab baru"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#C5A059]" />
              <span className="hidden sm:inline">Resolusi Penuh</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleCloseSafely}
            aria-label="Tutup pratinjau"
            className="p-2 rounded-lg bg-[#111114] hover:bg-[#18181D] text-neutral-300 hover:text-white border border-white/[0.08] transition-studio"
            title="Tutup (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Lightbox Body */}
      <div className="flex-1 min-h-0 relative flex flex-col lg:flex-row overflow-hidden">
        
        {/* Photo Viewport (Maximized on Mobile & Desktop) */}
        <div
          className="flex-1 min-h-0 relative flex items-center justify-center p-2 sm:p-5 lg:p-6 overflow-hidden bg-[#08080A]"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onContextMenu={(e) => {
            if (watermarkEnabled) e.preventDefault();
          }}
        >
          {/* Centered Constrained Image + Watermark Wrapper */}
          <div className="relative flex items-center justify-center max-h-full max-w-full overflow-hidden rounded-md z-10">
            {(() => {
              const driveSources = getOptimizedDriveSources(photo.fullUrl || photo.thumbnailUrl, photo.thumbnailUrl);
              const candidates = [
                photo.fullUrl,
                driveSources.previewUrl,
                driveSources.proxyThumbnail,
                photo.thumbnailUrl,
                ...driveSources.allThumbnailSources
              ].filter((u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx);
              const activeSrc = candidates[imgFallbackIdx] || photo.thumbnailUrl || photo.fullUrl;

              return (
                <img
                  key={`${photo.id}-${imgFallbackIdx}`}
                  src={activeSrc}
                  alt={photo.name}
                  referrerPolicy="no-referrer"
                  draggable={!watermarkEnabled}
                  onContextMenu={(e) => {
                    if (watermarkEnabled) e.preventDefault();
                  }}
                  className="max-h-[calc(100vh-8.5rem)] lg:max-h-[calc(100vh-5.5rem)] max-w-full w-auto h-auto object-contain select-none block"
                  onError={() => {
                    if (imgFallbackIdx < candidates.length - 1) {
                      setImgFallbackIdx(prev => prev + 1);
                    }
                  }}
                />
              );
            })()}

            <WatermarkOverlay
              enabled={watermarkEnabled}
              text={watermarkText}
              style={watermarkStyle}
              opacity={watermarkOpacity}
              variant="lightbox"
            />
          </div>

          {/* Navigation Arrows */}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Foto sebelumnya"
                className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 z-20 p-2 sm:p-3 rounded-lg bg-[#111114]/85 hover:bg-[#18181D] text-neutral-200 hover:text-white border border-white/[0.1] transition-studio active:scale-95"
                title="Foto Sebelumnya (Panah Kiri)"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Foto berikutnya"
                className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 z-20 p-2 sm:p-3 rounded-lg bg-[#111114]/85 hover:bg-[#18181D] text-neutral-200 hover:text-white border border-white/[0.1] transition-studio active:scale-95"
                title="Foto Berikutnya (Panah Kanan)"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Subtle Mobile Note Readout Overlay (when a note exists & mobile note sheet is closed) */}
          {!mobileNoteOpen && localNote.trim().length > 0 && (
            <button
              type="button"
              onClick={() => setMobileNoteOpen(true)}
              className="lg:hidden absolute bottom-3 left-3 right-3 z-20 px-3 py-2 rounded-lg bg-[#111114]/95 border border-[#C5A059]/40 text-left flex items-center gap-2"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
              <span className="text-xs text-neutral-200 truncate flex-1">{localNote}</span>
              <span className="text-[11px] text-[#C5A059] font-medium shrink-0">Edit</span>
            </button>
          )}
        </div>

        {/* MOBILE & TABLET BOTTOM CONTROLS + EXPANDABLE NOTE DRAWER (< lg) */}
        <div className="lg:hidden bg-[#111114] border-t border-white/[0.08] z-20 shrink-0">
          {/* Expandable Mobile Note Editor */}
          {mobileNoteOpen && (
            <div className="p-3.5 border-b border-white/[0.08] bg-[#0B0B0D] space-y-2.5 max-h-[52vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-xs font-serif font-semibold text-white flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>{viewMode === 'admin' ? 'Catatan Klien' : 'Catatan Revisi Foto'}</span>
                </span>
                <div className="flex items-center gap-3">
                  {isSavedNoteToast && (
                    <span className="text-xs text-[#C5A059] font-medium">Tersimpan</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      flushDirtyNote();
                      setMobileNoteOpen(false);
                    }}
                    className="text-xs text-neutral-400 hover:text-white px-2 py-1"
                  >
                    Tutup
                  </button>
                </div>
              </div>

              <textarea
                value={localNote}
                onChange={(e) => setLocalNote(e.target.value)}
                placeholder="Tulis catatan revisi / permintaan retouching untuk foto ini..."
                rows={3}
                className="w-full bg-[#111114] border border-white/[0.1] focus:border-[#C5A059] rounded-lg p-2.5 text-base sm:text-xs text-white placeholder-neutral-500 focus:outline-none resize-none font-sans"
              />

              {/* Quick tap suggestions on mobile */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {QUICK_NOTE_SUGGESTIONS.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAddQuickSuggestion(s)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#111114] hover:bg-white/[0.06] border border-white/[0.08] text-[11px] text-neutral-300 whitespace-nowrap shrink-0"
                  >
                    + {s}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                {localNote.trim().length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setLocalNote('')}
                    className="text-xs text-rose-400 hover:underline py-1"
                  >
                    Hapus catatan
                  </button>
                ) : (
                  <span className="text-[11px] text-neutral-500">Geser foto kiri/kanan untuk pindah</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleNoteSave();
                    setMobileNoteOpen(false);
                  }}
                  className="px-4 py-2 bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs rounded-lg whitespace-nowrap"
                >
                  Simpan Catatan
                </button>
              </div>
            </div>
          )}

          {/* Slim Thumbnail Strip on Tablet (sm to md) */}
          {photos.length > 1 && (
            <div className="hidden sm:flex items-center gap-1.5 px-4 pt-2 pb-1 overflow-x-auto scrollbar-none">
              {photos.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleJumpPhoto(p)}
                  className={`w-9 h-9 rounded overflow-hidden shrink-0 border transition-studio ${
                    p.id === photo.id
                      ? 'border-[#C5A059] ring-1 ring-[#C5A059]'
                      : p.selected
                        ? 'border-[#C5A059]/60 opacity-85'
                        : 'border-white/[0.08] opacity-50 hover:opacity-100'
                  }`}
                  title={`#${idx + 1} · ${p.name}`}
                >
                  <img
                    src={p.thumbnailUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const fallback = getOptimizedDriveSources(p.thumbnailUrl, p.fullUrl).proxyThumbnail;
                      if (fallback && e.currentTarget.src !== fallback && !e.currentTarget.dataset.retried) {
                        e.currentTarget.dataset.retried = '1';
                        e.currentTarget.src = fallback;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Touch-Friendly 1-Row Mobile Action Dock */}
          <div className="px-3 py-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSelect(photo.id)}
              className={`flex-1 min-h-[42px] px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-2 transition-studio active:scale-95 whitespace-nowrap ${
                photo.selected
                  ? 'bg-[#C5A059] text-[#08080A]'
                  : 'bg-[#08080A] text-white border border-white/[0.12]'
              }`}
            >
              <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                photo.selected ? 'bg-[#08080A] text-[#C5A059]' : 'border border-neutral-400'
              }`}>
                {photo.selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
              <span>{photo.selected ? 'Terpilih' : 'Pilih Foto'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(photo.id)}
              className={`min-h-[42px] px-3.5 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 transition-studio active:scale-95 whitespace-nowrap shrink-0 ${
                photo.favorite
                  ? 'bg-[#C5A059] text-[#08080A] font-semibold'
                  : 'bg-[#08080A] text-neutral-300 border border-white/[0.12]'
              }`}
              title="Favoritkan foto"
            >
              <Heart className={`w-4 h-4 ${photo.favorite ? 'fill-current' : ''}`} />
              <span className="hidden xs:inline">Favorit</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNoteOpen(!mobileNoteOpen)}
              className={`min-h-[42px] px-3.5 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 transition-studio active:scale-95 whitespace-nowrap shrink-0 border ${
                mobileNoteOpen || hasSavedNote
                  ? 'bg-[#C5A059]/15 border-[#C5A059]/60 text-[#C5A059]'
                  : 'bg-[#08080A] border-white/[0.12] text-neutral-200'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>{hasSavedNote ? 'Edit Catatan' : 'Catatan'}</span>
            </button>
          </div>
        </div>

        {/* DESKTOP RIGHT SIDEBAR: Controls & Notes (lg and up) */}
        <div className="hidden lg:flex w-80 xl:w-96 bg-[#111114] border-l border-white/[0.08] p-5 flex-col justify-between overflow-y-auto z-10 shrink-0">
          <div>
            <div className="pb-4 border-b border-white/[0.06] mb-4">
              <span className="text-[11px] uppercase tracking-wider text-neutral-400">
                Status Kurasi Foto
              </span>
              <p className={`text-sm font-serif font-semibold mt-0.5 ${photo.selected ? 'text-[#C5A059]' : 'text-neutral-200'}`}>
                {photo.selected ? 'Terpilih untuk Album / Edit' : 'Belum Dipilih'}
              </p>
            </div>

            {/* Quick Action Buttons (Select + Favorite) */}
            <div className="grid grid-cols-2 gap-2.5 mb-5">
              <button
                type="button"
                onClick={() => onToggleSelect(photo.id)}
                className={`py-2.5 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-2 transition-studio active:scale-95 whitespace-nowrap ${
                  photo.selected
                    ? 'bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A]'
                    : 'bg-[#08080A] hover:bg-white/[0.04] text-neutral-200 border border-white/[0.08]'
                }`}
              >
                <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                  photo.selected ? 'bg-[#08080A] text-[#C5A059]' : 'border border-neutral-400'
                }`}>
                  {photo.selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span>{photo.selected ? 'Batalkan Pilih' : 'Pilih (Space)'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(photo.id)}
                className={`py-2.5 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-2 transition-studio active:scale-95 whitespace-nowrap ${
                  photo.favorite
                    ? 'bg-[#C5A059] text-[#08080A]'
                    : 'bg-[#08080A] hover:bg-white/[0.04] text-neutral-300 hover:text-white border border-white/[0.08]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${photo.favorite ? 'fill-current' : ''}`} />
                <span>{photo.favorite ? 'Favorit' : 'Favorit (F)'}</span>
              </button>
            </div>

            {/* Client Notes Area */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-serif uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>{viewMode === 'admin' ? 'Catatan Klien' : 'Catatan Revisi / Retouching'}</span>
                </label>
                {isSavedNoteToast && (
                  <span className="text-xs text-[#C5A059] font-medium">
                    Tersimpan
                  </span>
                )}
              </div>

              <textarea
                ref={noteInputRef}
                value={localNote}
                onChange={(e) => setLocalNote(e.target.value)}
                placeholder="Contoh: Tolong hilangkan orang di background kiri, rapikan rambut, crop vertikal..."
                rows={4}
                className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg p-3 text-xs text-white placeholder-neutral-500 focus:outline-none transition-studio leading-relaxed resize-none font-sans"
              />

              {/* Quick Suggestions */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_NOTE_SUGGESTIONS.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAddQuickSuggestion(s)}
                    className="text-[11px] px-2 py-1 rounded bg-[#08080A] hover:bg-white/[0.05] border border-white/[0.06] text-neutral-400 hover:text-white transition-studio text-left"
                  >
                    + {s}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1 gap-2">
                <span className="text-[11px] text-neutral-500">
                  Otomatis tersimpan saat pindah foto.
                </span>
                <button
                  type="button"
                  onClick={handleNoteSave}
                  className="px-3.5 py-1.5 bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs rounded-lg transition-studio whitespace-nowrap shrink-0"
                >
                  Simpan
                </button>
              </div>
            </div>

            {/* Keyboard Shortcuts Hint */}
            <div className="mt-5 pt-4 border-t border-white/[0.06] text-[11px] text-neutral-400 space-y-1">
              <p className="font-serif font-semibold text-neutral-300 uppercase tracking-wider text-[10px] mb-1.5">Pintasan Keyboard</p>
              <div className="flex justify-between">
                <span>Pindah Foto</span>
                <span className="font-mono text-neutral-300">← / →</span>
              </div>
              <div className="flex justify-between">
                <span>Pilih / Batal Pilih</span>
                <span className="font-mono text-neutral-300">Spasi</span>
              </div>
              <div className="flex justify-between">
                <span>Favorit</span>
                <span className="font-mono text-neutral-300">F</span>
              </div>
              <div className="flex justify-between">
                <span>Tulis Catatan</span>
                <span className="font-mono text-neutral-300">N</span>
              </div>
              <div className="flex justify-between">
                <span>Tutup Preview</span>
                <span className="font-mono text-neutral-300">Esc</span>
              </div>
            </div>
          </div>

          {/* Bottom Thumbnails Strip */}
          <div className="pt-4 border-t border-white/[0.06] mt-4">
            <span className="text-[11px] font-serif uppercase tracking-wider text-neutral-400 block mb-2">
              Navigasi Cepat ({photos.length} Foto)
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {photos.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleJumpPhoto(p)}
                  onContextMenu={(e) => {
                    if (watermarkEnabled) e.preventDefault();
                  }}
                  className={`w-10 h-10 rounded-lg overflow-hidden shrink-0 border transition-studio ${
                    p.id === photo.id 
                      ? 'border-[#C5A059] ring-1 ring-[#C5A059]' 
                      : p.selected 
                        ? 'border-[#C5A059]/60 opacity-90' 
                        : 'border-white/[0.08] opacity-50 hover:opacity-100'
                  }`}
                  title={`#${idx + 1} - ${p.name}`}
                >
                  <img
                    src={p.thumbnailUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    draggable={!watermarkEnabled}
                    onError={(e) => {
                      const fallback = getOptimizedDriveSources(p.thumbnailUrl, p.fullUrl).proxyThumbnail;
                      if (fallback && e.currentTarget.src !== fallback && !e.currentTarget.dataset.retried) {
                        e.currentTarget.dataset.retried = '1';
                        e.currentTarget.src = fallback;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
