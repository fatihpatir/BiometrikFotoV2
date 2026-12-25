import { EditorAdjustments, EditorTransform, SegmentationResult } from '../../types/photo';
import {
  buildWhiteBackgroundSourceCanvas,
  RetouchMaskOverlay,
} from '../background-removal/backgroundRemovalService';

export interface RenderPhotoOptions {
  sourceImage: HTMLImageElement;
  segmentation: SegmentationResult | null;
  transform: EditorTransform;
  adjustments: EditorAdjustments;
  outputWidth: number;
  outputHeight: number;
  retouchOverlay?: RetouchMaskOverlay | null;
  /** Önceden hesaplanmış beyaz arka plan tuvali varsa yeniden kullan */
  cachedCompositedSource?: HTMLCanvasElement | null;
}

/**
 * Safari dahil tüm tarayıcılarda tutarlı çalışan piksel tabanlı
 * beyaz dengesi, parlaklık, kontrast ve doygunluk ayarı uygular.
 */
function applyPixelColorAdjustments(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  adjustments: EditorAdjustments,
): void {
  const { brightness, contrast, saturation, wbRed, wbGreen, wbBlue } = adjustments;
  const hasWb = wbRed !== 1 || wbGreen !== 1 || wbBlue !== 1;
  if (brightness === 0 && contrast === 0 && saturation === 0 && !hasWb) {
    return;
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const brightFactor = 1 + brightness / 120;
  const contrastScaled = contrast * 1.5;
  const contrastFactor =
    (259 * (contrastScaled + 255)) / (255 * (259 - contrastScaled));
  const satFactor = 1 + saturation / 100;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Saf beyaz arka plan piksellerini (252+) renk sıcaklığıyla bozma
    const isNearPureWhite = r >= 251 && g >= 251 && b >= 251;
    if (hasWb && !isNearPureWhite) {
      r *= wbRed;
      g *= wbGreen;
      b *= wbBlue;
    }

    r *= brightFactor;
    g *= brightFactor;
    b *= brightFactor;

    if (contrast !== 0) {
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;
    }

    if (saturation !== 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * satFactor;
      g = lum + (g - lum) * satFactor;
      b = lum + (b - lum) * satFactor;
    }

    data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Düzenlenen fotoğrafı hedef piksel ölçülerindeki bir canvas üzerine çizer.
 */
export function renderEditedPhotoToCanvas(
  targetCanvas: HTMLCanvasElement,
  options: RenderPhotoOptions,
): void {
  const {
    sourceImage,
    segmentation,
    transform,
    adjustments,
    outputWidth,
    outputHeight,
    retouchOverlay = null,
    cachedCompositedSource,
  } = options;

  targetCanvas.width = outputWidth;
  targetCanvas.height = outputHeight;

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const useWhiteBg =
    adjustments.whiteBackground &&
    segmentation !== null &&
    segmentation.source === 'mediapipe';

  let drawSource: HTMLImageElement | HTMLCanvasElement = sourceImage;
  if (useWhiteBg) {
    drawSource =
      cachedCompositedSource ??
      buildWhiteBackgroundSourceCanvas(
        sourceImage,
        segmentation,
        adjustments.maskThreshold,
        adjustments.edgeFeather,
        adjustments.edgeRefinement,
        retouchOverlay,
      );
  }

  const srcW =
    drawSource instanceof HTMLImageElement
      ? drawSource.naturalWidth || drawSource.width
      : drawSource.width;
  const srcH =
    drawSource instanceof HTMLImageElement
      ? drawSource.naturalHeight || drawSource.height
      : drawSource.height;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outputWidth, outputHeight);

  const baseScale = Math.max(outputWidth / srcW, outputHeight / srcH);
  const drawW = srcW * baseScale * transform.zoom;
  const drawH = srcH * baseScale * transform.zoom;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const centerX = outputWidth * 0.5 + transform.offsetX * outputWidth;
  const centerY = outputHeight * 0.5 + transform.offsetY * outputHeight;

  ctx.translate(centerX, centerY);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.drawImage(drawSource, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  applyPixelColorAdjustments(ctx, outputWidth, outputHeight, adjustments);
}
