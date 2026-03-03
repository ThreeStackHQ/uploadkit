import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { getStripe, PLAN_PRICES } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

const checkoutSchema = z.object({
  plan: z.enum(['indie', 'pro']),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const userId = (session.user as any).id as string;

  const body: unknown = await req.json();
  const result = checkoutSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json({ error: 'Invalid plan. Use "indie" or "pro"' }, { status: 422 });
  }

  const { plan } = result.data;
  const priceId = PLAN_PRICES[plan];
  if (!priceId) {
    return NextResponse.json({ error: 'Plan price not configured' }, { status: 400 });
  }

  const stripe = getStripe();
  const baseUrl = process.env.NEXTAUTH_URL ?? 'https://uploadkit.io';

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${baseUrl}/dashboard/settings?billing=success`,
    cancel_url: `${baseUrl}/dashboard/settings?billing=cancelled`,
    metadata: { userId, plan },
  });

  return NextResponse.json({ url: checkoutSession.url });
}
