# UploadKit Wave 29 — Bolt Backend Build

REPO: /home/quint/projects/uploadkit (on feat/bolt-backend)
PROJECT_ID: 06e73815-3770-48f2-bf83-5db4a94193a4

Stack: Next.js 14, TypeScript, PostgreSQL/Drizzle, @aws-sdk/client-s3 (R2), Sharp, NextAuth v4, Stripe, Resend, bcryptjs, Zod

Scaffold already has:
- packages/db/src/schema.ts — FULL schema (users, workspaces, files, workspaceApiKeys, tierEnum, statusEnum, subscriptions)
- packages/widget/src/index.ts — stub
- apps/web with next.config.js, tailwind, middleware.ts, lib/env.ts
- apps/web/app/api/v1/upload/route.ts — stub 501
- apps/web/app/(auth)/login and signup — stubs
- NextAuth v4 in package.json

## SPRINT 1 — DB Client (task 26c76b1b)
packages/db/src/index.ts — lazy Proxy db client:
```ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
let _db: ReturnType<typeof drizzle> | null = null;
export function getDb() {
  if (!_db) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    _db = drizzle(pool, { schema });
  }
  return _db;
}
export { schema };
export * from './schema';
```
- packages/db/package.json: add drizzle-orm, pg, @types/pg
- drizzle.config.ts at root: schema='./packages/db/src/schema.ts', out='./drizzle', dialect='postgresql'
- API Keys endpoint: apps/web/app/api/workspaces/api-keys/route.ts
  - POST: generate uk_live_<32hex> via crypto.randomBytes(32).toString('hex'), bcryptjs hash (10), store keyPrefix (first 8 chars) + keyHash + name, return plaintext key once
  - GET: list api keys for workspace (session auth, show prefix+name+lastUsedAt+revokedAt)
  - DELETE via apps/web/app/api/workspaces/api-keys/[id]/route.ts: set revokedAt=now

## SPRINT 2 — Auth (task af929d91)
NextAuth v4 (already installed — do NOT upgrade to v5):
- apps/web/app/api/auth/[...nextauth]/route.ts with Credentials provider
  - find user by email, bcryptjs.compare password
  - jwt maxAge: 30d
  - session callback: include userId, workspaceId
- apps/web/app/api/auth/signup/route.ts — POST: email+password+name, hash 12 rounds, create user + workspace (slug = nanoid 8) + free subscription
- apps/web/app/(auth)/login/page.tsx — form using signIn('credentials')
- apps/web/app/(auth)/signup/page.tsx — form calling /api/auth/signup then signIn
- apps/web/lib/auth.ts — getServerSession helper, requireSession()

## SPRINT 3 — File Upload API (task 41ac5aed)
apps/web/app/api/v1/upload/route.ts — POST multipart
- Auth: X-API-Key header → find by keyPrefix (key.substring(0,8)), bcrypt.compare full key against keyHash, update lastUsedAt; 401 if invalid/revoked
- Magic bytes: read first 12 bytes of file buffer, validate MIME:
  JPEG: FF D8 FF; PNG: 89 50 4E 47; GIF: 47 49 46; WEBP: 52 49 46 46...57 45 42 50; PDF: 25 50 44 46; MP4: various
  Reject if ext doesn't match detected type
