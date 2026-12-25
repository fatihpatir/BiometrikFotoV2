import { PhotoProfile } from '../types/photo';

/**
 * 1 inç = 25.4 mm. Verilen mm ve DPI için piksel hesaplar.
 */
export function mmToPx(mm: number, dpi: number): number {
  return Math.round((mm / 25.4) * dpi);
}

/**
 * Verilen piksel ve DPI için mm hesaplar.
 */
export function pxToMm(px: number, dpi: number): number {
  return Number(((px * 25.4) / dpi).toFixed(1));
}

export const DEFAULT_PROFILES: PhotoProfile[] = [
  {
    id: 'tr-biometric',
    name: 'Türkiye Biyometrik Fotoğraf',
    shortName: 'Türkiye Biyometrik',
    category: 'T.C. Kimlik, Ehliyet ve Resmi Başvurular',
    description:
      'Nüfus ve Vatandaşlık İşleri (NVİ) standardına uygun 50 × 60 mm beyaz fonlu biyometrik fotoğraf.',
    widthMm: 50,
    heightMm: 60,
    targetWidthPx: mmToPx(50, 300), // 591 px
    targetHeightPx: mmToPx(60, 300), // 709 px
    dpi: 300,
    defaultFormat: 'image/jpeg',
    allowedFormats: ['image/jpeg', 'image/png'],
    maxFileSizeKb: 2048,
    headRatioRange: {
      min: 0.55,
      max: 0.72,
      ideal: 0.64,
    },
    eyeTopRatioRange: {
      min: 0.36,
      max: 0.52,
      ideal: 0.43,
    },
    standardNote:
      'NVİ (T.C. Kimlik Kartı, Pasaport, Sürücü Belgesi) için temel ölçü 50 × 60 mm ve düz beyaz fondur. Farklı ölçü isteyen kurumlar için ölçüleri düzenleyebilirsiniz.',
    editable: true,
  },
  {
    id: 'passport',
    name: 'Pasaport Fotoğrafı',
    shortName: 'Pasaport',
    category: 'T.C. Pasaportu (NVİ)',
    description:
      'Türkiye Cumhuriyeti pasaport başvuruları için 50 × 60 mm biyometrik ölçü (isteğe göre düzenlenebilir).',
    widthMm: 50,
    heightMm: 60,
    targetWidthPx: mmToPx(50, 300), // 591 px
    targetHeightPx: mmToPx(60, 300), // 709 px
    dpi: 300,
    defaultFormat: 'image/jpeg',
    allowedFormats: ['image/jpeg', 'image/png'],
    maxFileSizeKb: 2048,
    headRatioRange: {
      min: 0.55,
      max: 0.72,
      ideal: 0.64,
    },
    eyeTopRatioRange: {
      min: 0.36,
      max: 0.52,
      ideal: 0.43,
    },
    standardNote:
      'Türkiye pasaport başvurularında 50 × 60 mm istenir (35 × 45 mm kesilmemelidir). Yabancı ülke pasaportları farklı ölçü isteyebilir; ölçüleri düzenleyebilirsiniz.',
    editable: true,
  },
  {
    id: 'schengen-visa',
    name: 'Schengen Vize Fotoğrafı',
    shortName: 'Schengen Vize',
    category: 'Avrupa Birliği / ICAO 9303',
    description:
      'Schengen vize başvuruları için yaygın kullanılan 35 × 45 mm ICAO standardı.',
    widthMm: 35,
    heightMm: 45,
    targetWidthPx: mmToPx(35, 300), // 413 px
    targetHeightPx: mmToPx(45, 300), // 531 px
    dpi: 300,
    defaultFormat: 'image/jpeg',
    allowedFormats: ['image/jpeg', 'image/png'],
    maxFileSizeKb: 1024,
    headRatioRange: {
      min: 0.64,
      max: 0.80,
      ideal: 0.72,
    },
    eyeTopRatioRange: {
      min: 0.34,
      max: 0.48,
      ideal: 0.41,
    },
    standardNote:
      'Schengen konsoloslukları genellikle 35 × 45 mm, düz açık/beyaz fon ve başın çeneden tepeye kadrajın %70–80’ini kaplamasını ister. Başvurduğunuz ülkenin güncel kılavuzunu kontrol edin.',
    editable: true,
  },
  {
    id: 'us-visa',
    name: 'ABD Vize Fotoğrafı (DS-160)',
    shortName: 'ABD Vize',
    category: 'DS-160 Çevrimiçi ve 2×2 İnç Baskı',
    description:
      'ABD vize başvuruları için kare 2 × 2 inç (51 × 51 mm), 600 × 600 px ve 240 KB altı JPEG formatı.',
    widthMm: 51,
    heightMm: 51,
    targetWidthPx: 600,
    targetHeightPx: 600,
    dpi: 300,
    defaultFormat: 'image/jpeg',
    allowedFormats: ['image/jpeg', 'image/png'],
    maxFileSizeKb: 240,
    headRatioRange: {
      min: 0.50,
      max: 0.69,
      ideal: 0.60,
    },
    eyeTopRatioRange: {
      min: 0.31,
      max: 0.44,
      ideal: 0.38,
    },
    standardNote:
      'ABD Dışişleri DS-160 dijital fotoğraf şartı: Kare oran (600×600 – 1200×1200 px), JPEG formatı ve dosya boyutu en fazla 240 KB. Gözlük genelde kabul edilmez.',
    editable: true,
  },
  {
    id: 'mebbis',
    name: 'MEBBİS Fotoğrafı',
    shortName: 'MEBBİS',
    category: 'MEB Kurum / Personel İşlemleri',
    description:
      'Güncel MEBBİS fotoğraf yükleme ekranına uyumlu 394 × 512 px biyometrik oranlı profil.',
    widthMm: pxToMm(394, 300), // ~33.4 mm
    heightMm: pxToMm(512, 300), // ~43.3 mm
    targetWidthPx: 394,
    targetHeightPx: 512,
    dpi: 300,
    defaultFormat: 'image/jpeg',
    allowedFormats: ['image/jpeg', 'image/png'],
    maxFileSizeKb: 500,
    headRatioRange: {
      min: 0.56,
      max: 0.74,
      ideal: 0.64,
    },
    eyeTopRatioRange: {
      min: 0.35,
      max: 0.50,
      ideal: 0.42,
    },
    standardNote:
      'Güncel MEBBİS Personel/Kurum Resim İşlemleri modülü biyometrik oranlı fotoğrafı otomatik 394 × 512 px boyutuna uyarlayabilmektedir (bazı alt modüllerde 133 × 171 px oranı görülebilir). Yükleme kurum idaresince yapılır; kesin kabul yükleme ekranında doğrulanır.',
    editable: true,
  },
  {
    id: 'custom',
    name: 'Özel Ölçü',
    shortName: 'Özel Ölçü',
    category: 'Serbest Tanımlanabilir Profil',
    description:
      'İstediğiniz milimetre veya piksel ölçüsünü, DPI ve maksimum dosya boyutunu kendiniz belirleyin.',
    widthMm: 45,
    heightMm: 55,
    targetWidthPx: mmToPx(45, 300), // 531 px
    targetHeightPx: mmToPx(55, 300), // 650 px
    dpi: 300,
    defaultFormat: 'image/jpeg',
    allowedFormats: ['image/jpeg', 'image/png'],
    maxFileSizeKb: 1024,
    headRatioRange: {
      min: 0.52,
      max: 0.75,
      ideal: 0.64,
    },
    eyeTopRatioRange: {
      min: 0.33,
      max: 0.52,
      ideal: 0.42,
    },
    standardNote:
      'Kurumun talep ettiği genişlik, yükseklik, DPI ve dosya boyutu sınırlarını düzenleme panelinden girebilirsiniz.',
    editable: true,
  },
];
