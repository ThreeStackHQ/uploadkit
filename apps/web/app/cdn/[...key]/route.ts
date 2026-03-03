import { NextRequest, NextResponse } from 'next/server';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { eq } from '@uploadkit/db';
import { getDb, files, workspaces, subscriptions } from '@uploadkit/db';
import { getR2Client, getR2Bucket } from '@/lib/r2';
import { hasImageTransforms } from '@/lib/tier';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VALID_FITS = ['cover', 'contain', 'fill'] as const;
type FitType = (typeof VALID_FITS)[number];

const VALID_FORMATS = ['webp', 'jpeg', 'png', 'avif'] as const;
type FormatType = (typeof VALID_FORMATS)[number];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  req: NextRequest,
  { params }: { params: { key: string[] } }
) {
  const key = params.key.join('/');
  if (!key) {
    return NextResponse.json({ error: 'Missing key' }, { status: 400, headers: CORS_HEADERS });
  }

  const db = getDb();
  const [file] = await db.select().from(files).where(eq(files.key, key)).limit(1);

  if (!file) {
    return NextResponse.json({ error: 'File not found' }, { status: 404, headers: CORS_HEADERS });
  }

  // Fetch from R2
  const s3 = getR2Client();
  let rawBytes: Uint8Array;
  try {
    const r2Response = await s3.send(new GetObjectCommand({ Bucket: getR2Bucket(), Key: key }));
    if (!r2Response.Body) throw new Error('Empty response');
    rawBytes = await r2Response.Body.transformToByteArray();
  } catch {
    return NextResponse.json({ error: 'File not found in storage' }, { status: 404, headers: CORS_HEADERS });
  }

  let outputBuffer: Uint8Array = rawBytes;
  let contentType = file.mimeType;

  const { searchParams } = req.nextUrl;
  const w = searchParams.get('w');
  const h = searchParams.get('h');
  const format = searchParams.get('format');
  const q = searchParams.get('q');
  const fitParam = (searchParams.get('fit') ?? 'cover') as FitType;

  const hasTransformParams = !!(w || h || format || q);
  const isImage = file.mimeType.startsWith('image/') && file.mimeType !== 'image/svg+xml';

  // Look up tier
  let tier: 'free' | 'indie' | 'pro' = 'free';
  try {
    const rows = await db
      .select({ tier: subscriptions.tier })
      .from(subscriptions)
      .innerJoin(workspaces, eq(workspaces.userId, subscriptions.userId))
      .where(eq(workspaces.id, file.workspaceId))
      .limit(1);
    tier = (rows[0]?.tier ?? 'free') as 'free' | 'indie' | 'pro';
  } catch {
    tier = 'free';
  }

  if (hasTransformParams && isImage) {
    if (!hasImageTransforms(tier)) {
      return NextResponse.json(
        { error: 'Image transforms require Indie or Pro tier' },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    if (!VALID_FITS.includes(fitParam)) {
      return NextResponse.json({ error: 'Invalid fit' }, { status: 400, headers: CORS_HEADERS });
    }

    if (format && !VALID_FORMATS.includes(format as FormatType)) {
      return NextResponse.json({ error: 'Invalid format' }, { status: 400, headers: CORS_HEADERS });
    }

    const width = w ? parseInt(w, 10) : undefined;
    const height = h ? parseInt(h, 10) : undefined;
    const quality = q ? Math.min(100, Math.max(1, parseInt(q, 10))) : 80;

    if (
      (width !== undefined && (isNaN(width) || width < 1 || width > 8192)) ||
      (height !== undefined && (isNaN(height) || height < 1 || height > 8192))
    ) {
      return NextResponse.json({ error: 'Invalid dimensions' }, { status: 400, headers: CORS_HEADERS });
    }

    try {
      let pipeline = sharp(Buffer.from(rawBytes));
      if (width || height) {
        pipeline = pipeline.resize(width ?? null, height ?? null, { fit: fitParam, withoutEnlargement: true });
      }
      if (format) {
        const fmt = format as FormatType;
        if (fmt === 'webp') pipeline = pipeline.webp({ quality });
        else if (fmt === 'avif') pipeline = pipeline.avif({ quality });
        else if (fmt === 'png') pipeline = pipeline.png();
        else pipeline = pipeline.jpeg({ quality });
        contentType = `image/${fmt}`;
      }
      outputBuffer = await pipeline.toBuffer();
    } catch (err) {
      console.error('Sharp transform error:', err);
      outputBuffer = rawBytes; // fall back to original
    }
  }

  const cacheControl = tier === 'pro'
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600';

  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'Content-Length': outputBuffer.length.toString(),
    'Cache-Control': cacheControl,
    ...CORS_HEADERS,
  };

  return new NextResponse(outputBuffer as unknown as BodyInit, { status: 200, headers });
}
