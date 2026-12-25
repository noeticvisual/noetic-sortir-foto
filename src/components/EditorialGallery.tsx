import React, { useState, useCallback, useMemo } from 'react';
import { Check, Heart, MessageSquare, BookOpen, Maximize2, Copy, CheckCheck } from 'lucide-react';
import { PhotoItem, WatermarkStyle } from '../types';
import { DriveImage } from './DriveImage';
import { WatermarkOverlay } from './WatermarkOverlay';

interface EditorialGalleryProps {
  photos: PhotoItem[];
  onToggleSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onOpenNotes: (photo: PhotoItem) => void;
  onOpenLightbox: (photo: PhotoItem) => void;
  onOpenAlbumAt: (photoId: string) => void;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  watermarkStyle?: WatermarkStyle;
  watermarkOpacity?: number;
}

type Orientation = 'landscape' | 'portrait' | 'square';

interface EditorialBlock {
  kind: 'feature' | 'diptych' | 'triptych' | 'asymmetric';
  items: { photo: PhotoItem; globalIndex: number }[];
}

function buildEditorialBlocks(photos: PhotoItem[]): EditorialBlock[] {
  const blocks: EditorialBlock[] = [];
  let i = 0;
  let patternStep = 0;

  while (i < photos.length) {
    const remaining = photos.length - i;

    if (remaining === 1) {
      blocks.push({
        kind: 'feature',
        items: [{ photo: photos[i], globalIndex: i }]
      });
      i += 1;
      break;
    }

    if (remaining === 2) {
      blocks.push({
        kind: 'diptych',
        items: [
          { photo: photos[i], globalIndex: i },
          { photo: photos[i + 1], globalIndex: i + 1 }
        ]
      });
      i += 2;
      break;
    }

    const pattern = patternStep % 4;
    if (pattern === 0) {
      // Opening hero plate
      blocks.push({
        kind: 'feature',
        items: [{ photo: photos[i], globalIndex: i }]
      });
      i += 1;
    } else if (pattern === 1) {
      // Balanced 2-photo album spread
      blocks.push({
        kind: 'diptych',
        items: [
          { photo: photos[i], globalIndex: i },
          { photo: photos[i + 1], globalIndex: i + 1 }
        ]
      });
      i += 2;
    } else if (pattern === 2 && remaining >= 3) {
      // Quiet 3-photo contact sheet row
      blocks.push({
        kind: 'triptych',
        items: [
          { photo: photos[i], globalIndex: i },
          { photo: photos[i + 1], globalIndex: i + 1 },
          { photo: photos[i + 2], globalIndex: i + 2 }
        ]
      });
      i += 3;
    } else {
      // Asymmetric editorial spread (large + companion)
      blocks.push({
        kind: 'asymmetric',
        items: [
          { photo: photos[i], globalIndex: i },
          { photo: photos[i + 1], globalIndex: i + 1 }
        ]
      });
      i += 2;
    }
    patternStep += 1;
  }

  return blocks;
}

interface EditorialFrameProps {
  photo: PhotoItem;
  index: number;
  aspectClass: string;
  onToggleSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onOpenNotes: (photo: PhotoItem) => void;
  onOpenLightbox: (photo: PhotoItem) => void;
  onOpenAlbumAt: (photoId: string) => void;
  onDimensions: (id: string, w: number, h: number) => void;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  watermarkStyle?: WatermarkStyle;
  watermarkOpacity?: number;
  compactMeta?: boolean;
  wideSlot?: boolean;
}

