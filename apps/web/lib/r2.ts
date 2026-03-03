/**
 * Cloudflare R2 client (S3-compatible)
 * [SEC-004] Bucket is private — all access via presigned URLs only.
 */
import { S3Client, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { env } from './env';

export const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  },
  // R2 does NOT support ACLs — bucket policy controls access (private by default)
});

/** Generate a presigned PUT URL for direct upload */
export async function getPresignedPutUrl(key: string, contentType: string, expiresIn = 300) {
  const cmd = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(r2, cmd, { expiresIn });
}

/** Generate a presigned GET URL for private file access */
export async function getPresignedGetUrl(key: string, expiresIn = 3600) {
  const cmd = new GetObjectCommand({ Bucket: env.R2_BUCKET_NAME, Key: key });
  return getSignedUrl(r2, cmd, { expiresIn });
}

/** Upload a buffer directly to R2 (server-side) */
export async function uploadBuffer(
  key: string,
  body: Buffer,
  contentType: string,
  metadata?: Record<string, string>,
) {
  const cmd = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
    Body: body,
    ContentType: contentType,
    Metadata: metadata,
  });
  return r2.send(cmd);
}

/** Delete a file from R2 */
export async function deleteObject(key: string) {
  const cmd = new DeleteObjectCommand({ Bucket: env.R2_BUCKET_NAME, Key: key });
  return r2.send(cmd);
}

/** Check if a file exists in R2 */
export async function objectExists(key: string): Promise<boolean> {
  try {
    await r2.send(new HeadObjectCommand({ Bucket: env.R2_BUCKET_NAME, Key: key }));
    return true;
  } catch {
    return false;
  }
}
