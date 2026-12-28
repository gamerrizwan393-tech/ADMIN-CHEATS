import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './config';

const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB raw input limit
const MAX_DATA_URL_LEN = 320_000; // Fits safely under firestore.rules (350,000) & 1 MB doc cap
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif|bmp|ico|heic|heif|jfif)$/i;
const STORAGE_TIMEOUT_MS = 8_000;

export type UploadFolder = 'products' | 'banners' | 'tutorials' | 'logos';

export interface UploadResult {
  url: string;
  source: 'storage' | 'embedded';
}

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) {
    return file.type !== 'image/svg+xml';
  }
  // Some mobile file managers omit MIME type; fall back to extension check
  return IMAGE_EXT_RE.test(file.name);
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('This image format cannot be processed on this browser. Try PNG or JPG.'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function compressImageToDataUrl(file: File, maxDim: number): Promise<string> {
  // Preserve small animated GIFs or PNGs intact if they already fit comfortably
  if ((file.type === 'image/gif' || file.size <= 140_000) && file.size <= 220_000) {
    const raw = await readAsDataUrl(file);
    if (raw.length <= MAX_DATA_URL_LEN) return raw;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const hasTransparencyRisk = file.type === 'image/png' || file.type === 'image/webp';
    const mimeCandidates = hasTransparencyRisk
      ? ['image/webp', 'image/jpeg']
      : ['image/webp', 'image/jpeg'];

    const dimensionSteps = [maxDim, Math.round(maxDim * 0.8), Math.round(maxDim * 0.6), 360];
    const qualitySteps = [0.82, 0.7, 0.58, 0.45];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processor unavailable.');

    for (const dim of dimensionSteps) {
      const scale = Math.min(1, dim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (const mime of mimeCandidates) {
        for (const quality of qualitySteps) {
          const dataUrl = canvas.toDataURL(mime, quality);
          if (dataUrl.startsWith(`data:${mime}`) && dataUrl.length <= MAX_DATA_URL_LEN) {
            return dataUrl;
          }
        }
      }
    }

    // Final guaranteed compact JPEG fallback
    const fallbackScale = Math.min(1, 300 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * fallbackScale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * fallbackScale));
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const finalUrl = canvas.toDataURL('image/jpeg', 0.45);
    if (finalUrl.length > MAX_DATA_URL_LEN) {
      throw new Error('Image is still too large. Please pick a smaller image.');
    }
    return finalUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function prepareUploadBlob(file: File, maxDim: number): Promise<{ blob: Blob; ext: string; contentType: string }> {
  if (file.type === 'image/gif') {
    return { blob: file, ext: 'gif', contentType: 'image/gif' };
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const targetDim = Math.max(maxDim, 960);
    const scale = Math.min(1, targetDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    if (scale === 1 && file.size <= 450_000) {
      const extMatch = file.name.match(IMAGE_EXT_RE);
      const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'png';
      return { blob: file, ext, contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}` };
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const webp = await canvasToBlob(canvas, 'image/webp', 0.85);
    if (webp && webp.type === 'image/webp') {
      return { blob: webp, ext: 'webp', contentType: 'image/webp' };
    }
    const jpg = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    if (jpg) {
      return { blob: jpg, ext: 'jpg', contentType: 'image/jpeg' };
    }
    return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };
  } catch {
    return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Upload timed out')), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Uploads an image picked from mobile gallery/files/camera.
 * Tries Firebase Storage first, then automatically falls back to a compact
 * compressed data URL if Storage rules/bucket are not configured.
 */
export async function uploadImageAsset(
  file: File,
  folder: UploadFolder,
  maxDim = 640
): Promise<UploadResult> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Please select a valid image file (PNG, JPG, WEBP, GIF, etc.).');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image is larger than 15 MB. Please choose a smaller photo.');
  }

  // Try Firebase Storage first
  try {
    const prepared = await prepareUploadBlob(file, maxDim);
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${prepared.ext}`;
    const storageRef = ref(storage, `${folder}/${filename}`);
    await withTimeout(
      uploadBytes(storageRef, prepared.blob, { contentType: prepared.contentType }),
      STORAGE_TIMEOUT_MS
    );
    const url = await withTimeout(getDownloadURL(storageRef), STORAGE_TIMEOUT_MS);
    return { url, source: 'storage' };
  } catch {
    // Seamless fallback: compress directly into a compact data URL stored in Firestore
    const embeddedUrl = await compressImageToDataUrl(file, maxDim);
    return { url: embeddedUrl, source: 'embedded' };
  }
}
