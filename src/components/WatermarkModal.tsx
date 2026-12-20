import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  ShieldCheck,
  ShieldOff,
  RotateCcw,
  Check,
  HardDrive,
  Eye
} from 'lucide-react';
import { ProofingSession, WatermarkStyle } from '../types';
import { WatermarkOverlay } from './WatermarkOverlay';

interface WatermarkModalProps {
  session: ProofingSession;
  isOpen: boolean;
  onClose: () => void;
  onSaveWatermark: (config: {
    watermarkEnabled: boolean;
    watermarkText: string;
    watermarkStyle: WatermarkStyle;
    watermarkOpacity: number;
  }) => Promise<void>;
}

const STYLE_OPTIONS: {
  id: WatermarkStyle;
  label: string;
  desc: string;
}[] = [
  {
    id: 'diagonal-tiled',
    label: 'Pola Diagonal Penuh',
    desc: 'Berulang di seluruh area foto (Anti-crop & screenshot)'
  },
  {
    id: 'editorial-center',
    label: 'Editorial Tengah',
    desc: 'Signature elegan noetic.visual tepat di tengah frame'
  },
  {
    id: 'diagonal-single',
    label: 'Silang Tengah Studio',
    desc: 'Satu watermark miring tegas melintang di tengah'
  },
  {
    id: 'corner-signature',
    label: 'Sudut Kanan Bawah',
    desc: 'Tanda tangan minimalis di pojok kanan bawah foto'
  }
];

const FALLBACK_PREVIEW_IMAGE =
  'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80';

