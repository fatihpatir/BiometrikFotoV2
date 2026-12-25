import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { FaceDetectionResult, SegmentationResult } from '../../types/photo';
import {
  LOCAL_FACE_MODEL_PATH,
  LOCAL_WASM_BASE,
} from '../../services/modelCacheService';

let faceLandmarkerPromise: Promise<FaceLandmarker> | null = null;

async function createFaceLandmarker(): Promise<FaceLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_BASE);

  try {
    return await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_FACE_MODEL_PATH,
        delegate: 'GPU',
      },
      runningMode: 'IMAGE',
      numFaces: 2,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    });
  } catch {
    // Bazı mobil tarayıcılarda GPU delegesi başarısız olabilir; CPU'ya düş
    return await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_FACE_MODEL_PATH,
        delegate: 'CPU',
      },
      runningMode: 'IMAGE',
      numFaces: 2,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    });
  }
}

export async function getFaceLandmarker(): Promise<FaceLandmarker> {
  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = createFaceLandmarker().catch((err) => {
      faceLandmarkerPromise = null;
      throw err;
    });
  }
  return faceLandmarkerPromise;
}

function averagePoints(
  landmarks: Array<{ x: number; y: number }>,
  indices: number[],
): { x: number; y: number } {
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (const idx of indices) {
    const pt = landmarks[idx];
    if (pt) {
      sx += pt.x;
      sy += pt.y;
      count += 1;
    }
  }
  if (count === 0) return { x: 0.5, y: 0.5 };
  return { x: sx / count, y: sy / count };
}

export function createFallbackFaceDetection(errorMessage?: string): FaceDetectionResult {
  return {
    detected: false,
    faceCount: 0,
    centerX: 0.5,
    centerY: 0.45,
    eyeLineY: 0.4,
    leftEye: null,
    rightEye: null,
    headTopY: 0.15,
    hairTopY: 0.15,
    chinY: 0.72,
    foreheadY: 0.25,
    headHeightRatio: 0.57,
    rollDegrees: 0,
    hasShoulderRoom: true,
    topSource: 'landmark',
    source: 'fallback',
    errorMessage,
  };
}

/**
 * Verilen görsel üzerinde yerel MediaPipe FaceLandmarker ile yüz ve göz noktalarını tespit eder.
 * Başarısız olursa çökmek yerine manuel kadrajlama moduna geçer.
 */
