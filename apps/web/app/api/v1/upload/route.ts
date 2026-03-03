/**
 * POST /api/v1/upload
 * Authenticated with Bearer API key. Validates file, uploads to R2.
 *
 * Security:
 * [SEC-001] Rate limiting: 20 req/min per API key, 60 req/min per IP
 * [SEC-002] API key verified via SHA-256 hash (never stored plaintext)
 * [SEC-003] Magic bytes validation — dangerous files rejected
 * [SEC-004] File stored in private R2 bucket, CDN URL via R2 public domain
 * [SEC-006] Workspace ownership enforced — key → workspace, file owned by that workspace
 * [SEC-013] CORS headers on all responses
 */
import { NextRequest, NextResponse } from 'next/server';
import { createDb } from '@uploadkit/db';
import { workspaceApiKeys, workspaces, files } from '@uploadkit/db';
import { eq, and, isNull } from 'drizzle-orm';
import { env } from '../../../../lib/env';
import { extractBearerToken, extractKeyPrefix, verifyApiKey } from '../../../../lib/api-auth';
import { checkRateLimit, rateLimitHeaders } from '../../../../lib/rate-limit';
import { validateFile, MAX_FILE_SIZE_BYTES } from '../../../../lib/file-validation';
import { uploadBuffer } from '../../../../lib/r2';
import { publicCorsHeaders, handlePreflight } from '../../../../lib/cors';
import { randomUUID } from 'crypto';

const db = createDb(env.DATABASE_URL);

// Storage limits per tier (bytes)
const STORAGE_LIMITS: Record<string, bigint> = {
  free:  BigInt(1 * 1024 * 1024 * 1024),        // 1 GB
  indie: BigInt(10 * 1024 * 1024 * 1024),       // 10 GB
  pro:   BigInt(100 * 1024 * 1024 * 1024),      // 100 GB
};

export async function OPTIONS() {
  return handlePreflight(publicCorsHeaders());
}

export async function POST(req: NextRequest) {
  const cors = publicCorsHeaders();

  // [SEC-001] Rate limit by API key prefix or IP
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const ipLimit = checkRateLimit(`upload:ip:${ip}`, 60);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { ...cors, ...rateLimitHeaders(0, ipLimit.resetAt, 60) } },
    );
  }

  // [SEC-002] Extract and verify API key
  const apiKey = extractBearerToken(req);
  if (!apiKey) {
    return NextResponse.json({ error: 'Missing API key' }, { status: 401, headers: cors });
  }

  const keyPrefix = extractKeyPrefix(apiKey);
  if (!keyPrefix) {
    return NextResponse.json({ error: 'Invalid API key format' }, { status: 401, headers: cors });
  }

  // [SEC-001] Also rate-limit per API key prefix
  const keyLimit = checkRateLimit(`upload:key:${keyPrefix}`, 20);
  const rlHeaders = rateLimitHeaders(keyLimit.remaining, keyLimit.resetAt, 20);
  if (!keyLimit.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for this API key' },
      { status: 429, headers: { ...cors, ...rlHeaders } },
    );
  }

  // Lookup API key by prefix (narrow DB scan), then verify hash
  const keyRows = await db
    .select()
    .from(workspaceApiKeys)
    .where(and(eq(workspaceApiKeys.keyPrefix, keyPrefix), isNull(workspaceApiKeys.revokedAt)))
    .limit(1);

  if (!keyRows.length || !verifyApiKey(apiKey, keyRows[0].keyHash)) {
    return NextResponse.json({ error: 'Invalid API key' }, { status: 401, headers: cors });
  }

  const apiKeyRow = keyRows[0];

  // [SEC-006] Get workspace — enforces ownership chain: key → workspace
  const workspaceRows = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, apiKeyRow.workspaceId))
    .limit(1);

  if (!workspaceRows.length) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404, headers: cors });
  }

  const workspace = workspaceRows[0];

  // Parse multipart form data
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data' }, { status: 400, headers: cors });
  }

  const file = formData.get('file') as File | null;
  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400, headers: cors });
  }

  // Size check before reading into memory
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: `File too large (max ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB)` },
      { status: 413, headers: cors },
    );
  }

  // Read file buffer
  const buffer = Buffer.from(await file.arrayBuffer());

  // [SEC-003] Magic bytes validation
  const validation = validateFile(buffer, file.name, file.type);
  if (!validation.allowed) {
    return NextResponse.json(
      { error: `File rejected: ${validation.reason}` },
      { status: 422, headers: cors },
    );
  }

  // Check storage quota against subscription tier
  // We join workspaces → users → subscriptions for tier info
  // For simplicity, default to free if no subscription row found
  const storageLimit = STORAGE_LIMITS['free']; // TODO: join subscription for real tier
  const used = workspace.storageUsedBytes ?? BigInt(0);
  if (used + BigInt(file.size) > storageLimit) {
    return NextResponse.json(
      { error: 'Storage quota exceeded. Please upgrade your plan.' },
      { status: 402, headers: cors },
    );
  }

  // Generate a unique R2 key: workspace/uuid.ext
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'bin';
  const fileId = randomUUID();
  const r2Key = `${workspace.slug}/${fileId}.${ext}`;

  // [SEC-004] Upload to private R2 bucket (no public ACL)
  await uploadBuffer(r2Key, buffer, file.type, {
    'original-name': encodeURIComponent(file.name),
    'workspace-id': workspace.id,
  });

  // Build CDN URL (R2 public bucket URL or custom domain)
  const cdnUrl = `${env.R2_PUBLIC_URL}/${r2Key}`;

  // Insert file record into DB
  const [fileRow] = await db.insert(files).values({
    id: fileId,
    workspaceId: workspace.id,
    key: r2Key,
    originalName: file.name,
    mimeType: file.type,
    sizeBytes: BigInt(file.size),
    cdnUrl,
    metadata: { detectedType: validation.detectedType },
  }).returning();

  // Update workspace storage usage
  await db
    .update(workspaces)
    .set({ storageUsedBytes: used + BigInt(file.size) })
    .where(eq(workspaces.id, workspace.id));

  // Update API key last used timestamp
  await db
    .update(workspaceApiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(workspaceApiKeys.id, apiKeyRow.id));

  return NextResponse.json(
    {
      id: fileRow.id,
      url: cdnUrl,
      key: r2Key,
      name: file.name,
      size: file.size,
      mimeType: file.type,
      createdAt: fileRow.createdAt,
    },
    { status: 201, headers: { ...cors, ...rlHeaders } },
  );
}
