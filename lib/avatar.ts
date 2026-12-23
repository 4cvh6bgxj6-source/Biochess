'use client';

export const ALLOWED_AVATAR_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_AVATAR_INPUT_BYTES = 5 * 1024 * 1024;
export const MAX_AVATAR_FALLBACK_DATA_URL_LEN = 85000;

const SAFE_STORAGE_URL_RE =
  /^https:\/\/(?:firebasestorage\.googleapis\.com|storage\.googleapis\.com)\/[^\s"'<>]{1,500}$/;
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeAvatarUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  return SAFE_STORAGE_URL_RE.test(url);
}

export function isSafeAvatarDataUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  return url.length <= MAX_AVATAR_FALLBACK_DATA_URL_LEN && SAFE_DATA_IMAGE_RE.test(url);
}

export function isSafeRenderableAvatarSrc(url: string | null | undefined): boolean {
  return isSafeAvatarUrl(url) || isSafeAvatarDataUrl(url);
}

export interface PreparedAvatarAssets {
  storageBlob: Blob;
  storageExt: 'webp' | 'jpg';
  storageContentType: 'image/webp' | 'image/jpeg';
  fallbackDataUrl: string;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('invalid_image'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function renderCenterSquare(img: HTMLImageElement, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('canvas_unavailable');
  }
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const side = Math.min(srcW, srcH);
  const sx = Math.max(0, Math.floor((srcW - side) / 2));
  const sy = Math.max(0, Math.floor((srcH - side) / 2));
  ctx.fillStyle = '#1C1B19';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas;
}

export async function prepareAvatarImageFile(
  file: File
): Promise<{ ok: true; assets: PreparedAvatarAssets } | { ok: false; reason: 'format' | 'size' | 'decode' }> {
  if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type)) {
    return { ok: false, reason: 'format' };
  }
  if (file.size <= 0 || file.size > MAX_AVATAR_INPUT_BYTES) {
    return { ok: false, reason: 'size' };
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(file);
  } catch {
    return { ok: false, reason: 'decode' };
  }

  try {
    // 256x256 square for Firebase Storage
    const hiCanvas = renderCenterSquare(img, 256);
    let storageBlob = await canvasToBlob(hiCanvas, 'image/webp', 0.86);
    let storageExt: 'webp' | 'jpg' = 'webp';
    let storageContentType: 'image/webp' | 'image/jpeg' = 'image/webp';
    if (!storageBlob || storageBlob.size === 0 || storageBlob.type !== 'image/webp') {
      storageBlob = await canvasToBlob(hiCanvas, 'image/jpeg', 0.86);
      storageExt = 'jpg';
      storageContentType = 'image/jpeg';
    }
    if (!storageBlob || storageBlob.size === 0) {
      return { ok: false, reason: 'decode' };
    }

    // Compact <= 85KB fallback data URL for isolated /users/{uid}/avatar/current doc
    let fallbackDataUrl = '';
    for (const [size, quality] of [
      [160, 0.78],
      [144, 0.72],
      [128, 0.65],
      [96, 0.6],
    ] as const) {
      const c = renderCenterSquare(img, size);
      let dataUrl = c.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp;base64,')) {
        dataUrl = c.toDataURL('image/jpeg', quality);
      }
      if (isSafeAvatarDataUrl(dataUrl)) {
        fallbackDataUrl = dataUrl;
        break;
      }
    }

    return {
      ok: true,
      assets: {
        storageBlob,
        storageExt,
        storageContentType,
        fallbackDataUrl,
      },
    };
  } catch {
    return { ok: false, reason: 'decode' };
  }
}

export const USERNAME_CHANGE_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export function getNextUsernameChangeMs(usernameChangedAtMs?: number): number | null {
  if (!usernameChangedAtMs || !Number.isFinite(usernameChangedAtMs) || usernameChangedAtMs <= 0) {
    return null;
  }
  const nextMs = usernameChangedAtMs + USERNAME_CHANGE_COOLDOWN_MS;
  return nextMs > Date.now() ? nextMs : null;
}

export function formatShortDate(ms: number | undefined, lang = 'it'): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '—';
  const locale = lang.startsWith('it') ? 'it-IT' : lang.startsWith('es') ? 'es-ES' : lang.startsWith('fr') ? 'fr-FR' : lang.startsWith('de') ? 'de-DE' : 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}
