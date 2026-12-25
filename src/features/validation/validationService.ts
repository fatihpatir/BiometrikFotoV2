import {
  EditorTransform,
  FaceDetectionResult,
  PhotoProfile,
  SourceImageData,
  ValidationItem,
  ValidationLevel,
  ValidationSummary,
} from '../../types/photo';
import { computeProjectedFaceMetrics } from '../face-detection/autoFraming';

function levelToLabel(level: ValidationLevel): ValidationItem['levelLabel'] {
  if (level === 'pass') return 'Uygun görünüyor';
  if (level === 'warn') return 'Kontrol edilmeli';
  return 'Düzeltilmeli';
}

function makeItem(
  id: string,
  label: string,
  level: ValidationLevel,
  detail: string,
): ValidationItem {
  return {
    id,
    label,
    level,
    levelLabel: levelToLabel(level),
    detail,
  };
}

/**
 * Kenar bölgelerinden örnek alarak arka plan beyazlık oranını (0..1) tahmin eder.
 */
export function estimateBackgroundWhiteness(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width < 20 || canvas.height < 20) return 0;

  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h).data;

  // Üst köşeler ve yan üst kenarlar (kişi başından uzakta kalan alanlar)
  const regions = [
    { x0: 0, y0: 0, x1: Math.floor(w * 0.2), y1: Math.floor(h * 0.22) },
    { x0: Math.floor(w * 0.8), y0: 0, x1: w, y1: Math.floor(h * 0.22) },
    { x0: Math.floor(w * 0.25), y0: 0, x1: Math.floor(w * 0.75), y1: Math.floor(h * 0.08) },
  ];

  let total = 0;
  let whiteCount = 0;

  for (const reg of regions) {
    for (let y = reg.y0; y < reg.y1; y += 2) {
      for (let x = reg.x0; x < reg.x1; x += 2) {
        const idx = (y * w + x) * 4;
        const r = img[idx];
        const g = img[idx + 1];
        const b = img[idx + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        // Parlak ve renk sapması düşük beyaz/çok açık ton
        if (r >= 225 && g >= 225 && b >= 225 && maxC - minC <= 22) {
          whiteCount += 1;
        }
        total += 1;
      }
    }
  }

  return total > 0 ? whiteCount / total : 0;
}

/**
 * Yüz bölgesi çevresinde normalize Laplacian varyansı ile keskinlik / bulanıklık tahmini yapar.
 */
export function estimateSharpnessScore(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width < 40 || canvas.height < 40) return 0;

  // Ölçek bağımsız analiz için ~240 px genişliğe örnekle
  const sampleW = 240;
  const sampleH = Math.max(120, Math.round((canvas.height / canvas.width) * sampleW));
  const tmp = document.createElement('canvas');
  tmp.width = sampleW;
  tmp.height = sampleH;
  const tCtx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tCtx) return 0;

  tCtx.drawImage(canvas, 0, 0, sampleW, sampleH);
  const data = tCtx.getImageData(0, 0, sampleW, sampleH).data;

  // Gri tonlama dizisi
  const gray = new Float32Array(sampleW * sampleH);
  for (let i = 0; i < gray.length; i += 1) {
    const idx = i * 4;
    gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  // Orta yüz bölgesi (x: %25..%75, y: %20..%72)
  const x0 = Math.floor(sampleW * 0.25);
  const x1 = Math.floor(sampleW * 0.75);
  const y0 = Math.floor(sampleH * 0.2);
  const y1 = Math.floor(sampleH * 0.72);

  let sum = 0;
  let sumSq = 0;
  let count = 0;

  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const c = y * sampleW + x;
      const lap =
        gray[c - sampleW] +
        gray[c + sampleW] +
        gray[c - 1] +
        gray[c + 1] -
        4 * gray[c];
      sum += lap;
      sumSq += lap * lap;
      count += 1;
    }
  }

  if (count === 0) return 0;
  const mean = sum / count;
  const variance = sumSq / count - mean * mean;
  return Number(Math.max(0, variance).toFixed(1));
}

export interface EvaluatePhotoParams {
  renderedCanvas: HTMLCanvasElement;
  sourceImage: SourceImageData;
  face: FaceDetectionResult;
  transform: EditorTransform;
  profile: PhotoProfile;
  estimatedFileSizeKb: number | null;
}

