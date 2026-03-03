/**
 * [SEC-002] API key authentication.
 * Keys are stored as SHA-256 hashes in the DB (keyHash field).
 * Only the prefix is stored in plaintext for lookup.
 * [SEC-012] One-time reveal: plaintext key is only returned at creation time.
 */
import { createHash, timingSafeEqual } from 'crypto';
import { NextRequest } from 'next/server';

/** Hash an API key with SHA-256 */
export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** Generate a new API key: uk_<prefix8>_<random32hex> */
export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const { randomBytes } = require('crypto') as typeof import('crypto');
  const raw = randomBytes(32).toString('hex'); // 256 bits of entropy
  const prefix = raw.slice(0, 8);             // First 8 chars as prefix for lookup
  const key = `uk_${prefix}_${raw.slice(8)}`; // Full key returned once
  const hash = hashApiKey(key);
  return { key, prefix, hash };
}

/**
 * Constant-time API key comparison to prevent timing attacks.
 * Compares the SHA-256 hash of the provided key against the stored hash.
 */
export function verifyApiKey(providedKey: string, storedHash: string): boolean {
  const providedHash = hashApiKey(providedKey);
  const a = Buffer.from(providedHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Extract Bearer token from Authorization header */
export function extractBearerToken(req: NextRequest): string | null {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

/** Extract prefix from an API key (uk_<prefix8>_...) */
export function extractKeyPrefix(key: string): string | null {
  const match = key.match(/^uk_([a-f0-9]{8})_/);
  return match?.[1] ?? null;
}
