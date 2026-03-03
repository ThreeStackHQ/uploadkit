/**
 * POST /api/webhooks/stripe
 *
 * [SEC-008] Stripe webhook — MUST use raw body for signature verification.
 * In Next.js App Router, req.text() / req.arrayBuffer() gives the raw body.
 * We do NOT parse JSON before calling constructEvent().
 *
 * [FLOW-004] Handles subscription upgrades → updates storage/BW limits.
 */
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createDb } from '@uploadkit/db';
import { subscriptions, users } from '@uploadkit/db';
import { eq } from 'drizzle-orm';
import { env } from '../../../../lib/env';

const stripe = new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' });
const db = createDb(env.DATABASE_URL);

// Next.js App Router disables body parsing for webhooks by design (no bodyParser config needed)
// We manually read the raw body via req.arrayBuffer()
export async function POST(req: NextRequest) {
  // [SEC-008] Read raw body — DO NOT call req.json() first
  const rawBody = await req.arrayBuffer();
  const rawBuffer = Buffer.from(rawBody);
  const sig = req.headers.get('stripe-signature');

  if (!sig) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    // constructEvent validates the signature against STRIPE_WEBHOOK_SECRET
    event = stripe.webhooks.constructEvent(rawBuffer, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('[stripe-webhook] Signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = sub.customer as string;
        const priceId = sub.items.data[0]?.price?.id ?? '';
        const periodEnd = sub.current_period_end
          ? new Date(sub.current_period_end * 1000)
          : null;

        let tier: 'free' | 'indie' | 'pro' = 'free';
        if (priceId === env.STRIPE_PRICE_INDIE) tier = 'indie';
        else if (priceId === env.STRIPE_PRICE_PRO) tier = 'pro';

        const status: 'active' | 'cancelled' | 'past_due' =
          sub.status === 'active' ? 'active'
          : sub.status === 'past_due' ? 'past_due'
          : 'cancelled';

        // [FLOW-004] Upsert subscription — tier determines storage/BW limits
        await db
          .update(subscriptions)
          .set({
            tier,
            status,
            stripeCustomerId: customerId,
            stripeSubscriptionId: sub.id,
            ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
          })
          .where(eq(subscriptions.stripeCustomerId, customerId));

        console.log(`[stripe-webhook] Subscription ${sub.id} → tier=${tier} status=${status}`);
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = sub.customer as string;
        await db
          .update(subscriptions)
          .set({ tier: 'free', status: 'cancelled' })
          .where(eq(subscriptions.stripeCustomerId, customerId));
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;
        await db
          .update(subscriptions)
          .set({ status: 'past_due' })
          .where(eq(subscriptions.stripeCustomerId, customerId));
        break;
      }

      default:
        // Unhandled events — log and return 200 to prevent Stripe retries
        console.log(`[stripe-webhook] Unhandled event type: ${event.type}`);
    }
  } catch (err) {
    console.error('[stripe-webhook] Handler error:', err);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
