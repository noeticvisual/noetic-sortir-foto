import React, { useState, useEffect } from 'react';
import { X, MessageSquare, Check, FileText } from 'lucide-react';
import { PhotoItem, ViewMode } from '../types';

interface NoteModalProps {
  photo: PhotoItem | null;
  isOpen: boolean;
  onClose: () => void;
  viewMode: ViewMode;
  onSaveNote: (photoId: string, note: string) => void;
}

const QUICK_NOTE_SUGGESTIONS = [
  'Tolong hilangkan orang / objek di background',
  'Retouch halus bagian wajah & kulit',
  'Crop rasio 1:1 (persegi)',
  'Jadikan tone warna hitam putih (B&W)',
  'Tingkatkan kontras & warna senja lebih hangat',
  'Wajib masuk album utama cetak'
];

export const NoteModal: React.FC<NoteModalProps> = ({
  photo,
  isOpen,
  onClose,
  viewMode,
  onSaveNote
}) => {
  const [note, setNote] = useState(photo?.clientNote || '');

  useEffect(() => {
    setNote(photo?.clientNote || '');
  }, [photo]);

  if (!isOpen || !photo) return null;

  const handleSave = () => {
    onSaveNote(photo.id, note);
    onClose();
  };

  const handleAddSuggestion = (suggestion: string) => {
    if (note.trim().length === 0) {
      setNote(suggestion);
    } else {
      setNote(prev => `${prev}. ${suggestion}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-[#111114] border-t sm:border border-white/[0.08] rounded-t-2xl sm:rounded-xl max-w-lg w-full text-neutral-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A]/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-serif font-semibold text-white tracking-tight">
                {viewMode === 'admin' ? 'Catatan Klien' : 'Catatan Revisi Foto'}
              </h3>
              <p className="text-[11px] font-mono text-neutral-400 truncate">
                {photo.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white transition-studio shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Photo Thumbnail Snippet */}
          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#08080A] border border-white/[0.06]">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden bg-[#111114] shrink-0 border border-white/[0.05]">
              <img
                src={photo.thumbnailUrl}
                alt={photo.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-mono text-neutral-300 font-semibold block truncate">{photo.name}</span>
              <span className={`text-[11px] font-sans ${photo.selected ? 'text-[#C5A059]' : 'text-neutral-500'}`}>
                {photo.selected ? 'Terpilih dalam kurasi' : 'Belum dipilih'}
              </span>
            </div>
          </div>

          {/* Textarea */}
          <div>
            <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5">
              Isi Catatan / Permintaan Khusus
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tulis instruksi atau catatan revisi Anda di sini..."
              rows={4}
              className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg p-3 text-base sm:text-xs text-white placeholder-neutral-500 focus:outline-none transition-studio leading-relaxed resize-none font-sans"
              autoFocus
            />
          </div>

          {/* Quick Suggestions */}
          <div>
            <span className="text-[11px] uppercase font-medium text-neutral-400 tracking-wider block mb-2 flex items-center gap-1.5">
              <FileText className="w-3 h-3 text-[#C5A059]" />
              Catatan Cepat (Klik untuk menyisipkan)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_NOTE_SUGGESTIONS.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAddSuggestion(s)}
                  className="text-xs px-3 py-1.5 rounded-lg bg-[#08080A] hover:bg-white/[0.05] border border-white/[0.06] text-neutral-300 hover:text-white transition-studio text-left"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-white/[0.06] bg-[#08080A]/60 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              setNote('');
            }}
            className="text-xs text-rose-400/80 hover:text-rose-400 font-medium transition-studio py-1"
          >
            Hapus Catatan
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#08080A] hover:bg-white/[0.05] text-neutral-400 hover:text-white text-xs transition-studio border border-white/[0.06]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs transition-studio"
            >
              Simpan Catatan
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