const EditorialFrame: React.FC<EditorialFrameProps> = ({
  photo,
  index,
  aspectClass,
  onToggleSelect,
  onToggleFavorite,
  onOpenNotes,
  onOpenLightbox,
  onOpenAlbumAt,
  onDimensions,
  watermarkEnabled = false,
  watermarkText = 'noetic.visual',
  watermarkStyle = 'diagonal-tiled',
  watermarkOpacity = 35,
  compactMeta = false,
  wideSlot = false
}) => {
  const [copied, setCopied] = useState(false);
  const hasNote = Boolean(photo.clientNote && photo.clientNote.trim().length > 0);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(photo.name);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <figure className="group flex flex-col gap-2.5 sm:gap-3 min-w-0">
      {/* Matte Gallery Frame */}
      <div
        className={`relative w-full overflow-hidden rounded-lg bg-[#0E0E11] border transition-studio cursor-pointer ${
          photo.selected
            ? 'border-[#C5A059] ring-1 ring-[#C5A059]/35'
            : 'border-white/[0.08] hover:border-white/[0.2]'
        } ${aspectClass}`}
        onClick={() => onOpenLightbox(photo)}
        onContextMenu={(e) => {
          if (watermarkEnabled) e.preventDefault();
        }}
      >
        <DriveImage
          src={wideSlot ? (photo.fullUrl || photo.thumbnailUrl) : photo.thumbnailUrl}
          originalUrl={photo.fullUrl}
          alt={photo.name}
          priority={photo.selected || index < 6}
          protectImage={watermarkEnabled}
          onDimensions={(w, h) => onDimensions(photo.id, w, h)}
          sizes={wideSlot ? '(max-width: 1024px) 100vw, 80vw' : '(max-width: 640px) 100vw, 50vw'}
          className="transition-transform duration-500 ease-out group-hover:scale-[1.025]"
        />

        <WatermarkOverlay
          enabled={watermarkEnabled}
          text={watermarkText}
          style={watermarkStyle}
          opacity={watermarkOpacity}
          variant={wideSlot ? 'lightbox' : 'card'}
        />

        {/* Subtle Top Scrim for Selection Controls */}
        <div
          className={`absolute inset-0 pointer-events-none transition-opacity duration-200 ${
            photo.selected
              ? 'bg-gradient-to-b from-black/50 via-transparent to-black/20'
              : 'bg-gradient-to-b from-black/45 via-transparent to-transparent opacity-85 group-hover:opacity-100'
          }`}
        />

        {/* Floating Selection Bar */}
        <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3.5 sm:left-3.5 sm:right-3.5 flex items-center justify-between gap-2 z-10">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(photo.id);
            }}
            className={`min-h-[34px] sm:min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-studio active:scale-95 whitespace-nowrap shrink-0 ${
              photo.selected
                ? 'bg-[#C5A059] text-[#08080A] font-semibold'
                : 'bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-100 border border-white/[0.15]'
            }`}
            title={photo.selected ? 'Batalkan pilihan' : 'Pilih foto ini'}
          >
            <span
              className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                photo.selected ? 'bg-[#08080A] text-[#C5A059]' : 'border border-neutral-300'
              }`}
            >
              {photo.selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span>{photo.selected ? 'Terpilih' : 'Pilih'}</span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(photo.id);
              }}
              className={`min-h-[34px] min-w-[34px] sm:min-h-[36px] sm:min-w-[36px] p-2 rounded-lg inline-flex items-center justify-center transition-studio active:scale-95 ${
                photo.favorite
                  ? 'bg-[#C5A059] text-[#08080A]'
                  : 'bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-200 hover:text-[#C5A059] border border-white/[0.15]'
              }`}
              title={photo.favorite ? 'Hapus dari favorit' : 'Tandai favorit'}
              aria-label={photo.favorite ? 'Hapus dari favorit' : 'Tandai favorit'}
            >
              <Heart className={`w-3.5 h-3.5 ${photo.favorite ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAlbumAt(photo.id);
              }}
              className="hidden sm:inline-flex min-h-[36px] min-w-[36px] p-2 rounded-lg bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-200 hover:text-[#C5A059] border border-white/[0.15] transition-studio opacity-0 group-hover:opacity-100 items-center justify-center"
              title="Buka di Mode Album"
              aria-label="Buka di Mode Album"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenLightbox(photo);
              }}
              className="hidden sm:inline-flex min-h-[36px] min-w-[36px] p-2 rounded-lg bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-200 hover:text-white border border-white/[0.15] transition-studio opacity-0 group-hover:opacity-100 items-center justify-center"
              title="Perbesar foto"
              aria-label="Perbesar foto"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Quiet Unboxed Editorial Caption & Note Action */}
      <figcaption className="flex items-start justify-between gap-2 px-0.5 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-400 min-w-0">
            <span className="tabular-nums text-neutral-500 shrink-0">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="text-neutral-700 shrink-0" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleCopy}
              className="truncate hover:text-[#C5A059] transition-studio text-left"
              title={`Salin nama file: ${photo.name}`}
            >
              {photo.name}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="p-0.5 text-neutral-500 hover:text-white shrink-0"
              aria-label="Salin nama file"
              title="Salin nama file"
            >
              {copied ? <CheckCheck className="w-3 h-3 text-[#C5A059]" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>

          {hasNote && (
            <button
              type="button"
              onClick={() => onOpenNotes(photo)}
              className="mt-1 text-left flex items-start gap-1.5 text-xs text-neutral-300 hover:text-[#C5A059] transition-studio max-w-full"
            >
              <MessageSquare className="w-3 h-3 text-[#C5A059] shrink-0 mt-0.5" />
              <span className="line-clamp-1 leading-snug">{photo.clientNote}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenNotes(photo)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] transition-studio whitespace-nowrap shrink-0 ${
            hasNote
              ? 'text-[#C5A059] bg-[#C5A059]/10 hover:bg-[#C5A059]/20'
              : 'text-neutral-400 hover:text-[#C5A059] hover:bg-white/[0.04]'
          }`}
        >
          <MessageSquare className="w-3 h-3 shrink-0" />
          <span>{hasNote ? 'Edit' : compactMeta ? 'Catatan' : 'Tambah catatan'}</span>
        </button>
      </figcaption>
    </figure>
  );
};

export const EditorialGallery: React.FC<EditorialGalleryProps> = ({
  photos,
  onToggleSelect,
  onToggleFavorite,
  onOpenNotes,
  onOpenLightbox,
  onOpenAlbumAt,
  watermarkEnabled = false,
  watermarkText = 'noetic.visual',
  watermarkStyle = 'diagonal-tiled',
  watermarkOpacity = 35
}) => {
  const [orientations, setOrientations] = useState<Record<string, Orientation>>({});

  const handleDimensions = useCallback((id: string, width: number, height: number) => {
    if (!width || !height) return;
    const ratio = width / height;
    const next: Orientation = ratio > 1.15 ? 'landscape' : ratio < 0.88 ? 'portrait' : 'square';
    setOrientations(prev => (prev[id] === next ? prev : { ...prev, [id]: next }));
  }, []);

  const blocks = useMemo(() => buildEditorialBlocks(photos), [photos]);

  const getAspectForSlot = (photoId: string, preferred: 'feature' | 'diptych' | 'triptych' | 'asymmetricMain' | 'asymmetricSub'): string => {
    const orient = orientations[photoId];
    if (preferred === 'feature') {
      if (orient === 'portrait') return 'aspect-[4/5] sm:aspect-[4/5] lg:aspect-[16/10]';
      return 'aspect-[4/3] sm:aspect-[16/10]';
    }
    if (preferred === 'diptych') {
      if (orient === 'landscape') return 'aspect-[4/3]';
      if (orient === 'square') return 'aspect-square';
      return 'aspect-[3/4] sm:aspect-[4/5]';
    }
    if (preferred === 'triptych') {
      if (orient === 'landscape') return 'aspect-[4/3]';
      return 'aspect-[3/4] sm:aspect-[4/5]';
    }
    if (preferred === 'asymmetricMain') {
      if (orient === 'portrait') return 'aspect-[4/5] lg:aspect-[5/4]';
      return 'aspect-[4/3] lg:aspect-[16/11]';
    }
    // asymmetricSub
    if (orient === 'landscape') return 'aspect-[4/3] lg:aspect-[4/5]';
    return 'aspect-[3/4] lg:aspect-[4/5]';
  };

  return (
    <div className="space-y-8 sm:space-y-12 lg:space-y-14">
      {blocks.map((block, blockIdx) => {
        if (block.kind === 'feature') {
          const item = block.items[0];
          return (
            <div key={`feat-${item.photo.id}`} className="max-w-5xl mx-auto">
              <EditorialFrame
                photo={item.photo}
                index={item.globalIndex}
                aspectClass={getAspectForSlot(item.photo.id, 'feature')}
                onToggleSelect={onToggleSelect}
                onToggleFavorite={onToggleFavorite}
                onOpenNotes={onOpenNotes}
                onOpenLightbox={onOpenLightbox}
                onOpenAlbumAt={onOpenAlbumAt}
                onDimensions={handleDimensions}
                watermarkEnabled={watermarkEnabled}
                watermarkText={watermarkText}
                watermarkStyle={watermarkStyle}
                watermarkOpacity={watermarkOpacity}
                wideSlot
              />
            </div>
          );
        }

        if (block.kind === 'diptych') {
          return (
            <div
              key={`dip-${blockIdx}-${block.items[0].photo.id}`}
              className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-7 lg:gap-9 items-start"
            >
              {block.items.map(item => (
                <EditorialFrame
                  key={item.photo.id}
                  photo={item.photo}
                  index={item.globalIndex}
                  aspectClass={getAspectForSlot(item.photo.id, 'diptych')}
                  onToggleSelect={onToggleSelect}
                  onToggleFavorite={onToggleFavorite}
                  onOpenNotes={onOpenNotes}
                  onOpenLightbox={onOpenLightbox}
                  onOpenAlbumAt={onOpenAlbumAt}
                  onDimensions={handleDimensions}
                  watermarkEnabled={watermarkEnabled}
                  watermarkText={watermarkText}
                  watermarkStyle={watermarkStyle}
                  watermarkOpacity={watermarkOpacity}
                />
              ))}
            </div>
          );
        }

        if (block.kind === 'triptych') {
          return (
            <div
              key={`trip-${blockIdx}-${block.items[0].photo.id}`}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-6 lg:gap-7 items-start"
            >
              {block.items.map(item => (
                <EditorialFrame
                  key={item.photo.id}
                  photo={item.photo}
                  index={item.globalIndex}
                  aspectClass={getAspectForSlot(item.photo.id, 'triptych')}
                  onToggleSelect={onToggleSelect}
                  onToggleFavorite={onToggleFavorite}
                  onOpenNotes={onOpenNotes}
                  onOpenLightbox={onOpenLightbox}
                  onOpenAlbumAt={onOpenAlbumAt}
                  onDimensions={handleDimensions}
                  watermarkEnabled={watermarkEnabled}
                  watermarkText={watermarkText}
                  watermarkStyle={watermarkStyle}
                  watermarkOpacity={watermarkOpacity}
                  compactMeta
                />
              ))}
            </div>
          );
        }

        // Asymmetric editorial spread (reverse side on alternating occurrences for visual rhythm)
        const reversed = blockIdx % 2 === 1;
        const [first, second] = block.items;
        return (
          <div
            key={`asym-${blockIdx}-${first.photo.id}`}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-7 lg:gap-9 items-start"
          >
            <div className={reversed ? 'lg:col-span-5 lg:order-2 lg:pt-8' : 'lg:col-span-7'}>
              <EditorialFrame
                photo={reversed ? second.photo : first.photo}
                index={reversed ? second.globalIndex : first.globalIndex}
                aspectClass={getAspectForSlot(
                  reversed ? second.photo.id : first.photo.id,
                  reversed ? 'asymmetricSub' : 'asymmetricMain'
                )}
                onToggleSelect={onToggleSelect}
                onToggleFavorite={onToggleFavorite}
                onOpenNotes={onOpenNotes}
                onOpenLightbox={onOpenLightbox}
                onOpenAlbumAt={onOpenAlbumAt}
                onDimensions={handleDimensions}
                watermarkEnabled={watermarkEnabled}
                watermarkText={watermarkText}
                watermarkStyle={watermarkStyle}
                watermarkOpacity={watermarkOpacity}
                wideSlot={!reversed}
              />
            </div>
            <div className={reversed ? 'lg:col-span-7 lg:order-1' : 'lg:col-span-5 lg:pt-8'}>
              <EditorialFrame
                photo={reversed ? first.photo : second.photo}
                index={reversed ? first.globalIndex : second.globalIndex}
                aspectClass={getAspectForSlot(
                  reversed ? first.photo.id : second.photo.id,
                  reversed ? 'asymmetricMain' : 'asymmetricSub'
                )}
                onToggleSelect={onToggleSelect}
                onToggleFavorite={onToggleFavorite}
                onOpenNotes={onOpenNotes}
                onOpenLightbox={onOpenLightbox}
                onOpenAlbumAt={onOpenAlbumAt}
                onDimensions={handleDimensions}
                watermarkEnabled={watermarkEnabled}
                watermarkText={watermarkText}
                watermarkStyle={watermarkStyle}
                watermarkOpacity={watermarkOpacity}
                wideSlot={reversed}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
