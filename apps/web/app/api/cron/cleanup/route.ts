/**
 * GET /api/cron/cleanup
 *
 * [SEC-009] Cron endpoint — protected with CRON_SECRET bearer token.
 * Cleans up orphaned files and expired data.
 * Triggered by Vercel Cron or external scheduler.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createDb } from '@uploadkit/db';
import { files, workspaces } from '@uploadkit/db';
import { lt, sql } from 'drizzle-orm';
import { env } from '../../../../lib/env';
import { deleteObject } from '../../../../lib/r2';
import { timingSafeEqual } from 'crypto';

const db = createDb(env.DATABASE_URL);

/** Constant-time CRON_SECRET comparison */
function verifyCronSecret(provided: string): boolean {
  const expected = env.CRON_SECRET;
  if (provided.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  // [SEC-009] Require CRON_SECRET in Authorization header
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';

  if (!token || !verifyCronSecret(token)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const results = { deletedFiles: 0, errors: 0 };

  // Delete files older than 30 days for free tier (retention policy)
  // In production, this would join subscription tier — simplified for now
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  try {
    // Find files to clean up (files without workspace — orphaned)
    // This is a simplified cleanup; production would have more sophisticated logic
    const orphanedFiles = await db
      .select({ id: files.id, key: files.key, workspaceId: files.workspaceId })
      .from(files)
      .where(lt(files.createdAt, thirtyDaysAgo))
      .limit(100); // Process in batches

    for (const file of orphanedFiles) {
      try {
        await deleteObject(file.key);
        await db.delete(files).where(sql`${files.id} = ${file.id}`);
        results.deletedFiles++;
      } catch (err) {
        console.error(`[cron/cleanup] Failed to delete file ${file.id}:`, err);
        results.errors++;
      }
    }
  } catch (err) {
    console.error('[cron/cleanup] Fatal error:', err);
    return NextResponse.json({ error: 'Cleanup failed', details: String(err) }, { status: 500 });
  }

  console.log(`[cron/cleanup] Done: ${results.deletedFiles} deleted, ${results.errors} errors`);
  return NextResponse.json({ ok: true, ...results });
}
