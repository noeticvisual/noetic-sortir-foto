import React, { useState } from 'react';
import { 
  X, 
  Settings, 
  FolderSync, 
  Link2, 
  Copy, 
  CheckCheck, 
  Code, 
  HelpCircle, 
  Download, 
  CheckCircle2, 
  AlertCircle,
  RefreshCw,
  FolderOpen,
  Camera,
  Image as ImageIcon,
  Share2,
  Shield,
  ShieldCheck
} from 'lucide-react';
import { ProofingSession, GOOGLE_APPS_SCRIPT_TEMPLATE } from '../types';
import { PRESET_ALBUMS } from '../data/presets';
import { fetchPhotosFromGAS } from '../lib/api';
import { getOptimizedDriveSources } from '../lib/driveUtils';

interface AdminConfigModalProps {
  session: ProofingSession;
  isOpen: boolean;
  onClose: () => void;
  onSaveConfig: (updated: Partial<ProofingSession>) => Promise<void>;
  onLoadPhotos: (photos: any[], append?: boolean) => Promise<void>;
}

export const AdminConfigModal: React.FC<AdminConfigModalProps> = ({
  session,
  isOpen,
  onClose,
  onSaveConfig,
  onLoadPhotos
}) => {
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<'general' | 'gas' | 'presets'>('general');
  const [title, setTitle] = useState(session.title);
  const [clientName, setClientName] = useState(session.clientName);
  const [clientEmail, setClientEmail] = useState(session.clientEmail || '');
  const [clientPhone, setClientPhone] = useState(session.clientPhone || '');
  const [adminPhone, setAdminPhone] = useState(session.adminPhone || '089504693849');
  const [targetQuota, setTargetQuota] = useState(session.targetQuota || 20);
  const [maxQuota, setMaxQuota] = useState(session.maxQuota || 25);
  const [folderId, setFolderId] = useState(session.folderId || '');
  const [gasUrl, setGasUrl] = useState(session.gasUrl || '');
  const [watermarkEnabled, setWatermarkEnabled] = useState(Boolean(session.watermarkEnabled));
  
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingGAS, setIsTestingGAS] = useState(false);
  const [gasTestResult, setGasTestResult] = useState<{ success: boolean; message: string; files?: any[] } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedClientLink, setCopiedClientLink] = useState(false);

  // Helper to extract folderId from full drive URL if pasted
  const handleFolderIdChange = (val: string) => {
    let cleanId = val.trim();
    if (cleanId.includes('drive.google.com/drive/folders/')) {
      const match = cleanId.match(/folders\/([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        cleanId = match[1];
      }
    } else if (cleanId.includes('id=')) {
      const match = cleanId.match(/id=([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        cleanId = match[1];
      }
    }
    setFolderId(cleanId);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveConfig({
        title,
        clientName,
        clientEmail,
        clientPhone,
        adminPhone,
        targetQuota: Number(targetQuota),
        maxQuota: maxQuota ? Number(maxQuota) : undefined,
        folderId,
        gasUrl,
        watermarkEnabled
      });
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestAndFetchGAS = async () => {
    if (!gasUrl) {
      alert('Masukkan URL Google Apps Script Web App terlebih dahulu!');
      return;
    }
    setIsTestingGAS(true);
    setGasTestResult(null);

    try {
      const result = await fetchPhotosFromGAS(gasUrl, folderId);
      if (result && Array.isArray(result.files) && result.files.length > 0) {
        setGasTestResult({
          success: true,
          message: `Berhasil terhubung! Ditemukan ${result.files.length} foto dari folder "${result.folderName || folderId}".`,
          files: result.files
        });
      } else {
        setGasTestResult({
          success: false,
          message: 'Terhubung ke Script, namun tidak ada foto ditemukan di folder tersebut. Pastikan ID folder tepat dan folder berisi file gambar.'
        });
      }
    } catch (err: any) {
      setGasTestResult({
        success: false,
        message: 'Gagal terhubung: ' + err.message
      });
    } finally {
      setIsTestingGAS(false);
    }
  };

  const handleApplyGASPhotos = async () => {
    if (!gasTestResult?.files) return;
    try {
      const normalizedFiles = gasTestResult.files.map((file: any) => {
        const sources = getOptimizedDriveSources(file.id || file.thumbnailUrl, file.fullUrl);
        return {
          id: file.id || 'photo-' + Math.random().toString(36).substring(2, 9),
          name: file.name || 'Untitled.jpg',
          thumbnailUrl: sources.thumbnailUrl || file.thumbnailUrl,
          fullUrl: sources.fullUrl || file.fullUrl || file.thumbnailUrl,
          size: file.size || '',
          selected: false,
          favorite: false,
          clientNote: ''
        };
      });
      await onLoadPhotos(normalizedFiles, false);
      alert(`Berhasil memuat ${normalizedFiles.length} foto dengan optimasi Google Edge CDN!`);
      onClose();
    } catch (err: any) {
      alert('Gagal memuat foto: ' + err.message);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyClientUrl = () => {
    const origin = window.location.origin;
    const clientUrl = `${origin}/?session=${session.id}&mode=client`;
    navigator.clipboard.writeText(clientUrl);
    setCopiedClientLink(true);
    setTimeout(() => setCopiedClientLink(false), 2500);
  };

  const handleLoadPreset = async (presetId: string) => {
    const preset = PRESET_ALBUMS.find(p => p.id === presetId);
    if (!preset) return;
    if (confirm(`Ganti/muat ${preset.count} foto demo "${preset.name}" ke sesi ini?`)) {
      await onLoadPhotos(preset.photos, false);
      alert(`Berhasil memuat ${preset.count} foto demo!`);
      onClose();
    }
  };

  const clientShareLink = `${window.location.origin}/?session=${session.id}&mode=client`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-2xl w-full text-neutral-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif text-white tracking-wide truncate">
                Pengaturan Sesi & Google Drive
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                Konfigurasi khusus Admin Studio (tersembunyi dari klien)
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

        {/* Tab Switcher */}
        <div className="flex border-b border-white/[0.06] px-4 sm:px-5 bg-[#08080A] text-xs font-medium gap-2 pt-2 overflow-x-auto scrollbar-none shrink-0">
          <button
            onClick={() => setActiveTab('general')}
            className={`pb-3 px-2.5 border-b-2 transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'general'
                ? 'border-[#C5A059] text-[#C5A059]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <span>Informasi Sesi & Kuota</span>
          </button>

          <button
            onClick={() => setActiveTab('gas')}
            className={`pb-3 px-2.5 border-b-2 transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'gas'
                ? 'border-[#C5A059] text-[#C5A059]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <FolderSync className="w-3.5 h-3.5" />
            <span>Google Drive & Apps Script</span>
          </button>

          <button
            onClick={() => setActiveTab('presets')}
            className={`pb-3 px-2.5 border-b-2 transition-studio flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'presets'
                ? 'border-[#C5A059] text-[#C5A059]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>Koleksi Demo</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          
          {/* TAB 1: GENERAL SESSION SETTINGS */}
          {activeTab === 'general' && (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                  Judul Sesi Acara
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: The Wedding of Dinda & Reza"
                  className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2 text-base sm:text-xs text-white focus:outline-none transition-studio font-sans"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                    Nama Klien
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Contoh: Dinda & Reza"
                    className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2 text-base sm:text-xs text-white focus:outline-none transition-studio font-sans"
                  />
                </div>

                <div>
                  <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                    No. WhatsApp Klien
                  </label>
                  <input
                    type="text"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2 text-base sm:text-xs text-white focus:outline-none transition-studio font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5 flex items-center justify-between">
                  <span>No. WhatsApp Admin Studio (Menerima Konfirmasi Klien)</span>
                  <span className="text-[#C5A059] font-mono text-[11px] font-bold">089504693849</span>
                </label>
                <input
                  type="text"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="089504693849"
                  className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none transition font-mono"
                />
                <span className="text-[11px] text-neutral-500 mt-1 block">
                  Saat klien mengonfirmasi hasil kurasinya, pesan WhatsApp akan diarahkan ke nomor ini.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                    Target Kuota Foto Dipilih
                  </label>
                  <input
                    type="number"
                    value={targetQuota}
                    onChange={(e) => setTargetQuota(Number(e.target.value))}
                    min={1}
                    className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none transition font-mono"
                  />
                  <span className="text-[11px] text-neutral-500 mt-1 block">
                    Target jumlah foto untuk cetak album atau retouching.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                    Batas Maksimal Kuota (Opsional)
                  </label>
                  <input
                    type="number"
                    value={maxQuota || ''}
                    onChange={(e) => setMaxQuota(Number(e.target.value))}
                    placeholder="Boleh kosong jika fleksibel"
                    className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none transition font-mono"
                  />
                </div>
              </div>

              {/* Optional Web Watermark Toggle */}
              <div className="p-3.5 rounded-2xl bg-[#0E0E12] border border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {watermarkEnabled ? (
                    <ShieldCheck className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                  ) : (
                    <Shield className="w-4 h-4 text-neutral-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="text-xs font-serif font-bold text-white block">
                      Proteksi Watermark Web (<span className="italic text-[#C5A059]">{session.watermarkText || 'noetic.visual'}</span>)
                    </span>
                    <span className="text-[11px] text-neutral-400 block mt-0.5">
                      Opsional: Hanya tampil di web galeri tanpa mengubah file asli di Google Drive.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={watermarkEnabled}
                  onClick={() => setWatermarkEnabled(!watermarkEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 items-center px-0.5 ${
                    watermarkEnabled
                      ? 'bg-[#C5A059] border-[#C5A059]'
                      : 'bg-[#1A1A20] border-white/[0.12]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform duration-200 ${
                      watermarkEnabled
                        ? 'translate-x-5 bg-[#0B0B0C]'
                        : 'translate-x-0 bg-neutral-400'
                    }`}
                  />
                </button>
              </div>

              {/* Share Client Link Box */}
              <div className="p-4 rounded-2xl bg-[#0E0E12] border border-white/[0.06] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-serif font-bold text-[#C5A059] flex items-center gap-1.5 uppercase tracking-wider">
                    <Link2 className="w-3.5 h-3.5" />
                    Tautan Khusus Klien (Aman & Terisolasi)
                  </span>
                  <button
                    onClick={handleCopyClientUrl}
                    className="text-xs text-[#0B0B0C] font-semibold flex items-center gap-1 px-3 py-1 bg-[#C5A059] hover:bg-[#D4AF37] rounded-lg transition"
                  >
                    {copiedClientLink ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedClientLink ? 'Tersalin' : 'Salin Link'}</span>
                  </button>
                </div>
                <div className="p-2.5 bg-[#141418] border border-white/[0.08] rounded-xl text-xs font-mono text-neutral-300 break-all select-all">
                  {clientShareLink}
                </div>
                <p className="text-[11px] text-neutral-400">
                  Klien yang membuka link di atas hanya dapat melihat foto, memilih, dan memberi catatan. Akses Google Drive & script studio otomatis disembunyikan.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: GOOGLE APPS SCRIPT & DRIVE CONFIGURATION */}
          {activeTab === 'gas' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#0E0E12] border border-[#C5A059]/30 text-xs text-neutral-300 flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-[#C5A059]/15 text-[#C5A059] flex items-center justify-center shrink-0 mt-0.5 font-serif font-bold text-xs">
                  ⚡
                </div>
                <div className="space-y-0.5">
                  <span className="font-serif font-bold text-white block">Optimasi Kecepatan Foto Google Edge CDN Aktif</span>
                  <p className="leading-relaxed text-neutral-400 text-[11px]">
                    Sistem otomatis mengubah file foto kamera berukuran besar (5MB–25MB) menjadi thumbnail ringan (~30KB) via Google Edge CDN (<code className="font-mono text-[#C5A059]">=w450</code>) dan memory proxy cache, sehingga ratusan foto tampil instan tanpa lag.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                  Google Apps Script Web App URL
                </label>
                <input
                  type="url"
                  value={gasUrl}
                  onChange={(e) => setGasUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none transition font-mono"
                />
                <span className="text-[11px] text-neutral-500 mt-1 block">
                  Didapat dari menu Google Apps Script: Deploy &gt; New deployment &gt; Web app (Akses: Anyone).
                </span>
              </div>

              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
                  Google Drive Folder ID / URL Folder
                </label>
                <input
                  type="text"
                  value={folderId}
                  onChange={(e) => handleFolderIdChange(e.target.value)}
                  placeholder="Contoh: 1A2B3C4D5E6F7G8H9I0J atau paste link folder Google Drive"
                  className="w-full bg-[#0E0E12] border border-white/[0.08] focus:border-[#C5A059] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none transition font-mono"
                />
                <span className="text-[11px] text-neutral-500 mt-1 block">
                  Folder di Google Drive harus disetel izinnya ke "Siapa saja yang memiliki link dapat melihat" (Anyone with link can view).
                </span>
              </div>

              {/* Test Connection Button */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={handleTestAndFetchGAS}
                  disabled={isTestingGAS || !gasUrl}
                  className="px-4 py-2 rounded-xl bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-50 text-[#0B0B0C] font-semibold text-xs flex items-center gap-2 transition shadow"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTestingGAS ? 'animate-spin' : ''}`} />
                  <span>{isTestingGAS ? 'Menghubungkan ke Drive...' : 'Test & Tarik Foto dari Google Drive'}</span>
                </button>
              </div>

              {/* GAS Test Result Message */}
              {gasTestResult && (
                <div className={`p-4 rounded-2xl border text-xs leading-relaxed space-y-2 ${
                  gasTestResult.success 
                    ? 'bg-[#0E0E12] border-[#C5A059]/40 text-neutral-200' 
                    : 'bg-[#0E0E12] border-rose-500/40 text-rose-300'
                }`}>
                  <div className="flex items-center gap-2 font-serif font-bold">
                    {gasTestResult.success ? <CheckCircle2 className="w-4 h-4 text-[#C5A059]" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
                    <span>{gasTestResult.message}</span>
                  </div>

                  {gasTestResult.success && gasTestResult.files && (
                    <div className="pt-2">
                      <button
                        onClick={handleApplyGASPhotos}
                        className="w-full py-2.5 px-3 rounded-xl bg-[#C5A059] hover:bg-[#D4AF37] text-[#0B0B0C] font-semibold text-xs transition shadow"
                      >
                        Terapkan & Muat {gasTestResult.files.length} Foto ke Sesi Ini Sekarang
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* GAS Script Code Generator */}
              <div className="border-t border-white/[0.06] pt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-serif font-bold text-neutral-300 flex items-center gap-1.5 uppercase tracking-wider">
                    <Code className="w-3.5 h-3.5 text-[#C5A059]" />
                    Kode Script Google Apps Script (Siap Pakai)
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="text-xs text-white font-medium flex items-center gap-1 px-3 py-1 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] rounded-xl transition"
                  >
                    {copiedCode ? <CheckCheck className="w-3.5 h-3.5 text-[#C5A059]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Tersalin!' : 'Salin Kode GAS'}</span>
                  </button>
                </div>

                <div className="bg-[#0E0E12] border border-white/[0.08] rounded-xl p-3 font-mono text-[11px] text-neutral-400 max-h-40 overflow-y-auto select-all">
                  <pre>{GOOGLE_APPS_SCRIPT_TEMPLATE}</pre>
                </div>

                <ol className="text-[11px] text-neutral-400 space-y-1 list-decimal list-inside leading-relaxed bg-[#0E0E12] p-3 rounded-xl border border-white/[0.06]">
                  <li>Buka <a href="https://script.google.com" target="_blank" rel="noreferrer" className="text-[#C5A059] underline">script.google.com</a> dan buat proyek baru.</li>
                  <li>Tempel kode di atas lalu simpan (Ctrl+S).</li>
                  <li>Klik tombol <b>Deploy</b> &gt; <b>New deployment</b>.</li>
                  <li>Pilih jenis <b>Web app</b>. Setel <i>Execute as: Me</i> dan <i>Who has access: Anyone</i>.</li>
                  <li>Salin <b>Web app URL</b> dan tempel ke kolom di atas.</li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB 3: DEMO PRESETS */}
          {activeTab === 'presets' && (
            <div className="space-y-3.5">
              <p className="text-xs text-neutral-400">
                Pilih salah satu album demo resolusi tinggi di bawah jika Anda ingin mendemonstrasikan atau menguji fitur kurasi klien:
              </p>

              <div className="grid grid-cols-1 gap-3">
                {PRESET_ALBUMS.map(preset => (
                  <div
                    key={preset.id}
                    className="p-3.5 rounded-2xl bg-[#0E0E12] border border-white/[0.06] hover:border-white/[0.15] transition flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#08080A] shrink-0 border border-white/[0.06]">
                        <img src={preset.photos[0].thumbnailUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <h4 className="text-xs font-serif font-bold text-white">{preset.name}</h4>
                        <p className="text-[11px] text-neutral-400">{preset.count} foto editorial berkualitas tinggi</p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleLoadPreset(preset.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs transition-studio shrink-0 whitespace-nowrap"
                    >
                      Pakai Demo Ini
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-white/[0.06] bg-[#08080A] flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#111114] hover:bg-white/[0.04] text-neutral-400 hover:text-white text-xs transition-studio border border-white/[0.08]"
          >
            Tutup
          </button>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs transition-studio flex items-center gap-2 whitespace-nowrap"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>

      </div>
    </div>
  );
};
