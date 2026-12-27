function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Invalid image result'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = src;
  });
}

function drawResizedCanvas(
  img: HTMLImageElement,
  maxDimension: number,
  format: 'image/png' | 'image/jpeg' | 'image/webp',
): HTMLCanvasElement {
  const longestSide = Math.max(img.width, img.height);
  const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D unavailable');
  }

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  return canvas;
}

function canvasToDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  format: 'image/png' | 'image/jpeg' | 'image/webp',
  quality = 0.82,
): string {
  return drawResizedCanvas(img, maxDimension, format).toDataURL(
    format,
    quality,
  );
}

function dataUrlToBinary(dataUrl: string): {mime: string; bytes: Uint8Array} | null {
  const match = dataUrl.match(
    /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) return null;
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return {mime, bytes};
}

export async function compressImageFile(
  file: File,
  options: {maxDimension: number; format: 'image/png' | 'image/jpeg'; quality?: number},
): Promise<string> {
  const originalDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(originalDataUrl);
  const compressed = canvasToDataUrl(
    img,
    options.maxDimension,
    options.format,
    options.quality ?? 0.82,
  );

  const isSafeOriginal = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(
    originalDataUrl,
  );
  if (isSafeOriginal && originalDataUrl.length < compressed.length) {
    return originalDataUrl;
  }

  return compressed;
}

export interface CompactLogoBinary {
  mimeCode: 1 | 2 | 3; // 1=webp, 2=jpeg, 3=png
  bytes: Uint8Array;
  previewUrl: string;
}

const MIME_TO_CODE: Record<string, 1 | 2 | 3> = {
  'image/webp': 1,
  'image/jpeg': 2,
  'image/png': 3,
};

/**
 * Compresses the brand logo specifically sized for the 40x40px header slot
 * and returns raw binary bytes so shareable URLs avoid double-base64 bloat.
 */
export async function buildShareLogoBinary(
  dataUrl: string,
): Promise<CompactLogoBinary | null> {
  if (!dataUrl) return null;

  const targetMaxBytes = 850;
  try {
    const img = await loadImageElement(dataUrl);
    const presets: Array<{
      maxDimension: number;
      format: 'image/webp' | 'image/jpeg' | 'image/png';
      quality: number;
    }> = [
      {maxDimension: 48, format: 'image/webp', quality: 0.62},
      {maxDimension: 44, format: 'image/webp', quality: 0.56},
      {maxDimension: 40, format: 'image/webp', quality: 0.52},
      {maxDimension: 40, format: 'image/jpeg', quality: 0.55},
      {maxDimension: 36, format: 'image/webp', quality: 0.45},
      {maxDimension: 36, format: 'image/jpeg', quality: 0.45},
    ];

    let smallest: CompactLogoBinary | null = null;

    for (const preset of presets) {
      const candidateUrl = canvasToDataUrl(
        img,
        preset.maxDimension,
        preset.format,
        preset.quality,
      );
      const parsed = dataUrlToBinary(candidateUrl);
      if (!parsed) continue;
      const mimeCode = MIME_TO_CODE[parsed.mime];
      if (!mimeCode) continue;

      const candidate: CompactLogoBinary = {
        mimeCode,
        bytes: parsed.bytes,
        previewUrl: candidateUrl,
      };

      if (!smallest || candidate.bytes.byteLength < smallest.bytes.byteLength) {
        smallest = candidate;
      }

      if (candidate.bytes.byteLength <= targetMaxBytes) {
        return candidate;
      }
    }

    return smallest;
  } catch {
    const parsed = dataUrlToBinary(dataUrl);
    if (!parsed) return null;
    const mimeCode = MIME_TO_CODE[parsed.mime];
    if (!mimeCode) return null;
    return {
      mimeCode,
      bytes: parsed.bytes,
      previewUrl: dataUrl,
    };
  }
}
