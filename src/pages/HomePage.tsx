import React from 'react';
import {
  Camera,
  CheckCircle2,
  Cpu,
  ImagePlus,
  Info,
  Lock,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { PhotoProfile, ProfileId } from '../types/photo';
import { ModelCacheStatus } from '../services/modelCacheService';

interface HomePageProps {
  profiles: PhotoProfile[];
  selectedProfileId: ProfileId;
  onSelectProfile: (profileId: ProfileId) => void;
  onStartCamera: () => void;
  onStartGallery: () => void;
  hasRecoverableSession: boolean;
  onResumeSession: () => void;
  modelCacheStatus: ModelCacheStatus;
  onWarmModels: () => void;
  warmingModels: boolean;
}

export const HomePage: React.FC<HomePageProps> = ({
  profiles,
  selectedProfileId,
  onSelectProfile,
  onStartCamera,
  onStartGallery,
  hasRecoverableSession,
  onResumeSession,
  modelCacheStatus,
  onWarmModels,
  warmingModels,
}) => {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 safe-bottom">
      {/* Kahraman Bölümü */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 shadow-sm">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 flex justify-center">
            <Logo size="lg" showTagline />
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Ücretsiz, Akıllı ve Çevrimdışı Biyometrik Fotoğraf Stüdyosu
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            Kimlik, pasaport, Schengen veya ABD vizesi ve MEBBİS için fotoğrafınızı
            doğrudan telefonunuzda hazırlayın. Yüz algılama, beyaz arka plan ve baskı
            sayfası oluşturma işlemlerinin tamamı internet olmadan da cihazınızda çalışır.
          </p>

          {/* Ana Eylem Butonları */}
          <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={onStartCamera}
              className="inline-flex h-14 items-center justify-center gap-3 rounded-2xl bg-[#0f294a] px-6 text-base font-bold text-white shadow-sm transition hover:bg-[#163a68] active:scale-[0.99]"
            >
              <Camera className="h-5 w-5" />
              <span>Fotoğraf Çek</span>
            </button>

            <button
              type="button"
              onClick={onStartGallery}
              className="inline-flex h-14 items-center justify-center gap-3 rounded-2xl border-2 border-[#0f294a]/20 bg-slate-50 px-6 text-base font-bold text-[#0f294a] transition hover:border-[#1d4ed8]/40 hover:bg-blue-50/70 active:scale-[0.99]"
            >
              <ImagePlus className="h-5 w-5 text-[#1d4ed8]" />
              <span>Galeriden Fotoğraf Seç</span>
            </button>
          </div>

          {hasRecoverableSession && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={onResumeSession}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs sm:text-sm font-semibold text-[#0f294a] transition hover:bg-blue-100"
              >
                <Sparkles className="h-4 w-4 text-[#1d4ed8]" />
                Önceki Çalışmaya Devam Et
              </button>
            </div>
          )}

          {/* Çevrimdışı Yapay Zeka Modelleri Durumu */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600">
            {modelCacheStatus.cached ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Yapay zeka modelleri çevrimdışı kullanım için önbelleğe alındı
              </span>
            ) : (
              <button
                type="button"
                onClick={onWarmModels}
                disabled={warmingModels || modelCacheStatus.isOffline}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
              >
                {warmingModels ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#1d4ed8]" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-slate-500" />
                )}
                <span>
                  {warmingModels
                    ? 'Modeller önbelleğe alınıyor...'
                    : modelCacheStatus.isOffline
                      ? 'Çevrimdışı (modeller ilk açılışta indirilir)'
                      : 'Çevrimdışı Modeller Hazırla'}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Hazır Fotoğraf Profilleri */}
      <section className="mt-8" aria-labelledby="profiles-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="profiles-heading" className="text-lg sm:text-xl font-bold text-slate-900">
              Hazır Fotoğraf Profilleri
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Başlamak istediğiniz ölçüyü seçin; düzenleme ekranında ölçüyü dilediğiniz zaman değiştirebilirsiniz.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {profiles.map((profile) => {
            const isSelected = profile.id === selectedProfileId;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => onSelectProfile(profile.id)}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? 'border-[#1d4ed8] bg-blue-50/50 ring-2 ring-[#1d4ed8]/20 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      {profile.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isSelected
                          ? 'bg-[#0f294a] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {profile.id === 'mebbis' || profile.id === 'us-visa'
                        ? `${profile.targetWidthPx}×${profile.targetHeightPx} px`
                        : `${profile.widthMm}×${profile.heightMm} mm`}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    {profile.name}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {profile.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
                  <span>{profile.widthMm} × {profile.heightMm} mm</span>
                  <span>•</span>
                  <span>{profile.targetWidthPx} × {profile.targetHeightPx} px</span>
                  <span>•</span>
                  <span>{profile.dpi} DPI</span>
                  {profile.maxFileSizeKb ? (
                    <>
                      <span>•</span>
                      <span>≤ {profile.maxFileSizeKb} KB</span>
                    </>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Nasıl Kullanılır Bölümü */}
      <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">Nasıl Kullanılır?</h2>
        <p className="mt-1 text-xs sm:text-sm text-slate-600">
          Dört adımda stüdyo kalitesinde biyometrik fotoğrafınızı hazırlayın:
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#0f294a]">
              <Camera className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">1. Fotoğraf Çek veya Seç</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Düz ve aydınlık bir ortamda kameraya doğrudan bakarak çekin ya da galerinizden yükleyin.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#0f294a]">
              <Cpu className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">2. Akıllı Kadraj & Beyaz Fon</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Yerel yüz algılama başınızı hizalar; arka plan ayrıştırma fonu doğal kenarlarla beyaza çevirir.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#0f294a]">
              <Sliders className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">3. Ölçü ve Kontrol Paneli</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              İnce yakınlaştırma, ışık, kontrast ve teknik kontrol paneli ile kadrajınızı doğrulayın.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#0f294a]">
              <Printer className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">4. Tekli veya Baskı Sayfası İndir</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              JPEG/PNG olarak tek fotoğraf ya da 4’lü / 6’lı baskı sayfası halinde cihazınıza kaydedin.
            </p>
          </div>
        </div>
      </section>

      {/* Gizlilik Açıklaması */}
      <section className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                %100 Gizlilik ve Yerel İşleme Garantisi
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
                <Lock className="h-3 w-3" />
                Sunucusuz Mimari
              </span>
            </div>
            <p className="text-sm font-semibold text-emerald-950">
              Fotoğraflarınız cihazınızda işlenir. Hiçbir sunucuya yüklenmez.
            </p>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              BiometrikFoto tamamen ücretsizdir; hesap, üyelik, analitik veya takip kodu içermez.
              Yüz algılama ve arka plan temizleme dahil tüm işlemler tarayıcınızın içinde çalışır.
              Dilediğiniz anda üst menüden geçici oturum verilerini tek dokunuşla silebilirsiniz.
            </p>
            <div className="flex items-start gap-2 pt-1 text-xs text-slate-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span>
                Not: Teknik kontrol paneli cihaz içi tahmin sunar; resmi kurum başvurularında son kabul kararı ilgili kurumun sistemine aittir.
              </span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
