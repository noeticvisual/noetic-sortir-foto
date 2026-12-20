import React, { useState } from 'react';
import {
  Settings,
  Share2,
  ExternalLink,
  Download,
  Plus,
  RefreshCw,
  ChevronDown,
  Users,
  Shield,
  ShieldCheck,
  LogOut
} from 'lucide-react';
import { ProofingSession, SessionSummary } from '../types';

interface AdminHeaderProps {
  session: ProofingSession;
  sessions: SessionSummary[];
  onSelectSession: (id: string) => void;
  onOpenNewSession: () => void;
  onOpenClientManager: () => void;
  onOpenUploadPhotos: () => void;
  onOpenConfig: () => void;
  onOpenWatermark: () => void;
  onOpenExport: () => void;
  onOpenClientShare: () => void;
  onSwitchToClient: () => void;
  onRefreshSync: () => void;
  onSignOut?: () => void;
  adminEmail?: string | null;
  isSyncing?: boolean;
  lastSyncTime?: Date | null;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  session,
  sessions,
  onSelectSession,
  onOpenNewSession,
  onOpenClientManager,
  onOpenUploadPhotos,
  onOpenConfig,
  onOpenWatermark,
  onOpenExport,
  onOpenClientShare,
  onSwitchToClient,
  onRefreshSync,
  onSignOut,
  adminEmail,
  isSyncing = false,
  lastSyncTime
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const selectedCount = session.photos.filter(p => p.selected).length;
  const isQuotaReached = selectedCount >= (session.targetQuota || 20);

