import { EditorTransform, FaceDetectionResult, PhotoProfile } from '../../types/photo';

export interface ProjectedFaceMetrics {
  /** Çerçeve içinde başın anatomik üst noktası (0-1 normalize) */
  headTopY: number;
  /** Çerçeve içinde saç/kel tepe dahil en üst sınır (0-1 normalize) */
  hairTopY: number;
  /** Çerçeve içinde çene noktası (0-1 normalize) */
  chinY: number;
  /** Çerçeve içinde baş yüksekliği oranı */
  headHeightRatio: number;
  /** Çerçeve içinde göz hizası (üst kenardan 0-1) */
  eyeLineY: number;
  /** Çerçeve içinde yüz yatay merkezi (0-1) */
  centerX: number;
  /** Başın efektif eğim açısı */
  effectiveRollDegrees: number;
}

export function projectPointToOutput(
  nx: number,
  ny: number,
  srcW: number,
  srcH: number,
  outW: number,
  outH: number,
  transform: EditorTransform,
): { x: number; y: number } {
  const baseScale = Math.max(outW / srcW, outH / srcH);
  const drawW = srcW * baseScale * transform.zoom;
  const drawH = srcH * baseScale * transform.zoom;

  const px = (nx - 0.5) * drawW;
  const py = (ny - 0.5) * drawH;

  const rad = (transform.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rx = px * cos - py * sin;
  const ry = px * sin + py * cos;

  return {
    x: 0.5 + transform.offsetX + rx / outW,
    y: 0.5 + transform.offsetY + ry / outH,
  };
}

/**
 * Çıktı (önizleme tuvali) üzerindeki normalize bir koordinatı (0..1, 0..1)
 * kaynak görsel üzerindeki normalize koordinata (0..1, 0..1) geri dönüştürür.
 * Saç/kenar rötüş fırçasının yakınlaştırma/kaydırma/döndürme altında tam nokta boyaması için kullanılır.
 */
export function outputPointToSource(
  ox: number,
  oy: number,
  srcW: number,
  srcH: number,
  outW: number,
  outH: number,
  transform: EditorTransform,
): { x: number; y: number } {
  const baseScale = Math.max(outW / srcW, outH / srcH);
  const drawW = srcW * baseScale * transform.zoom;
  const drawH = srcH * baseScale * transform.zoom;

  const rx = (ox - 0.5 - transform.offsetX) * outW;
  const ry = (oy - 0.5 - transform.offsetY) * outH;

  const rad = (-transform.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const px = rx * cos - ry * sin;
  const py = rx * sin + ry * cos;

  return {
    x: 0.5 + px / drawW,
    y: 0.5 + py / drawH,
  };
}

export function computeProjectedFaceMetrics(
  face: FaceDetectionResult,
  srcW: number,
  srcH: number,
  outW: number,
  outH: number,
  transform: EditorTransform,
): ProjectedFaceMetrics {
  const topPt = projectPointToOutput(
    face.centerX,
    face.headTopY,
    srcW,
    srcH,
    outW,
    outH,
    transform,
  );
  const hairTopPt = projectPointToOutput(
    face.centerX,
    face.hairTopY ?? face.headTopY,
    srcW,
    srcH,
    outW,
    outH,
    transform,
  );
  const chinPt = projectPointToOutput(
    face.centerX,
    face.chinY,
    srcW,
    srcH,
    outW,
    outH,
    transform,
  );
  const eyePt = projectPointToOutput(
    face.centerX,
    face.eyeLineY,
    srcW,
    srcH,
    outW,
    outH,
    transform,
  );

  return {
    headTopY: topPt.y,
    hairTopY: hairTopPt.y,
    chinY: chinPt.y,
    headHeightRatio: Math.abs(chinPt.y - topPt.y),
    eyeLineY: eyePt.y,
    centerX: eyePt.x,
    effectiveRollDegrees: face.rollDegrees + transform.rotation,
  };
}

/**
 * Yüz algılama ve segmentasyon hibrit sonucuna göre otomatik biyometrik kadraj hesaplar.
 * Kel kişilerde kafa tepesini, kabarık/kıvırcık saçlılarda ise üst bukle payını korur.
 */
export function computeAutoFrameTransform(
  face: FaceDetectionResult,
  srcW: number,
  srcH: number,
  profile: PhotoProfile,
): EditorTransform {
  if (!face.detected || srcW <= 0 || srcH <= 0) {
    return {
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
    };
  }

  const outW = profile.targetWidthPx;
  const outH = profile.targetHeightPx;
  const baseScale = Math.max(outW / srcW, outH / srcH);

  // Küçük baş eğimlerini otomatik dengele (0.8 - 10 derece arası)
  const autoRotation =
    Math.abs(face.rollDegrees) >= 0.8 && Math.abs(face.rollDegrees) <= 10
      ? Number((-face.rollDegrees).toFixed(1))
      : 0;

  const targetHeadRatio = profile.headRatioRange.ideal;
  let zoom =
    (targetHeadRatio * outH) /
    (Math.max(0.08, face.headHeightRatio) * srcH * baseScale);
  zoom = Math.min(2.8, Math.max(0.72, zoom));

  // Saç/kafa tepe yüksekliği çok kabarıksa tepe ve çenenin sığması için zoom'u hafifçe azalt
  const totalHairSpan = Math.max(
    face.headHeightRatio,
    face.chinY - (face.hairTopY ?? face.headTopY),
  );
  const maxAllowedSpanRatio = 0.82;
  const projectedSpanAtZoom = (totalHairSpan * srcH * baseScale * zoom) / outH;
  if (projectedSpanAtZoom > maxAllowedSpanRatio) {
    zoom = Math.max(0.72, zoom * (maxAllowedSpanRatio / projectedSpanAtZoom));
  }
  zoom = Number(zoom.toFixed(3));

  const preliminary: EditorTransform = {
    zoom,
    offsetX: 0,
    offsetY: 0,
    rotation: autoRotation,
  };

  const projectedEye = projectPointToOutput(
    face.centerX,
    face.eyeLineY,
    srcW,
    srcH,
    outW,
    outH,
    preliminary,
  );

  const offsetX = Number((0.5 - projectedEye.x).toFixed(4));
  let offsetY = Number((profile.eyeTopRatioRange.ideal - projectedEye.y).toFixed(4));

  // Saçın en üst noktası veya kel kafa tepesi yukarı taşıyorsa güvenli üst pay bırak (en az %5.5)
  const withOffset: EditorTransform = {
    zoom,
    offsetX,
    offsetY,
    rotation: autoRotation,
  };
  const metrics = computeProjectedFaceMetrics(face, srcW, srcH, outW, outH, withOffset);
  const topBoundary = Math.min(metrics.headTopY, metrics.hairTopY);
  if (topBoundary < 0.055) {
    offsetY = Number((offsetY + (0.065 - topBoundary)).toFixed(4));
  }

  return {
    zoom,
    offsetX,
    offsetY,
    rotation: autoRotation,
  };
}
