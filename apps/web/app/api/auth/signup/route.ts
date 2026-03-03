import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { eq } from '@uploadkit/db';
import { getDb, users, workspaces, subscriptions } from '@uploadkit/db';

export const dynamic = 'force-dynamic';

const signupSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  name: z.string().min(2).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json();
    const result = signupSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          status: 'fail',
          message: 'Validation error',
          errors: result.error.issues.map((i) => ({
            field: i.path.join('.'),
            message: i.message,
          })),
        },
        { status: 422 }
      );
    }

    const { email, password, name } = result.data;
    const db = getDb();

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { status: 'fail', message: 'Email already in use' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [user] = await db
      .insert(users)
      .values({ email, name, passwordHash })
      .returning();

    const slug = email.split('@')[0] + '-' + Date.now();
    const [workspace] = await db
      .insert(workspaces)
      .values({ userId: user.id, name: `${name}'s workspace`, slug })
      .returning();

    await db.insert(subscriptions).values({
      userId: user.id,
      tier: 'free',
      status: 'active',
    });

    return NextResponse.json(
      {
        status: 'success',
        data: {
          id: user.id,
          email: user.email,
          name: user.name,
          workspaceId: workspace.id,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { status: 'fail', message: 'Internal server error' },
      { status: 500 }
    );
  }
}
