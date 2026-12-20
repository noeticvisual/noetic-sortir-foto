import React, { useState } from 'react';
import { 
  X, 
  Download, 
  Copy, 
  CheckCheck, 
  FileText, 
  FolderSync, 
  Table,
  CloudUpload,
  CheckCircle2,
  ExternalLink,
  Layers,
  Sparkles
} from 'lucide-react';
import { ProofingSession } from '../types';
import { syncSelectionToGAS } from '../lib/api';
import { RawSyncPanel } from './RawSyncPanel';

interface ExportModalProps {
  session: ProofingSession;
  isOpen: boolean;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  session,
  isOpen,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'raw' | 'text' | 'cloud'>('raw');
  const [copiedFormat, setCopiedFormat] = useState<'comma' | 'newline' | 'full' | null>(null);
  const [isSyncingGAS, setIsSyncingGAS] = useState(false);
  const [gasSyncResult, setGasSyncResult] = useState<{ success: boolean; message: string; fileUrl?: string } | null>(null);

  if (!isOpen) return null;

  const selectedPhotos = session.photos.filter(p => p.selected);
  const photosWithNotes = session.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0);

  // Formats for filenames
  const commaSeparated = selectedPhotos.map(p => p.name).join(', ');
  const newlineSeparated = selectedPhotos.map(p => p.name).join('\n');

  // Full detailed report
  const generateFullTextReport = () => {
    const lines = [
      `====================================================`,
      `REKAP SELEKSI FOTO KLIEN - ${session.title.toUpperCase()}`,
      `====================================================`,
      `Studio        : noetic.visual / storynv`,
      `Nama Klien    : ${session.clientName}`,
      `Kontak / WA   : ${session.clientPhone || '-'}`,
      `Target Kuota  : ${session.targetQuota} Foto`,
      `Total Dipilih : ${selectedPhotos.length} Foto`,
      `Status Sesi   : ${session.status === 'submitted' ? 'SUDAH DISUBMIT OLEH KLIEN' : 'AKTIF / PROSES SELEKSI'}`,
      `Waktu Submit  : ${session.submittedAt ? new Date(session.submittedAt).toLocaleString('id-ID') : '-'}`,
      `Tanggal Rekap : ${new Date().toLocaleString('id-ID')}`,
      ``,
      `--- DAFTAR NAMA FILE TERPILIH (LIGHTROOM / EXPLORER) ---`,
      commaSeparated || '(Belum ada foto yang dipilih)',
      ``,
      `--- DAFTAR FILE PER BARIS ---`,
      newlineSeparated || '(Belum ada foto yang dipilih)',
      ``,
      `--- CATATAN & DETAIL REVISI / RETOUCH KLIEN ---`
    ];

    if (photosWithNotes.length === 0) {
      lines.push(`(Tidak ada catatan khusus dari klien)`);
    } else {
      photosWithNotes.forEach((p, idx) => {
        lines.push(`${idx + 1}. ${p.name} [Dipilih: ${p.selected ? 'Ya' : 'Tidak'}] [Favorit: ${p.favorite ? 'Ya' : 'Tidak'}]`);
        lines.push(`   Catatan: "${p.clientNote}"`);
        lines.push(``);
      });
    }

    if (session.clientNoteGeneral) {
      lines.push(``);
      lines.push(`--- PESAN / CATATAN UMUM DARI KLIEN ---`);
      lines.push(session.clientNoteGeneral);
    }

    return lines.join('\n');
  };

  const handleCopy = (format: 'comma' | 'newline' | 'full', text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedFormat(format);
    setTimeout(() => setCopiedFormat(null), 2000);
  };

  const handleDownloadTxt = () => {
    const report = generateFullTextReport();
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SELEKSI_${session.clientName.replace(/[^a-zA-Z0-9]/g, '_')}_${selectedPhotos.length}_FOTO.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    const csvRows = [
      ['No', 'Nama File', 'Status Pilihan', 'Favorit', 'Catatan Klien', 'ID Google Drive']
    ];

    session.photos.forEach((p, idx) => {
      csvRows.push([
        String(idx + 1),
        `"${p.name.replace(/"/g, '""')}"`,
        p.selected ? 'Dipilih' : 'Tidak',
        p.favorite ? 'Ya' : 'Tidak',
        `"${(p.clientNote || '').replace(/"/g, '""')}"`,
        p.id
      ]);
    });

    const csvContent = csvRows.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `REKAP_FOTO_${session.clientName.replace(/[^a-zA-Z0-9]/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSyncToGoogleDrive = async () => {
    if (!session.gasUrl) {
      setGasSyncResult({
        success: false,
        message: 'URL Google Apps Script belum disetel pada sesi ini. Buka menu Drive & GAS di header untuk mengaturnya.'
      });
      return;
    }

    setIsSyncingGAS(true);
    setGasSyncResult(null);

    try {
      const result = await syncSelectionToGAS(session.id);
      setGasSyncResult({
        success: true,
        message: result.message || 'Berhasil menyinkronkan ke Google Drive!',
        fileUrl: result.result?.fileUrl
      });
    } catch (err: any) {
      setGasSyncResult({
        success: false,
        message: err.message || 'Gagal menyinkronkan ke Google Drive'
      });
    } finally {
      setIsSyncingGAS(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-3xl w-full text-neutral-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-serif text-white tracking-wide truncate">
                  Ekspor & Sinkronisasi Seleksi
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[#C5A059] font-medium">
                  · {selectedPhotos.length} Foto
                </span>
              </div>
              <p className="text-[11px] text-neutral-400 truncate">
                {session.title} · {session.clientName}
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

        {/* Tab Navigation */}
        <div className="px-4 sm:px-5 pt-2.5 pb-0 bg-[#08080A] border-b border-white/[0.06] flex items-center gap-2 shrink-0 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('raw')}
            className={`pb-3 px-2.5 text-xs font-serif font-medium flex items-center gap-2 border-b-2 transition-studio whitespace-nowrap shrink-0 ${
              activeTab === 'raw'
                ? 'border-[#C5A059] text-[#C5A059] font-bold'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <FolderSync className="w-4 h-4" />
            <span>Tarik RAW & JPEG</span>
          </button>

          <button
            onClick={() => setActiveTab('text')}
            className={`pb-3 px-2.5 text-xs font-serif font-medium flex items-center gap-2 border-b-2 transition-studio whitespace-nowrap shrink-0 ${
              activeTab === 'text'
                ? 'border-[#C5A059] text-[#C5A059] font-bold'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Teks & Dokumen (TXT / CSV)</span>
          </button>

          <button
            onClick={() => setActiveTab('cloud')}
            className={`pb-3 px-2.5 text-xs font-serif font-medium flex items-center gap-2 border-b-2 transition-studio whitespace-nowrap shrink-0 ${
              activeTab === 'cloud'
                ? 'border-[#C5A059] text-[#C5A059] font-bold'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <CloudUpload className="w-4 h-4" />
            <span>Google Drive Sheets</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-[#08080A] border border-white/[0.06] text-center">
              <span className="text-[10px] text-neutral-400 uppercase font-semibold tracking-wider block">Total</span>
              <span className="text-base sm:text-lg font-serif font-bold text-white mt-0.5 block font-mono tabular-nums">{session.photos.length}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#08080A] border border-white/[0.06] text-center">
              <span className="text-[10px] text-neutral-400 uppercase font-semibold tracking-wider block">Dipilih</span>
              <span className="text-base sm:text-lg font-serif font-bold text-[#C5A059] mt-0.5 block font-mono tabular-nums">{selectedPhotos.length} / {session.targetQuota}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#08080A] border border-white/[0.06] text-center">
              <span className="text-[10px] text-neutral-400 uppercase font-semibold tracking-wider block">Catatan</span>
              <span className="text-base sm:text-lg font-serif font-bold text-white mt-0.5 block font-mono tabular-nums">{photosWithNotes.length}</span>
            </div>
          </div>

          {/* TAB 1: RAW SYNC PANEL (NEW FEATURE) */}
          {activeTab === 'raw' && (
            <RawSyncPanel 
              session={session} 
              selectedPhotos={selectedPhotos} 
            />
          )}

          {/* TAB 2: TEXT & DOCUMENT EXPORT */}
          {activeTab === 'text' && (
            <div className="space-y-4">
              {/* Section 1: Adobe Lightroom Filename Search Query */}
              <div className="p-4 rounded-2xl bg-[#0E0E12] border border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-serif font-bold text-white uppercase tracking-wider block">
                      Format Adobe Lightroom (Koma Separated)
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      Salin dan tempel di filter search Adobe Lightroom Classic / Bridge
                    </span>
                  </div>
                  <button
                    onClick={() => handleCopy('comma', commaSeparated)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                      copiedFormat === 'comma'
                        ? 'bg-[#C5A059] text-[#0B0B0C] font-semibold'
                        : 'bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/[0.08]'
                    }`}
                  >
                    {copiedFormat === 'comma' ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedFormat === 'comma' ? 'Tersalin' : 'Salin Semua'}</span>
                  </button>
                </div>

                <textarea
                  readOnly
                  value={commaSeparated || 'Belum ada foto yang dipilih oleh klien.'}
                  rows={2}
                  className="w-full bg-[#141418] border border-white/[0.08] rounded-xl p-2.5 text-xs font-mono text-[#C5A059] focus:outline-none resize-none select-all leading-relaxed"
                />
              </div>

              {/* Section 2: Line-by-line Filenames */}
              <div className="p-4 rounded-2xl bg-[#0E0E12] border border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-serif font-bold text-white uppercase tracking-wider block">
                      Daftar Nama File (Per Baris)
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      Cocok untuk copy paste ke Finder / Windows Explorer / Notepad
                    </span>
                  </div>
                  <button
                    onClick={() => handleCopy('newline', newlineSeparated)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                      copiedFormat === 'newline'
                        ? 'bg-[#C5A059] text-[#0B0B0C] font-semibold'
                        : 'bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/[0.08]'
                    }`}
                  >
                    {copiedFormat === 'newline' ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedFormat === 'newline' ? 'Tersalin' : 'Salin Baris'}</span>
                  </button>
                </div>

                <textarea
                  readOnly
                  value={newlineSeparated || 'Belum ada foto yang dipilih oleh klien.'}
                  rows={3}
                  className="w-full bg-[#141418] border border-white/[0.08] rounded-xl p-2.5 text-xs font-mono text-neutral-300 focus:outline-none resize-none select-all leading-relaxed"
                />
              </div>

              {/* Section 3: File Downloads (TXT & CSV) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  onClick={handleDownloadTxt}
                  className="p-3.5 rounded-2xl bg-[#0E0E12] hover:bg-white/[0.04] border border-white/[0.06] hover:border-[#C5A059]/40 text-left transition flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#141418] border border-white/[0.08] text-[#C5A059] flex items-center justify-center font-bold">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-serif font-bold text-white block group-hover:text-[#C5A059] transition">
                        Unduh Dokumen TXT
                      </span>
                      <span className="text-[10px] text-neutral-400 font-sans">
                        Laporan lengkap + catatan revisi
                      </span>
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-neutral-500 group-hover:text-[#C5A059] transition" />
                </button>

                <button
                  onClick={handleDownloadCsv}
                  className="p-3.5 rounded-2xl bg-[#0E0E12] hover:bg-white/[0.04] border border-white/[0.06] hover:border-[#C5A059]/40 text-left transition flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#141418] border border-white/[0.08] text-[#C5A059] flex items-center justify-center font-bold">
                      <Table className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-serif font-bold text-white block group-hover:text-[#C5A059] transition">
                        Unduh Rekap CSV / Excel
                      </span>
                      <span className="text-[10px] text-neutral-400 font-sans">
                        Tabel spreadsheet per baris
                      </span>
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-neutral-500 group-hover:text-[#C5A059] transition" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: GOOGLE DRIVE CLOUD SYNC */}
          {activeTab === 'cloud' && (
            <div className="p-4 rounded-2xl bg-[#0E0E12] border border-white/[0.06] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-xs font-serif font-bold text-white uppercase tracking-wider">
                    Sinkronisasi Otomatis ke Google Spreadsheet
                  </h4>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    Kirim rekap foto terpilih dan catatan revisi klien langsung ke Google Sheets di akun Google Drive Anda via Google Apps Script.
                  </p>
                </div>

                <button
                  onClick={handleSyncToGoogleDrive}
                  disabled={isSyncingGAS}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition shrink-0 ${
                    isSyncingGAS 
                      ? 'bg-white/[0.05] text-neutral-400 cursor-wait'
                      : 'bg-[#C5A059] hover:bg-[#DFBE7A] text-[#0B0B0C]'
                  }`}
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{isSyncingGAS ? 'Menyinkronkan...' : 'Kirim ke Google Drive'}</span>
                </button>
              </div>

              {/* Status GAS Link */}
              <div className="p-3 rounded-xl bg-[#141418] border border-white/[0.06] text-xs">
                <span className="text-neutral-400 block text-[10px] uppercase font-semibold">URL Google Apps Script:</span>
                <span className="font-mono text-[#C5A059] truncate block mt-0.5">
                  {session.gasUrl ? session.gasUrl : '(Belum disetel - atur di menu Drive & GAS)'}
                </span>
              </div>

              {gasSyncResult && (
                <div className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  gasSyncResult.success 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/20 text-red-300'
                }`}>
                  <span>{gasSyncResult.message}</span>
                  {gasSyncResult.fileUrl && (
                    <a
                      href={gasSyncResult.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline text-emerald-200 flex items-center gap-1 font-semibold"
                    >
                      <span>Buka Spreadsheet</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.06] bg-[#08080A] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] sm:text-xs text-neutral-400 font-sans truncate">
            Mendukung JPEG (.JPG/.JPEG) & RAW (.ARW, .CR2/.CR3, .NEF, .RAF, .DNG)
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
