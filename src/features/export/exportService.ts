import {
  EditorAdjustments,
  EditorTransform,
  ExportFormat,
  PhotoProfile,
  SegmentationResult,
} from '../../types/photo';
import { renderEditedPhotoToCanvas } from '../editor/editorRenderer';
import { RetouchMaskOverlay } from '../background-removal/backgroundRemovalService';
import { applyDpiMetadataToBlob } from './dpiMetadata';
import { mmToPx } from '../../data/profiles';

export interface ExportOptions {
  format: ExportFormat;
  /** 0.4 .. 1.0 arası JPEG kalitesi */
  jpegQuality: number;
  /** İsteğe bağlı hedef dosya boyutu üst sınırı (KB) */
  targetMaxKb: number | null;
  /** Baskı sayfası modu: single (1), sheet4 (4), sheet6 (6) */
  layout: 'single' | 'sheet4' | 'sheet6';
}

export interface ExportResult {
  blob: Blob;
  sizeKb: number;
  widthPx: number;
  heightPx: number;
  dpi: number;
  qualityUsed: number;
  reachedTargetSize: boolean;
  paperDescription: string;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Görsel dosyası oluşturulamadı.'));
          return;
        }
        resolve(blob);
      },
      format,
      format === 'image/jpeg' ? quality : undefined,
    );
  });
}

/**
 * Fiziksel mm ölçüsünü bozmadan 4'lü veya 6'lı baskı sayfası oluşturur.
 */
function buildPrintSheetCanvas(
  singlePhotoCanvas: HTMLCanvasElement,
  profile: PhotoProfile,
  count: 4 | 6,
): { canvas: HTMLCanvasElement; paperDescription: string } {
  const dpi = profile.dpi;
  const photoW = singlePhotoCanvas.width;
  const photoH = singlePhotoCanvas.height;

  const cols = count === 4 ? 2 : 3;
  const rows = 2;
  const gapPx = Math.max(12, mmToPx(2.5, dpi));
  const marginPx = Math.max(20, mmToPx(4, dpi));

  const neededW = cols * photoW + (cols - 1) * gapPx + marginPx * 2;
  const neededH = rows * photoH + (rows - 1) * gapPx + marginPx * 2 + mmToPx(6, dpi);

  // Standart fotoğraf kağıtları (yatay yerleştirme)
  const paper10x15 = { w: mmToPx(152, dpi), h: mmToPx(102, dpi), label: '10×15 cm (4×6 inç)' };
  const paper13x18 = { w: mmToPx(180, dpi), h: mmToPx(130, dpi), label: '13×18 cm (5×7 inç)' };
  const paperA4 = { w: mmToPx(297, dpi), h: mmToPx(210, dpi), label: 'A4 (21×29.7 cm)' };

  let chosen = paperA4;
  if (neededW <= paper10x15.w && neededH <= paper10x15.h) {
    chosen = paper10x15;
  } else if (neededW <= paper13x18.w && neededH <= paper13x18.h) {
    chosen = paper13x18;
  }

  const sheetW = Math.max(chosen.w, neededW);
  const sheetH = Math.max(chosen.h, neededH);

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const ctx = sheetCanvas.getContext('2d');
  if (!ctx) {
    return { canvas: singlePhotoCanvas, paperDescription: 'Tek fotoğraf' };
  }

  // Saf beyaz baskı kağıdı
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sheetW, sheetH);

  const gridW = cols * photoW + (cols - 1) * gapPx;
  const gridH = rows * photoH + (rows - 1) * gapPx;
  const startX = Math.round((sheetW - gridW) / 2);
  const startY = Math.round((sheetH - gridH - mmToPx(4, dpi)) / 2);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = startX + c * (photoW + gapPx);
      const y = startY + r * (photoH + gapPx);
      ctx.drawImage(singlePhotoCanvas, x, y, photoW, photoH);

      // Kesim kolaylığı için çok ince gri çerçeve
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 0.5, y - 0.5, photoW + 1, photoH + 1);
    }
  }

  // Alt bilgi şeridi
  const fontSize = Math.max(12, Math.round(dpi * 0.08));
  ctx.fillStyle = '#64748b';
  ctx.font = `500 ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(
    `BiometrikFoto • ${profile.shortName} (${profile.widthMm}×${profile.heightMm} mm • ${dpi} DPI • ${count} Adet)`,
    sheetW / 2,
    sheetH - Math.max(12, Math.round(marginPx * 0.65)),
  );

  return {
    canvas: sheetCanvas,
    paperDescription: `${chosen.label} baskı sayfası (${count} adet)`,
  };
}

export async function exportBiometricPhoto(params: {
  sourceImage: HTMLImageElement;
  segmentation: SegmentationResult | null;
  transform: EditorTransform;
  adjustments: EditorAdjustments;
  profile: PhotoProfile;
  options: ExportOptions;
  retouchOverlay?: RetouchMaskOverlay | null;
  cachedCompositedSource?: HTMLCanvasElement | null;
}): Promise<ExportResult> {
  const {
    sourceImage,
    segmentation,
    transform,
    adjustments,
    profile,
    options,
    retouchOverlay = null,
    cachedCompositedSource,
  } = params;

  const singleCanvas = document.createElement('canvas');
  renderEditedPhotoToCanvas(singleCanvas, {
    sourceImage,
    segmentation,
    transform,
    adjustments,
    outputWidth: profile.targetWidthPx,
    outputHeight: profile.targetHeightPx,
    retouchOverlay,
    cachedCompositedSource,
  });

  let finalCanvas = singleCanvas;
  let paperDescription = `Tekli fotoğraf (${profile.widthMm}×${profile.heightMm} mm)`;

  if (options.layout === 'sheet4') {
    const built = buildPrintSheetCanvas(singleCanvas, profile, 4);
    finalCanvas = built.canvas;
    paperDescription = built.paperDescription;
  } else if (options.layout === 'sheet6') {
    const built = buildPrintSheetCanvas(singleCanvas, profile, 6);
    finalCanvas = built.canvas;
    paperDescription = built.paperDescription;
  }

  let qualityUsed = options.jpegQuality;
  let rawBlob = await canvasToBlob(finalCanvas, options.format, qualityUsed);

  // JPEG formatında dosya boyutu sınırı varsa kaliteyi kontrollü düşürerek hedef boyuta yaklaş
  if (
    options.format === 'image/jpeg' &&
    options.targetMaxKb !== null &&
    options.targetMaxKb > 0
  ) {
    const maxBytes = options.targetMaxKb * 1024;
    let attemptQuality = qualityUsed;
    while (rawBlob.size > maxBytes && attemptQuality > 0.42) {
      attemptQuality = Number(Math.max(0.4, attemptQuality - 0.07).toFixed(2));
      rawBlob = await canvasToBlob(finalCanvas, 'image/jpeg', attemptQuality);
      qualityUsed = attemptQuality;
    }
  }

  const finalBlob = await applyDpiMetadataToBlob(
    rawBlob,
    options.format,
    profile.dpi,
  );
  const sizeKb = Math.max(1, Math.round(finalBlob.size / 1024));
  const reachedTargetSize =
    options.targetMaxKb === null || sizeKb <= options.targetMaxKb;

  return {
    blob: finalBlob,
    sizeKb,
    widthPx: finalCanvas.width,
    heightPx: finalCanvas.height,
    dpi: profile.dpi,
    qualityUsed,
    reachedTargetSize,
    paperDescription,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
