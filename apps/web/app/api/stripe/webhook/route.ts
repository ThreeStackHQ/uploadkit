import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { eq } from '@uploadkit/db';
import { getDb, subscriptions } from '@uploadkit/db';

export const dynamic = 'force-dynamic';

let _stripe: Stripe | null = null;
function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: '2023-10-16' as Stripe.LatestApiVersion,
    });
  }
  return _stripe;
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { status: 'fail', message: 'Missing stripe-signature' },
      { status: 400 }
    );
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch {
    return NextResponse.json(
      { status: 'fail', message: 'Invalid signature' },
      { status: 400 }
    );
  }

  const db = getDb();

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      if (!userId) break;

      const stripeSubscriptionId = session.subscription as string;
      const stripeSub =
        await getStripe().subscriptions.retrieve(stripeSubscriptionId);

      const priceId = stripeSub.items.data[0]?.price.id;
      const tier =
        priceId === process.env.STRIPE_PRICE_PRO ? 'pro' : 'indie';

      await db
        .update(subscriptions)
        .set({
          tier,
          status: 'active',
          stripeCustomerId: session.customer as string,
          stripeSubscriptionId,
          currentPeriodEnd: new Date(stripeSub.current_period_end * 1000),
        })
        .where(eq(subscriptions.userId, userId));
      break;
    }

    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const stripeSubId = sub.id;

      const priceId = sub.items.data[0]?.price.id;
      const tier =
        priceId === process.env.STRIPE_PRICE_PRO ? 'pro' : 'indie';

      const status =
        sub.status === 'active'
          ? 'active'
          : sub.status === 'past_due'
            ? 'past_due'
            : 'cancelled';

      await db
        .update(subscriptions)
        .set({
          tier,
          status,
          currentPeriodEnd: new Date(sub.current_period_end * 1000),
        })
        .where(eq(subscriptions.stripeSubscriptionId, stripeSubId));
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      await db
        .update(subscriptions)
        .set({
          tier: 'free',
          status: 'cancelled',
          stripeSubscriptionId: null,
          currentPeriodEnd: null,
        })
        .where(eq(subscriptions.stripeSubscriptionId, sub.id));
      break;
    }
  }

  return NextResponse.json({ received: true });
}
