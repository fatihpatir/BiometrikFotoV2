const DB_NAME = 'biometrikfoto-temp-db';
const DB_VERSION = 1;
const STORE_NAME = 'temp_sessions';
const SESSION_KEY = 'active_session';

export interface TempSessionRecord {
  id: string;
  fileName: string;
  dataUrl: string;
  originalWidth: number;
  originalHeight: number;
  workingWidth: number;
  workingHeight: number;
  origin: 'camera' | 'gallery';
  profileId: string;
  createdAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB bu tarayıcıda desteklenmiyor.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB açılamadı.'));
  });
}

export async function saveTempSession(record: TempSessionRecord): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record, SESSION_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Geçici veri kaydedilemedi.'));
      };
    });
  } catch {
    // IndexedDB gizli sekme veya kota kısıtlamasında sessizce geç; uygulama bellekte çalışmaya devam eder.
  }
}

export async function loadTempSession(): Promise<TempSessionRecord | null> {
  try {
    const db = await openDatabase();
    return await new Promise<TempSessionRecord | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SESSION_KEY);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as TempSessionRecord | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function clearTempData(): Promise<boolean> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Geçici veriler temizlenemedi.'));
      };
    });
    return true;
  } catch {
    return false;
  }
}
