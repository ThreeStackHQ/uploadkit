import Stripe from 'stripe';

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? 'sk_test_placeholder', {
      apiVersion: '2023-10-16' as Stripe.LatestApiVersion,
    });
  }
  return _stripe;
}

export const PLAN_PRICES: Record<string, string> = {
  indie: process.env.STRIPE_PRICE_INDIE ?? '',
  pro: process.env.STRIPE_PRICE_PRO ?? '',
};
