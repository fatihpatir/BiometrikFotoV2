export const AI_CACHE_NAME = 'biometrikfoto-ai-assets-v1';

export const LOCAL_WASM_BASE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
export const LOCAL_FACE_MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
export const LOCAL_SEGMENTER_MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

const REQUIRED_AI_ASSETS = [
  `${LOCAL_WASM_BASE}/vision_wasm_internal.js`,
  `${LOCAL_WASM_BASE}/vision_wasm_internal.wasm`,
  LOCAL_FACE_MODEL_PATH,
  LOCAL_SEGMENTER_MODEL_PATH,
];

export interface ModelCacheStatus {
  cached: boolean;
  availableAssets: number;
  totalAssets: number;
  isOffline: boolean;
  error?: string;
}

/**
 * Gerekli MediaPipe WASM ve model dosyalarının tarayıcı CacheStorage'da
 * önbelleğe alınıp alınmadığını kontrol eder.
 */
export async function checkAiAssetsCached(): Promise<ModelCacheStatus> {
  const isOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;

  if (typeof caches === 'undefined') {
    return {
      cached: false,
      availableAssets: 0,
      totalAssets: REQUIRED_AI_ASSETS.length,
      isOffline,
    };
  }

  try {
    let found = 0;
    for (const url of REQUIRED_AI_ASSETS) {
      const match = await caches.match(url);
      if (match && match.ok) {
        found += 1;
      }
    }
    return {
      cached: found === REQUIRED_AI_ASSETS.length,
      availableAssets: found,
      totalAssets: REQUIRED_AI_ASSETS.length,
      isOffline,
    };
  } catch {
    return {
      cached: false,
      availableAssets: 0,
      totalAssets: REQUIRED_AI_ASSETS.length,
      isOffline,
    };
  }
}

/**
 * İlk yüklemede veya kullanıcı istediğinde MediaPipe WASM ve model dosyalarını
 * çevrimdışı kullanım için tarayıcı önbelleğine alır.
 */
export async function warmAiAssetsCache(): Promise<ModelCacheStatus> {
  const isOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;

  if (typeof caches === 'undefined') {
    return {
      cached: false,
      availableAssets: 0,
      totalAssets: REQUIRED_AI_ASSETS.length,
      isOffline,
      error: 'Tarayıcı önbellek API desteği bulunamadı.',
    };
  }

  try {
    const cache = await caches.open(AI_CACHE_NAME);
    let available = 0;

    for (const url of REQUIRED_AI_ASSETS) {
      const existing = await cache.match(url);
      if (existing && existing.ok) {
        available += 1;
        continue;
      }

      if (isOffline) {
        continue;
      }

      const response = await fetch(url, { mode: 'cors', cache: 'default' });
      if (response.ok) {
        await cache.put(url, response.clone());
        available += 1;
      }
    }

    return {
      cached: available === REQUIRED_AI_ASSETS.length,
      availableAssets: available,
      totalAssets: REQUIRED_AI_ASSETS.length,
      isOffline,
    };
  } catch (err) {
    return {
      cached: false,
      availableAssets: 0,
      totalAssets: REQUIRED_AI_ASSETS.length,
      isOffline,
      error: err instanceof Error ? err.message : 'Model önbelleğe alınamadı.',
    };
  }
}
