import { NextRequest, NextResponse } from 'next/server';
import { eq, like, and, sql, desc } from '@uploadkit/db';
import { getDb, files } from '@uploadkit/db';
import { authenticateApiKey } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (!auth) {
    return NextResponse.json(
      { status: 'fail', message: 'Invalid or missing API key' },
      { status: 401 }
    );
  }

  const { searchParams } = req.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') ?? '20', 10)));
  const typeFilter = searchParams.get('type') ?? searchParams.get('mimeType');

  const db = getDb();
  const offset = (page - 1) * limit;

  const conditions = [eq(files.workspaceId, auth.workspaceId)];

  if (typeFilter) {
    if (typeFilter.endsWith('/*')) {
      const prefix = typeFilter.replace('/*', '/');
      conditions.push(like(files.mimeType, `${prefix}%`));
    } else {
      conditions.push(eq(files.mimeType, typeFilter));
    }
  }

  const where = and(...conditions);

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(files)
    .where(where);

  const rows = await db
    .select({
      id: files.id,
      key: files.key,
      originalName: files.originalName,
      mimeType: files.mimeType,
      sizeBytes: files.sizeBytes,
      cdnUrl: files.cdnUrl,
      createdAt: files.createdAt,
    })
    .from(files)
    .where(where)
    .limit(limit)
    .offset(offset)
    .orderBy(desc(files.createdAt));

  return NextResponse.json({
    status: 'success',
    data: {
      files: rows.map((f) => ({
        ...f,
        sizeBytes: Number(f.sizeBytes),
      })),
      total: countResult.count,
      page,
      limit,
    },
  });
}
