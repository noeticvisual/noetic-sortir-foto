import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  Heart,
  MessageSquare,
  Send,
  BookOpen,
  Columns2,
  Square,
  Maximize2,
  RotateCcw
} from 'lucide-react';
import { PhotoItem, ProofingSession, ViewMode, WatermarkStyle } from '../types';
import { DriveImage } from './DriveImage';
import { WatermarkOverlay } from './WatermarkOverlay';

interface AlbumBookViewProps {
  isOpen: boolean;
  session: ProofingSession;
  photos: PhotoItem[];
  initialPhotoId?: string | null;
  viewMode: ViewMode;
  onClose: () => void;
  onToggleSelect: (photoId: string) => void;
  onToggleFavorite: (photoId: string) => void;
  onOpenNotes: (photo: PhotoItem) => void;
  onOpenLightbox: (photo: PhotoItem) => void;
  onSubmitSelection?: () => void;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  watermarkStyle?: WatermarkStyle;
  watermarkOpacity?: number;
  disableKeyboard?: boolean;
}

type AlbumSlide =
  | { kind: 'cover' }
  | { kind: 'spread'; photos: { photo: PhotoItem; number: number }[] }
  | { kind: 'summary' };

export const AlbumBookView: React.FC<AlbumBookViewProps> = ({
  isOpen,
  session,
  photos,
  initialPhotoId = null,
  viewMode,
  onClose,
  onToggleSelect,
  onToggleFavorite,
  onOpenNotes,
  onOpenLightbox,
  onSubmitSelection,
  watermarkEnabled = false,
  watermarkText = 'noetic.visual',
  watermarkStyle = 'diagonal-tiled',
  watermarkOpacity = 35,
  disableKeyboard = false
}) => {
  const [spreadMode, setSpreadMode] = useState<'spread' | 'single'>('spread');
  const [slideIndex, setSlideIndex] = useState(0);
  const [turnDirection, setTurnDirection] = useState<'next' | 'prev'>('next');
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const slides: AlbumSlide[] = useMemo(() => {
    const result: AlbumSlide[] = [{ kind: 'cover' }];

    if (spreadMode === 'single') {
      photos.forEach((photo, idx) => {
        result.push({ kind: 'spread', photos: [{ photo, number: idx + 1 }] });
      });
    } else {
      // Pair photos immediately into 2-page hardcover spreads across desktop and mobile
      let i = 0;
      while (i < photos.length) {
        const remaining = photos.length - i;
        if (remaining >= 2) {
          result.push({
            kind: 'spread',
            photos: [
              { photo: photos[i], number: i + 1 },
              { photo: photos[i + 1], number: i + 2 }
            ]
          });
          i += 2;
        } else {
          result.push({ kind: 'spread', photos: [{ photo: photos[i], number: i + 1 }] });
          i += 1;
        }
      }
    }

    result.push({ kind: 'summary' });
    return result;
  }, [photos, spreadMode]);

  // Jump cleanly to the cover or requested photo whenever the Album Book opens
  useEffect(() => {
    if (!isOpen) return;
    if (initialPhotoId) {
      const targetIdx = slides.findIndex(
        s => s.kind === 'spread' && s.photos.some(item => item.photo.id === initialPhotoId)
      );
      setSlideIndex(targetIdx >= 0 ? targetIdx : 0);
    } else {
      setSlideIndex(0);
    }
  }, [isOpen, initialPhotoId]);

  // Keep slideIndex valid when switching between 1-photo & 2-photo spread mode or filtering
  useEffect(() => {
    if (slideIndex >= slides.length) {
      setSlideIndex(Math.max(0, slides.length - 1));
    }
  }, [slideIndex, slides.length]);

  // Lock background page scroll while album book is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const goPrev = () => {
    setTurnDirection('prev');
    setSlideIndex(prev => Math.max(0, prev - 1));
  };

  const goNext = () => {
    setTurnDirection('next');
    setSlideIndex(prev => Math.min(slides.length - 1, prev + 1));
  };

  // Keyboard page turning (paused while Lightbox / Note / Submit modal is open above)
  useEffect(() => {
    if (!isOpen || disableKeyboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'TEXTAREA' || document.activeElement?.tagName === 'INPUT') {
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, disableKeyboard, slides.length, onClose]);

  if (!isOpen) return null;

  const currentSlide = slides[slideIndex] || slides[0];
  const selectedPhotos = session.photos.filter(p => p.selected);
  const favoriteCount = session.photos.filter(p => p.favorite).length;
  const notesCount = session.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;
  const quota = session.targetQuota || 20;
  const coverPhoto =
    photos.find(p => p.favorite && p.selected) ||
    photos.find(p => p.selected) ||
    photos[0];

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && slideIndex < slides.length - 1) goNext();
      else if (dx > 0 && slideIndex > 0) goPrev();
    }
  };

  const slideLabel =
    currentSlide.kind === 'cover'
      ? 'Sampul'
      : currentSlide.kind === 'summary'
        ? 'Ringkasan'
        : currentSlide.photos.length === 2
          ? `Hal. ${currentSlide.photos[0].number}–${currentSlide.photos[1].number}`
          : `Hal. ${currentSlide.photos[0].number}`;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#08080A] text-[#EDEDED] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`Mode Album ${session.title}`}
    >
      {/* Clean Single-Row Album Top Bar */}
      <div className="h-14 px-2.5 sm:px-6 border-b border-white/[0.08] bg-[#0B0B0E] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[#C5A059] shrink-0" />
          <span className="hidden sm:inline font-serif italic text-[#C5A059] text-sm whitespace-nowrap shrink-0">
            noetic.visual
          </span>
          <span className="hidden md:inline text-neutral-700 shrink-0" aria-hidden="true">·</span>
          <span className="hidden md:inline text-xs text-neutral-300 truncate max-w-[220px]">
            {session.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* 2-page Spread vs 1-Photo toggle (accessible on phone, tablet, and desktop) */}
          <div className="flex items-center gap-0.5 bg-[#111114] border border-white/[0.08] p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setSpreadMode('spread')}
              className={`px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-medium inline-flex items-center gap-1 transition-studio whitespace-nowrap ${
                spreadMode === 'spread'
                  ? 'bg-white/[0.1] text-[#C5A059]'
                  : 'text-neutral-400 hover:text-white'
              }`}
              title="Tampilan 2 halaman berdampingan seperti buku album"
              aria-label="Mode Spread 2 halaman"
              aria-pressed={spreadMode === 'spread'}
            >
              <Columns2 className="w-3.5 h-3.5 shrink-0" />
              <span>Spread</span>
            </button>
            <button
              type="button"
              onClick={() => setSpreadMode('single')}
              className={`px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-medium inline-flex items-center gap-1 transition-studio whitespace-nowrap ${
                spreadMode === 'single'
                  ? 'bg-white/[0.1] text-[#C5A059]'
                  : 'text-neutral-400 hover:text-white'
              }`}
              title="Tampilan 1 foto penuh per halaman"
              aria-label="Mode 1 foto penuh"
              aria-pressed={spreadMode === 'single'}
            >
              <Square className="w-3.5 h-3.5 shrink-0" />
              <span>1 Foto</span>
            </button>
          </div>

          <span className="text-[11px] sm:text-xs font-mono tabular-nums text-neutral-400 px-1 whitespace-nowrap">
            <span className="text-[#C5A059] font-medium">{selectedPhotos.length}</span>/{quota}
            <span className="hidden sm:inline"> dipilih</span>
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Keluar dari mode album"
            className="px-2 sm:px-3 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-neutral-200 hover:text-white border border-white/[0.08] text-xs font-medium inline-flex items-center gap-1.5 transition-studio whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>

      {/* Main Album Table / Canvas */}
      <div
        className="flex-1 min-h-0 relative flex items-center justify-center px-3 sm:px-10 lg:px-14 py-4 sm:py-6 overflow-y-auto"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Previous Page Arrow (Desktop & Tablet) */}
        <button
          type="button"
          onClick={goPrev}
          disabled={slideIndex === 0}
          aria-label="Halaman sebelumnya"
          className="hidden sm:inline-flex absolute left-2.5 lg:left-5 top-1/2 -translate-y-1/2 z-20 p-3 rounded-lg bg-[#111114]/90 hover:bg-[#18181D] disabled:opacity-25 disabled:pointer-events-none text-neutral-200 hover:text-[#C5A059] border border-white/[0.1] transition-studio active:scale-95"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Next Page Arrow (Desktop & Tablet) */}
        <button
          type="button"
          onClick={goNext}
          disabled={slideIndex >= slides.length - 1}
          aria-label="Halaman berikutnya"
          className="hidden sm:inline-flex absolute right-2.5 lg:right-5 top-1/2 -translate-y-1/2 z-20 p-3 rounded-lg bg-[#111114]/90 hover:bg-[#18181D] disabled:opacity-25 disabled:pointer-events-none text-neutral-200 hover:text-[#C5A059] border border-white/[0.1] transition-studio active:scale-95"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Animated Album Page Container */}
        <div
          key={`${slideIndex}-${spreadMode}`}
          className={`w-full max-w-6xl mx-auto transition-studio ${
            turnDirection === 'next' ? 'animate-[albumTurnNext_220ms_ease-out]' : 'animate-[albumTurnPrev_220ms_ease-out]'
          }`}
        >
          {/* SLIDE: COVER PAGE */}
          {currentSlide.kind === 'cover' && (
            <div className="relative max-w-4xl mx-auto pr-1 sm:pr-1.5">
              {/* Subtle closed-book page block edge on the right */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-2 bottom-2 right-0 w-1.5 rounded-r-lg bg-[#1B1B22] border-y border-r border-white/[0.1]"
              />
              <div className="relative bg-[#0E0E11] border border-white/[0.12] rounded-xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12 items-stretch">
                {/* Subtle hardcover binding crease along the left edge */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-3 sm:left-4 w-px bg-white/[0.07] z-20"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/45 to-transparent z-10"
                />
                <div className="md:col-span-6 p-6 pl-8 sm:p-10 sm:pl-12 lg:p-12 flex flex-col justify-between gap-6 sm:gap-8 text-center md:text-left order-2 md:order-1">
                <div className="space-y-4">
                  <span className="font-serif italic text-[#C5A059] text-base tracking-wide block">
                    noetic.visual
                  </span>
                  <div className="w-12 h-px bg-[#C5A059]/60 mx-auto md:mx-0" />
                  <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-white font-medium tracking-tight leading-[1.08]">
                    {session.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                    Edisi Kurasi Galeri · <span className="text-neutral-200">{session.clientName}</span>
                  </p>
                </div>

                <div className="space-y-5">
                  <p className="text-xs font-mono tabular-nums text-neutral-500">
                    {photos.length} foto · Target {quota} foto pilihan
                  </p>
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={slides.length <= 1}
                    className="w-full md:w-auto px-6 py-3 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-studio active:scale-95 whitespace-nowrap"
                  >
                    <span>Mulai Membuka Album</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {coverPhoto ? (
                <div className="md:col-span-6 relative aspect-[4/3] md:aspect-auto md:min-h-[420px] bg-[#08080A] overflow-hidden order-1 md:order-2">
                  <DriveImage
                    src={coverPhoto.fullUrl || coverPhoto.thumbnailUrl}
                    originalUrl={coverPhoto.thumbnailUrl}
                    alt={coverPhoto.name}
                    priority
                    protectImage={watermarkEnabled}
                    className="w-full h-full"
                  />
                  <WatermarkOverlay
                    enabled={watermarkEnabled}
                    text={watermarkText}
                    style={watermarkStyle}
                    opacity={watermarkOpacity}
                    variant="card"
                  />
                </div>
              ) : (
                <div className="md:col-span-6 bg-[#111114] min-h-[260px] flex items-center justify-center text-xs text-neutral-500 order-1 md:order-2">
                  Belum ada foto pada album ini.
                </div>
              )}
              </div>
            </div>
          )}

          {/* SLIDE: SINGLE PLATE OR 2-PAGE SPREAD */}
          {currentSlide.kind === 'spread' && (() => {
            const isTwoPageSpread = currentSlide.photos.length === 2;
            return (
              <div className={`relative ${isTwoPageSpread ? 'px-1 sm:px-2' : 'max-w-4xl mx-auto'}`}>
                {/* Stacked hardcover page edges flanking the open album */}
                {isTwoPageSpread && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2 bottom-2 left-0 w-1.5 sm:w-2.5 rounded-l-lg bg-[#1A1A20] border-y border-l border-white/[0.1]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2 bottom-2 right-0 w-1.5 sm:w-2.5 rounded-r-lg bg-[#1A1A20] border-y border-r border-white/[0.1]"
                    />
                  </>
                )}

                <div
                  className={`relative bg-[#101014] border border-white/[0.12] rounded-lg sm:rounded-xl shadow-2xl overflow-hidden ${
                    isTwoPageSpread ? 'p-2 sm:p-5 lg:p-8' : 'p-3 sm:p-6 lg:p-8'
                  }`}
                >
                  {/* Realistic center album binding spine crease on ALL screen sizes */}
                  {isTwoPageSpread && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-5 sm:w-10 bg-gradient-to-r from-transparent via-black/75 to-transparent z-10"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-px bg-white/[0.08] z-10"
                      />
                    </>
                  )}

                  <div
                    className={
                      isTwoPageSpread
                        ? 'grid grid-cols-2 gap-3 sm:gap-6 lg:gap-10 items-stretch'
                        : 'w-full'
                    }
                  >
                    {currentSlide.photos.map(({ photo, number }, colIdx) => {
                      const hasNote = Boolean(photo.clientNote && photo.clientNote.trim().length > 0);
                      const isLeftPage = isTwoPageSpread && colIdx === 0;
                      const isRightPage = isTwoPageSpread && colIdx === 1;
                      return (
                        <div
                          key={photo.id}
                          className={`flex flex-col gap-2 sm:gap-3 min-w-0 ${
                            isLeftPage ? 'pr-0.5 sm:pr-1' : isRightPage ? 'pl-0.5 sm:pl-1' : ''
                          }`}
                        >
                          {/* Matted Photo Plate */}
                          <div
                            className={`relative w-full overflow-hidden rounded-md sm:rounded-lg bg-[#08080A] border transition-studio cursor-pointer flex items-center justify-center ${
                              isTwoPageSpread
                                ? 'aspect-[3/4] min-h-[210px] max-h-[58vh] sm:aspect-auto sm:h-[52vh] lg:h-[60vh]'
                                : 'h-[52vh] sm:h-[60vh] lg:h-[65vh]'
                            } ${
                              photo.selected
                                ? 'border-[#C5A059] ring-1 ring-[#C5A059]/45'
                                : 'border-white/[0.08] hover:border-white/[0.22]'
                            }`}
                            onClick={() => onOpenLightbox(photo)}
                            onContextMenu={(e) => {
                              if (watermarkEnabled) e.preventDefault();
                            }}
                          >
                            <DriveImage
                              src={photo.fullUrl || photo.thumbnailUrl}
                              originalUrl={photo.thumbnailUrl}
                              alt={photo.name}
                              priority
                              objectFit="contain"
                              protectImage={watermarkEnabled}
                              sizes={isTwoPageSpread ? '46vw' : '85vw'}
                            />

                            {/* Faint inner page curvature shadow toward the spine */}
                            {isLeftPage && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 right-0 w-4 sm:w-8 bg-gradient-to-l from-black/35 to-transparent"
                              />
                            )}
                            {isRightPage && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-4 sm:w-8 bg-gradient-to-r from-black/35 to-transparent"
                              />
                            )}

                            <WatermarkOverlay
                              enabled={watermarkEnabled}
                              text={watermarkText}
                              style={watermarkStyle}
                              opacity={watermarkOpacity}
                              variant="lightbox"
                            />

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenLightbox(photo);
                              }}
                              className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 z-10 p-1.5 sm:p-2 rounded-md sm:rounded-lg bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-200 hover:text-white border border-white/[0.12] transition-studio"
                              title="Zoom layar penuh"
                              aria-label="Zoom layar penuh"
                            >
                              <Maximize2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            </button>
                          </div>

                          {/* Clean Page Folio & Action Controls Under Each Photo */}
                          <div className={`flex flex-col gap-1.5 sm:gap-2 pt-0.5 px-0.5 ${isTwoPageSpread ? '' : 'sm:flex-row sm:items-center sm:justify-between'}`}>
                            <div className={`min-w-0 ${isRightPage ? 'text-right sm:text-left' : ''}`}>
                              <div className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-mono text-neutral-400 min-w-0 ${isRightPage ? 'justify-end sm:justify-start' : ''}`}>
                                <span className="tabular-nums text-[#C5A059] shrink-0">
                                  {String(number).padStart(2, '0')}
                                </span>
                                <span className="text-neutral-700 shrink-0" aria-hidden="true">·</span>
                                <span className="truncate">{photo.name}</span>
                              </div>
                              {hasNote && (
                                <p className="text-[11px] sm:text-xs text-neutral-300 mt-0.5 line-clamp-1">
                                  {photo.clientNote}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => onToggleSelect(photo.id)}
                                className={`min-h-[34px] sm:min-h-[38px] px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[11px] sm:text-xs font-medium inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-studio active:scale-95 whitespace-nowrap ${
                                  isTwoPageSpread ? 'flex-1 sm:flex-none min-w-0' : 'shrink-0'
                                } ${
                                  photo.selected
                                    ? 'bg-[#C5A059] text-[#08080A] font-semibold'
                                    : 'bg-[#08080A] hover:bg-white/[0.06] text-neutral-200 border border-white/[0.12]'
                                }`}
                              >
                                <span
                                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                                    photo.selected ? 'bg-[#08080A] text-[#C5A059]' : 'border border-neutral-400'
                                  }`}
                                >
                                  {photo.selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </span>
                                <span className="truncate">{photo.selected ? (isTwoPageSpread ? 'Dipilih' : 'Terpilih') : 'Pilih'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onToggleFavorite(photo.id)}
                                className={`min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] p-1.5 sm:p-2 rounded-md sm:rounded-lg inline-flex items-center justify-center transition-studio active:scale-95 shrink-0 ${
                                  photo.favorite
                                    ? 'bg-[#C5A059] text-[#08080A]'
                                    : 'bg-[#08080A] hover:bg-white/[0.06] text-neutral-300 border border-white/[0.12]'
                                }`}
                                title={photo.favorite ? 'Hapus favorit' : 'Favoritkan'}
                                aria-label={photo.favorite ? 'Hapus favorit' : 'Favoritkan'}
                              >
                                <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${photo.favorite ? 'fill-current' : ''}`} />
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenNotes(photo)}
                                title={hasNote ? 'Edit catatan' : 'Tambah catatan'}
                                aria-label={hasNote ? 'Edit catatan' : 'Tambah catatan'}
                                className={`min-h-[34px] min-w-[34px] sm:min-h-[38px] px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-studio whitespace-nowrap shrink-0 border ${
                                  hasNote
                                    ? 'bg-[#C5A059]/15 border-[#C5A059]/45 text-[#C5A059]'
                                    : 'bg-[#08080A] hover:bg-white/[0.06] border-white/[0.12] text-neutral-200'
                                }`}
                              >
                                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                                <span className={isTwoPageSpread ? 'hidden sm:inline' : ''}>
                                  {hasNote ? 'Edit' : 'Catatan'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* SLIDE: CLOSING SUMMARY PAGE */}
          {currentSlide.kind === 'summary' && (
            <div className="max-w-3xl mx-auto bg-[#0E0E11] border border-white/[0.1] rounded-xl p-6 sm:p-10 shadow-2xl text-center space-y-6">
              <div className="space-y-2.5">
                <span className="font-serif italic text-[#C5A059] text-sm tracking-wide block">
                  noetic.visual
                </span>
                <h2 className="font-serif text-2xl sm:text-4xl text-white font-medium tracking-tight">
                  Ringkasan Kurasi Anda
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400 max-w-md mx-auto leading-relaxed">
                  Anda telah meninjau seluruh halaman album <strong className="text-neutral-200">{session.title}</strong>. Berikut ringkasan foto yang sudah dipilih.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm font-mono tabular-nums py-4 border-y border-white/[0.08]">
                <span>
                  <strong className="text-[#C5A059] text-base">{selectedPhotos.length}</strong> / {quota} dipilih
                </span>
                <span className="text-neutral-700" aria-hidden="true">·</span>
                <span>
                  <strong className="text-white text-base">{favoriteCount}</strong> favorit
                </span>
                <span className="text-neutral-700" aria-hidden="true">·</span>
                <span>
                  <strong className="text-white text-base">{notesCount}</strong> catatan
                </span>
              </div>

              {selectedPhotos.length > 0 && (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-52 overflow-y-auto p-1">
                  {selectedPhotos.slice(0, 12).map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onOpenLightbox(p)}
                      className="aspect-[3/4] rounded-md overflow-hidden bg-[#08080A] border border-[#C5A059]/40 hover:border-[#C5A059] transition-studio"
                      title={p.name}
                    >
                      <DriveImage
                        src={p.thumbnailUrl}
                        originalUrl={p.fullUrl}
                        alt={p.name}
                        protectImage={watermarkEnabled}
                      />
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                {viewMode === 'client' && onSubmitSelection && (
                  <button
                    type="button"
                    onClick={onSubmitSelection}
                    className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-studio active:scale-95 whitespace-nowrap"
                  >
                    <Send className="w-4 h-4" />
                    <span>Konfirmasi Pilihan ke WA Admin</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setTurnDirection('prev');
                    setSlideIndex(0);
                  }}
                  className="w-full sm:w-auto px-5 py-3 rounded-lg bg-[#08080A] hover:bg-white/[0.06] text-neutral-200 border border-white/[0.1] font-medium text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-studio whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi dari Sampul</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Album Bottom Navigation & Progress Rail */}
      <div className="h-14 sm:h-16 px-3 sm:px-6 border-t border-white/[0.08] bg-[#0B0B0E] flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={goPrev}
          disabled={slideIndex === 0}
          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] disabled:opacity-30 disabled:pointer-events-none text-neutral-200 border border-white/[0.08] text-xs font-medium inline-flex items-center gap-1 transition-studio whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Sebelumnya</span>
        </button>

        {/* Progress Track & Page Number */}
        <div className="flex-1 max-w-md flex flex-col items-center gap-1.5 min-w-0">
          <div className="text-[11px] font-mono tabular-nums text-neutral-400 whitespace-nowrap">
            <span className="text-neutral-100">{slideLabel}</span>
            <span className="text-neutral-600 mx-1.5">·</span>
            <span>{slideIndex + 1} / {slides.length}</span>
          </div>
          <div className="w-full flex items-center gap-1">
            {slides.length <= 24 ? (
              slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setTurnDirection(idx >= slideIndex ? 'next' : 'prev');
                    setSlideIndex(idx);
                  }}
                  aria-label={`Pindah ke slide ${idx + 1}`}
                  className={`h-1.5 flex-1 rounded-full transition-studio ${
                    idx === slideIndex
                      ? 'bg-[#C5A059]'
                      : idx < slideIndex
                        ? 'bg-[#C5A059]/40 hover:bg-[#C5A059]/70'
                        : 'bg-white/[0.1] hover:bg-white/[0.25]'
                  }`}
                />
              ))
            ) : (
              <div className="w-full h-1.5 rounded-full bg-white/[0.1] overflow-hidden">
                <div
                  className="h-full bg-[#C5A059] rounded-full transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${(slideIndex + 1) / Math.max(1, slides.length)})` }}
                />
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={slideIndex >= slides.length - 1}
          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-30 disabled:pointer-events-none text-[#08080A] font-semibold text-xs inline-flex items-center gap-1 transition-studio whitespace-nowrap shrink-0"
        >
          <span className="hidden sm:inline">Berikutnya</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
