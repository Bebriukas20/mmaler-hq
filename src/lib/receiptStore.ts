export interface ReceiptPhotoRecord {
  id: string;
  expenseId?: string;
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  createdAt: string;
}

const DB_NAME = "mmaler_hq_receipts_v1";
const STORE_NAME = "receipts";
const MAX_EDGE = 1000;
const JPEG_QUALITY = 0.82;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open receipt store."));
    req.onblocked = () => reject(new Error("Receipt store is blocked."));
  });
}

function runTx<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const req = op(tx.objectStore(STORE_NAME));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("Receipt store operation failed."));
        tx.oncomplete = () => db.close();
      })
  );
}

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bm = await createImageBitmap(file);
      return { source: bm, width: bm.width, height: bm.height, close: () => bm.close() };
    } catch {
      // fall back to HTMLImageElement
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode receipt image."));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

export async function compressReceiptImage(file: File): Promise<{ blob: Blob; width: number; height: number; base64: string }> {
  const decoded = await decodeImage(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(decoded.width || 1, decoded.height || 1));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(decoded.source, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not compress receipt image."))),
        "image/jpeg",
        JPEG_QUALITY
      );
    });
    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    const base64 = dataUrl.split(",")[1] ?? "";
    return { blob, width, height, base64 };
  } finally {
    decoded.close();
  }
}

export async function saveReceiptPhoto(record: ReceiptPhotoRecord): Promise<void> {
  await runTx("readwrite", (store) => store.put(record));
}

export async function getReceiptPhoto(id: string): Promise<ReceiptPhotoRecord | undefined> {
  return runTx<ReceiptPhotoRecord | undefined>("readonly", (store) => store.get(id));
}

export async function deleteReceiptPhoto(id: string): Promise<void> {
  await runTx("readwrite", (store) => store.delete(id));
}

export async function listReceiptPhotos(): Promise<ReceiptPhotoRecord[]> {
  const all = await runTx<ReceiptPhotoRecord[]>("readonly", (store) => store.getAll());
  return all.filter((r) => r && typeof r.id === "string" && r.blob instanceof Blob);
}
