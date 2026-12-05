const DB_NAME = 'compass_ai_media';
const STORE_NAME = 'images';
const CHAT_ARTIFACTS_STORE = 'chat_artifacts';
const DB_VERSION = 2;

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(CHAT_ARTIFACTS_STORE)) {
        db.createObjectStore(CHAT_ARTIFACTS_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalImageBlob(id: string, dataUrl: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // IndexedDB unavailable (private mode); thumbnail in Firestore remains available
  }
}

export async function getLocalImageBlob(id: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteLocalImageBlob(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors
  }
}

export async function saveChatArtifacts(chatId: string, msgKey: string, artifacts: unknown): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CHAT_ARTIFACTS_STORE, 'readwrite');
      const store = tx.objectStore(CHAT_ARTIFACTS_STORE);
      const getReq = store.get(chatId);
      getReq.onsuccess = () => {
        const existing = (getReq.result && typeof getReq.result === 'object' ? getReq.result : {}) as Record<string, unknown>;
        existing[msgKey] = artifacts;
        store.put(existing, chatId);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IndexedDB unavailability
  }
}

export async function getChatArtifacts(chatId: string): Promise<Record<string, unknown>> {
  try {
    const db = await openMediaDb();
    return await new Promise<Record<string, unknown>>((resolve) => {
      const tx = db.transaction(CHAT_ARTIFACTS_STORE, 'readonly');
      const req = tx.objectStore(CHAT_ARTIFACTS_STORE).get(chatId);
      req.onsuccess = () => resolve(req.result && typeof req.result === 'object' ? (req.result as Record<string, unknown>) : {});
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

export async function createCompactThumbnail(dataUrl: string, maxDim = 480): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, 140000));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      let compressed = canvas.toDataURL('image/jpeg', 0.72);
      if (compressed.length > 130000) {
        compressed = canvas.toDataURL('image/jpeg', 0.5);
      }
      resolve(compressed);
    };
    img.onerror = () => resolve(dataUrl.slice(0, 140000));
    img.src = dataUrl;
  });
}
