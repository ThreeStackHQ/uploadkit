/**
 * GET /api/cdn/[...key]?w=800&h=600&format=webp&q=80
 *
 * CDN proxy with on-the-fly image transforms via Sharp.
 * [FLOW-002] Resize + format conversion.
 * Files are fetched from private R2 via presigned URL, transformed, and served.
 *
 * Query params:
 *   w       — target width (px)
 *   h       — target height (px)
 *   format  — output format: jpeg | png | webp | avif
 *   q       — quality 1-100 (default 80)
 *   fit     — sharp fit: cover | contain | fill | inside | outside
 */
import { NextRequest, NextResponse } from 'next/server';
import { getPresignedGetUrl } from '../../../../lib/r2';
import { env } from '../../../../lib/env';
import { createDb } from '@uploadkit/db';
import { files } from '@uploadkit/db';
import { eq } from 'drizzle-orm';

const db = createDb(env.DATABASE_URL);

const ALLOWED_FORMATS = new Set(['jpeg', 'jpg', 'png', 'webp', 'avif']);
const MAX_DIM = 4096;

export async function GET(
  req: NextRequest,
  { params }: { params: { key: string[] } },
) {
  const keyParts = params.key ?? [];
  if (!keyParts.length) {
    return NextResponse.json({ error: 'Missing key' }, { status: 400 });
  }

  const r2Key = keyParts.join('/');
  const url = new URL(req.url);
  const wParam = url.searchParams.get('w');
  const hParam = url.searchParams.get('h');
  const format = (url.searchParams.get('format') ?? '').toLowerCase();
  const quality = Math.min(100, Math.max(1, parseInt(url.searchParams.get('q') ?? '80')));
  const fit = (['cover', 'contain', 'fill', 'inside', 'outside'].includes(url.searchParams.get('fit') ?? ''))
    ? (url.searchParams.get('fit') as 'cover' | 'contain' | 'fill' | 'inside' | 'outside')
    : 'cover';

  const w = wParam ? Math.min(MAX_DIM, parseInt(wParam)) : undefined;
  const h = hParam ? Math.min(MAX_DIM, parseInt(hParam)) : undefined;

  // Validate format
  if (format && !ALLOWED_FORMATS.has(format)) {
    return NextResponse.json({ error: `Unsupported format: ${format}` }, { status: 400 });
  }

  // Check if transforms are requested
  const hasTransform = w || h || (format && format !== 'jpg' && format !== 'jpeg');

  try {
    if (hasTransform) {
      // Fetch file from R2 via presigned URL
      const presignedUrl = await getPresignedGetUrl(r2Key);
      const r2Res = await fetch(presignedUrl);
      if (!r2Res.ok) {
        return NextResponse.json({ error: 'File not found in storage' }, { status: 404 });
      }

      const inputBuffer = Buffer.from(await r2Res.arrayBuffer());

      // Apply Sharp transforms
      const sharp = (await import('sharp')).default;
      let pipeline = sharp(inputBuffer);

      if (w || h) {
        pipeline = pipeline.resize({
          width: w,
          height: h,
          fit,
          withoutEnlargement: true,
        });
      }

      let outputBuffer: Buffer;
      let contentType: string;
      const normalizedFormat = format === 'jpg' ? 'jpeg' : format;

      if (normalizedFormat === 'webp') {
        outputBuffer = await pipeline.webp({ quality }).toBuffer();
        contentType = 'image/webp';
      } else if (normalizedFormat === 'avif') {
        outputBuffer = await pipeline.avif({ quality }).toBuffer();
        contentType = 'image/avif';
      } else if (normalizedFormat === 'png') {
        outputBuffer = await pipeline.png({ quality }).toBuffer();
        contentType = 'image/png';
      } else if (normalizedFormat === 'jpeg') {
        outputBuffer = await pipeline.jpeg({ quality }).toBuffer();
        contentType = 'image/jpeg';
      } else {
        // No format specified — output original format
        outputBuffer = await pipeline.toBuffer();
        contentType = r2Res.headers.get('content-type') ?? 'application/octet-stream';
      }

      return new NextResponse(outputBuffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
          'X-Transform': `w:${w ?? '-'},h:${h ?? '-'},fmt:${normalizedFormat || 'orig'},q:${quality}`,
        },
      });
    } else {
      // No transform — proxy through to R2 presigned URL
      const presignedUrl = await getPresignedGetUrl(r2Key);
      const r2Res = await fetch(presignedUrl);
      if (!r2Res.ok) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }

      return new NextResponse(r2Res.body, {
        status: 200,
        headers: {
          'Content-Type': r2Res.headers.get('content-type') ?? 'application/octet-stream',
          'Content-Length': r2Res.headers.get('content-length') ?? '',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }
  } catch (err) {
    console.error('[cdn] error:', err);
    return NextResponse.json({ error: 'CDN transform failed' }, { status: 500 });
  }
}
