# UploadKit

File upload + image transforms + CDN storage SaaS. $9/mo vs Uploadcare $25/mo.

## Stack

- Turborepo monorepo (pnpm workspaces)
- Next.js 14 App Router + TypeScript strict
- TailwindCSS + shadcn/ui
- Drizzle ORM + PostgreSQL
- Cloudflare R2 (CDN storage)
- Vanilla JS widget (<5KB IIFE)
- Stripe payments
- Resend emails

## Getting Started

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```