  return (
    <header className="relative bg-[#08080A] border-b border-white/[0.08] text-white">
      {/* Top Studio Bar */}
      <div className="bg-[#0B0B0E] border-b border-white/[0.05] px-3 sm:px-6 lg:px-8 py-1.5 text-[11px] flex items-center justify-between text-neutral-400">
        <div className="flex items-center gap-2">
          <span className="font-serif italic text-[#C5A059] tracking-wider text-xs">noetic.visual</span>
          <span className="hidden sm:inline text-neutral-600">·</span>
          <span className="hidden sm:inline text-neutral-400">Studio Kurasi Galeri</span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059]" />
            <span className="text-neutral-400 font-mono tabular-nums text-[10px]">
              {isSyncing ? 'Menyinkronkan...' : 'Cloud Aktif'}
              {lastSyncTime && (
                <span className="text-neutral-500 ml-1 hidden sm:inline">
                  ({lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                </span>
              )}
            </span>
          </div>

          <button
            onClick={onRefreshSync}
            title="Sinkronkan data manual"
            className="p-1 hover:text-[#C5A059] transition-studio text-neutral-400"
          >
            <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
          </button>

          {onSignOut && (
            <button
              onClick={onSignOut}
              title={adminEmail ? `Keluar (${adminEmail})` : 'Keluar Admin'}
              className="inline-flex items-center gap-1 pl-2 ml-1 border-l border-white/[0.08] text-[10px] text-neutral-400 hover:text-white transition-studio"
            >
              <LogOut className="w-3 h-3" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Header Container */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          {/* Left: Client & Session Dropdown */}
          <div className="relative min-w-0">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="uppercase tracking-[0.18em] text-[#C5A059] font-semibold">
                Sesi Aktif
              </span>
              <span className="text-neutral-600">·</span>
              <span className="text-neutral-300 font-medium truncate">{session.clientName}</span>
            </div>

            <div className="relative mt-0.5">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2 text-base sm:text-xl font-serif text-white hover:text-[#C5A059] transition-studio text-left group max-w-full"
              >
                <span className="truncate max-w-[260px] sm:max-w-md font-semibold tracking-tight">
                  {session.title}
                </span>
                <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-[#C5A059] shrink-0 transition-transform" />
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 top-full mt-2 w-[calc(100vw-1.5rem)] max-w-sm bg-[#111114] border border-white/[0.1] rounded-xl shadow-2xl py-2 z-50 text-neutral-200">
                  <div className="px-4 py-2 border-b border-white/[0.06] text-[10px] font-semibold text-neutral-400 uppercase tracking-widest flex justify-between items-center">
                    <span>Koleksi Klien ({sessions.length})</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          onOpenClientManager();
                        }}
                        className="text-[#C5A059] hover:underline font-medium text-[11px]"
                      >
                        Kelola Semua
                      </button>
                      <span className="text-neutral-700">·</span>
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          onOpenNewSession();
                        }}
                        className="text-neutral-300 hover:text-white flex items-center gap-1 font-medium text-[11px]"
                      >
                        <Plus className="w-3 h-3" /> Baru
                      </button>
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-white/[0.04]">
                    {sessions.map(s => (
                      <button
                        key={s.id}
                        onClick={() => {
                          onSelectSession(s.id);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 hover:bg-white/[0.04] transition-studio flex items-start justify-between gap-3 ${
                          s.id === session.id ? 'bg-[#C5A059]/10 text-white' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block font-medium text-xs text-white truncate">{s.title}</span>
                          <span className="text-[11px] text-neutral-400 truncate block mt-0.5">{s.clientName}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[11px] font-mono tabular-nums text-[#C5A059]">
                            {s.selectedCount}/{s.targetQuota}
                          </span>
                          <span className="block text-[9px] uppercase tracking-wider text-neutral-500">
                            {s.status === 'submitted' ? 'Submitted' : 'Aktif'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Horizontal Scrollable Controls on Mobile, Wrapping on Desktop */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5 lg:flex-wrap lg:overflow-visible">
            {/* Compact Selection Metric on XL */}
            <div className="hidden xl:flex items-center gap-3 bg-[#111114] border border-white/[0.08] px-3 py-1.5 rounded-lg text-xs shrink-0">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-neutral-400">Total</span>
                <span className="font-mono tabular-nums font-medium text-neutral-200">{session.photos.length}</span>
              </div>
              <div className="h-5 w-px bg-white/[0.08]" />
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-neutral-400">Kurasi</span>
                <span className={`font-mono tabular-nums font-semibold ${isQuotaReached ? 'text-[#C5A059]' : 'text-neutral-200'}`}>
                  {selectedCount} <span className="text-neutral-500 font-normal">/ {session.targetQuota}</span>
                </span>
              </div>
            </div>

            <button
              onClick={onOpenClientManager}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111114] hover:bg-[#18181D] border border-white/[0.08] text-neutral-200 hover:text-white text-xs font-medium transition-studio whitespace-nowrap shrink-0"
              title="Buka panel daftar semua klien studio"
            >
              <Users className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Klien ({sessions.length})</span>
            </button>

            <button
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111114] hover:bg-[#18181D] border border-[#C5A059]/30 text-neutral-200 hover:text-white text-xs font-medium transition-studio whitespace-nowrap shrink-0"
              title="Tarik file RAW ke Lightroom/Photoshop & Ekspor seleksi foto"
            >
              <Download className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Tarik RAW/JPEG & Ekspor</span>
            </button>

            <button
              onClick={onOpenWatermark}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-studio whitespace-nowrap shrink-0 ${
                session.watermarkEnabled
                  ? 'bg-[#C5A059]/15 border-[#C5A059]/50 text-[#C5A059]'
                  : 'bg-[#111114] hover:bg-[#18181D] border-white/[0.08] text-neutral-300 hover:text-white'
              }`}
              title="Atur opsi watermark web noetic.visual (File asli di Google Drive tetap bersih)"
            >
              {session.watermarkEnabled ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" />
              ) : (
                <Shield className="w-3.5 h-3.5 text-neutral-400" />
              )}
              <span>Watermark{session.watermarkEnabled ? ': ON' : ''}</span>
            </button>

            <button
              onClick={onOpenConfig}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111114] hover:bg-[#18181D] border border-white/[0.08] text-neutral-200 hover:text-white text-xs font-medium transition-studio whitespace-nowrap shrink-0"
              title="Atur Google Drive Folder & Apps Script URL"
            >
              <Settings className="w-3.5 h-3.5 text-neutral-400" />
              <span>Drive & GAS</span>
            </button>

            <button
              onClick={onOpenClientShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111114] hover:bg-[#18181D] border border-[#C5A059]/35 text-[#C5A059] text-xs font-medium transition-studio whitespace-nowrap shrink-0"
              title="Buka panel tautan khusus klien & kirim WhatsApp"
            >
              <Share2 className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Link Klien</span>
            </button>

            <button
              onClick={onOpenUploadPhotos}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs transition-studio whitespace-nowrap shrink-0"
              title="Unggah file foto langsung atau impor link Google Drive"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Tambah Foto</span>
            </button>

            <button
              onClick={onSwitchToClient}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111114] hover:bg-[#18181D] border border-white/[0.08] text-neutral-300 hover:text-white text-xs font-medium transition-studio whitespace-nowrap shrink-0"
              title="Buka pratinjau seperti yang dilihat oleh klien"
            >
              <span>Mode Klien</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
