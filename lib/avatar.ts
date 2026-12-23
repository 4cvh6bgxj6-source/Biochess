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

export const AVATAR_TARGET_SIZE = 256;

export interface AvatarCompressionStep {
  size: number;
  quality: number;
}

/**
 * Progressive compression cascade:
 * Always attempts 256×256 first at high quality, then lowers quality,
 * and only reduces dimensions if needed to fit within 85,000 data-URL chars.
 */
export const AVATAR_COMPRESSION_STEPS: readonly AvatarCompressionStep[] = [
  { size: 256, quality: 0.86 },
  { size: 256, quality: 0.78 },
  { size: 256, quality: 0.70 },
  { size: 256, quality: 0.62 },
  { size: 256, quality: 0.54 },
  { size: 224, quality: 0.74 },
  { size: 224, quality: 0.62 },
  { size: 192, quality: 0.74 },
  { size: 192, quality: 0.60 },
  { size: 160, quality: 0.74 },
  { size: 160, quality: 0.58 },
  { size: 128, quality: 0.68 },
  { size: 128, quality: 0.52 },
  { size: 96, quality: 0.62 },
  { size: 96, quality: 0.48 },
];

export interface PreparedAvatarAssets {
  dataUrl: string;
  width: number;
  height: number;
  mimeType: 'image/webp' | 'image/jpeg';
  dataUrlLength: number;
}

export function selectCompressedAvatarDataUrl(
  encoder: (step: AvatarCompressionStep) => string | null | undefined,
  maxLen = MAX_AVATAR_FALLBACK_DATA_URL_LEN
): PreparedAvatarAssets | null {
  for (const step of AVATAR_COMPRESSION_STEPS) {
    const candidate = encoder(step);
    if (!candidate || typeof candidate !== 'string') continue;
    if (candidate.length <= maxLen && SAFE_DATA_IMAGE_RE.test(candidate)) {
      const mimeType: 'image/webp' | 'image/jpeg' = candidate.startsWith('data:image/webp;base64,')
        ? 'image/webp'
        : 'image/jpeg';
      return {
        dataUrl: candidate,
        width: step.size,
        height: step.size,
        mimeType,
        dataUrlLength: candidate.length,
      };
    }
  }
  return null;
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#1C1B19';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas;
}

export async function prepareAvatarImageFile(
  file: File
): Promise<
  | { ok: true; assets: PreparedAvatarAssets }
  | { ok: false; reason: 'format' | 'size' | 'decode' | 'too_large' }
> {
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
    const canvasCache = new Map<number, HTMLCanvasElement>();
    const getCanvas = (size: number) => {
      let c = canvasCache.get(size);
      if (!c) {
        c = renderCenterSquare(img, size);
        canvasCache.set(size, c);
      }
      return c;
    };

    const compressed = selectCompressedAvatarDataUrl((step) => {
      const c = getCanvas(step.size);
      let dataUrl = c.toDataURL('image/webp', step.quality);
      if (!dataUrl.startsWith('data:image/webp;base64,')) {
        dataUrl = c.toDataURL('image/jpeg', step.quality);
      }
      return dataUrl;
    });

    if (!compressed) {
      return { ok: false, reason: 'too_large' };
    }

    return { ok: true, assets: compressed };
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
