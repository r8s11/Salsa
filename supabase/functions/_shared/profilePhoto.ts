import jpeg from 'npm:jpeg-js@0.4.4';

/** Pixels only: re-encoding drops EXIF and any trailing bytes. */
export const PHOTO_LIMIT = 4 * 1024 * 1024;
export const PHOTO_MAX_SIDE = 1600;

export function cleanJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes.length > PHOTO_LIMIT || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw Error('Expected JPEG.');
  const pixels = jpeg.decode(bytes, { useTArray: true, maxResolutionInMP: 2, maxMemoryUsageInMB: 64, tolerantDecoding: false });
  if (pixels.width > PHOTO_MAX_SIDE || pixels.height > PHOTO_MAX_SIDE) throw Error('Image too large.');
  return new Uint8Array(jpeg.encode({ width: pixels.width, height: pixels.height, data: pixels.data }, 82).data);
}

/** Reads a request body up to the limit; throws when it is larger. */
export async function readPhoto(req: Request): Promise<Uint8Array> {
  if (req.headers.get('content-type') !== 'image/jpeg' || !req.body) throw Error('Choose a supported photo.');
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = []; let length = 0;
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    length += value.length;
    if (length > PHOTO_LIMIT) { await reader.cancel(); throw Error('Photo exceeds 4 MiB.'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

export async function photoHash(clean: Uint8Array): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(clean))), x => x.toString(16).padStart(2, '0')).join('');
}