- Size: free=10MB, indie=50MB, pro=100MB (get subscription by workspace.userId)
- Rate limit: in-memory Map<workspaceId, {count, resetAt}>, 100/min
- Upload to R2:
  ```ts
  import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! }
  });
  ```
  key: `${workspaceId}/${crypto.randomUUID()}/${originalName}`
  cdnUrl: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET_NAME}/${key}`
- Insert files record, update workspace.storageUsedBytes += sizeBytes
- Return { id, cdnUrl, key, size, mimeType }

## SPRINT 4 — File Management API (task 1e95ef95)
apps/web/app/api/v1/files/route.ts — GET
- X-API-Key auth
- Pagination: ?page&limit (default 20)
- Filter: ?mimeType= prefix match
- Return { files, total, page, limit }

apps/web/app/api/v1/files/[id]/route.ts
- GET: file metadata (workspaceId ownership check)
- DELETE: DeleteObjectCommand from R2, delete from DB, update storageUsedBytes -= sizeBytes

## SPRINT 5 — Image Transform CDN (task f360444f)
apps/web/app/cdn/[...key]/route.ts — GET (NO auth, public CDN)
- Reconstruct key from path segments (join with '/')
- GetObjectCommand from R2 → buffer
- Query params: w, h, format (webp|jpeg|png|avif), q (1-100), fit (cover|contain|fill)
- If params present AND image mime: apply Sharp transforms
- Response headers:
  - Cache-Control: public, max-age=31536000 (Pro) | max-age=3600 (others)
  - Content-Type: transformed mime
- 404 if key not found, 400 if invalid params
- export const dynamic = 'force-dynamic'

## SPRINT 6 — Widget (task 6629b857)
packages/widget/src/index.ts — vanilla JS IIFE:
```ts
interface InitOptions {
  projectKey: string;
  endpoint?: string;
  onSuccess?: (file: {id: string; cdnUrl: string; key: string}) => void;
  onError?: (err: Error) => void;
  accept?: string;
  maxSize?: number; // bytes
}

function createWidget(options: InitOptions, container: Element): void {
  // Create drag-drop zone using createElement
  // Click to select (input type=file, hidden)
  // XHR upload to ${endpoint || 'https://uploadkit.threestack.io'}/api/v1/upload
  //   Header: X-API-Key: projectKey
  //   multipart: file field
  //   Progress: xhr.upload.onprogress → progress bar
  // Preview: if image, show thumbnail using FileReader
  // Error states: size exceeded, type rejected
}

const UploadKit = {
  init(options: InitOptions, selector?: string) {
    const el = selector ? document.querySelector(selector) : document.querySelector('[data-uploadkit]');
    if (el) createWidget(options, el);
  },
  initAll(options: Omit<InitOptions, 'projectKey'>) {
    document.querySelectorAll('[data-uploadkit]').forEach(el => {
      const key = el.getAttribute('data-project-key') || '';
      createWidget({ ...options, projectKey: key }, el);
    });
  }
};

