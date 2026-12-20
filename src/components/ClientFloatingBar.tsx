import React from 'react';
import { Send, MessageSquare, Check } from 'lucide-react';
import { ProofingSession } from '../types';

interface ClientFloatingBarProps {
  session: ProofingSession;
  onSubmit: () => void;
  onFilterSelected: () => void;
  onFilterNotes: () => void;
  isAutoSaving?: boolean;
  syncPendingCount?: number;
}

export const ClientFloatingBar: React.FC<ClientFloatingBarProps> = ({
  session,
  onSubmit,
  onFilterSelected,
  onFilterNotes,
  isAutoSaving = false,
  syncPendingCount = 0
}) => {
  const selectedCount = session.photos.filter(p => p.selected).length;
  const notesCount = session.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0).length;
  const quota = session.targetQuota || 20;
  const isQuotaReached = selectedCount >= quota;

  return (
    <div className="fixed bottom-2.5 sm:bottom-4 left-0 right-0 z-30 px-2.5 sm:px-6 pointer-events-none">
      <div className="max-w-3xl mx-auto bg-[#111114] border border-white/[0.1] shadow-2xl rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2.5 pointer-events-auto">
        {/* Left: Compact Quota & Quick Filter Jumps */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onFilterSelected}
            className="text-left group min-w-0"
            title="Lihat foto yang sudah dipilih"
          >
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums text-xs sm:text-sm">
              <span className={`font-bold ${isQuotaReached ? 'text-[#C5A059]' : 'text-white'}`}>
                {selectedCount}
              </span>
              <span className="text-neutral-500">/ {quota} Foto</span>
            </div>
            <span className={`text-[10px] block truncate ${syncPendingCount > 0 ? 'text-amber-300' : 'text-neutral-400'}`}>
              {isAutoSaving
                ? 'Menyimpan...'
                : syncPendingCount > 0
                  ? `${syncPendingCount} pilihan menunggu jaringan`
                  : isQuotaReached
                    ? 'Target kuota terpenuhi'
                    : 'Tap untuk filter dipilih'}
            </span>
          </button>

          {notesCount > 0 && (
            <button
              type="button"
              onClick={onFilterNotes}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#08080A] border border-white/[0.08] text-[11px] text-neutral-300 hover:text-[#C5A059] transition-studio whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-3 h-3 text-[#C5A059]" />
              <span className="font-mono tabular-nums">{notesCount}</span>
              <span>catatan</span>
            </button>
          )}
        </div>

        {/* Right: Quick Filter + WhatsApp Confirmation CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onFilterSelected}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#08080A] hover:bg-white/[0.04] text-neutral-300 hover:text-white text-xs font-medium border border-white/[0.08] transition-studio whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>Dipilih ({selectedCount})</span>
          </button>

          <button
            type="button"
            onClick={onSubmit}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-studio active:scale-95 bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="sm:hidden">Konfirmasi WA</span>
            <span className="hidden sm:inline">Konfirmasi WA Admin</span>
          </button>
        </div>
      </div>
    </div>
  );
};
