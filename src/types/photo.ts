export type ExportFormat = 'image/jpeg' | 'image/png';

export type ProfileId =
  | 'tr-biometric'
  | 'passport'
  | 'schengen-visa'
  | 'us-visa'
  | 'mebbis'
  | 'custom';

export interface PhotoProfile {
  id: ProfileId;
  name: string;
  shortName: string;
  category: string;
  description: string;
  /** Genişlik (mm) */
  widthMm: number;
  /** Yükseklik (mm) */
  heightMm: number;
  /** Hedef piksel genişliği (varsayılan DPI veya dijital şart için) */
  targetWidthPx: number;
  /** Hedef piksel yüksekliği */
  targetHeightPx: number;
  /** Önerilen DPI (metadata / baskı hesabı için) */
  dpi: number;
  /** Varsayılan dosya formatı */
  defaultFormat: ExportFormat;
  /** İzin verilen dosya formatları */
  allowedFormats: ExportFormat[];
  /** İzin verilen maksimum dosya boyutu (KB), yoksa null */
  maxFileSizeKb: number | null;
  /** İdeal baş/yüz oranı aralığı (çerçeve yüksekliğine oranı) */
  headRatioRange: {
    min: number;
    max: number;
    ideal: number;
  };
  /** Göz hizası aralığı (üst kenardan yüzdelik) */
  eyeTopRatioRange: {
    min: number;
    max: number;
    ideal: number;
  };
  /** Kurum/standart açıklaması ve doğruluk notu */
  standardNote: string;
  /** Ölçüler kullanıcı tarafından düzenlenebilir mi? */
  editable: boolean;
}

export interface FaceDetectionResult {
  detected: boolean;
  /** Algılama güven skoru veya yüz sayısı bilgisi */
  faceCount: number;
  /** Görsel koordinatlarında (0-1 normalize) yüz sınırları ve noktalar */
  centerX: number;
  centerY: number;
  /** Göz merkezi (0-1 normalize) */
  eyeLineY: number;
  leftEye: { x: number; y: number } | null;
  rightEye: { x: number; y: number } | null;
  /** Çeneden kafa tepesine anatomik baş üst sınırı (0-1 normalize) */
  headTopY: number;
  /** Saç/bukle veya kel tepe dahil maskeden gelen dış üst sınır (0-1 normalize) */
  hairTopY: number;
  /** Çene altı (0-1 normalize) */
  chinY: number;
  /** Alın üstü (0-1 normalize) */
  foreheadY?: number;
  /** Tahmini yüz/baş yüksekliği (0-1 normalize) */
  headHeightRatio: number;
  /** Baş eğim açısı (derece) */
  rollDegrees: number;
  /** Omuzların görünürlüğü için alt mesafe tahmini */
  hasShoulderRoom: boolean;
  /** Tepe sınırı kaynağı */
  topSource?: 'landmark' | 'mask-hybrid';
  /** Algılama kaynağı */
  source: 'mediapipe' | 'fallback';
  /** Hata varsa açıklaması */
  errorMessage?: string;
}

export interface SegmentationResult {
  width: number;
  height: number;
  /** 0..1 arası kişi/ön plan güven maskesi */
  mask: Float32Array;
  source: 'mediapipe' | 'unavailable';
  errorMessage?: string;
}

export interface EditorTransform {
  /** Yakınlaştırma katsayısı (1 = kadraja sığdır) */
  zoom: number;
  /** Yatay kaydırma (-1 .. +1 normalize oran, 0 merkez) */
  offsetX: number;
  /** Dikey kaydırma (-1 .. +1 normalize oran, 0 merkez) */
  offsetY: number;
  /** İnce döndürme + 90 derece adımları (derece, -180..180) */
  rotation: number;
}

export interface EditorAdjustments {
  /** -50 .. +50 */
  brightness: number;
  /** -50 .. +50 */
  contrast: number;
  /** -50 .. +50 */
  saturation: number;
  /** Doğal beyaz dengesi kanal çarpanları (0.85 .. 1.15, varsayılan 1) */
  wbRed: number;
  wbGreen: number;
  wbBlue: number;
  /** Beyaz arka plan etkin mi */
  whiteBackground: boolean;
  /** Saç/kenar yüksek çözünürlüklü netleştirme ve renk arındırma */
  edgeRefinement: boolean;
  /** Arka plan kenar yumuşatma şiddeti (0 .. 100) */
  edgeFeather: number;
  /** Arka plan eşik hassasiyeti (0 .. 100) */
  maskThreshold: number;
}

export type RetouchBrushMode = 'none' | 'keep' | 'erase';

export interface EditorState {
  transform: EditorTransform;
  adjustments: EditorAdjustments;
}

export type ValidationLevel = 'pass' | 'warn' | 'fail';

export interface ValidationItem {
  id: string;
  label: string;
  level: ValidationLevel;
  levelLabel: 'Uygun görünüyor' | 'Kontrol edilmeli' | 'Düzeltilmeli';
  detail: string;
}

export interface ValidationSummary {
  items: ValidationItem[];
  overallLevel: ValidationLevel;
  sharpnessScore: number;
  backgroundWhitenessRatio: number;
  checkedAt: number;
}

export interface SourceImageData {
  id: string;
  /** Orijinal dosya adı */
  fileName: string;
  /** Ölçeklenmiş güvenli çalışma görseli DataURL veya ObjectURL */
  dataUrl: string;
  /** Orijinal genişlik (px) */
  originalWidth: number;
  /** Orijinal yükseklik (px) */
  originalHeight: number;
  /** İşlem için normalize edilmiş genişlik (px) */
  workingWidth: number;
  /** İşlem için normalize edilmiş yükseklik (px) */
  workingHeight: number;
  /** Kaynak türü */
  origin: 'camera' | 'gallery';
  createdAt: number;
}

export type AppStep = 'home' | 'camera' | 'editor';
