import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { eq } from '@uploadkit/db';
import { getDb, files, workspaces, subscriptions } from '@uploadkit/db';
import { authenticateApiKey } from '@/lib/apiAuth';
import { getR2Client, getR2Bucket, getCdnUrl } from '@/lib/r2';
import { detectMimeType, validateMimeVsExtension } from '@/lib/magicBytes';
import { getMaxFileSize } from '@/lib/tier';
import { checkRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await authenticateApiKey(req);
  if (!auth) {
    return NextResponse.json(
      { status: 'fail', message: 'Invalid or missing API key' },
      { status: 401 }
    );
  }

  if (!checkRateLimit(auth.workspaceId)) {
    return NextResponse.json(
      { status: 'fail', message: 'Rate limit exceeded (100/min)' },
      { status: 429 }
    );
  }

  const db = getDb();

  const [sub] = await db
    .select()
    .from(subscriptions)
    .innerJoin(workspaces, eq(workspaces.userId, subscriptions.userId))
    .where(eq(workspaces.id, auth.workspaceId))
    .limit(1);

  const tier = sub?.subscriptions.tier ?? 'free';
  const maxFileSize = getMaxFileSize(tier);

  const formData = await req.formData();
  const file = formData.get('file');

  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { status: 'fail', message: 'No file provided' },
      { status: 400 }
    );
  }

  if (file.size > maxFileSize) {
    return NextResponse.json(
      {
        status: 'fail',
        message: `File too large. Max ${maxFileSize / (1024 * 1024)}MB for ${tier} tier`,
      },
      { status: 413 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const detectedMime = detectMimeType(buffer);
  if (detectedMime && !validateMimeVsExtension(detectedMime, file.name)) {
    return NextResponse.json(
      {
        status: 'fail',
        message: 'File extension does not match detected content type',
      },
      { status: 400 }
    );
  }

  const mimeType = detectedMime ?? (file.type || 'application/octet-stream');
  const key = `${auth.workspaceId}/${randomUUID()}/${file.name}`;

  const s3 = getR2Client();
  await s3.send(
    new PutObjectCommand({
      Bucket: getR2Bucket(),
      Key: key,
      Body: buffer,
      ContentType: mimeType,
    })
  );

  const cdnUrl = getCdnUrl(key);

  const [record] = await db
    .insert(files)
    .values({
      workspaceId: auth.workspaceId,
      key,
      originalName: file.name,
      mimeType,
      sizeBytes: BigInt(file.size),
      cdnUrl,
    })
    .returning();

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, auth.workspaceId))
    .limit(1);

  await db
    .update(workspaces)
    .set({
      storageUsedBytes: BigInt(ws.storageUsedBytes) + BigInt(file.size),
    })
    .where(eq(workspaces.id, auth.workspaceId));

  return NextResponse.json(
    {
      status: 'success',
      data: {
        id: record.id,
        cdnUrl: record.cdnUrl,
        key: record.key,
        size: Number(record.sizeBytes),
        mimeType: record.mimeType,
      },
    },
    { status: 201 }
  );
}