(window as any).UploadKit = UploadKit;
// Auto-init
document.addEventListener('DOMContentLoaded', () => {
  const els = document.querySelectorAll('[data-uploadkit][data-project-key]');
  if (els.length) UploadKit.initAll({});
});
```
packages/widget/package.json:
```json
{
  "name": "@uploadkit/widget",
  "version": "0.0.1",
  "scripts": { "build": "esbuild src/index.ts --bundle --minify --format=iife --outfile=dist/uploadkit.js --global-name=UploadKitBundle" },
  "devDependencies": { "esbuild": "^0.20.0", "typescript": "^5.3.3" }
}
```

## SPRINT 7 — Stripe (task c0cd1e2e)
apps/web/lib/tier.ts:
```ts
export const STORAGE_LIMITS = { free: 500*1024*1024, indie: 5*1024*1024*1024, pro: 50*1024*1024*1024 };
export const BW_LIMITS = { free: 1*1024*1024*1024, indie: 10*1024*1024*1024, pro: 100*1024*1024*1024 };
export const FILE_SIZE_LIMITS = { free: 10*1024*1024, indie: 50*1024*1024, pro: 100*1024*1024 };
export const HAS_TRANSFORMS = { free: false, indie: true, pro: true };
export function getFileSizeLimit(tier: 'free'|'indie'|'pro') { return FILE_SIZE_LIMITS[tier]; }
export function canTransform(tier: 'free'|'indie'|'pro') { return HAS_TRANSFORMS[tier]; }
```

apps/web/lib/stripe.ts — lazy Stripe init:
```ts
import Stripe from 'stripe';
let _stripe: Stripe | null = null;
export function getStripe() {
  if (!_stripe) _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2023-10-16' });
  return _stripe;
}
```

apps/web/app/api/stripe/checkout/route.ts — POST (session auth)
- Create checkout session: price based on plan param (indie→STRIPE_PRICE_INDIE, pro→STRIPE_PRICE_PRO)
- mode: 'subscription', success_url, cancel_url
- customer_email from session user

apps/web/app/api/stripe/webhook/route.ts — POST
- Raw body: `const text = await req.text(); const sig = req.headers.get('stripe-signature')!;`
- stripe.webhooks.constructEvent(text, sig, STRIPE_WEBHOOK_SECRET)
- checkout.session.completed: upsert subscription with tier from metadata or price lookup
- customer.subscription.updated: update tier + currentPeriodEnd
- customer.subscription.deleted: set tier='free', status='cancelled'
- export const dynamic = 'force-dynamic'

## BUILD RULES:
1. All env vars: use process.env.VAR directly (NOT lib/env.ts at module level)
2. Lazy init all clients (db, s3, stripe)
3. export const dynamic = 'force-dynamic' on all API routes
4. next.config.js exists — do NOT create next.config.ts
5. Use nanoid or crypto.randomBytes for ID generation (no nanoid dep needed if using crypto)

## AFTER ALL SPRINTS:
1. Install deps: cd /home/quint/projects/uploadkit && pnpm install
2. Build widget: cd packages/widget && pnpm build (or pnpm --filter @uploadkit/widget build from root)
3. Build app: pnpm --filter @uploadkit/web build — MUST PASS. Fix ALL TypeScript/build errors.
4. git add -A && git commit -m 'feat(backend): UploadKit Wave 29 — DB, Auth, Upload API, File Mgmt, Image Transforms, Widget, Stripe'
5. git push -u origin feat/bolt-backend
6. Mark all tasks done:
```bash
for id in 26c76b1b-6ef7-4053-9e03-9f76f4cc9718 af929d91-8240-4c52-84e7-9b340a9e0cfa 41ac5aed-45b2-47c8-9290-51258f128591 1e95ef95-2401-439f-9382-14fb79180c45 f360444f-8b40-4379-88c0-8e29d9772c7b 6629b857-1ed2-41d5-9668-6a285c752422 c0cd1e2e-ee46-4d78-b9b7-0b5d575256c5; do
  curl -s -X PATCH "https://api.codevier.com/api/playground/tasks/$id" -H 'Content-Type: application/json' -d '{"status":"done"}' | jq '.id,.status'
done
```
7. Post docs to Playground:
```bash
curl -s -X POST "https://api.codevier.com/api/playground/projects/06e73815-3770-48f2-bf83-5db4a94193a4/docs" \
  -H 'Content-Type: application/json' \
  -d '{"title":"UploadKit Backend API Reference","docType":"architecture","content":"# UploadKit API Reference\n\n## Auth\n- POST /api/auth/signup — email/password signup, auto-creates workspace\n- NextAuth /api/auth/[...nextauth] — credentials login\n\n## File Upload (X-API-Key auth)\n- POST /api/v1/upload — multipart, magic bytes validation, R2 storage, size limits by tier\n- GET /api/v1/files — paginated list with mimeType filter\n- GET /api/v1/files/:id — file metadata\n- DELETE /api/v1/files/:id — delete from R2 + DB\n\n## CDN & Transforms\n- GET /cdn/[...key] — public CDN, Sharp transforms (?w,?h,?format,?q,?fit)\n\n## API Keys\n- POST /api/workspaces/api-keys — create key (uk_live_* prefix)\n- GET /api/workspaces/api-keys — list keys\n- DELETE /api/workspaces/api-keys/:id — revoke\n\n## Stripe\n- POST /api/stripe/checkout — create checkout session\n- POST /api/stripe/webhook — Stripe events\n\n## Tiers\n| Tier | Storage | BW | Max File | Transforms |\n|------|---------|-----|----------|------------|\n| Free | 500MB | 1GB | 10MB | No |\n| Indie $9/mo | 5GB | 10GB | 50MB | Yes |\n| Pro $29/mo | 50GB | 100GB | 100MB | Yes |"}'
```
