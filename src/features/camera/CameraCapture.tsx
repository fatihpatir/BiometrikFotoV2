import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SwitchCamera,
} from 'lucide-react';
import {
  CameraErrorInfo,
  CameraFacing,
  mapCameraError,
  startCameraStream,
  stopCameraStream,
} from './cameraService';
import { SourceImageData } from '../../types/photo';
import { prepareSourceImageFromCanvas, prepareSourceImageFromFile } from '../../utils/imageUtils';

interface CameraCaptureProps {
  onConfirm: (image: SourceImageData) => void;
  onCancel: () => void;
  onOpenGallery: () => void;
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({
  onConfirm,
  onCancel,
  onOpenGallery,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeFileInputRef = useRef<HTMLInputElement | null>(null);

  const [facing, setFacing] = useState<CameraFacing>('user');
  const [loading, setLoading] = useState(true);
  const [errorInfo, setErrorInfo] = useState<CameraErrorInfo | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [capturedSource, setCapturedSource] = useState<SourceImageData | null>(null);
  const [processingCapture, setProcessingCapture] = useState(false);

  const stopStream = useCallback(() => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const initCamera = useCallback(
    async (targetFacing: CameraFacing) => {
      setLoading(true);
      setErrorInfo(null);
      stopStream();

      try {
        const stream = await startCameraStream(targetFacing);
        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          // iPhone Safari için playsInline ve play() çağrısı önemlidir
          await video.play().catch(() => undefined);
        }
      } catch (err) {
        setErrorInfo(mapCameraError(err));
      } finally {
        setLoading(false);
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (!capturedPreviewUrl) {
      void initCamera(facing);
    }
    return () => {
      stopStream();
    };
  }, [facing, capturedPreviewUrl, initCamera, stopStream]);

  const handleToggleFacing = () => {
    setFacing((prev) => (prev === 'user' ? 'environment' : 'user'));
  };

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    setProcessingCapture(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Kamera karesi yakalanamadı.');
      }

      // Biyometrik fotoğrafın gerçek yönünü korumak için ayna çevirme uygulanmaz
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const source = await prepareSourceImageFromCanvas(
        canvas,
        `biometrik-cekimi-${Date.now()}.jpg`,
        'camera',
      );
      setCapturedSource(source);
      setCapturedPreviewUrl(source.dataUrl);
      stopStream();
    } catch {
      setErrorInfo({
        code: 'unknown',
        title: 'Fotoğraf Çekilemedi',
        description: 'Kamera karesi işlenirken hata oluştu. Lütfen tekrar deneyin.',
        tips: ['Kamera görüntüsü netleştikten sonra tekrar çekim yapın.'],
      });
    } finally {
      setProcessingCapture(false);
    }
  };

  const handleRetake = () => {
    setCapturedPreviewUrl(null);
    setCapturedSource(null);
  };

  const handleNativeCameraFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingCapture(true);
    try {
      const source = await prepareSourceImageFromFile(file, 'camera');
      setCapturedSource(source);
      setCapturedPreviewUrl(source.dataUrl);
      setErrorInfo(null);
      stopStream();
    } catch (err) {
      setErrorInfo({
        code: 'unknown',
        title: 'Fotoğraf Yüklenemedi',
        description:
          err instanceof Error ? err.message : 'Seçilen fotoğraf işlenemedi.',
        tips: ['JPG, PNG veya WebP formatında bir fotoğraf deneyin.'],
      });
    } finally {
      setProcessingCapture(false);
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-5 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              Biyometrik Fotoğraf Çek
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Başınız ve omuzlarınız rehber çerçevenin içinde kalacak şekilde hizalayın.
            </p>
          </div>
          {!capturedPreviewUrl && !errorInfo && (
            <button
              type="button"
              onClick={handleToggleFacing}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs sm:text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              aria-label="Ön ve arka kamera arasında geçiş yap"
            >
              <SwitchCamera className="h-4 w-4 text-[#1d4ed8]" />
              <span>{facing === 'user' ? 'Arka Kamera' : 'Ön Kamera'}</span>
            </button>
          )}
        </div>

        {/* Kamera Görüntü Alanı veya Önizleme */}
        {errorInfo ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-slate-800">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <h2 className="text-base font-bold text-slate-900">{errorInfo.title}</h2>
                <p className="text-sm text-slate-700">{errorInfo.description}</p>
                <ul className="list-disc space-y-1 pl-4 text-xs sm:text-sm text-slate-700">
                  {errorInfo.tips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void initCamera(facing)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f294a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#163a68]"
              >
                <RefreshCw className="h-4 w-4" />
                Tekrar Dene
              </button>

              <button
                type="button"
                onClick={() => nativeFileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d4ed8] transition hover:bg-blue-50"
              >
                <Camera className="h-4 w-4" />
                Cihaz Kamerasıyla Çek
              </button>

              <button
                type="button"
                onClick={onOpenGallery}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ImagePlus className="h-4 w-4" />
                Galeriden Seç
              </button>
            </div>
          </div>
        ) : capturedPreviewUrl && capturedSource ? (
          <div className="space-y-4">
            <div className="relative mx-auto aspect-[3/4] max-h-[62vh] w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <img
                src={capturedPreviewUrl}
                alt="Çekilen fotoğraf önizlemesi"
                className="h-full w-full object-contain"
              />
            </div>

            <p className="text-center text-xs text-slate-500">
              Biyometrik standart gereği fotoğrafınız ayna yansıması olmadan kaydedilir (
              {capturedSource.originalWidth} × {capturedSource.originalHeight} px).
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                Yeniden Çek
              </button>
              <button
                type="button"
                onClick={() => onConfirm(capturedSource)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#0f294a] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#163a68]"
              >
                <Check className="h-4 w-4" />
                Fotoğrafı Onayla
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative mx-auto aspect-[3/4] max-h-[62vh] w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full object-cover ${
                  facing === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />

              {loading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/75 text-white">
                  <RefreshCw className="h-6 w-6 animate-spin text-blue-300" />
                  <span className="text-sm font-medium">Kamera hazırlanıyor...</span>
                </div>
              )}

              {/* Yüz ve Omuz Konumlandırma Rehberi */}
              {!loading && (
                <div
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 300 400" className="h-full w-full">
                    {/* Hafif karartılmış dış maske */}
                    <defs>
                      <mask id="guide-cutout">
                        <rect width="300" height="400" fill="white" />
                        <ellipse cx="150" cy="158" rx="68" ry="88" fill="black" />
                        <path
                          d="M52 382C52 308 94 274 150 274C206 274 248 308 248 382Z"
                          fill="black"
                        />
                      </mask>
                    </defs>
                    <rect
                      width="300"
                      height="400"
                      fill="rgba(15, 23, 42, 0.32)"
                      mask="url(#guide-cutout)"
                    />

                    {/* Dış güvenli kadraj köşeleri */}
                    <rect
                      x="22"
                      y="22"
                      width="256"
                      height="356"
                      rx="18"
                      fill="none"
                      stroke="rgba(255,255,255,0.45)"
                      strokeWidth="1.5"
                      strokeDasharray="6 6"
                    />

                    {/* Baş oval rehberi */}
                    <ellipse
                      cx="150"
                      cy="158"
                      rx="68"
                      ry="88"
                      fill="none"
                      stroke="#93c5fd"
                      strokeWidth="2.5"
                    />

                    {/* Göz hizası yatay çizgisi */}
                    <line
                      x1="68"
                      y1="154"
                      x2="232"
                      y2="154"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                      strokeDasharray="5 5"
                    />

                    {/* Omuz kılavuz yayı */}
                    <path
                      d="M52 372C55 308 95 274 150 274C205 274 245 308 248 372"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                  </svg>

                  <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-slate-950/65 px-3 py-2 text-center text-xs font-medium text-white backdrop-blur-xs">
                    Başınızı ovalin içine, gözlerinizi mavi çizgiye hizalayın ve omuzlarınızı gösterin
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={onCancel}
                className="order-2 sm:order-1 inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Vazgeç
              </button>

              <button
                type="button"
                onClick={() => void handleCapture()}
                disabled={loading || processingCapture}
                className="order-1 sm:order-2 inline-flex h-14 flex-1 items-center justify-center gap-2.5 rounded-2xl bg-[#0f294a] px-6 text-base font-bold text-white shadow-sm transition hover:bg-[#163a68] disabled:opacity-50"
              >
                <Camera className="h-5 w-5" />
                <span>{processingCapture ? 'Hazırlanıyor...' : 'Fotoğraf Çek'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>iPhone Safari’de kamera açılmazsa:</span>
              <button
                type="button"
                onClick={() => nativeFileInputRef.current?.click()}
                className="font-semibold text-[#1d4ed8] hover:underline"
              >
                Cihaz Kamerası / Dosya ile Çek
              </button>
            </div>
          </div>
        )}

        <input
          ref={nativeFileInputRef}
          type="file"
          accept="image/*"
          capture={facing}
          onChange={(e) => void handleNativeCameraFile(e)}
          className="hidden"
        />
      </div>
    </div>
  );
};
