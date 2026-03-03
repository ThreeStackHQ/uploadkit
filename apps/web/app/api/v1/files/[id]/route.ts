import { NextRequest, NextResponse } from 'next/server';
import { eq } from '@uploadkit/db';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getDb, files, workspaces } from '@uploadkit/db';
import { authenticateApiKey } from '@/lib/apiAuth';
import { getR2Client, getR2Bucket } from '@/lib/r2';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await authenticateApiKey(req);
  if (!auth) {
    return NextResponse.json(
      { status: 'fail', message: 'Invalid or missing API key' },
      { status: 401 }
    );
  }

  const db = getDb();
  const [file] = await db
    .select()
    .from(files)
    .where(eq(files.id, params.id))
    .limit(1);

  if (!file || file.workspaceId !== auth.workspaceId) {
    return NextResponse.json(
      { status: 'fail', message: 'File not found' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    status: 'success',
    data: {
      ...file,
      sizeBytes: Number(file.sizeBytes),
    },
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await authenticateApiKey(req);
  if (!auth) {
    return NextResponse.json(
      { status: 'fail', message: 'Invalid or missing API key' },
      { status: 401 }
    );
  }

  const db = getDb();
  const [file] = await db
    .select()
    .from(files)
    .where(eq(files.id, params.id))
    .limit(1);

  if (!file || file.workspaceId !== auth.workspaceId) {
    return NextResponse.json(
      { status: 'fail', message: 'File not found' },
      { status: 404 }
    );
  }

  const s3 = getR2Client();
  await s3.send(
    new DeleteObjectCommand({
      Bucket: getR2Bucket(),
      Key: file.key,
    })
  );

  await db.delete(files).where(eq(files.id, file.id));

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, auth.workspaceId))
    .limit(1);

  const newUsed = BigInt(ws.storageUsedBytes) - BigInt(file.sizeBytes);
  await db
    .update(workspaces)
    .set({ storageUsedBytes: newUsed < 0n ? 0n : newUsed })
    .where(eq(workspaces.id, auth.workspaceId));

  return new NextResponse(null, { status: 204 });
}