export async function detectFaceInImage(
  image: HTMLImageElement | HTMLCanvasElement,
): Promise<FaceDetectionResult> {
  try {
    const landmarker = await getFaceLandmarker();
    const result = landmarker.detect(image);
    const faces = result.faceLandmarks ?? [];

    if (faces.length === 0) {
      return createFallbackFaceDetection(
        'Fotoğrafta yüz otomatik algılanamadı. Manuel konumlandırma ile kadrajlayabilirsiniz.',
      );
    }

    const landmarks = faces[0];
    const width =
      image instanceof HTMLImageElement ? image.naturalWidth || image.width : image.width;
    const height =
      image instanceof HTMLImageElement ? image.naturalHeight || image.height : image.height;

    // Sol ve sağ göz çevresi işaret noktaları (MediaPipe 468 nokta indeksi)
    const leftEye = averagePoints(landmarks, [33, 133, 159, 145]);
    const rightEye = averagePoints(landmarks, [362, 263, 386, 374]);

    const forehead = landmarks[10] ?? { x: 0.5, y: 0.2 };
    const chin = landmarks[152] ?? { x: 0.5, y: 0.75 };
    const noseTip = landmarks[1] ?? { x: 0.5, y: 0.5 };
    const leftCheek = landmarks[234] ?? { x: 0.35, y: 0.5 };
    const rightCheek = landmarks[454] ?? { x: 0.65, y: 0.5 };

    const eyeLineY = (leftEye.y + rightEye.y) / 2;
    const centerX = (leftCheek.x + rightCheek.x + noseTip.x) / 3;
    const chinY = Math.min(1, Math.max(0, chin.y));
    const foreheadY = Math.min(1, Math.max(0, forehead.y));

    // Alın çizgisinden saç/tepe bölgesine antropolojik başlangıç tahmini
    const faceSpan = Math.max(0.05, chinY - foreheadY);
    const headTopY = Math.max(0, chinY - faceSpan * 1.24);
    const headHeightRatio = Math.max(0.08, chinY - headTopY);
    const centerY = (headTopY + chinY) / 2;

    // Piksel en-boy oranını hesaba katarak gerçek baş eğim açısı
    const dx = (rightEye.x - leftEye.x) * width;
    const dy = (rightEye.y - leftEye.y) * height;
    const rollDegrees = Number(((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(2));

    const hasShoulderRoom = chinY < 0.89;

    return {
      detected: true,
      faceCount: faces.length,
      centerX,
      centerY,
      eyeLineY,
      leftEye,
      rightEye,
      headTopY,
      hairTopY: headTopY,
      chinY,
      foreheadY,
      headHeightRatio,
      rollDegrees,
      hasShoulderRoom,
      topSource: 'landmark',
      source: 'mediapipe',
    };
  } catch (err) {
    return createFallbackFaceDetection(
      err instanceof Error
        ? `Yüz algılama başlatılamadı (${err.message}). Manuel kadrajlama kullanılıyor.`
        : 'Yüz algılama başlatılamadı. Manuel kadrajlama kullanılıyor.',
    );
  }
}

/**
 * Kel/seyrek saçlı kişilerde kafa tepesinin, kabarık/kıvırcık saçlı kişilerde ise
 * saç üst sınırının doğru hesaplanması için segmentasyon maskesini yüz noktalarıyla birleştirir.
 */
export function refineFaceWithSegmentation(
  face: FaceDetectionResult,
  segmentation: SegmentationResult | null,
): FaceDetectionResult {
  if (
    !face.detected ||
    !segmentation ||
    segmentation.source !== 'mediapipe' ||
    segmentation.width < 8 ||
    segmentation.height < 8
  ) {
    return face;
  }

  const mw = segmentation.width;
  const mh = segmentation.height;
  const mask = segmentation.mask;

  const eyeWidth =
    face.leftEye && face.rightEye
      ? Math.abs(face.rightEye.x - face.leftEye.x)
      : 0.16;
  const bandHalf = Math.max(0.06, Math.min(0.24, eyeWidth * 1.1));

  const xStart = Math.max(0, Math.floor((face.centerX - bandHalf) * mw));
  const xEnd = Math.min(mw - 1, Math.ceil((face.centerX + bandHalf) * mw));
  const eyeRow = Math.min(mh - 1, Math.max(1, Math.floor(face.eyeLineY * mh)));

  // Üstten göz hizasına kadar inerek kişinin gerçek tepe satırını bul (gürültüyü önlemek için en az %15 piksel doluluğu ara)
  const minHits = Math.max(2, Math.floor((xEnd - xStart + 1) * 0.15));
  let detectedTopRow = -1;

  for (let y = 0; y < eyeRow; y += 1) {
    let hits = 0;
    const rowOffset = y * mw;
    for (let x = xStart; x <= xEnd; x += 1) {
      if (mask[rowOffset + x] >= 0.48) {
        hits += 1;
      }
    }
    if (hits >= minHits) {
      // Art arda 2 satır daha kişi varsa gerçek tepe sınırıdır
      let nextHits = 0;
      if (y + 1 < eyeRow) {
        const nextOffset = (y + 1) * mw;
        for (let x = xStart; x <= xEnd; x += 1) {
          if (mask[nextOffset + x] >= 0.45) nextHits += 1;
        }
      }
      if (nextHits >= minHits || y === eyeRow - 1) {
        detectedTopRow = y;
        break;
      }
    }
  }

  if (detectedTopRow < 0) {
    return face;
  }

  const maskTopY = Math.max(0, detectedTopRow / mh);
  const foreheadY = face.foreheadY ?? Math.max(0, face.eyeLineY - 0.12);
  const faceSpan = Math.max(0.05, face.chinY - foreheadY);

  // Anatomik kafatası tepe aralığı: kel kişilerde maskTopY genellikle çeneden ~1.10-1.25x faceSpan yukarıdadır
  // Kabarık kıvırcık saçlarda maskTopY daha yüksek olabilir; hairTopY tüm saçı korur, headTopY yüz ölçeğini dengeler
  const minSkullTop = Math.max(0, face.chinY - faceSpan * 1.38);
  const maxSkullTop = Math.max(0, face.chinY - faceSpan * 1.06);
  const clampedHeadTopY = Math.min(maxSkullTop, Math.max(minSkullTop, maskTopY));

  const hairTopY = Math.min(clampedHeadTopY, maskTopY);
  const headHeightRatio = Math.max(0.08, face.chinY - clampedHeadTopY);

  return {
    ...face,
    headTopY: clampedHeadTopY,
    hairTopY,
    headHeightRatio,
    centerY: (clampedHeadTopY + face.chinY) / 2,
    topSource: 'mask-hybrid',
  };
}
