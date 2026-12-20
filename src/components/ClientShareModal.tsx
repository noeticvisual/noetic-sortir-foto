import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Share2,
  Copy,
  CheckCheck,
  ExternalLink,
  Send,
  QrCode,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { ProofingSession, DEFAULT_ADMIN_WHATSAPP } from '../types';
import { fetchSessionFromFirestore, upsertFullSessionInFirestore } from '../lib/firestoreDb';
import { auth } from '../lib/firebase';

interface ClientShareModalProps {
  session: ProofingSession;
  isOpen: boolean;
  onClose: () => void;
}

export const ClientShareModal: React.FC<ClientShareModalProps> = ({
  session,
  isOpen,
  onClose
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [phone, setPhone] = useState(session.clientPhone || '');
  const [showQr, setShowQr] = useState(false);
  const [syncState, setSyncState] = useState<'checking' | 'synced' | 'error'>('checking');
  const [syncInfo, setSyncInfo] = useState<string>('');

  useEffect(() => {
    setPhone(session.clientPhone || '');
  }, [session.id, session.clientPhone]);

  const verifyAndSyncLink = useCallback(async () => {
    if (!session?.id) return;
    setSyncState('checking');
    setSyncInfo('Memastikan data sesi tersinkron di cloud...');

    try {
      let check = await fetchSessionFromFirestore(session.id, true);
      if (check.notFound && auth.currentUser?.uid) {
        await upsertFullSessionInFirestore(session, auth.currentUser.uid);
        check = await fetchSessionFromFirestore(session.id, true);
      }
      if (check.session) {
        setSyncState('synced');
        setSyncInfo(`Tautan cloud siap dibuka klien (${check.session.photos.length} foto tersinkron)`);
      } else {
        setSyncState('error');
        setSyncInfo(check.errorMessage || 'Tautan belum dapat diverifikasi di cloud.');
      }
    } catch {
      setSyncState('error');
      setSyncInfo('Gagal menyinkronkan ke cloud. Periksa koneksi internet Anda.');
    }
  }, [session]);

  useEffect(() => {
    if (isOpen) {
      verifyAndSyncLink();
    }
  }, [isOpen, session.id, verifyAndSyncLink]);

  if (!isOpen) return null;

  const origin = window.location.origin;
  const isDevPreviewUrl = origin.includes('ais-dev-');
  const clientUrl = `${origin}/?session=${encodeURIComponent(session.id)}&mode=client`;
  const adminWa = session.adminPhone || DEFAULT_ADMIN_WHATSAPP;

  const waMessage = `Halo Kak *${session.clientName}*,\n\n` +
    `Berikut adalah tautan kurasi galeri foto sesi *"${session.title}"*:\n` +
    `👉 ${clientUrl}\n\n` +
    `Silakan buka tautan tersebut untuk:\n` +
    `1. Meninjau seluruh hasil pemotretan\n` +
    `2. Memilih foto favorit Anda (Target kuota: *${session.targetQuota} foto*)\n` +
    `3. Menambahkan catatan revisi retouching pada foto yang diinginkan\n` +
    `4. Mengonfirmasi hasil pilihan langsung ke WhatsApp Studio (*${adminWa}*)\n\n` +
    `Pilihan Anda tersimpan secara otomatis.\n` +
    `Terima kasih!\n*noetic.visual / storynv*`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(clientUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyMsg = () => {
    navigator.clipboard.writeText(waMessage);
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
  };

  const handleOpenWhatsApp = () => {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    let finalPhone = cleanPhone;
    if (finalPhone.startsWith('0')) {
      finalPhone = '62' + finalPhone.slice(1);
    }
    const targetUrl = finalPhone
      ? `https://wa.me/${finalPhone}?text=${encodeURIComponent(waMessage)}`
      : `https://wa.me/?text=${encodeURIComponent(waMessage)}`;
    window.open(targetUrl, '_blank');
  };

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(clientUrl)}&margin=10`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-xl w-full text-neutral-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">

        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center shrink-0">
              <Share2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif text-white tracking-wide truncate">
                Tautan Khusus Klien
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                Akses kurasi terisolasi untuk {session.clientName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white transition-studio shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">

          {/* Security Callout */}
          <div className="p-3.5 rounded-xl bg-[#08080A] border border-white/[0.06] text-xs text-neutral-300 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-serif font-bold text-white block">Tautan Aman & Terisolasi</span>
              <p className="text-neutral-400 leading-relaxed text-[11px]">
                Tautan ini terkunci khusus ke sesi <strong>{session.clientName}</strong>. Klien tidak memiliki akses ke mode admin atau galeri klien lain.
              </p>
            </div>
          </div>

          {/* 1. Direct Link Input Box */}
          <div className="p-4 rounded-xl bg-[#08080A] border border-white/[0.06] space-y-2.5">
            <label className="text-[10px] font-semibold uppercase tracking-widest text-[#C5A059] block">
              Tautan Kurasi Galeri Klien
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={clientUrl}
                className="flex-1 bg-[#111114] border border-white/[0.08] rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#C5A059] focus:outline-none select-all"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className={`px-4 py-2.5 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 transition-studio whitespace-nowrap shrink-0 ${
                  copiedLink
                    ? 'bg-[#C5A059] text-[#08080A] font-semibold'
                    : 'bg-white/[0.08] hover:bg-white/[0.12] text-white border border-white/[0.08]'
                }`}
              >
                {copiedLink ? <CheckCheck className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'Tersalin!' : 'Salin Link'}</span>
              </button>
            </div>

            {/* Server Sync Verification Bar */}
            <div className={`p-2.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
              syncState === 'synced'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                : syncState === 'error'
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                  : 'bg-[#111114] border-white/[0.06] text-neutral-400'
            }`}>
              <span className="flex items-center gap-1.5 min-w-0">
                {syncState === 'checking' && <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />}
                {syncState === 'synced' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />}
                {syncState === 'error' && <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />}
                <span className="truncate">{syncInfo}</span>
              </span>
              <button
                type="button"
                onClick={verifyAndSyncLink}
                disabled={syncState === 'checking'}
                className="text-[11px] underline shrink-0 hover:text-white disabled:opacity-50"
              >
                Cek Ulang
              </button>
            </div>

            {isDevPreviewUrl && (
              <p className="text-[11px] text-amber-300/90 leading-relaxed">
                Catatan: Data foto & pilihan kini tersimpan di cloud (sinkron real-time), namun untuk tautan yang tetap bisa diakses saat perangkat Anda mati, gunakan URL publik hasil Publish aplikasi.
              </p>
            )}

            <div className="flex items-center justify-between text-[11px] text-neutral-500 pt-0.5">
              <span>Kompatibel di HP, tablet, & desktop.</span>
              <a
                href={clientUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#C5A059] hover:underline flex items-center gap-1 font-medium whitespace-nowrap"
              >
                Tes Tautan <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* 2. WhatsApp Direct Share Box */}
          <div className="p-4 rounded-xl bg-[#08080A] border border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-serif font-bold text-white flex items-center gap-1.5 uppercase tracking-wider">
                <Send className="w-3.5 h-3.5 text-[#C5A059]" />
                Kirim Undangan WhatsApp
              </span>
              <button
                type="button"
                onClick={handleCopyMsg}
                className="text-xs text-neutral-400 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                {copiedMsg ? <CheckCheck className="w-3 h-3 text-[#C5A059]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedMsg ? 'Tersalin' : 'Salin Draf'}</span>
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-neutral-400 mb-1">
                Nomor WhatsApp Klien ({session.clientName})
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="flex-1 bg-[#111114] border border-white/[0.08] rounded-lg px-3.5 py-2 text-base sm:text-xs text-white focus:outline-none focus:border-[#C5A059] font-mono"
                />
                <button
                  type="button"
                  onClick={handleOpenWhatsApp}
                  className="px-4 py-2.5 sm:py-2 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs flex items-center justify-center gap-1.5 transition-studio whitespace-nowrap shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>Kirim WhatsApp</span>
                </button>
              </div>
            </div>

            <div className="p-3 bg-[#111114] border border-white/[0.06] rounded-lg text-xs text-neutral-300 font-mono whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
              {waMessage}
            </div>
          </div>

          {/* 3. QR Code Toggle */}
          <div className="p-4 rounded-xl bg-[#08080A] border border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <QrCode className="w-4 h-4 text-[#C5A059] shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-serif font-bold text-white block">QR Code Galeri Klien</span>
                  <span className="text-[11px] text-neutral-400 block truncate">Scan langsung dengan kamera HP di studio</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQr(!showQr)}
                className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-neutral-300 transition-studio whitespace-nowrap shrink-0"
              >
                {showQr ? 'Tutup QR' : 'Tampilkan QR'}
              </button>
            </div>

            {showQr && (
              <div className="mt-4 pt-3 border-t border-white/[0.06] flex flex-col items-center justify-center p-2">
                <div className="p-3 bg-white rounded-xl shadow-xl">
                  <img src={qrCodeUrl} alt="QR Code Galeri Klien" referrerPolicy="no-referrer" className="w-44 h-44 object-contain" />
                </div>
                <p className="text-[11px] text-neutral-400 mt-2">
                  Scan kamera smartphone untuk membuka tautan galeri
                </p>
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.06] bg-[#08080A] flex items-center justify-between shrink-0">
          <span className="text-xs text-neutral-400 font-mono tabular-nums">
            WA Studio: <b className="text-[#C5A059]">{adminWa}</b>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-neutral-300 font-medium text-xs transition-studio"
          >
            Tutup
          </button>
        </div>

      </div>
    </div>
  );
};
