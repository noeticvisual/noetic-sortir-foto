import React, { useState } from 'react';
import { 
  Check, 
  Heart, 
  X, 
  MessageSquare, 
  Maximize2, 
  Copy, 
  CheckCheck,
  FileText
} from 'lucide-react';
import { PhotoItem, ViewMode, WatermarkStyle } from '../types';
import { DriveImage } from './DriveImage';
import { WatermarkOverlay } from './WatermarkOverlay';

interface PhotoCardProps {
  photo: PhotoItem;
  viewMode: ViewMode;
  onToggleSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onOpenNotes: (photo: PhotoItem) => void;
  onOpenLightbox: (photo: PhotoItem) => void;
  index: number;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  watermarkStyle?: WatermarkStyle;
  watermarkOpacity?: number;
}

export const PhotoCard: React.FC<PhotoCardProps> = ({
  photo,
  viewMode,
  onToggleSelect,
  onToggleFavorite,
  onOpenNotes,
  onOpenLightbox,
  index,
  watermarkEnabled = false,
  watermarkText = 'noetic.visual',
  watermarkStyle = 'diagonal-tiled',
  watermarkOpacity = 35
}) => {
  const [copiedName, setCopiedName] = useState(false);

  const hasNote = Boolean(photo.clientNote && photo.clientNote.trim().length > 0);

  const handleCopyFileName = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(photo.name);
    setCopiedName(true);
    setTimeout(() => setCopiedName(false), 2000);
  };

  const handleReject = (e: React.MouseEvent) => {
    e.stopPropagation();
    // If selected, toggle it off to mark rejected / unselected
    if (photo.selected) {
      onToggleSelect(photo.id);
    }
    if (photo.favorite) {
      onToggleFavorite(photo.id);
    }
  };

  return (
    <div 
      className={`group relative rounded-lg overflow-hidden transition-studio flex flex-col bg-[#111114] border ${
        photo.selected 
          ? 'border-[#C5A059] ring-1 ring-[#C5A059]/40' 
          : 'border-white/[0.08] hover:border-white/[0.18]'
      }`}
    >
      {/* Photo Image Container: 3:4 Editorial Portrait Aspect Ratio */}
      <div 
        className="relative aspect-[3/4] w-full bg-[#08080A] overflow-hidden cursor-pointer"
        onClick={() => onOpenLightbox(photo)}
        onContextMenu={(e) => {
          if (watermarkEnabled) e.preventDefault();
        }}
      >
        <DriveImage
          src={photo.thumbnailUrl}
          originalUrl={photo.fullUrl}
          alt={photo.name}
          priority={photo.selected || index < 12}
          protectImage={watermarkEnabled}
          className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />

        {/* Non-destructive Web Watermark Overlay */}
        <WatermarkOverlay
          enabled={watermarkEnabled}
          text={watermarkText}
          style={watermarkStyle}
          opacity={watermarkOpacity}
          variant="card"
        />

        {/* Measured Contrast Scrim for Top Controls */}
        <div
          className={`absolute inset-0 pointer-events-none transition-opacity duration-200 ${
            photo.selected
              ? 'bg-gradient-to-b from-black/55 via-transparent to-black/25'
              : 'bg-gradient-to-b from-black/50 via-transparent to-black/20 opacity-85 group-hover:opacity-100'
          }`}
        />

        {/* Top Action Bar (Pilih / Batalkan / Favorit / Zoom) */}
        <div className="absolute top-1.5 sm:top-2.5 left-1.5 sm:left-2.5 right-1.5 sm:right-2.5 flex items-center justify-between z-10 pointer-events-auto gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(photo.id);
              }}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-studio active:scale-95 whitespace-nowrap shrink-0 ${
                photo.selected 
                  ? 'bg-[#C5A059] text-[#08080A] font-semibold' 
                  : 'bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-100 border border-white/[0.14]'
              }`}
              title={photo.selected ? 'Batalkan pilihan foto ini' : 'Pilih foto ini'}
            >
              <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                photo.selected ? 'bg-[#08080A] text-[#C5A059]' : 'border border-neutral-300'
              }`}>
                {photo.selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
              <span>{photo.selected ? 'Terpilih' : 'Pilih'}</span>
            </button>

            {photo.selected && (
              <button
                type="button"
                onClick={handleReject}
                className="hidden sm:flex p-1.5 rounded-lg bg-[#08080A]/80 hover:bg-rose-950/70 text-neutral-300 hover:text-rose-300 border border-white/[0.14] transition-studio active:scale-95 shrink-0"
                title="Batalkan Pilihan Foto Ini"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(photo.id);
              }}
              className={`p-1.5 rounded-lg transition-studio active:scale-95 ${
                photo.favorite 
                  ? 'bg-[#C5A059] text-[#08080A]' 
                  : 'bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-200 hover:text-[#C5A059] border border-white/[0.14]'
              }`}
              title={photo.favorite ? 'Hapus favorit' : 'Tandai sebagai foto favorit'}
            >
              <Heart className={`w-3.5 h-3.5 ${photo.favorite ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenLightbox(photo);
              }}
              className="hidden sm:flex p-1.5 rounded-lg bg-[#08080A]/80 hover:bg-[#18181D] text-neutral-200 hover:text-white border border-white/[0.14] transition-studio opacity-0 group-hover:opacity-100"
              title="Perbesar tampilan penuh"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Card Info Footer (Unboxed Metadata & Easy Note Action) */}
      <div className="p-2 sm:p-3 bg-[#111114] flex flex-col gap-1.5 sm:gap-2 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <div
            className="flex items-center gap-1 sm:gap-1.5 min-w-0 cursor-pointer group/name"
            onClick={handleCopyFileName}
            title={`Salin nama file: ${photo.name}`}
          >
            <span className="text-[10px] sm:text-[11px] font-mono tabular-nums text-neutral-500 shrink-0">
              #{String(index + 1).padStart(3, '0')}
            </span>
            <span className="text-neutral-700 text-[10px] hidden sm:inline" aria-hidden="true">·</span>
            <span className="text-[11px] sm:text-xs font-mono text-neutral-300 truncate group-hover/name:text-[#C5A059] transition-studio">
              {photo.name}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyFileName}
            className="p-1 rounded text-neutral-500 hover:text-white hover:bg-white/[0.05] transition-studio shrink-0"
            title="Salin nama file"
          >
            {copiedName ? (
              <CheckCheck className="w-3 h-3 text-[#C5A059]" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>
        </div>

        {/* Client Note Section */}
        <div className="pt-1.5 border-t border-white/[0.06]">
          {hasNote ? (
            <button
              type="button"
              onClick={() => onOpenNotes(photo)}
              className="w-full text-left flex items-start gap-1.5 group/note py-0.5"
              title="Edit catatan revisi"
            >
              <MessageSquare className="w-3 h-3 text-[#C5A059] shrink-0 mt-0.5" />
              <span className="text-[11px] text-neutral-200 group-hover/note:text-[#C5A059] line-clamp-2 leading-snug font-sans transition-studio">
                {photo.clientNote}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenNotes(photo)}
              className="w-full py-1 px-1.5 rounded text-[11px] text-neutral-400 hover:text-[#C5A059] hover:bg-white/[0.03] transition-studio flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <MessageSquare className="w-3 h-3 shrink-0" />
              <span>Tambah catatan</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
