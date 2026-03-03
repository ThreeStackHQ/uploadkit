import { NextRequest } from 'next/server';
import { eq } from '@uploadkit/db';
import bcrypt from 'bcryptjs';
import { getDb, workspaceApiKeys } from '@uploadkit/db';

interface ApiKeyResult {
  workspaceId: string;
  keyId: string;
}

export async function authenticateApiKey(
  req: NextRequest
): Promise<ApiKeyResult | null> {
  const apiKey = req.headers.get('x-api-key');
  if (!apiKey || !apiKey.startsWith('uk_live_')) return null;

  const prefix = apiKey.slice(0, 16);
  const db = getDb();

  const keys = await db
    .select()
    .from(workspaceApiKeys)
    .where(eq(workspaceApiKeys.keyPrefix, prefix));

  for (const key of keys) {
    if (key.revokedAt) continue;

    const valid = await bcrypt.compare(apiKey, key.keyHash);
    if (valid) {
      await db
        .update(workspaceApiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(workspaceApiKeys.id, key.id));

      return { workspaceId: key.workspaceId, keyId: key.id };
    }
  }

  return null;
}
