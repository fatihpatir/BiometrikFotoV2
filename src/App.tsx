import React, { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PROFILES } from './data/profiles';
import { AppStep, PhotoProfile, ProfileId, SourceImageData } from './types/photo';
import { Header } from './components/Header';
import {
  BeforeInstallPromptEvent,
  PwaUpdateBanner,
} from './components/PwaUpdateBanner';
import { HomePage } from './pages/HomePage';
import { EditorPage } from './pages/EditorPage';
import { CameraCapture } from './features/camera/CameraCapture';
import { GalleryPicker } from './features/camera/GalleryPicker';
import {
  clearTempData,
  loadTempSession,
  saveTempSession,
} from './services/indexedDbService';
import {
  checkAiAssetsCached,
  ModelCacheStatus,
  warmAiAssetsCache,
} from './services/modelCacheService';
import { useOnlineStatus } from './hooks/useOnlineStatus';

export const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>('home');
  const [showGalleryModal, setShowGalleryModal] = useState(false);

  const [profiles, setProfiles] = useState<PhotoProfile[]>(DEFAULT_PROFILES);
  const [selectedProfileId, setSelectedProfileId] =
    useState<ProfileId>('tr-biometric');
  const [activeSource, setActiveSource] = useState<SourceImageData | null>(null);
  const [hasRecoverableSession, setHasRecoverableSession] = useState(false);

  const isOnline = useOnlineStatus();
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [modelCacheStatus, setModelCacheStatus] = useState<ModelCacheStatus>({
    cached: false,
    availableAssets: 0,
    totalAssets: 4,
    isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  });
  const [warmingModels, setWarmingModels] = useState(false);

  const activeProfile =
    profiles.find((p) => p.id === selectedProfileId) ?? profiles[0];

  // PWA yükleme istemi
  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    };
  }, []);

  // Açılışta geçici oturum kontrolü ve ilk yüklemede model önbellekleme
  useEffect(() => {
    loadTempSession().then((saved) => {
      if (saved && saved.dataUrl) {
        setHasRecoverableSession(true);
      }
    });

    checkAiAssetsCached().then((status) => {
      setModelCacheStatus(status);
      if (!status.cached && navigator.onLine) {
        setWarmingModels(true);
        warmAiAssetsCache()
          .then((updated) => setModelCacheStatus(updated))
          .finally(() => setWarmingModels(false));
      }
    });
  }, []);

  const handleWarmModels = useCallback(async () => {
    setWarmingModels(true);
    try {
      const updated = await warmAiAssetsCache();
      setModelCacheStatus(updated);
    } finally {
      setWarmingModels(false);
    }
  }, []);

  const handlePhotoReady = useCallback(
    (source: SourceImageData) => {
      setActiveSource(source);
      setShowGalleryModal(false);
      setStep('editor');
      setHasRecoverableSession(true);

      void saveTempSession({
        id: source.id,
        fileName: source.fileName,
        dataUrl: source.dataUrl,
        originalWidth: source.originalWidth,
        originalHeight: source.originalHeight,
        workingWidth: source.workingWidth,
        workingHeight: source.workingHeight,
        origin: source.origin,
        profileId: selectedProfileId,
        createdAt: source.createdAt,
      });
    },
    [selectedProfileId],
  );

  const handleResumeSession = useCallback(async () => {
    const saved = await loadTempSession();
    if (!saved) {
      setHasRecoverableSession(false);
      return;
    }
    setSelectedProfileId((saved.profileId as ProfileId) || 'tr-biometric');
    setActiveSource({
      id: saved.id,
      fileName: saved.fileName,
      dataUrl: saved.dataUrl,
      originalWidth: saved.originalWidth,
      originalHeight: saved.originalHeight,
      workingWidth: saved.workingWidth,
      workingHeight: saved.workingHeight,
      origin: saved.origin,
      createdAt: saved.createdAt,
    });
    setStep('editor');
  }, []);

  const handleClearTempData = useCallback(async () => {
    await clearTempData();
    setActiveSource(null);
    setHasRecoverableSession(false);
    setStep('home');
  }, []);

  const handleUpdateProfile = useCallback((updated: PhotoProfile) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p)),
    );
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        showBack={step !== 'home'}
        onBack={() => setStep('home')}
        isOnline={isOnline}
        hasTempData={hasRecoverableSession || Boolean(activeSource)}
        onClearTempData={() => void handleClearTempData()}
      />

      <PwaUpdateBanner
        installPrompt={installPrompt}
        onDismissInstall={() => setInstallPrompt(null)}
      />

      <div className="flex-1">
        {step === 'home' && (
          <HomePage
            profiles={profiles}
            selectedProfileId={selectedProfileId}
            onSelectProfile={(id) => setSelectedProfileId(id)}
            onStartCamera={() => setStep('camera')}
            onStartGallery={() => setShowGalleryModal(true)}
            hasRecoverableSession={hasRecoverableSession}
            onResumeSession={() => void handleResumeSession()}
            modelCacheStatus={modelCacheStatus}
            onWarmModels={() => void handleWarmModels()}
            warmingModels={warmingModels}
          />
        )}

        {step === 'camera' && (
          <CameraCapture
            onConfirm={handlePhotoReady}
            onCancel={() => setStep('home')}
            onOpenGallery={() => {
              setStep('home');
              setShowGalleryModal(true);
            }}
          />
        )}

        {step === 'editor' && activeSource && (
          <EditorPage
            sourceImage={activeSource}
            profiles={profiles}
            activeProfile={activeProfile}
            onSelectProfile={(id) => setSelectedProfileId(id)}
            onUpdateProfile={handleUpdateProfile}
          />
        )}
      </div>

      {showGalleryModal && (
        <GalleryPicker
          onConfirm={handlePhotoReady}
          onClose={() => setShowGalleryModal(false)}
        />
      )}

      <footer className="border-t border-slate-200 bg-white/80 py-4 text-center text-xs text-slate-500">
        <p>
          <strong>BiometrikFoto</strong> — Fotoğraflarınız cihazınızda işlenir. Hiçbir
          sunucuya yüklenmez.
        </p>
      </footer>
    </div>
  );
};

export default App;
