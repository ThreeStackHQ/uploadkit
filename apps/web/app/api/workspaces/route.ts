/**
 * GET  /api/workspaces  — list workspaces for session user
 * POST /api/workspaces  — create a workspace
 * [FLOW-001] Part of: signup → create workspace → API key → upload
 */
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { createDb } from '@uploadkit/db';
import { workspaces, users, subscriptions } from '@uploadkit/db';
import { eq } from 'drizzle-orm';
import { env } from '../../../lib/env';
import { z } from 'zod';

const db = createDb(env.DATABASE_URL);

const authOptions = {
  secret: env.NEXTAUTH_SECRET,
};

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userRows = await db.select().from(users).where(eq(users.email, session.user.email)).limit(1);
  if (!userRows.length) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const workspaceRows = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.userId, userRows[0].id));

  return NextResponse.json({ data: workspaceRows });
}

const CreateWorkspaceSchema = z.object({
  name: z.string().min(1).max(64),
});

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userRows = await db.select().from(users).where(eq(users.email, session.user.email)).limit(1);
  if (!userRows.length) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  const userId = userRows[0].id;

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = CreateWorkspaceSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });

  const slug = slugify(parsed.data.name);
  const [workspace] = await db.insert(workspaces).values({
    userId,
    name: parsed.data.name,
    slug,
  }).returning();

  // Create default free subscription row
  await db.insert(subscriptions).values({ userId }).onConflictDoNothing();

  return NextResponse.json({ data: workspace }, { status: 201 });
}
