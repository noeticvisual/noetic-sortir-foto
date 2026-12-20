import React from 'react';
import { ShieldCheck, Send } from 'lucide-react';
import { ProofingSession } from '../types';

interface ClientHeaderProps {
  session: ProofingSession;
  onSubmitSelection: () => void;
  isAutoSaving?: boolean;
  syncPendingCount?: number;
}

export const ClientHeader: React.FC<ClientHeaderProps> = ({
  session,
  onSubmitSelection,
  isAutoSaving = false,
  syncPendingCount = 0
}) => {
  const selectedCount = session.photos.filter(p => p.selected).length;
  const quota = session.targetQuota || 20;
  const progressPercent = Math.min(100, Math.round((selectedCount / quota) * 100));
  const isQuotaReached = selectedCount >= quota;

  return (
    <header className="relative bg-[#08080A] border-b border-white/[0.08] text-white">
      {/* Top Studio Bar */}
      <div className="bg-[#0B0B0E] px-3 sm:px-6 lg:px-8 py-1.5 text-[11px] flex items-center justify-between border-b border-white/[0.05] text-neutral-400">
        <span className="font-serif italic text-[#C5A059] tracking-wider text-xs shrink-0">
          noetic.visual
        </span>

        <span className={`truncate text-[11px] ${syncPendingCount > 0 ? 'text-amber-300' : 'text-neutral-400'}`}>
          {isAutoSaving
            ? 'Menyimpan ke server...'
            : syncPendingCount > 0
              ? `Menunggu koneksi (${syncPendingCount} belum terkirim)`
              : 'Pilihan tersimpan di server'}
        </span>
      </div>

      {/* Main Client Info & Quota Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          {/* Client Session Title */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#C5A059] font-semibold">
                Kurasi Galeri Klien
              </span>
              {session.status === 'submitted' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C5A059]">
                  <span className="text-neutral-600">·</span>
                  <ShieldCheck className="w-3 h-3" />
                  <span>Sudah Dikonfirmasi</span>
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-2xl font-serif text-white tracking-tight mt-0.5 truncate">
              {session.title}
            </h1>
            <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
              Halo <span className="text-neutral-200 font-medium">{session.clientName}</span>, tap foto untuk memilih atau memperbesar serta menambahkan catatan revisi.
            </p>
          </div>

          {/* Right: Selection Quota & Submit CTA */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="bg-[#111114] border border-white/[0.08] rounded-lg px-3.5 py-2 flex-1 md:flex-initial md:min-w-[210px]">
              <div className="flex justify-between items-center text-xs mb-1.5 gap-3">
                <span className="text-neutral-400 text-[10px] uppercase tracking-wider">Kuota Kurasi</span>
                <span className="font-mono tabular-nums font-medium text-xs">
                  <span className={isQuotaReached ? 'text-[#C5A059] font-bold' : 'text-neutral-100'}>
                    {selectedCount}
                  </span>
                  <span className="text-neutral-500"> / {quota} Foto</span>
                </span>
              </div>

              <div className="w-full bg-[#08080A] rounded-full h-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 bg-[#C5A059]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <button
              onClick={onSubmitSelection}
              className="px-3.5 sm:px-4 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim Pilihan</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
