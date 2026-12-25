export type CameraFacing = 'user' | 'environment';

export interface CameraErrorInfo {
  code: 'insecure-context' | 'not-supported' | 'permission-denied' | 'not-found' | 'in-use' | 'unknown';
  title: string;
  description: string;
  tips: string[];
}

export function isCameraSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
  );
}

export function isSecureCameraContext(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.isSecureContext) return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export function mapCameraError(err: unknown): CameraErrorInfo {
  if (!isSecureCameraContext()) {
    return {
      code: 'insecure-context',
      title: 'Güvenli Bağlantı (HTTPS) Gerekli',
      description:
        'iPhone Safari ve modern mobil tarayıcılar kamera erişimi için HTTPS bağlantısı gerektirir. Şu anda güvenli olmayan (HTTP) bir bağlantı üzerinden erişiyorsunuz.',
      tips: [
        'Uygulamayı HTTPS adresi üzerinden açın.',
        'Yerel test yapıyorsanız localhost üzerinden bağlanın veya aşağıdaki "Cihaz Kamerasıyla Çek" alternatifini kullanın.',
      ],
    };
  }

  if (!isCameraSupported()) {
    return {
      code: 'not-supported',
      title: 'Canlı Kamera Desteklenmiyor',
      description:
        'Tarayıcınız canlı kamera akışını (MediaDevices API) desteklemiyor olabilir.',
      tips: [
        'iPhone’da Safari’nin güncel sürümünü, Android’de Google Chrome’u kullanın.',
        'Alternatif olarak cihaz kamerasını doğrudan açan dosya yakalama butonunu veya galeriyi kullanabilirsiniz.',
      ],
    };
  }

  const domError = err as { name?: string; message?: string } | undefined;
  const name = domError?.name ?? '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      code: 'permission-denied',
      title: 'Kamera İzni Verilmedi',
      description:
        'Biyometrik fotoğraf çekebilmek için tarayıcınızın kamera erişimine izin vermeniz gerekiyor.',
      tips: [
        'iPhone Safari: Adres çubuğundaki "AA" veya kilit simgesine dokunup Web Sitesi Ayarları > Kamera > İzin Ver seçeneğini açın.',
        'Android Chrome: Adres çubuğundaki kilit/ayar simgesinden Kamera iznini etkinleştirin ve sayfayı yenileyin.',
        'İzin vermek istemiyorsanız galeriden mevcut bir fotoğrafınızı seçebilirsiniz.',
      ],
    };
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      code: 'not-found',
      title: 'Kamera Bulunamadı',
      description: 'Cihazınızda kullanılabilir bir ön veya arka kamera algılanamadı.',
      tips: [
        'Cihazınıza bağlı çalışan bir kamera olduğundan emin olun.',
        'Galeriden Fotoğraf Seç seçeneği ile mevcut bir fotoğrafınızı düzenleyebilirsiniz.',
      ],
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      code: 'in-use',
      title: 'Kamera Başka Bir Uygulama Tarafından Kullanılıyor',
      description:
        'Kameranız şu anda başka bir uygulama veya tarayıcı sekmesi tarafından kullanılıyor olabilir.',
      tips: [
        'Kamerayı kullanan diğer uygulamaları veya sekmeleri kapatıp "Tekrar Dene"ye basın.',
      ],
    };
  }

  return {
    code: 'unknown',
    title: 'Kamera Başlatılamadı',
    description:
      domError?.message ||
      'Kamera akışı başlatılırken beklenmeyen bir sorun oluştu.',
    tips: [
      'Sayfayı yenileyip kamera iznini tekrar onaylamayı deneyin.',
      'Alternatif olarak galeriden fotoğraf seçebilirsiniz.',
    ],
  };
}

/**
 * iPhone Safari ve Android Chrome uyumlu yüksek kaliteli kamera akışı başlatır.
 * İlk denemede ideal çözünürlük başarısız olursa temel facingMode kısıtına düşer.
 */
export async function startCameraStream(
  facingMode: CameraFacing,
): Promise<MediaStream> {
  if (!isSecureCameraContext()) {
    throw new Error('INSECURE_CONTEXT');
  }
  if (!isCameraSupported()) {
    throw new Error('NOT_SUPPORTED');
  }

  const preferredConstraints: MediaStreamConstraints = {
    audio: false,
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1280 },
      height: { ideal: 1600 },
    },
  };

  try {
    return await navigator.mediaDevices.getUserMedia(preferredConstraints);
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
      return navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode },
      });
    }
    throw err;
  }
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}
