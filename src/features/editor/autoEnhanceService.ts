import { EditorAdjustments, FaceDetectionResult } from '../../types/photo';

export interface AutoEnhanceResult {
  brightness: number;
  contrast: number;
  saturation: number;
  wbRed: number;
  wbGreen: number;
  wbBlue: number;
  summaryNotes: string[];
}

/**
 * Yüz ve ten bölgesini örnekleyerek biyometriği bozmadan (yüz şekline/dokuya müdahale etmeden)
 * güvenli pozlama, kontrast ve renk sıcaklığı (beyaz dengesi) düzeltmesi hesaplar.
 */
export function computeBiometricAutoEnhance(
  sourceImage: HTMLImageElement | HTMLCanvasElement,
  face: FaceDetectionResult,
): AutoEnhanceResult {
  const srcW =
    sourceImage instanceof HTMLImageElement
      ? sourceImage.naturalWidth || sourceImage.width
      : sourceImage.width;
  const srcH =
    sourceImage instanceof HTMLImageElement
      ? sourceImage.naturalHeight || sourceImage.height
      : sourceImage.height;

  // Hızlı analiz için küçük tuvale örnekle
  const sampleW = 180;
  const sampleH = Math.max(90, Math.round((srcH / Math.max(1, srcW)) * sampleW));
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    return {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      wbRed: 1,
      wbGreen: 1,
      wbBlue: 1,
      summaryNotes: ['Temel ışık dengesi korundu.'],
    };
  }

  ctx.drawImage(sourceImage, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  // Yüz bölgesini belirle (yüz algılanmadıysa orta bölge)
  const cx = face.detected ? face.centerX : 0.5;
  const topY = face.detected ? face.eyeLineY - 0.08 : 0.28;
  const botY = face.detected ? face.chinY - 0.04 : 0.65;
  const halfW = face.detected ? Math.max(0.08, face.headHeightRatio * 0.28) : 0.16;

  const x0 = Math.max(0, Math.floor((cx - halfW) * sampleW));
  const x1 = Math.min(sampleW - 1, Math.ceil((cx + halfW) * sampleW));
  const y0 = Math.max(0, Math.floor(topY * sampleH));
  const y1 = Math.min(sampleH - 1, Math.ceil(botY * sampleH));

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumLum = 0;
  let sumLumSq = 0;
  let count = 0;

  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const idx = (y * sampleW + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      sumR += r;
      sumG += g;
      sumB += b;
      sumLum += lum;
      sumLumSq += lum * lum;
      count += 1;
    }
  }

  if (count === 0) {
    return {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      wbRed: 1,
      wbGreen: 1,
      wbBlue: 1,
      summaryNotes: ['Doğal görünüm korundu.'],
    };
  }

  const meanR = sumR / count;
  const meanG = sumG / count;
  const meanB = sumB / count;
  const meanLum = sumLum / count;
  const stdLum = Math.sqrt(Math.max(0, sumLumSq / count - meanLum * meanLum));

  const notes: string[] = [];

  // 1) Biyometrik güvenli parlaklık (hedef yüz parlaklığı ~138–154)
  let brightness = 0;
  if (meanLum < 134) {
    brightness = Math.min(24, Math.round((140 - meanLum) * 0.42));
    if (brightness >= 4) notes.push('Yüz ışığı hafifçe dengelendi');
  } else if (meanLum > 178) {
    brightness = Math.max(-14, Math.round((168 - meanLum) * 0.35));
    if (brightness <= -4) notes.push('Aşırı parlaklık azaltıldı');
  }

  // 2) Güvenli kontrast (yüz dokusu düzleşmişse hafif netlik hissi ver)
  let contrast = 0;
  if (stdLum < 32) {
    contrast = Math.min(12, Math.round((36 - stdLum) * 0.45));
    if (contrast >= 3) notes.push('Kontrast hafif artırıldı');
  } else if (stdLum > 62) {
    contrast = -4;
  }

  // 3) Doğal beyaz dengesi (sarı/mavi ortam ışığı sapmasını yumuşakça nötrle)
  // Sağlıklı ciltte ortalama R > G > B olduğu için sadece aşırı renk kaymasını düzeltiyoruz
  const avgGray = (meanR + meanG + meanB) / 3;
  let wbRed = 1;
  let wbGreen = 1;
  let wbBlue = 1;

  // Sarı/sıcak ev ışığında mavi çok düşük, kırmızı aşırı yüksek olur; soğuk ışıkta mavi yüksek olur
  const rbRatio = meanR / Math.max(1, meanB);
  if (rbRatio > 1.38) {
    // Sıcak/sarı ortam ışığını yumuşat
    const shift = Math.min(0.11, (rbRatio - 1.32) * 0.28);
    wbRed = Number((1 - shift * 0.45).toFixed(3));
    wbBlue = Number((1 + shift).toFixed(3));
    notes.push('Sıcak ışık renk dengesi düzeltildi');
  } else if (rbRatio < 1.04) {
    // Soğuk/mavi ortam ışığını yumuşat
    const shift = Math.min(0.09, (1.08 - rbRatio) * 0.35);
    wbRed = Number((1 + shift).toFixed(3));
    wbBlue = Number((1 - shift * 0.5).toFixed(3));
    notes.push('Soğuk ışık renk dengesi düzeltildi');
  }

  // Aşırı solgun/doygun görüntülerde minimal denge
  let saturation = 0;
  const maxC = Math.max(meanR, meanG, meanB);
  const minC = Math.min(meanR, meanG, meanB);
  if (avgGray > 40 && maxC - minC > 55) {
    saturation = -6;
  } else if (maxC - minC < 16) {
    saturation = 6;
  }

  if (notes.length === 0) {
    notes.push('Işık ve renk dengesi zaten doğal görünüyordu');
  }

  return {
    brightness,
    contrast,
    saturation,
    wbRed,
    wbGreen,
    wbBlue,
    summaryNotes: notes,
  };
}

export function applyAutoEnhanceToAdjustments(
  current: EditorAdjustments,
  enhance: AutoEnhanceResult,
): EditorAdjustments {
  return {
    ...current,
    brightness: enhance.brightness,
    contrast: enhance.contrast,
    saturation: enhance.saturation,
    wbRed: enhance.wbRed,
    wbGreen: enhance.wbGreen,
    wbBlue: enhance.wbBlue,
    whiteBackground: true,
    edgeRefinement: true,
  };
}
