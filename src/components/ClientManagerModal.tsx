import React, { useState, useMemo } from 'react';
import { 
  X, 
  Users, 
  UserPlus, 
  Search, 
  Share2, 
  Copy, 
  CheckCheck, 
  Trash2, 
  Check, 
  ChevronRight,
  Send,
  Compass
} from 'lucide-react';
import { SessionSummary, DEFAULT_ADMIN_WHATSAPP } from '../types';

interface ClientManagerModalProps {
  sessions: SessionSummary[];
  activeSessionId: string;
  isOpen: boolean;
  onClose: () => void;
  onSelectSession: (id: string) => void;
  onOpenCreateClient: () => void;
  onOpenShareModal: (sessionSummary: SessionSummary) => void;
  onDeleteSession: (id: string) => Promise<void>;
}

export const ClientManagerModal: React.FC<ClientManagerModalProps> = ({
  sessions,
  activeSessionId,
  isOpen,
  onClose,
  onSelectSession,
  onOpenCreateClient,
  onOpenShareModal,
  onDeleteSession
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'submitted'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Compute metrics
  const totalClients = sessions.length;
  const activeCount = sessions.filter(s => s.status === 'active').length;
  const submittedCount = sessions.filter(s => s.status === 'submitted').length;
  const totalPhotosSelected = sessions.reduce((acc, s) => acc + s.selectedCount, 0);

  // Filtered sessions
  const filteredSessions = useMemo(() => {
    return sessions.filter(s => {
      if (statusFilter === 'active' && s.status !== 'active') return false;
      if (statusFilter === 'submitted' && s.status !== 'submitted') return false;

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchName = s.clientName.toLowerCase().includes(q);
        const matchTitle = s.title.toLowerCase().includes(q);
        const matchPhone = (s.clientPhone || '').includes(q);
        return matchName || matchTitle || matchPhone;
      }
      return true;
    });
  }, [sessions, statusFilter, search]);

  if (!isOpen) return null;

  const handleCopyClientLink = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const origin = window.location.origin;
    const clientUrl = `${origin}/?session=${encodeURIComponent(sessionId)}&mode=client`;
    navigator.clipboard.writeText(clientUrl);
    setCopiedId(sessionId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenClientWhatsApp = (session: SessionSummary, e: React.MouseEvent) => {
    e.stopPropagation();
    const origin = window.location.origin;
    const clientUrl = `${origin}/?session=${encodeURIComponent(session.id)}&mode=client`;
    const adminWa = session.adminPhone || DEFAULT_ADMIN_WHATSAPP;
    const msg = `Halo Kak *${session.clientName}*,\n\n` +
      `Berikut adalah link galeri foto sesi *"${session.title}"*:\n` +
      `👉 ${clientUrl}\n\n` +
      `Silakan buka link tersebut untuk memilih *${session.targetQuota} foto* favorit Anda dan memberikan catatan revisi jika ada.\n` +
      `Hasil pilihan akan langsung dikonfirmasi ke WhatsApp Studio (${adminWa}). Terima kasih!\n*noetic.visual / storynv*`;

    const cleanPhone = (session.clientPhone || '').replace(/[^0-9]/g, '');
    const phoneParam = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
    const waUrl = phoneParam 
      ? `https://wa.me/${phoneParam}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
  };

  const handleDelete = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (sessions.length <= 1) {
      alert('Minimal harus ada 1 sesi klien aktif.');
      return;
    }
    if (confirm(`Yakin ingin menghapus sesi klien "${name}"? Tindakan ini tidak dapat dibatalkan.`)) {
      await onDeleteSession(id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-4xl w-full text-neutral-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between gap-2 bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif text-white tracking-wide truncate">
                Manajemen Klien ({totalClients})
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                Kelola setiap sesi foto klien secara terpisah dan terisolasi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                onClose();
                onOpenCreateClient();
              }}
              className="px-3 sm:px-3.5 py-2 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs flex items-center gap-1.5 transition-studio whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tambah Klien Baru</span>
              <span className="sm:hidden">Baru</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white transition-studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Studio Summary Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 sm:p-4 bg-[#08080A] border-b border-white/[0.06] shrink-0 text-xs">
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#111114] border border-white/[0.06] text-center">
            <span className="text-[10px] text-neutral-400 uppercase tracking-widest block font-medium">Total Klien</span>
            <span className="text-base sm:text-lg font-serif font-bold text-white mt-0.5 block font-mono tabular-nums">{totalClients}</span>
          </div>
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#111114] border border-white/[0.06] text-center">
            <span className="text-[10px] text-neutral-400 uppercase tracking-widest block font-medium">Sedang Memilih</span>
            <span className="text-base sm:text-lg font-serif font-bold text-[#C5A059] mt-0.5 block font-mono tabular-nums">{activeCount}</span>
          </div>
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#111114] border border-white/[0.06] text-center">
            <span className="text-[10px] text-neutral-400 uppercase tracking-widest block font-medium">Sudah Submit</span>
            <span className="text-base sm:text-lg font-serif font-bold text-white mt-0.5 block font-mono tabular-nums">{submittedCount}</span>
          </div>
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#111114] border border-white/[0.06] text-center">
            <span className="text-[10px] text-neutral-400 uppercase tracking-widest block font-medium">Total Dipilih</span>
            <span className="text-base sm:text-lg font-serif font-bold text-[#C5A059] mt-0.5 block font-mono tabular-nums">{totalPhotosSelected}</span>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="p-3 sm:p-4 border-b border-white/[0.06] bg-[#08080A]/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-studio whitespace-nowrap shrink-0 ${
                statusFilter === 'all'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              Semua ({totalClients})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-studio whitespace-nowrap shrink-0 ${
                statusFilter === 'active'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              Aktif ({activeCount})
            </button>
            <button
              onClick={() => setStatusFilter('submitted')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-studio whitespace-nowrap shrink-0 ${
                statusFilter === 'submitted'
                  ? 'bg-[#111114] text-[#C5A059] border border-[#C5A059]/40'
                  : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              Submitted ({submittedCount})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama klien, acara, no WA..."
              className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg pl-8 pr-3 py-1.5 text-base sm:text-xs text-white placeholder-neutral-500 focus:outline-none transition-studio font-sans"
            />
          </div>
        </div>

        {/* Client Sessions List */}
        <div className="p-3 sm:p-5 overflow-y-auto space-y-2.5 flex-1">
          {filteredSessions.length === 0 ? (
            <div className="text-center py-12 px-4 bg-[#08080A] rounded-xl border border-white/[0.06]">
              <Users className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
              <p className="text-sm font-serif font-bold text-neutral-300">Tidak ada sesi klien yang cocok</p>
              <p className="text-xs text-neutral-500 mt-1">Gunakan kata kunci lain atau buat sesi klien baru</p>
            </div>
          ) : (
            filteredSessions.map((session) => {
              const isCurrent = session.id === activeSessionId;
              const progressPercent = Math.min(100, Math.round((session.selectedCount / (session.targetQuota || 1)) * 100));

              return (
                <div
                  key={session.id}
                  onClick={() => {
                    onSelectSession(session.id);
                    onClose();
                  }}
                  className={`p-3.5 sm:p-4 rounded-xl border transition-studio cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3.5 group ${
                    isCurrent
                      ? 'bg-[#08080A] border-[#C5A059]/60 shadow-lg'
                      : 'bg-[#08080A]/80 border-white/[0.06] hover:border-white/[0.15] hover:bg-[#08080A]'
                  }`}
                >
                  {/* Left: Client Identity */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-serif text-base font-bold shrink-0 ${
                      isCurrent
                        ? 'bg-[#C5A059] text-[#08080A]'
                        : session.status === 'submitted'
                          ? 'bg-[#C5A059]/15 text-[#C5A059] border border-[#C5A059]/30'
                          : 'bg-[#111114] text-neutral-300 border border-white/[0.08]'
                    }`}>
                      {session.clientName.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                        <h3 className="text-sm font-serif font-bold text-white truncate max-w-xs sm:max-w-md group-hover:text-[#C5A059] transition-studio">
                          {session.clientName}
                        </h3>
                        {isCurrent && (
                          <span className="text-[11px] font-mono text-[#C5A059] font-semibold">
                            · Sedang Dibuka
                          </span>
                        )}
                        <span className={`inline-flex items-center gap-1 text-[11px] font-mono ${
                          session.status === 'submitted' ? 'text-[#C5A059]' : 'text-neutral-400'
                        }`}>
                          · {session.status === 'submitted' ? 'Submitted' : 'Aktif'}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-400 truncate font-sans">
                        {session.title}
                      </p>

                      <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-neutral-500 mt-1 font-mono tabular-nums">
                        <span>Total: <b className="text-neutral-300">{session.totalPhotos} foto</b></span>
                        <span>·</span>
                        {session.clientPhone ? (
                          <button
                            onClick={(e) => handleOpenClientWhatsApp(session, e)}
                            className="text-[#C5A059] hover:underline flex items-center gap-1"
                            title="Buka chat WhatsApp klien"
                          >
                            <span>WA: {session.clientPhone}</span>
                            <Send className="w-2.5 h-2.5" />
                          </button>
                        ) : (
                          <span>WA: -</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Center: Quota Progress */}
                  <div className="w-full md:w-56 shrink-0 bg-[#141418] p-2.5 rounded-xl border border-white/[0.06]">
                    <div className="flex justify-between items-center text-[11px] mb-1">
                      <span className="text-neutral-400">Progress Kurasi</span>
                      <span className="font-mono font-medium text-white">
                        <span className={session.selectedCount >= session.targetQuota ? 'text-[#C5A059] font-bold' : 'text-neutral-200'}>
                          {session.selectedCount}
                        </span>
                        <span className="text-neutral-500"> / {session.targetQuota}</span>
                      </span>
                    </div>

                    <div className="w-full bg-[#0B0B0C] rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300 bg-[#C5A059]"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>

                    <div className="flex justify-between items-center text-[10px] text-neutral-500 mt-1 font-mono">
                      <span>{session.notesCount > 0 ? `${session.notesCount} catatan` : 'Tanpa catatan'}</span>
                      <span>{progressPercent}%</span>
                    </div>
                  </div>

                  {/* Right: Quick Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end md:self-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={(e) => handleCopyClientLink(session.id, e)}
                      className={`p-2 rounded-xl text-xs transition border ${
                        copiedId === session.id
                          ? 'bg-[#C5A059] text-[#0B0B0C] border-[#C5A059]'
                          : 'bg-[#141418] hover:bg-white/[0.08] border-white/[0.08] text-neutral-300 hover:text-white'
                      }`}
                      title="Salin tautan klien"
                    >
                      {copiedId === session.id ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        onOpenShareModal(session);
                      }}
                      className="p-2 rounded-xl bg-[#141418] hover:bg-white/[0.08] text-[#C5A059] text-xs transition border border-white/[0.08]"
                      title="Bagikan via WhatsApp & QR"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => {
                        onSelectSession(session.id);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-xl bg-[#141418] hover:bg-white/[0.08] text-neutral-200 hover:text-white text-xs font-medium border border-white/[0.08] transition flex items-center gap-1"
                    >
                      <span>Buka Galeri</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>

                    {sessions.length > 1 && (
                      <button
                        onClick={(e) => handleDelete(session.id, session.clientName, e)}
                        className="p-2 rounded-xl text-neutral-500 hover:text-rose-400 hover:bg-rose-950/20 transition"
                        title="Hapus sesi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.06] bg-[#08080A] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-neutral-400 font-sans truncate">
            Tiap klien memiliki URL kurasi terisolasi sendiri.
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
