import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { eq } from '@uploadkit/db';
import { getDb, workspaceApiKeys } from '@uploadkit/db';
import { requireSession, unauthorizedResponse } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const createKeySchema = z.object({
  name: z.string().min(1).max(100),
});

export async function POST(req: NextRequest) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return unauthorizedResponse();
  }

  const body: unknown = await req.json();
  const result = createKeySchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { status: 'fail', message: 'Name is required' },
      { status: 422 }
    );
  }

  const plainKey = `uk_live_${randomBytes(16).toString('hex')}`;
  const keyPrefix = plainKey.slice(0, 16);
  const keyHash = await bcrypt.hash(plainKey, 10);
  const db = getDb();

  const [apiKey] = await db
    .insert(workspaceApiKeys)
    .values({
      workspaceId: session.user.workspaceId,
      keyPrefix,
      keyHash,
      name: result.data.name,
    })
    .returning();

  return NextResponse.json(
    {
      status: 'success',
      data: {
        id: apiKey.id,
        key: plainKey,
        name: apiKey.name,
        keyPrefix,
        createdAt: apiKey.createdAt,
      },
    },
    { status: 201 }
  );
}

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return unauthorizedResponse();
  }

  const db = getDb();
  const keys = await db
    .select({
      id: workspaceApiKeys.id,
      keyPrefix: workspaceApiKeys.keyPrefix,
      name: workspaceApiKeys.name,
      lastUsedAt: workspaceApiKeys.lastUsedAt,
      revokedAt: workspaceApiKeys.revokedAt,
      createdAt: workspaceApiKeys.createdAt,
    })
    .from(workspaceApiKeys)
    .where(eq(workspaceApiKeys.workspaceId, session.user.workspaceId));

  return NextResponse.json({ status: 'success', data: keys });
}