export function evaluatePhotoCompliance(params: EvaluatePhotoParams): ValidationSummary {
  const {
    renderedCanvas,
    sourceImage,
    face,
    transform,
    profile,
    estimatedFileSizeKb,
  } = params;

  const items: ValidationItem[] = [];
  const outW = profile.targetWidthPx;
  const outH = profile.targetHeightPx;

  const metrics = computeProjectedFaceMetrics(
    face,
    sourceImage.workingWidth,
    sourceImage.workingHeight,
    outW,
    outH,
    transform,
  );

  // 1. Yüz algılandı mı?
  if (!face.detected) {
    items.push(
      makeItem(
        'face-detected',
        'Yüz algılama',
        'warn',
        'Yüz otomatik algılanamadı. Yüzünüzün net göründüğünden emin olun ve manuel kadraj ile ortalayın.',
      ),
    );
  } else if (face.faceCount > 1) {
    items.push(
      makeItem(
        'face-detected',
        'Yüz algılama',
        'warn',
        `Kadrajda ${face.faceCount} yüz algılandı. Biyometrik fotoğrafta yalnızca tek kişi bulunmalıdır.`,
      ),
    );
  } else {
    items.push(
      makeItem(
        'face-detected',
        'Yüz algılama',
        'pass',
        'Tek bir yüz başarıyla algılandı.',
      ),
    );
  }

  // 2. Yüz ortalanmış mı?
  if (!face.detected) {
    items.push(
      makeItem(
        'face-centered',
        'Yüz ortalama ve eğim',
        'warn',
        'Yüz algılanamadığı için ortalama otomatik doğrulanamadı; rehber çizgilerine göre kontrol edin.',
      ),
    );
  } else {
    const centerDiff = Math.abs(metrics.centerX - 0.5);
    const absRoll = Math.abs(metrics.effectiveRollDegrees);
    if (centerDiff <= 0.05 && absRoll <= 3.5) {
      items.push(
        makeItem(
          'face-centered',
          'Yüz ortalama ve eğim',
          'pass',
          'Yüz yatay eksende ortalanmış ve baş dik görünüyor.',
        ),
      );
    } else if (centerDiff <= 0.1 && absRoll <= 7) {
      items.push(
        makeItem(
          'face-centered',
          'Yüz ortalama ve eğim',
          'warn',
          'Yüz merkezden hafif kaymış veya baş hafif eğik olabilir. Konum ve döndürmeyi kontrol edin.',
        ),
      );
    } else {
      items.push(
        makeItem(
          'face-centered',
          'Yüz ortalama ve eğim',
          'fail',
          'Yüz belirgin şekilde merkez dışı veya eğik. Yatay konum ve döndürme ayarı ile düzeltin.',
        ),
      );
    }
  }

  // 3. Gözler görünür mü?
  if (!face.detected || !face.leftEye || !face.rightEye) {
    items.push(
      makeItem(
        'eyes-visible',
        'Göz görünürlüğü ve hizası',
        'warn',
        'Göz noktaları otomatik tespit edilemedi. Gözlerin açık, net ve gözlüksüz/yansımasız olduğundan emin olun.',
      ),
    );
  } else if (
    metrics.eyeLineY >= profile.eyeTopRatioRange.min &&
    metrics.eyeLineY <= profile.eyeTopRatioRange.max
  ) {
    items.push(
      makeItem(
        'eyes-visible',
        'Göz görünürlüğü ve hizası',
        'pass',
        `Gözler tespit edildi ve dikey hizası (%${Math.round(metrics.eyeLineY * 100)}) uygun aralıkta.`,
      ),
    );
  } else {
    items.push(
      makeItem(
        'eyes-visible',
        'Göz görünürlüğü ve hizası',
        'warn',
        `Göz hizası (%${Math.round(metrics.eyeLineY * 100)}) ideal bölgenin dışında. Dikey konumu hafifçe ayarlayın.`,
      ),
    );
  }

  // 4. Baş kadraja sığıyor mu?
  const effectiveTopY = Math.min(metrics.headTopY, metrics.hairTopY);
  if (!face.detected) {
    items.push(
      makeItem(
        'head-framing',
        'Baş ve omuz kadrajı',
        'warn',
        'Saç tepesi, çene ve omuzların çerçeve içinde kaldığını görsel olarak kontrol edin.',
      ),
    );
  } else if (effectiveTopY < 0.03 || metrics.chinY > 0.93) {
    items.push(
      makeItem(
        'head-framing',
        'Baş ve omuz kadrajı',
        'fail',
        'Başın/saçın üst kısmı veya çene çerçeve sınırına çok yakın ya da taşıyor. Yakınlaştırmayı azaltın.',
      ),
    );
  } else if (
    metrics.headHeightRatio >= profile.headRatioRange.min &&
    metrics.headHeightRatio <= profile.headRatioRange.max
  ) {
    items.push(
      makeItem(
        'head-framing',
        'Baş ve omuz kadrajı',
        'pass',
        `Baş yüksekliği oranı (%${Math.round(metrics.headHeightRatio * 100)}) seçili profil aralığına uyumlu.`,
      ),
    );
  } else {
    items.push(
      makeItem(
        'head-framing',
        'Baş ve omuz kadrajı',
        'warn',
        `Tahmini baş oranı %${Math.round(metrics.headHeightRatio * 100)} (önerilen %${Math.round(profile.headRatioRange.min * 100)}–%${Math.round(profile.headRatioRange.max * 100)}). Yakınlaştırmayı ayarlayabilirsiniz.`,
      ),
    );
  }

  // 5. Arka plan yeterince beyaz mı?
  const whiteness = estimateBackgroundWhiteness(renderedCanvas);
  if (whiteness >= 0.88) {
    items.push(
      makeItem(
        'bg-white',
        'Beyaz arka plan',
        'pass',
        `Arka plan kenarları homojen ve beyaz görünüyor (%${Math.round(whiteness * 100)}).`,
      ),
    );
  } else if (whiteness >= 0.62) {
    items.push(
      makeItem(
        'bg-white',
        'Beyaz arka plan',
        'warn',
        'Arka planda hafif gölge veya gri ton olabilir. "Beyaz Arka Plan" seçeneğini veya parlaklığı kontrol edin.',
      ),
    );
  } else {
    items.push(
      makeItem(
        'bg-white',
        'Beyaz arka plan',
        'fail',
        'Arka plan yeterince beyaz görünmüyor. Beyaz arka plan aracını etkinleştirin veya düz beyaz fonla çekim yapın.',
      ),
    );
  }

  // 6. Fotoğraf bulanık mı?
  const sharpness = estimateSharpnessScore(renderedCanvas);
  if (sharpness >= 55) {
    items.push(
      makeItem(
        'sharpness',
        'Netlik ve odak',
        'pass',
        `Görüntü net görünüyor (keskinlik tahmini: ${sharpness}).`,
      ),
    );
  } else if (sharpness >= 24) {
    items.push(
      makeItem(
        'sharpness',
        'Netlik ve odak',
        'warn',
        `Görüntü hafif yumuşak olabilir (keskinlik tahmini: ${sharpness}). Yakın önizlemede netliği kontrol edin.`,
      ),
    );
  } else {
    items.push(
      makeItem(
        'sharpness',
        'Netlik ve odak',
        'fail',
        'Fotoğraf bulanık görünüyor. Sabit ışıkta tekrar çekim yapmanız önerilir.',
      ),
    );
  }

  // 7. Görüntü çözünürlüğü yeterli mi?
  const baseScale = Math.max(
    outW / sourceImage.workingWidth,
    outH / sourceImage.workingHeight,
  );
  const workingToOriginalRatio =
    sourceImage.originalWidth / Math.max(1, sourceImage.workingWidth);
  const effectiveSourcePixelsW =
    (outW / (baseScale * transform.zoom)) * workingToOriginalRatio;
  const effectiveSourcePixelsH =
    (outH / (baseScale * transform.zoom)) * workingToOriginalRatio;
  const resRatio = Math.min(
    effectiveSourcePixelsW / outW,
    effectiveSourcePixelsH / outH,
  );

  if (resRatio >= 0.95) {
    items.push(
      makeItem(
        'resolution',
        'Görüntü çözünürlüğü',
        'pass',
        `Kaynak çözünürlüğü (${Math.round(effectiveSourcePixelsW)} × ${Math.round(effectiveSourcePixelsH)} px) hedef çıktı için yeterli.`,
      ),
    );
  } else if (resRatio >= 0.65) {
    items.push(
      makeItem(
        'resolution',
        'Görüntü çözünürlüğü',
        'warn',
        `Yakınlaştırma nedeniyle etkin çözünürlük hedefin biraz altında (${Math.round(effectiveSourcePixelsW)} × ${Math.round(effectiveSourcePixelsH)} px).`,
      ),
    );
  } else {
    items.push(
      makeItem(
        'resolution',
        'Görüntü çözünürlüğü',
        'fail',
        'Kaynak fotoğraf çok düşük çözünürlüklü veya aşırı yakınlaştırılmış. Daha yüksek kaliteli fotoğraf kullanın.',
      ),
    );
  }

  // 8. Fotoğraf ölçüleri doğru mu?
  const sizeExceeded =
    profile.maxFileSizeKb !== null &&
    estimatedFileSizeKb !== null &&
    estimatedFileSizeKb > profile.maxFileSizeKb;

  if (profile.targetWidthPx < 100 || profile.targetHeightPx < 100) {
    items.push(
      makeItem(
        'dimensions',
        'Ölçü ve dosya sınırları',
        'fail',
        'Seçili piksel ölçüleri biyometrik kullanım için çok küçük.',
      ),
    );
  } else if (sizeExceeded) {
    items.push(
      makeItem(
        'dimensions',
        'Ölçü ve dosya sınırları',
        'warn',
        `Ölçüler doğru (${profile.targetWidthPx}×${profile.targetHeightPx} px), ancak dosya boyutu (${estimatedFileSizeKb} KB) profil sınırının (${profile.maxFileSizeKb} KB) üzerinde. Dışa aktarma panelinden sıkıştırmayı düşürün.`,
      ),
    );
  } else {
    items.push(
      makeItem(
        'dimensions',
        'Ölçü ve dosya sınırları',
        'pass',
        `${profile.widthMm}×${profile.heightMm} mm (${profile.targetWidthPx}×${profile.targetHeightPx} px, ${profile.dpi} DPI) profil ayarları hazır.`,
      ),
    );
  }

  const hasFail = items.some((i) => i.level === 'fail');
  const hasWarn = items.some((i) => i.level === 'warn');

  return {
    items,
    overallLevel: hasFail ? 'fail' : hasWarn ? 'warn' : 'pass',
    sharpnessScore: sharpness,
    backgroundWhitenessRatio: whiteness,
    checkedAt: Date.now(),
  };
}
