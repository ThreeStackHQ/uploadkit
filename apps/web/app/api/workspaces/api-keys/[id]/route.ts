import { NextRequest, NextResponse } from 'next/server';
import { eq, and } from '@uploadkit/db';
import { getDb, workspaceApiKeys } from '@uploadkit/db';
import { requireSession, unauthorizedResponse } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return unauthorizedResponse();
  }

  const db = getDb();
  const [key] = await db
    .select()
    .from(workspaceApiKeys)
    .where(
      and(
        eq(workspaceApiKeys.id, params.id),
        eq(workspaceApiKeys.workspaceId, session.user.workspaceId)
      )
    )
    .limit(1);

  if (!key) {
    return NextResponse.json(
      { status: 'fail', message: 'API key not found' },
      { status: 404 }
    );
  }

  await db
    .update(workspaceApiKeys)
    .set({ revokedAt: new Date() })
    .where(eq(workspaceApiKeys.id, params.id));

  return new NextResponse(null, { status: 204 });
}
