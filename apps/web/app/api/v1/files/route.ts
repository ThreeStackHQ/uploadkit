/**
 * GET  /api/v1/files          — list files for authenticated workspace
 * DELETE /api/v1/files?id=... — delete a file (workspace ownership enforced)
 *
 * [SEC-006] IDOR: files are scoped strictly to the workspace from the API key.
 *           Users cannot access files from other workspaces.
 * [SEC-013] CORS headers on all responses.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createDb } from '@uploadkit/db';
import { workspaceApiKeys, workspaces, files } from '@uploadkit/db';
import { eq, and, isNull, desc, sql } from 'drizzle-orm';
import { env } from '../../../../lib/env';
import { extractBearerToken, extractKeyPrefix, verifyApiKey } from '../../../../lib/api-auth';
import { checkRateLimit, rateLimitHeaders } from '../../../../lib/rate-limit';
import { deleteObject } from '../../../../lib/r2';
import { publicCorsHeaders, handlePreflight } from '../../../../lib/cors';

const db = createDb(env.DATABASE_URL);

/** Authenticate API key and return workspaceId, or null on failure */
async function authenticateKey(req: NextRequest): Promise<
  { workspaceId: string; workspaceSlug: string } | { error: string; status: number }
> {
  const apiKey = extractBearerToken(req);
  if (!apiKey) return { error: 'Missing API key', status: 401 };

  const keyPrefix = extractKeyPrefix(apiKey);
  if (!keyPrefix) return { error: 'Invalid API key format', status: 401 };

  const keyRows = await db
    .select()
    .from(workspaceApiKeys)
    .where(and(eq(workspaceApiKeys.keyPrefix, keyPrefix), isNull(workspaceApiKeys.revokedAt)))
    .limit(1);

  if (!keyRows.length || !verifyApiKey(apiKey, keyRows[0].keyHash)) {
    return { error: 'Invalid API key', status: 401 };
  }

  const workspaceRows = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, keyRows[0].workspaceId))
    .limit(1);

  if (!workspaceRows.length) return { error: 'Workspace not found', status: 404 };

  return { workspaceId: workspaceRows[0].id, workspaceSlug: workspaceRows[0].slug };
}

export async function OPTIONS() {
  return handlePreflight(publicCorsHeaders());
}

export async function GET(req: NextRequest) {
  const cors = publicCorsHeaders();

  // Rate limit
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = checkRateLimit(`files:ip:${ip}`, 120);
  const rlHeaders = rateLimitHeaders(rl.remaining, rl.resetAt, 120);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429, headers: { ...cors, ...rlHeaders } });
  }

  const auth = await authenticateKey(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: cors });
  }

  // Parse pagination
  const url = new URL(req.url);
  const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '50'), 200);
  const offset = parseInt(url.searchParams.get('offset') ?? '0');

  // [SEC-006] Scope strictly to workspace from API key — no cross-workspace access
  const fileRows = await db
    .select()
    .from(files)
    .where(eq(files.workspaceId, auth.workspaceId))
    .orderBy(desc(files.createdAt))
    .limit(limit)
    .offset(offset);

  return NextResponse.json(
    {
      data: fileRows.map(f => ({
        id: f.id,
        name: f.originalName,
        url: f.cdnUrl,
        key: f.key,
        mimeType: f.mimeType,
        size: Number(f.sizeBytes),
        width: f.width,
        height: f.height,
        createdAt: f.createdAt,
      })),
      total: fileRows.length,
      limit,
      offset,
    },
    { status: 200, headers: { ...cors, ...rlHeaders } },
  );
}

export async function DELETE(req: NextRequest) {
  const cors = publicCorsHeaders();

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = checkRateLimit(`files:delete:ip:${ip}`, 60);
  const rlHeaders = rateLimitHeaders(rl.remaining, rl.resetAt, 60);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429, headers: { ...cors, ...rlHeaders } });
  }

  const auth = await authenticateKey(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: cors });
  }

  const url = new URL(req.url);
  const fileId = url.searchParams.get('id');
  if (!fileId) {
    return NextResponse.json({ error: 'Missing file id' }, { status: 400, headers: cors });
  }

  // [SEC-006] Verify file belongs to this workspace — prevents IDOR
  const fileRows = await db
    .select()
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.workspaceId, auth.workspaceId)))
    .limit(1);

  if (!fileRows.length) {
    // Return 404 (not 403) to avoid leaking existence of other workspaces' files
    return NextResponse.json({ error: 'File not found' }, { status: 404, headers: cors });
  }

  const file = fileRows[0];

  // [FLOW-003] Delete from R2 first, then DB
  try {
    await deleteObject(file.key);
  } catch (err) {
    console.error('[delete] R2 delete failed:', err);
    // Continue to remove DB record even if R2 fails (file may already be gone)
  }

  // Update workspace storage usage — decrement by file size, clamped at 0
  await db.execute(
    sql`UPDATE workspaces SET storage_used_bytes = GREATEST(0, storage_used_bytes - ${file.sizeBytes}::bigint) WHERE id = ${auth.workspaceId}`
  );

  // Remove from DB
  await db.delete(files).where(eq(files.id, fileId));

  return NextResponse.json({ success: true, id: fileId }, { status: 200, headers: cors });
}
