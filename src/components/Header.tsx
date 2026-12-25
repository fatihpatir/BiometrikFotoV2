import React from 'react';
import { ArrowLeft, ShieldCheck, Trash2, Wifi, WifiOff } from 'lucide-react';
import { Logo } from './Logo';

interface HeaderProps {
  showBack?: boolean;
  onBack?: () => void;
  isOnline: boolean;
  hasTempData: boolean;
  onClearTempData: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  showBack = false,
  onBack,
  isOnline,
  hasTempData,
  onClearTempData,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm safe-top">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          {showBack && onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 active:bg-slate-100"
              aria-label="Ana ekrana dön"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Ana Sayfa</span>
            </button>
          ) : null}
          <Logo size="sm" />
        </div>

        <div className="flex items-center gap-2">
          <span
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
            title="Fotoğraflarınız cihazınızda işlenir. Hiçbir sunucuya yüklenmez."
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Cihazda İşlenir
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
              isOnline
                ? 'border-slate-200 bg-slate-50 text-slate-600'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
            title={isOnline ? 'Çevrimiçi' : 'Çevrimdışı çalışma modu aktif'}
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5 text-blue-600" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-600" />
            )}
            <span className="hidden xs:inline">{isOnline ? 'Çevrimiçi' : 'Çevrimdışı'}</span>
          </span>

          {hasTempData && (
            <button
              type="button"
              onClick={onClearTempData}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              title="Cihazdaki geçici oturum verilerini temizle"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Geçici Veriyi Sil</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
