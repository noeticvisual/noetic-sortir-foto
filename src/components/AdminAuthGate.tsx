import React, { useState } from 'react';
import { Lock, AlertCircle, LogOut, RefreshCw } from 'lucide-react';
import { ADMIN_EMAIL } from '../lib/firebase';

interface AdminAuthGateProps {
  wrongAccountEmail?: string | null;
  onSignIn: () => Promise<void>;
  onSignOut?: () => Promise<void>;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  wrongAccountEmail,
  onSignIn,
  onSignOut
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      await onSignIn();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal masuk dengan Google. Pastikan popup tidak diblokir browser.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#08080A] text-white flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-[#111114] border border-white/[0.08] rounded-xl p-6 sm:p-8 space-y-5 shadow-2xl">
        <div className="text-center space-y-2">
          <p className="text-xl font-serif italic text-[#C5A059] tracking-wider">noetic.visual</p>
          <div className="w-11 h-11 rounded-lg bg-[#08080A] border border-[#C5A059]/30 flex items-center justify-center mx-auto text-[#C5A059]">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-serif font-bold text-white tracking-wide">
            Masuk Panel Studio Admin
          </h1>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Login Google diperlukan agar semua galeri, tautan klien, dan hasil sortir tersinkronisasi aman secara real-time di cloud.
          </p>
        </div>

        {wrongAccountEmail && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p>
                Akun <strong className="font-mono">{wrongAccountEmail}</strong> bukan akun admin studio.
              </p>
              <p className="text-[11px] text-amber-200/80">
                Silakan masuk dengan <span className="font-mono">{ADMIN_EMAIL}</span>.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleLogin}
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] disabled:opacity-50 text-[#08080A] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-studio"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Membuka Login Google...</span>
              </>
            ) : (
              <span>Masuk dengan Google Studio</span>
            )}
          </button>

          {wrongAccountEmail && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full py-2.5 px-4 rounded-lg bg-[#08080A] hover:bg-white/[0.05] border border-white/[0.08] text-neutral-300 text-xs font-medium flex items-center justify-center gap-2 transition-studio"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar & Ganti Akun</span>
            </button>
          )}
        </div>

        <p className="text-[11px] text-neutral-500 text-center leading-relaxed">
          Klien Anda tidak perlu login. Mereka tetap membuka tautan sortir langsung tanpa akun Google.
        </p>
      </div>
    </div>
  );
};
