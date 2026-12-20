import React, { useState } from 'react';
import { X, Lock, KeyRound, ShieldAlert } from 'lucide-react';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Default PIN: admin123
    if (pin.trim() === 'admin123' || pin.trim() === '1234') {
      setError(false);
      onSuccess();
      onClose();
    } else {
      setError(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#111114] border border-white/[0.08] rounded-xl max-w-sm w-full text-neutral-200 shadow-2xl overflow-hidden my-auto">
        
        {/* Header */}
        <div className="p-4 border-b border-white/[0.06] flex items-center justify-between bg-[#08080A]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#111114] border border-white/[0.08] text-[#C5A059] flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-serif font-bold text-white tracking-wide">
                Masuk Dashboard Studio
              </h3>
              <p className="text-[11px] text-neutral-400">
                Akses khusus fotografer & tim editor
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-400 hover:text-white transition-studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-serif uppercase tracking-wider text-neutral-300 mb-1.5 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Masukkan PIN / Sandi Studio</span>
            </label>
            <input
              type="password"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError(false);
              }}
              placeholder="Ketik PIN Admin..."
              className={`w-full bg-[#08080A] border rounded-lg px-3.5 py-2.5 text-base sm:text-xs text-white focus:outline-none transition-studio ${
                error 
                  ? 'border-rose-500/80' 
                  : 'border-white/[0.08] focus:border-[#C5A059]'
              }`}
              autoFocus
            />
            {error && (
              <p className="text-xs text-rose-400 font-medium mt-1.5 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                PIN salah. Coba ketik "admin123"
              </p>
            )}
            <p className="text-[11px] text-neutral-500 mt-2 font-mono">
              PIN bawaan studio: <span className="text-[#C5A059] font-bold">admin123</span>
            </p>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#08080A] hover:bg-white/[0.04] text-neutral-400 hover:text-white text-xs rounded-lg transition-studio border border-white/[0.08]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold text-xs rounded-lg transition-studio"
            >
              Buka Studio
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
