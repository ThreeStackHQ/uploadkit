interface MagicSignature {
  mime: string;
  bytes: number[];
  offset?: number;
}

const SIGNATURES: MagicSignature[] = [
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46], offset: 0 },
  { mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
  { mime: 'video/mp4', bytes: [0x66, 0x74, 0x79, 0x70], offset: 4 },
];

const SVG_MARKERS = ['<svg', '<?xml'];

export function detectMimeType(buffer: Buffer | Uint8Array): string | null {
  for (const sig of SIGNATURES) {
    const offset = sig.offset ?? 0;
    if (buffer.length < offset + sig.bytes.length) continue;

    let match = true;
    for (let i = 0; i < sig.bytes.length; i++) {
      if (buffer[offset + i] !== sig.bytes[i]) {
        match = false;
        break;
      }
    }

    if (match) {
      if (sig.mime === 'image/webp') {
        if (buffer.length >= 12) {
          const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
          if (buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
        }
        continue;
      }
      return sig.mime;
    }
  }

  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const textStart = buf.toString('utf-8', 0, Math.min(buf.length, 256)).trim();
  for (const marker of SVG_MARKERS) {
    if (textStart.startsWith(marker)) {
      return 'image/svg+xml';
    }
  }

  return null;
}

const MIME_EXT_MAP: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/gif': ['gif'],
  'image/webp': ['webp'],
  'image/svg+xml': ['svg'],
  'application/pdf': ['pdf'],
  'video/mp4': ['mp4'],
};

export function validateMimeVsExtension(
  detectedMime: string,
  filename: string
): boolean {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (!ext) return true;

  const allowedExts = MIME_EXT_MAP[detectedMime];
  if (!allowedExts) return true;

  return allowedExts.includes(ext);
}
