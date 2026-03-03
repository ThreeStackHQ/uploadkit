import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXTAUTH_SECRET: z.string().min(32),
  NEXTAUTH_URL: z.string().url(),
  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET_NAME: z.string().min(1),
  STRIPE_SECRET_KEY: z.string().startsWith('sk_'),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_'),
  STRIPE_PRICE_INDIE: z.string().startsWith('price_'),
  STRIPE_PRICE_PRO: z.string().startsWith('price_'),
  RESEND_API_KEY: z.string().startsWith('re_'),
});

export const env = envSchema.parse(process.env);
export type Env = z.infer<typeof envSchema>;