export const WatermarkModal: React.FC<WatermarkModalProps> = ({
  session,
  isOpen,
  onClose,
  onSaveWatermark
}) => {
  const [enabled, setEnabled] = useState<boolean>(Boolean(session.watermarkEnabled));
  const [text, setText] = useState<string>(session.watermarkText || 'noetic.visual');
  const [style, setStyle] = useState<WatermarkStyle>(session.watermarkStyle || 'diagonal-tiled');
  const [opacity, setOpacity] = useState<number>(session.watermarkOpacity ?? 35);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEnabled(Boolean(session.watermarkEnabled));
      setText(session.watermarkText || 'noetic.visual');
      setStyle(session.watermarkStyle || 'diagonal-tiled');
      setOpacity(session.watermarkOpacity ?? 35);
    }
  }, [isOpen, session]);

  if (!isOpen) return null;

  const previewPhotoUrl =
    session.photos && session.photos.length > 0
      ? session.photos[0].fullUrl || session.photos[0].thumbnailUrl
      : FALLBACK_PREVIEW_IMAGE;

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveWatermark({
        watermarkEnabled: enabled,
        watermarkText: text.trim() || 'noetic.visual',
        watermarkStyle: style,
        watermarkOpacity: opacity
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-2xl w-full text-neutral-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#111114] border border-[#C5A059]/30 text-[#C5A059] flex items-center justify-center shrink-0">
              {enabled ? <ShieldCheck className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-serif text-white tracking-wide truncate">
                Opsi Proteksi Watermark Web
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                Sesi Klien: <span className="text-neutral-200 font-medium">{session.clientName}</span>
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

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Non-Destructive Google Drive Guarantee Banner */}
          <div className="p-3.5 rounded-xl bg-[#08080A] border border-[#C5A059]/25 flex items-start gap-3">
            <HardDrive className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <span className="font-semibold text-white block mb-0.5">
                File Asli Google Drive Tetap Bersih (Non-Destruktif)
              </span>
              <span className="text-neutral-400 text-[11px]">
                Watermark ini hanya ditampilkan sebagai lapisan pelindung visual di halaman web klien dan memblokir klik-kanan / unduh langsung. File asli di Google Drive maupun komputer Anda sama sekali tidak disentuh atau ditimpa.
              </span>
            </div>
          </div>

          {/* Master Optional Switch */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-[#08080A] border border-white/[0.08] flex items-center justify-between gap-4">
            <div>
              <span className="text-xs sm:text-sm font-serif font-bold text-white block">
                Gunakan Watermark pada Galeri Sesi Ini
              </span>
              <span className="text-[11px] text-neutral-400 block mt-0.5">
                {enabled
                  ? 'Aktif: Klien melihat watermark noetic.visual pada semua foto sesi ini.'
                  : 'Nonaktif (Opsional): Foto tampil bersih tanpa watermark di web.'}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 items-center px-0.5 ${
                enabled
                  ? 'bg-[#C5A059] border-[#C5A059]'
                  : 'bg-[#1A1A20] border-white/[0.12]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full transition-transform duration-200 shadow ${
                  enabled
                    ? 'translate-x-5 bg-[#0B0B0C]'
                    : 'translate-x-0 bg-neutral-400'
                }`}
              />
            </button>
          </div>

          {/* Live Preview + Controls Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Left: Live Visual Preview */}
            <div className="md:col-span-5 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span className="font-serif uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#C5A059]" />
                  Pratinjau Langsung
                </span>
                <span className="font-mono text-[10px] text-[#C5A059]">
                  {enabled ? 'WATERMARK ON' : 'WATERMARK OFF'}
                </span>
              </div>

              <div
                onContextMenu={(e) => enabled && e.preventDefault()}
                className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#08080A] border border-white/[0.1] shadow-xl select-none"
              >
                <img
                  src={previewPhotoUrl}
                  alt="Pratinjau Watermark"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="w-full h-full object-cover"
                />
                <WatermarkOverlay
                  enabled={enabled}
                  text={text}
                  style={style}
                  opacity={opacity}
                  variant="card"
                />
                {!enabled && (
                  <div className="absolute bottom-2.5 inset-x-2.5 bg-[#08080A]/90 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-[10px] text-neutral-300 text-center flex items-center justify-center gap-1.5">
                    <ShieldOff className="w-3 h-3 text-neutral-400" />
                    <span>Watermark sedang dinonaktifkan</span>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Customization Options */}
            <div className={`md:col-span-7 space-y-4 transition-opacity ${enabled ? 'opacity-100' : 'opacity-55'}`}>
              {/* Watermark Text Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-serif uppercase tracking-wider text-neutral-300">
                    Teks Watermark Studio
                  </label>
                  {text !== 'noetic.visual' && (
                    <button
                      type="button"
                      onClick={() => setText('noetic.visual')}
                      className="text-[11px] text-[#C5A059] hover:underline flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset ke noetic.visual</span>
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (!enabled) setEnabled(true);
                  }}
                  placeholder="noetic.visual"
                  className="w-full bg-[#08080A] border border-white/[0.08] focus:border-[#C5A059] rounded-lg px-3.5 py-2 text-base sm:text-xs text-white focus:outline-none transition-studio font-serif italic tracking-wide"
                />
              </div>

              {/* Watermark Style Presets */}
              <div>
                <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-2">
                  Gaya Tampilan Watermark
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STYLE_OPTIONS.map((opt) => {
                    const isSelected = style === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setStyle(opt.id);
                          if (!enabled) setEnabled(true);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-1 ${
                          isSelected
                            ? 'bg-[#C5A059]/12 border-[#C5A059] text-white'
                            : 'bg-[#0E0E12] border-white/[0.08] text-neutral-300 hover:border-white/[0.18]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold">{opt.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />}
                        </div>
                        <span className="text-[10px] text-neutral-400 leading-snug">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Opacity Slider */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-serif uppercase tracking-wider text-neutral-300">
                    Ketebalan / Opasitas
                  </label>
                  <span className="text-xs font-mono text-[#C5A059] font-semibold">
                    {opacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={80}
                  step={5}
                  value={opacity}
                  onChange={(e) => {
                    setOpacity(Number(e.target.value));
                    if (!enabled) setEnabled(true);
                  }}
                  className="w-full accent-[#C5A059] cursor-pointer"
                />
                <div className="flex items-center justify-between mt-1.5 gap-1.5">
                  {[
                    { label: 'Halus (20%)', val: 20 },
                    { label: 'Standar (35%)', val: 35 },
                    { label: 'Tegas (55%)', val: 55 }
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => {
                        setOpacity(preset.val);
                        if (!enabled) setEnabled(true);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border transition ${
                        opacity === preset.val
                          ? 'bg-[#C5A059]/15 border-[#C5A059]/50 text-[#C5A059]'
                          : 'bg-[#0E0E12] border-white/[0.06] text-neutral-400 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.06] bg-[#08080A] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#111114] hover:bg-white/[0.05] text-neutral-400 hover:text-white text-xs transition-studio border border-white/[0.08]"
          >
            Batal
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-50 text-[#08080A] font-semibold text-xs transition-studio flex items-center gap-2 whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan Watermark'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
