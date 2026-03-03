/**
 * GET    /api/workspaces/[workspaceId]/api-keys  — list API keys (no plaintext)
 * POST   /api/workspaces/[workspaceId]/api-keys  — create API key (one-time reveal)
 * DELETE /api/workspaces/[workspaceId]/api-keys/[keyId] — revoke API key
 *
 * [SEC-002] Keys stored as SHA-256 hashes, never plaintext
 * [SEC-012] Plaintext key returned ONCE at creation time; thereafter only prefix shown
 * [SEC-006] Workspace ownership verified against session user
 */
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { createDb } from '@uploadkit/db';
import { workspaceApiKeys, workspaces, users } from '@uploadkit/db';
import { eq, and, isNull } from 'drizzle-orm';
import { env } from '../../../../../lib/env';
import { generateApiKey } from '../../../../../lib/api-auth';
import { z } from 'zod';

const db = createDb(env.DATABASE_URL);
const authOptions = { secret: env.NEXTAUTH_SECRET };

/** Verify session user owns the workspace */
async function verifyOwnership(email: string, workspaceId: string): Promise<boolean> {
  const userRows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!userRows.length) return false;
  const wsRows = await db
    .select()
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), eq(workspaces.userId, userRows[0].id)))
    .limit(1);
  return wsRows.length > 0;
}

export async function GET(req: NextRequest, { params }: { params: { workspaceId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!(await verifyOwnership(session.user.email, params.workspaceId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const keys = await db
    .select({
      id: workspaceApiKeys.id,
      name: workspaceApiKeys.name,
      keyPrefix: workspaceApiKeys.keyPrefix,
      lastUsedAt: workspaceApiKeys.lastUsedAt,
      revokedAt: workspaceApiKeys.revokedAt,
      createdAt: workspaceApiKeys.createdAt,
    })
    .from(workspaceApiKeys)
    .where(and(
      eq(workspaceApiKeys.workspaceId, params.workspaceId),
      isNull(workspaceApiKeys.revokedAt),
    ));

  // [SEC-012] Never return keyHash or plaintext — only prefix for identification
  return NextResponse.json({ data: keys });
}

const CreateKeySchema = z.object({
  name: z.string().min(1).max(64).default('Default'),
});

export async function POST(req: NextRequest, { params }: { params: { workspaceId: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!(await verifyOwnership(session.user.email, params.workspaceId))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try { body = await req.json(); } catch { body = {}; }
  const parsed = CreateKeySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  // [SEC-002] Generate key with 256-bit entropy, store only hash
  const { key, prefix, hash } = generateApiKey();

  const [keyRow] = await db.insert(workspaceApiKeys).values({
    workspaceId: params.workspaceId,
    keyPrefix: prefix,
    keyHash: hash,
    name: parsed.data.name,
  }).returning({
    id: workspaceApiKeys.id,
    name: workspaceApiKeys.name,
    keyPrefix: workspaceApiKeys.keyPrefix,
    createdAt: workspaceApiKeys.createdAt,
  });

  // [SEC-012] Return plaintext key ONCE — it will never be recoverable after this
  return NextResponse.json(
    {
      ...keyRow,
      key,  // ONE-TIME: store this securely, we cannot show it again
      _notice: 'Save this API key now. It will not be shown again.',
    },
    { status: 201 },
  );
}
