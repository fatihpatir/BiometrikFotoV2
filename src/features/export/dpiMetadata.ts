/**
 * JPEG ve PNG dosyalarına yalnızca header/chunk seviyesinde DPI (örn. 300 DPI)
 * metadata yazar. Bu işlem piksel çözünürlüğünü değiştirmez; baskı yazılımlarına
 * fiziksel baskı yoğunluğunu bildirir.
 */

let crcTable: Uint32Array | null = null;

function getCrcTable(): Uint32Array {
  if (crcTable) return crcTable;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  crcTable = table;
  return table;
}

export function crc32(bytes: Uint8Array): number {
  const table = getCrcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

/**
 * JPEG ikili verisine APP0 JFIF DPI metadata (birim = inç başına piksel) ekler/günceller.
 */
export function setJpegDpi(jpegBytes: Uint8Array, dpi: number): Uint8Array {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBytes;
  }

  const clampedDpi = Math.max(72, Math.min(1200, Math.round(dpi)));
  const hi = (clampedDpi >> 8) & 0xff;
  const lo = clampedDpi & 0xff;

  // Mevcut JFIF APP0 segmenti var mı kontrol et
  if (
    jpegBytes.length >= 20 &&
    jpegBytes[2] === 0xff &&
    jpegBytes[3] === 0xe0 &&
    jpegBytes[6] === 0x4a && // 'J'
    jpegBytes[7] === 0x46 && // 'F'
    jpegBytes[8] === 0x49 && // 'I'
    jpegBytes[9] === 0x46 && // 'F'
    jpegBytes[10] === 0x00
  ) {
    const out = new Uint8Array(jpegBytes);
    out[13] = 1; // 1 = dots per inch
    out[14] = hi;
    out[15] = lo;
    out[16] = hi;
    out[17] = lo;
    return out;
  }

  // Yoksa SOI (FF D8) hemen sonrasına 18 baytlık APP0 JFIF segmenti ekle
  const app0 = new Uint8Array([
    0xff,
    0xe0,
    0x00,
    0x10, // Uzunluk = 16
    0x4a,
    0x46,
    0x49,
    0x46,
    0x00, // "JFIF\0"
    0x01,
    0x01, // Sürüm 1.1
    0x01, // Birim: DPI
    hi,
    lo, // Xdensity
    hi,
    lo, // Ydensity
    0x00,
    0x00, // Thumbnail yok
  ]);

  const out = new Uint8Array(jpegBytes.length + app0.length);
  out.set(jpegBytes.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(jpegBytes.subarray(2), 2 + app0.length);
  return out;
}

/**
 * PNG ikili verisine pHYs chunk (metre başına piksel) ekler veya günceller.
 */
export function setPngDpi(pngBytes: Uint8Array, dpi: number): Uint8Array {
  const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngBytes.length < 33) return pngBytes;
  for (let i = 0; i < PNG_SIG.length; i += 1) {
    if (pngBytes[i] !== PNG_SIG[i]) return pngBytes;
  }

  const ppm = Math.round(Math.max(72, Math.min(1200, dpi)) / 0.0254);

  // pHYs chunk: length(4) + type(4) + data(9) + crc(4) = 21 bayt
  const physChunk = new Uint8Array(21);
  writeUint32BE(physChunk, 0, 9);
  physChunk[4] = 0x70; // 'p'
  physChunk[5] = 0x48; // 'H'
  physChunk[6] = 0x59; // 'Y'
  physChunk[7] = 0x73; // 's'
  writeUint32BE(physChunk, 8, ppm);
  writeUint32BE(physChunk, 12, ppm);
  physChunk[16] = 1; // 1 = meter
  const chunkCrc = crc32(physChunk.subarray(4, 17));
  writeUint32BE(physChunk, 17, chunkCrc);

  // Var olan pHYs chunk'ı varsa değiştir, yoksa IHDR sonrasına (offset 33) ekle
  let offset = 8;
  let ihdrEnd = 33;
  while (offset + 12 <= pngBytes.length) {
    const length = readUint32BE(pngBytes, offset);
    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7],
    );
    const chunkTotal = 12 + length;
    if (offset + chunkTotal > pngBytes.length) break;

    if (type === 'IHDR') {
      ihdrEnd = offset + chunkTotal;
    } else if (type === 'pHYs') {
      const out = new Uint8Array(pngBytes.length - chunkTotal + physChunk.length);
      out.set(pngBytes.subarray(0, offset), 0);
      out.set(physChunk, offset);
      out.set(pngBytes.subarray(offset + chunkTotal), offset + physChunk.length);
      return out;
    } else if (type === 'IDAT' || type === 'IEND') {
      break;
    }

    offset += chunkTotal;
  }

  const out = new Uint8Array(pngBytes.length + physChunk.length);
  out.set(pngBytes.subarray(0, ihdrEnd), 0);
  out.set(physChunk, ihdrEnd);
  out.set(pngBytes.subarray(ihdrEnd), ihdrEnd + physChunk.length);
  return out;
}

export async function applyDpiMetadataToBlob(
  blob: Blob,
  format: 'image/jpeg' | 'image/png',
  dpi: number,
): Promise<Blob> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const updated =
    format === 'image/jpeg' ? setJpegDpi(bytes, dpi) : setPngDpi(bytes, dpi);
  const copy = new Uint8Array(updated.byteLength);
  copy.set(updated);
  return new Blob([copy.buffer], { type: format });
}
