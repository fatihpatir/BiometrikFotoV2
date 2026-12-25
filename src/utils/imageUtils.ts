import { SourceImageData } from '../types/photo';

const MAX_WORKING_DIMENSION = 1800;

export const ACCEPTED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export function isSupportedImageFile(file: File): boolean {
  if (ACCEPTED_IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return (
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp')
  );
}

/**
 * Bir görsel dosyasını (veya Blob/DataURL) bellek dostu şekilde yükler.
 * Çok büyük fotoğrafları iOS Safari bellek sınırlarını aşmamak için kontrollü şekilde
 * en fazla 1800 px kenar boyutuna ölçekler, ancak orijinal boyut bilgisini saklar.
 */
export async function prepareSourceImageFromFile(
  file: File,
  origin: 'camera' | 'gallery' = 'gallery',
): Promise<SourceImageData> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Yalnızca JPG, JPEG, PNG ve WebP formatları desteklenmektedir.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    return convertImageElementToSourceData(img, file.name, origin);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareSourceImageFromCanvas(
  canvas: HTMLCanvasElement,
  fileName = 'kamera-cekimi.jpg',
  origin: 'camera' | 'gallery' = 'camera',
): Promise<SourceImageData> {
  const originalWidth = canvas.width;
  const originalHeight = canvas.height;
  const { width: workingWidth, height: workingHeight } = fitWithinDimension(
    originalWidth,
    originalHeight,
    MAX_WORKING_DIMENSION,
  );

  let targetCanvas = canvas;
  if (workingWidth !== originalWidth || workingHeight !== originalHeight) {
    targetCanvas = document.createElement('canvas');
    targetCanvas.width = workingWidth;
    targetCanvas.height = workingHeight;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Görsel işleme tuvali oluşturulamadı.');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, workingWidth, workingHeight);
  }

  const dataUrl = targetCanvas.toDataURL('image/jpeg', 0.95);
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `img-${Date.now()}`,
    fileName,
    dataUrl,
    originalWidth,
    originalHeight,
    workingWidth,
    workingHeight,
    origin,
    createdAt: Date.now(),
  };
}

function convertImageElementToSourceData(
  img: HTMLImageElement,
  fileName: string,
  origin: 'camera' | 'gallery',
): SourceImageData {
  const originalWidth = img.naturalWidth || img.width;
  const originalHeight = img.naturalHeight || img.height;

  if (!originalWidth || !originalHeight) {
    throw new Error('Görsel boyutları okunamadı.');
  }

  const { width: workingWidth, height: workingHeight } = fitWithinDimension(
    originalWidth,
    originalHeight,
    MAX_WORKING_DIMENSION,
  );

  const canvas = document.createElement('canvas');
  canvas.width = workingWidth;
  canvas.height = workingHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Görsel işleme tuvali oluşturulamadı.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, workingWidth, workingHeight);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);

  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `img-${Date.now()}`,
    fileName,
    dataUrl,
    originalWidth,
    originalHeight,
    workingWidth,
    workingHeight,
    origin,
    createdAt: Date.now(),
  };
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Fotoğraf yüklenemedi veya bozuk olabilir.'));
    img.src = src;
  });
}

export function fitWithinDimension(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height };
  }
  const scale = maxDimension / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
