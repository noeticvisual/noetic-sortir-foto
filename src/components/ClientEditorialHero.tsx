import React from 'react';
import { BookOpen, ArrowDown } from 'lucide-react';
import { ProofingSession } from '../types';
import { DriveImage } from './DriveImage';
import { WatermarkOverlay } from './WatermarkOverlay';

interface ClientEditorialHeroProps {
  session: ProofingSession;
  onOpenAlbum: () => void;
  onScrollToGallery: () => void;
}

export const ClientEditorialHero: React.FC<ClientEditorialHeroProps> = ({
  session,
  onOpenAlbum,
  onScrollToGallery
}) => {
  const photos = session.photos || [];
  if (photos.length === 0) return null;

  const coverPhoto =
    photos.find(p => p.favorite && p.selected) ||
    photos.find(p => p.selected) ||
    photos[0];

  const selectedCount = photos.filter(p => p.selected).length;
  const favoriteCount = photos.filter(p => p.favorite).length;
  const notesCount = photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;
  const quota = session.targetQuota || 20;

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-4 sm:pb-7">
      <div className="bg-[#0E0E11] border border-white/[0.08] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Editorial Monograph Column */}
        <div className="lg:col-span-6 p-5 sm:p-8 lg:p-11 flex flex-col justify-between gap-6 order-2 lg:order-1">
          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400">
              <span className="font-serif italic text-[#C5A059] text-sm tracking-wide">noetic.visual</span>
              <span className="text-neutral-700" aria-hidden="true">·</span>
              <span>Album Kurasi Klien</span>
            </div>

            <h2 className="font-serif font-medium text-white tracking-tight leading-[1.08] text-2xl sm:text-4xl lg:text-[2.75rem]">
              {session.title}
            </h2>

            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed max-w-lg">
              Disusun khusus untuk <span className="text-neutral-200 font-medium">{session.clientName}</span>. Nikmati setiap lembar foto dalam tampilan editorial atau buka mode album untuk membalik halaman satu per satu sambil memilih favorit Anda.
            </p>
          </div>

          <div className="space-y-5">
            {/* Quiet Unboxed Monograph Metadata */}
            <div className="pt-4 border-t border-white/[0.07] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-neutral-400">
              <span>
                <strong className="text-neutral-100 font-medium">{photos.length}</strong> foto
              </span>
              <span className="text-neutral-700" aria-hidden="true">·</span>
              <span>
                <strong className="text-[#C5A059] font-medium">{selectedCount}</strong>/{quota} dipilih
              </span>
              {favoriteCount > 0 && (
                <>
                  <span className="text-neutral-700" aria-hidden="true">·</span>
                  <span>
                    <strong className="text-neutral-200 font-medium">{favoriteCount}</strong> favorit
                  </span>
                </>
              )}
              {notesCount > 0 && (
                <>
                  <span className="text-neutral-700" aria-hidden="true">·</span>
                  <span>
                    <strong className="text-neutral-200 font-medium">{notesCount}</strong> catatan
                  </span>
                </>
              )}
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onOpenAlbum}
                className="px-4 sm:px-5 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-studio active:scale-95 whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4" />
                <span>Buka Mode Album</span>
              </button>

              <button
                type="button"
                onClick={onScrollToGallery}
                className="px-4 sm:px-5 py-2.5 rounded-lg bg-[#08080A] hover:bg-white/[0.05] text-neutral-200 border border-white/[0.1] font-medium text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-studio whitespace-nowrap shrink-0"
              >
                <span>Jelajahi Galeri</span>
                <ArrowDown className="w-3.5 h-3.5 text-[#C5A059]" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Cover Photograph */}
        <button
          type="button"
          onClick={onOpenAlbum}
          className="lg:col-span-6 relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[360px] bg-[#08080A] overflow-hidden group cursor-pointer text-left order-1 lg:order-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C5A059]"
          aria-label={`Buka mode album untuk ${session.title}`}
        >
          <DriveImage
            src={coverPhoto.thumbnailUrl || coverPhoto.fullUrl}
            originalUrl={coverPhoto.fullUrl}
            alt={coverPhoto.name}
            priority
            protectImage={Boolean(session.watermarkEnabled)}
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />

          <WatermarkOverlay
            enabled={Boolean(session.watermarkEnabled)}
            text={session.watermarkText || 'noetic.visual'}
            style={session.watermarkStyle || 'diagonal-tiled'}
            opacity={session.watermarkOpacity ?? 35}
            variant="card"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/15 pointer-events-none" />

          <div className="absolute bottom-3 left-3.5 right-3.5 sm:bottom-5 sm:left-6 sm:right-6 flex items-end justify-between gap-3 pointer-events-none">
            <div className="min-w-0">
              <span className="text-[11px] font-mono text-neutral-300/90 block truncate">
                Sampul · {coverPhoto.name}
              </span>
            </div>
            <span className="text-[11px] text-[#C5A059] font-medium whitespace-nowrap shrink-0">
              Ketuk untuk buka
            </span>
          </div>
        </button>
      </div>
    </section>
  );
};
