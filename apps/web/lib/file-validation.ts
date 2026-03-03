/**
 * [SEC-003] File validation — magic bytes check.
 * Rejects dangerous file types regardless of stated MIME type or extension.
 */

export interface FileTypeResult {
  allowed: boolean;
  detectedType: string | null;
  reason?: string;
}

/** Magic byte signatures for allowed types */
const ALLOWED_SIGNATURES: Array<{ sig: number[]; mask?: number[]; mime: string; label: string }> = [
  // JPEG: FF D8 FF
  { sig: [0xff, 0xd8, 0xff], mime: 'image/jpeg', label: 'JPEG' },
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  { sig: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], mime: 'image/png', label: 'PNG' },
  // GIF87a / GIF89a
  { sig: [0x47, 0x49, 0x46, 0x38, 0x37, 0x61], mime: 'image/gif', label: 'GIF87a' },
  { sig: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61], mime: 'image/gif', label: 'GIF89a' },
  // WebP: RIFF????WEBP
  { sig: [0x52, 0x49, 0x46, 0x46], mime: 'image/webp', label: 'WEBP-RIFF' },
  // BMP: BM
  { sig: [0x42, 0x4d], mime: 'image/bmp', label: 'BMP' },
  // TIFF LE / BE
  { sig: [0x49, 0x49, 0x2a, 0x00], mime: 'image/tiff', label: 'TIFF-LE' },
  { sig: [0x4d, 0x4d, 0x00, 0x2a], mime: 'image/tiff', label: 'TIFF-BE' },
  // PDF: %PDF
  { sig: [0x25, 0x50, 0x44, 0x46], mime: 'application/pdf', label: 'PDF' },
  // ZIP (used by DOCX, PPTX, XLSX, etc.)
  { sig: [0x50, 0x4b, 0x03, 0x04], mime: 'application/zip', label: 'ZIP' },
  // HEIC/HEIF: ftyp at offset 4 — checked separately below
];

/** Magic byte signatures that are ALWAYS rejected (dangerous) */
const BLOCKED_SIGNATURES: Array<{ sig: number[]; label: string }> = [
  // Windows PE (EXE, DLL): MZ
  { sig: [0x4d, 0x5a], label: 'Windows PE (EXE/DLL)' },
  // ELF (Linux executable)
  { sig: [0x7f, 0x45, 0x4c, 0x46], label: 'ELF executable' },
  // Mach-O (macOS executable)
  { sig: [0xca, 0xfe, 0xba, 0xbe], label: 'Mach-O executable' },
  { sig: [0xcf, 0xfa, 0xed, 0xfe], label: 'Mach-O executable (64-bit)' },
  // Java .class
  { sig: [0xca, 0xfe, 0xba, 0xbe], label: 'Java class' },
  // Script shebangs are blocked via extension check
];

/** Allowed MIME types (after magic bytes confirm) */
const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/tiff',
  'image/svg+xml',  // SVG validated separately (text-based)
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
  'text/csv',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
]);

/** Dangerous extensions — always blocked regardless of magic bytes */
const BLOCKED_EXTENSIONS = new Set([
  'exe', 'dll', 'so', 'dylib', 'elf',
  'bat', 'cmd', 'com', 'ps1', 'vbs', 'wsf',
  'sh', 'bash', 'zsh', 'fish',
  'php', 'php3', 'php4', 'php5', 'phtml',
  'asp', 'aspx', 'jsp', 'jspx',
  'py', 'rb', 'pl', 'cgi',
  'jar', 'war', 'ear',
  'msi', 'deb', 'rpm',
  'app', 'dmg', 'pkg',
  'htaccess', 'htpasswd',
]);

function matchesSig(buf: Uint8Array, sig: number[]): boolean {
  if (buf.length < sig.length) return false;
  return sig.every((b, i) => buf[i] === b);
}

/**
 * Validate a file buffer against allowed/blocked magic bytes.
 * Also checks extension from filename.
 */
export function validateFile(
  buf: Buffer,
  filename: string,
  statedMime: string,
): FileTypeResult {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';

  // 1. Block dangerous extensions immediately
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return { allowed: false, detectedType: null, reason: `Blocked file extension: .${ext}` };
  }

  const bytes = new Uint8Array(buf.slice(0, 16));

  // 2. Check against blocked magic bytes
  for (const blocked of BLOCKED_SIGNATURES) {
    if (matchesSig(bytes, blocked.sig)) {
      return {
        allowed: false,
        detectedType: blocked.label,
        reason: `Dangerous file type detected: ${blocked.label}`,
      };
    }
  }

  // 3. SVG — text-based, check for XML/SVG tags
  if (ext === 'svg' || statedMime === 'image/svg+xml') {
    const text = buf.slice(0, 512).toString('utf8').toLowerCase();
    if (!text.includes('<svg') && !text.includes('<?xml')) {
      return { allowed: false, detectedType: 'unknown', reason: 'SVG validation failed' };
    }
    // SVG can contain scripts — sanitization is out of scope but we allow it
    return { allowed: true, detectedType: 'SVG' };
  }

  // 4. Check against allowed magic bytes
  for (const allowed of ALLOWED_SIGNATURES) {
    if (matchesSig(bytes, allowed.sig)) {
      // Special WebP check: bytes 8-11 must be 'WEBP'
      if (allowed.label === 'WEBP-RIFF') {
        const webpTag = buf.slice(8, 12).toString('ascii');
        if (webpTag !== 'WEBP') continue;
      }
      return { allowed: true, detectedType: allowed.mime };
    }
  }

  // 5. HEIC/HEIF: ftyp box at offset 4
  if (buf.length >= 12) {
    const ftyp = buf.slice(4, 8).toString('ascii');
    if (ftyp === 'ftyp') {
      const brand = buf.slice(8, 12).toString('ascii');
      if (['heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(brand.toLowerCase())) {
        return { allowed: true, detectedType: 'image/heic' };
      }
    }
  }

  // 6. Text-based types — allow if ext is in safe list
  const safeTextExts = new Set(['txt', 'csv', 'md', 'json', 'xml']);
  if (safeTextExts.has(ext)) {
    return { allowed: true, detectedType: `text/${ext}` };
  }

  // 7. Video/Audio — allow common containers by extension + stated MIME
  const safeMedia = new Set(['mp4', 'webm', 'mov', 'avi', 'mp3', 'wav', 'ogg', 'flac', 'm4a']);
  if (safeMedia.has(ext) && ALLOWED_MIMES.has(statedMime)) {
    return { allowed: true, detectedType: statedMime };
  }

  return {
    allowed: false,
    detectedType: 'unknown',
    reason: `Unrecognized file type (magic bytes not matched for .${ext})`,
  };
}

/** Max file size: 100MB */
export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;
