import React, { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, Download, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaUpdateBannerProps {
  installPrompt: BeforeInstallPromptEvent | null;
  onDismissInstall: () => void;
}

export const PwaUpdateBanner: React.FC<PwaUpdateBannerProps> = ({
  installPrompt,
  onDismissInstall,
}) => {
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (r) {
        setSwRegistration(r);
      }
    },
    onRegisterError() {
      // Geliştirme modunda veya SW desteklenmeyen ortamlarda sessizce geç
    },
  });

  useEffect(() => {
    if (!swRegistration) return;
    const interval = window.setInterval(() => {
      swRegistration.update().catch(() => undefined);
    }, 60 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [swRegistration]);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    onDismissInstall();
  };

  const handleManualUpdateCheck = async () => {
    if (!swRegistration) return;
    setCheckingUpdate(true);
    try {
      await swRegistration.update();
    } finally {
      window.setTimeout(() => setCheckingUpdate(false), 600);
    }
  };

  if (!needRefresh && !offlineReady && !installPrompt) {
    return null;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-3 sm:px-6">
      <div className="flex flex-col gap-2">
        {needRefresh && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="h-4 w-4 shrink-0 text-blue-700" />
              <span>
                <strong>Yeni güncelleme hazır.</strong> En güncel sürümü yüklemek için yenileyin.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateServiceWorker(true)}
                className="rounded-xl bg-[#0f294a] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#163a68]"
              >
                Güncelle
              </button>
              <button
                type="button"
                onClick={() => setNeedRefresh(false)}
                className="rounded-lg p-1 text-blue-700 hover:bg-blue-100"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {offlineReady && !needRefresh && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs sm:text-sm text-emerald-900">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Uygulama çevrimdışı kullanım için cihazınıza kaydedildi.</span>
            </div>
            <div className="flex items-center gap-2">
              {swRegistration && (
                <button
                  type="button"
                  onClick={handleManualUpdateCheck}
                  disabled={checkingUpdate}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  Güncelleme Kontrol Et
                </button>
              )}
              <button
                type="button"
                onClick={() => setOfflineReady(false)}
                className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {installPrompt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <Download className="h-4 w-4 shrink-0 text-[#1d4ed8]" />
              <span>
                <strong>BiometrikFoto</strong>’yu ana ekranınıza yükleyerek uygulama gibi ve çevrimdışı kullanın.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleInstallClick}
                className="rounded-xl bg-[#1d4ed8] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
              >
                Ana Ekrana Yükle
              </button>
              <button
                type="button"
                onClick={onDismissInstall}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
