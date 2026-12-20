import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Send,
  Check,
  MessageSquare,
  AlertCircle,
  Share2,
  FileCheck,
  RefreshCw
} from 'lucide-react';
import { ProofingSession } from '../types';

interface ClientSubmitModalProps {
  session: ProofingSession;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (generalNote: string) => Promise<void>;
}

export const ClientSubmitModal: React.FC<ClientSubmitModalProps> = ({
  session,
  isOpen,
  onClose,
  onSubmit
}) => {
  const [generalNote, setGeneralNote] = useState(session.clientNoteGeneral || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(session.status === 'submitted');
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGeneralNote(session.clientNoteGeneral || '');
      setIsSuccess(session.status === 'submitted');
      setSubmitError(null);
    }
  }, [isOpen, session.id, session.status, session.clientNoteGeneral]);

  const selectedPhotos = useMemo(() => session.photos.filter(p => p.selected), [session.photos]);
  const photosWithNotes = useMemo(
    () => session.photos.filter(p => p.clientNote && p.clientNote.trim().length > 0),
    [session.photos]
  );

  const quota = session.targetQuota || 20;
  const isUnderQuota = selectedPhotos.length < quota;
  const adminWhatsAppNumber = session.adminPhone || '089504693849';

  const waUrl = useMemo(() => {
    const selectedList = selectedPhotos.slice(0, 60).map((p, i) => {
      let itemStr = `${i + 1}. ${p.name}`;
      if (p.favorite) itemStr += ' [Favorit]';
      if (p.clientNote && p.clientNote.trim()) itemStr += `\n   ↳ Catatan: "${p.clientNote.trim()}"`;
      return itemStr;
    }).join('\n');

    const moreText = selectedPhotos.length > 60 ? `\n...dan ${selectedPhotos.length - 60} foto lainnya.` : '';

    const message = `Halo Admin noetic.visual (storynv),\n\n` +
      `Saya *${session.clientName}* telah menyelesaikan kurasi foto untuk sesi:\n` +
      `📸 *${session.title}*\n\n` +
      `📊 *Ringkasan Kurasi:*\n` +
      `• Total Foto Terpilih: *${selectedPhotos.length} / ${quota} Foto*\n` +
      `• Foto dengan Catatan Revisi: *${photosWithNotes.length} Foto*\n` +
      `• Waktu Konfirmasi: ${new Date().toLocaleString('id-ID')}\n\n` +
      `📁 *Daftar Foto yang Dipilih:*\n` +
      `${selectedList}${moreText}\n\n` +
      (generalNote ? `💬 *Catatan Umum Klien:*\n"${generalNote}"\n\n` : '') +
      `Data pilihan sudah tersimpan di server studio.\n` +
      `Mohon diproses untuk tahapan retouching & cetak album ya. Terima kasih!\n_noetic.visual_`;

    const cleanPhone = adminWhatsAppNumber.replace(/[^0-9]/g, '');
    const phoneParam = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
    return `https://wa.me/${phoneParam}?text=${encodeURIComponent(message)}`;
  }, [selectedPhotos, photosWithNotes.length, session.clientName, session.title, quota, generalNote, adminWhatsAppNumber]);

  if (!isOpen) return null;

  const handleSubmitAndWhatsApp = async () => {
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      // Wait for server to confirm EVERY selected photo, favorite, and note is saved BEFORE opening WhatsApp
      await onSubmit(generalNote);
      setIsSuccess(true);
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setSubmitError(
        err?.message || 'Gagal menyimpan pilihan ke server. Pastikan koneksi internet aktif lalu coba lagi sebelum mengirim ke WhatsApp.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-t-2xl sm:rounded-xl max-w-lg w-full text-neutral-200 shadow-2xl overflow-hidden sm:my-auto max-h-[92vh] flex flex-col">

        {/* Header Modal */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-white/[0.08] flex items-center justify-center text-[#C5A059] shrink-0">
              {isSuccess ? <Check className="w-4 h-4" /> : <FileCheck className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-serif text-white tracking-wide truncate">
                {isSuccess ? 'Kurasi Berhasil Tersimpan' : 'Konfirmasi Pilihan Foto Klien'}
              </h3>
              <p className="text-[11px] text-neutral-400 truncate">
                {session.title} · {session.clientName}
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
          {submitError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {isSuccess ? (
            <div className="text-center py-4 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#C5A059]/15 text-[#C5A059] border border-[#C5A059]/30 flex items-center justify-center mx-auto">
                <Check className="w-5 h-5 stroke-[2.5]" />
              </div>
              <h4 className="text-xl font-serif text-white">
                Terima Kasih, {session.clientName}
              </h4>
              <p className="text-xs text-neutral-300 leading-relaxed max-w-sm mx-auto font-sans">
                <span className="text-[#C5A059] font-medium font-mono tabular-nums">{selectedPhotos.length} foto pilihan</span> beserta catatan revisi telah <strong className="text-white">tersimpan di server studio</strong>.
              </p>

              <div className="p-3.5 bg-[#08080A] border border-white/[0.06] rounded-xl text-xs text-neutral-400 text-left space-y-1">
                <p className="font-semibold text-white">Tahapan Selanjutnya:</p>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Jika WhatsApp tidak terbuka otomatis, tekan tombol di bawah untuk mengirim konfirmasi ke admin noetic.visual.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 px-4 bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 transition-studio"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Kirim ke WA Admin ({adminWhatsAppNumber})</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-4 bg-[#08080A] hover:bg-white/[0.05] text-neutral-400 hover:text-white font-medium text-xs rounded-lg transition-studio border border-white/[0.08]"
                >
                  Tutup
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsSuccess(false)}
                className="text-[11px] text-neutral-400 hover:text-[#C5A059] underline pt-1"
              >
                Perbarui / Kirim Ulang Pilihan
              </button>
            </div>
          ) : (
            <>
              {/* Quota Check */}
              <div className="p-3.5 rounded-xl bg-[#08080A] border border-[#C5A059]/30 text-xs flex items-start gap-2.5">
                {isUnderQuota ? (
                  <AlertCircle className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                ) : (
                  <Check className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-serif font-bold text-sm text-white block">
                    {isUnderQuota
                      ? `Anda baru memilih ${selectedPhotos.length} dari target kuota ${quota} foto.`
                      : `Target kuota terpenuhi (${selectedPhotos.length} foto).`}
                  </span>
                  <span className="text-[11px] text-neutral-400 block mt-0.5 leading-relaxed">
                    {isUnderQuota
                      ? `Anda masih dapat memilih ${quota - selectedPhotos.length} foto lagi, atau menyimpan & mengirim pilihan sekarang.`
                      : 'Semua foto terpilih akan disimpan ke server terlebih dahulu sebelum membuka WhatsApp.'}
                  </span>
                </div>
              </div>

              {/* Selection Summary Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 bg-[#08080A] border border-white/[0.06] rounded-xl text-center">
                  <span className="text-[10px] text-neutral-400 uppercase font-semibold tracking-wider">Foto Terpilih</span>
                  <span className="text-lg font-serif font-bold text-[#C5A059] block mt-0.5 font-mono tabular-nums">{selectedPhotos.length} Foto</span>
                </div>
                <div className="p-3.5 bg-[#08080A] border border-white/[0.06] rounded-xl text-center">
                  <span className="text-[10px] text-neutral-400 uppercase font-semibold tracking-wider">Ada Catatan Revisi</span>
                  <span className="text-lg font-serif font-bold text-white block mt-0.5 font-mono tabular-nums">{photosWithNotes.length} Foto</span>
                </div>
              </div>

              {/* General Note Input */}
              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>Pesan / Instruksi Umum untuk Editor (Opsional)</span>
                </label>
                <textarea
                  value={generalNote}
                  onChange={(e) => setGeneralNote(e.target.value)}
                  placeholder="Misalnya: 'Tolong foto akad diprioritaskan tone hangat ya Mas, terima kasih!'"
                  rows={3}
                  className="w-full bg-[#08080A] border border-white/[0.08] rounded-xl p-3 text-base sm:text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#C5A059] transition-studio resize-none leading-relaxed font-sans"
                />
              </div>

              {/* Target WhatsApp Routing Info */}
              <div className="p-3 rounded-lg bg-[#08080A] border border-white/[0.06] text-xs text-neutral-400 flex items-center justify-between gap-2">
                <span>WhatsApp Admin Studio:</span>
                <span className="font-mono tabular-nums font-semibold text-[#C5A059]">{adminWhatsAppNumber}</span>
              </div>

              {/* Footer Buttons */}
              <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-4 py-2.5 bg-[#08080A] hover:bg-white/[0.05] text-neutral-400 hover:text-white font-medium text-xs rounded-lg transition-studio border border-white/[0.08]"
                >
                  Kembali Memilih
                </button>

                <button
                  type="button"
                  onClick={handleSubmitAndWhatsApp}
                  disabled={isSubmitting || selectedPhotos.length === 0}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-50 text-[#08080A] font-semibold text-xs sm:text-sm rounded-lg transition-studio flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan ke Server...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Simpan & Konfirmasi WA</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
