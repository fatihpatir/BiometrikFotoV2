import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import { SegmentationResult } from '../../types/photo';
import {
  LOCAL_SEGMENTER_MODEL_PATH,
  LOCAL_WASM_BASE,
} from '../../services/modelCacheService';

let segmenterPromise: Promise<ImageSegmenter> | null = null;

async function createImageSegmenter(): Promise<ImageSegmenter> {
  const vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_BASE);

  try {
    return await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_SEGMENTER_MODEL_PATH,
        delegate: 'GPU',
      },
      runningMode: 'IMAGE',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  } catch {
    return await ImageSegmenter.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_SEGMENTER_MODEL_PATH,
        delegate: 'CPU',
      },
      runningMode: 'IMAGE',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  }
}

export async function getImageSegmenter(): Promise<ImageSegmenter> {
  if (!segmenterPromise) {
    segmenterPromise = createImageSegmenter().catch((err) => {
      segmenterPromise = null;
      throw err;
    });
  }
  return segmenterPromise;
}

/**
 * Kişiyi arka plandan ayırmak için yerel MediaPipe ImageSegmenter çalıştırır.
 * Model yüklenemezse hata fırlatmak yerine 'unavailable' döner; editör çalışmaya devam eder.
 */
export async function segmentPersonFromImage(
  image: HTMLImageElement | HTMLCanvasElement,
): Promise<SegmentationResult> {
  try {
    const segmenter = await getImageSegmenter();
    const result = segmenter.segment(image);

    try {
      const masks = result.confidenceMasks ?? [];
      if (masks.length === 0) {
        return {
          width: 0,
          height: 0,
          mask: new Float32Array(0),
          source: 'unavailable',
          errorMessage: 'Arka plan maskesi üretilemedi.',
        };
      }

      const personMask = masks.length >= 2 ? masks[1] : masks[0];
      const floatData = personMask.getAsFloat32Array();
      const copied = new Float32Array(floatData.length);
      copied.set(floatData);

      return {
        width: personMask.width,
        height: personMask.height,
        mask: copied,
        source: 'mediapipe',
      };
    } finally {
      result.close();
    }
  } catch (err) {
    return {
      width: 0,
      height: 0,
      mask: new Float32Array(0),
      source: 'unavailable',
      errorMessage:
        err instanceof Error
          ? `Arka plan modeli yüklenemedi (${err.message}). Temel düzenleme araçları kullanılmaya devam edebilir.`
          : 'Arka plan ayrıştırma modeli kullanılamadı.',
    };
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const span = Math.max(0.001, edge1 - edge0);
  const t = Math.min(1, Math.max(0, (x - edge0) / span));
  return t * t * (3 - 2 * t);
}

export interface RetouchMaskOverlay {
  width: number;
  height: number;
  /** 0 = otomatik, >0 = koru (saçı geri getir), <0 = sil (arka planı temizle) */
  data: Float32Array;
}

export function createRetouchOverlay(srcW: number, srcH: number): RetouchMaskOverlay {
  const width = Math.min(380, Math.max(120, srcW));
  const height = Math.max(120, Math.round((srcH / Math.max(1, srcW)) * width));
  return {
    width,
    height,
    data: new Float32Array(width * height),
  };
}

export function paintRetouchOverlay(
  overlay: RetouchMaskOverlay,
  normX: number,
  normY: number,
  radiusNorm: number,
  mode: 'keep' | 'erase',
): boolean {
  if (normX < -0.05 || normX > 1.05 || normY < -0.05 || normY > 1.05) {
    return false;
  }

  const cx = normX * overlay.width;
  const cy = normY * overlay.height;
  const r = Math.max(2, radiusNorm * Math.min(overlay.width, overlay.height));
  const rSq = r * r;

  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(overlay.width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(overlay.height - 1, Math.ceil(cy + r));

  const targetVal = mode === 'keep' ? 1 : -1;
  let changed = false;

  for (let y = y0; y <= y1; y += 1) {
    const dy = y - cy;
    const rowOff = y * overlay.width;
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - cx;
      const distSq = dx * dx + dy * dy;
      if (distSq <= rSq) {
        const falloff = 1 - Math.sqrt(distSq) / r;
        const strength = Math.min(1, falloff * 1.45);
        const idx = rowOff + x;
        const next =
          overlay.data[idx] * (1 - strength) + targetVal * strength;
        if (Math.abs(next - overlay.data[idx]) > 0.01) {
          overlay.data[idx] = Math.max(-1, Math.min(1, next));
          changed = true;
        }
      }
    }
  }

  return changed;
}

function sampleBilinear(
  arr: Float32Array,
  w: number,
  h: number,
  nx: number,
  ny: number,
): number {
  const gx = Math.min(w - 1, Math.max(0, nx * (w - 1)));
  const gy = Math.min(h - 1, Math.max(0, ny * (h - 1)));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = gx - x0;
  const ty = gy - y0;

  const v00 = arr[y0 * w + x0];
  const v10 = arr[y0 * w + x1];
  const v01 = arr[y1 * w + x0];
  const v11 = arr[y1 * w + x1];

  const top = v00 + (v10 - v00) * tx;
  const bot = v01 + (v11 - v01) * tx;
  return top + (bot - top) * ty;
}

/**
 * Verilen görseli beyaz arka plan (#FFFFFF) üzerine doğal kenar geçişiyle birleştirir.
 * Kıvırcık/dalgalı saçlar için piksel tabanlı kenar netleştirme, eski arka plan renk
 * arındırması (despill) ve manuel rötüş fırçası katmanını destekler.
 */
export function buildWhiteBackgroundSourceCanvas(
  sourceImage: HTMLImageElement | HTMLCanvasElement,
  segmentation: SegmentationResult,
  thresholdPercent: number,
  featherPercent: number,
  edgeRefinement = true,
  retouchOverlay: RetouchMaskOverlay | null = null,
): HTMLCanvasElement {
  const srcW =
    sourceImage instanceof HTMLImageElement
      ? sourceImage.naturalWidth || sourceImage.width
      : sourceImage.width;
  const srcH =
    sourceImage instanceof HTMLImageElement
      ? sourceImage.naturalHeight || sourceImage.height
      : sourceImage.height;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = srcW;
  outCanvas.height = srcH;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!outCtx) return outCanvas;

  outCtx.drawImage(sourceImage, 0, 0, srcW, srcH);

  if (
    segmentation.source !== 'mediapipe' ||
    segmentation.width === 0 ||
    segmentation.height === 0
  ) {
    return outCanvas;
  }

  const imgData = outCtx.getImageData(0, 0, srcW, srcH);
  const px = imgData.data;
  const mw = segmentation.width;
  const mh = segmentation.height;
  const rawMask = segmentation.mask;

  // 1) Düşük güvenilirlikli arka plan piksellerinden baskın arka plan rengini örnekle
  let bgR = 230;
  let bgG = 230;
  let bgB = 230;
  let bgSamples = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  const step = Math.max(4, Math.floor(Math.min(srcW, srcH) / 60));
  for (let y = 0; y < srcH; y += step) {
    const ny = y / Math.max(1, srcH - 1);
    const my = Math.min(mh - 1, Math.round(ny * (mh - 1)));
    for (let x = 0; x < srcW; x += step) {
      const nx = x / Math.max(1, srcW - 1);
      const mx = Math.min(mw - 1, Math.round(nx * (mw - 1)));
      if (rawMask[my * mw + mx] < 0.08) {
        const idx = (y * srcW + x) * 4;
        sumR += px[idx];
        sumG += px[idx + 1];
        sumB += px[idx + 2];
        bgSamples += 1;
      }
    }
  }

  if (bgSamples > 0) {
    bgR = sumR / bgSamples;
    bgG = sumG / bgSamples;
    bgB = sumB / bgSamples;
  }

  const threshold =
    0.25 + (Math.min(100, Math.max(0, thresholdPercent)) / 100) * 0.5;
  const halfFeather =
    0.03 + (Math.min(100, Math.max(0, featherPercent)) / 100) * 0.16;
  const edge0 = Math.max(0.01, threshold - halfFeather);
  const edge1 = Math.min(0.99, threshold + halfFeather);

  const hasRetouch =
    retouchOverlay !== null &&
    retouchOverlay.width > 0 &&
    retouchOverlay.height > 0;

  for (let y = 0; y < srcH; y += 1) {
    const ny = y / Math.max(1, srcH - 1);
    const rowOff = y * srcW;

    for (let x = 0; x < srcW; x += 1) {
      const nx = x / Math.max(1, srcW - 1);
      const idx = (rowOff + x) * 4;

      const conf = sampleBilinear(rawMask, mw, mh, nx, ny);
      let alpha = smoothstep(edge0, edge1, conf);

      const r = px[idx];
      const g = px[idx + 1];
      const b = px[idx + 2];

      // 2) Kıvırcık / dalgalı saç kenarları için renk kontrastı rehberli netleştirme
      if (edgeRefinement && alpha > 0.04 && alpha < 0.94) {
        const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
        const colorDiff = Math.min(1, dist / 65);

        if (conf >= 0.3 && colorDiff > 0.52) {
          // Arka plandan belirgin şekilde ayrışan saç telini koru
          alpha = Math.min(1, alpha + (colorDiff - 0.52) * 0.45);
        } else if (conf < 0.54 && colorDiff < 0.28) {
          // Bukleler arasına sıkışmış arka plan duvar rengini yumuşakça temizle
          alpha *= colorDiff / 0.28;
        }
      }

      // 3) Manuel saç/kenar rötüş fırçası katmanını uygula
      if (hasRetouch && retouchOverlay) {
        const editVal = sampleBilinear(
          retouchOverlay.data,
          retouchOverlay.width,
          retouchOverlay.height,
          nx,
          ny,
        );
        if (editVal > 0.02) {
          alpha = Math.min(1, alpha + editVal * (1 - alpha));
        } else if (editVal < -0.02) {
          alpha = Math.max(0, alpha * (1 + editVal));
        }
      }

      if (alpha >= 0.995) {
        continue;
      }

      if (alpha <= 0.005) {
        px[idx] = 255;
        px[idx + 1] = 255;
        px[idx + 2] = 255;
        px[idx + 3] = 255;
        continue;
      }

      // 4) Yarı saydam sınır piksellerinden eski arka plan renk bulaşmasını arındır (despill)
      let fgR = r;
      let fgG = g;
      let fgB = b;

      if (edgeRefinement && alpha < 0.88) {
        const denom = Math.max(0.24, alpha);
        const invAlpha = 1 - alpha;
        const cleanR = Math.min(255, Math.max(0, (r - invAlpha * bgR) / denom));
        const cleanG = Math.min(255, Math.max(0, (g - invAlpha * bgG) / denom));
        const cleanB = Math.min(255, Math.max(0, (b - invAlpha * bgB) / denom));

        fgR = r * 0.35 + cleanR * 0.65;
        fgG = g * 0.35 + cleanG * 0.65;
        fgB = b * 0.35 + cleanB * 0.65;
      }

      // Saf beyaz zemin (#FFFFFF) üzerine birleştir
      const inv = 1 - alpha;
      px[idx] = Math.round(fgR * alpha + 255 * inv);
      px[idx + 1] = Math.round(fgG * alpha + 255 * inv);
      px[idx + 2] = Math.round(fgB * alpha + 255 * inv);
      px[idx + 3] = 255;
    }
  }

  outCtx.putImageData(imgData, 0, 0);
  return outCanvas;
}
