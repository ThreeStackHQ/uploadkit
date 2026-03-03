/* eslint-disable @typescript-eslint/no-explicit-any */
import NextAuth from 'next-auth';
import type { NextAuthConfig, Session } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { db } from '@uploadkit/db';
import { users, workspaces } from '@uploadkit/db';
import { eq } from '@uploadkit/db';
import { NextResponse } from 'next/server';

const authConfig: NextAuthConfig = {
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: '/login' },
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = credentials.email as string;
        const password = credentials.password as string;
        try {
          const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
          if (!user) return null;
          const valid = await bcrypt.compare(password, user.passwordHash);
          if (!valid) return null;
          const [workspace] = await db.select().from(workspaces).where(eq(workspaces.userId, user.id)).limit(1);
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            workspaceId: workspace?.id ?? '',
          };
        } catch {
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }: any) {
      if (user) {
        token.id = user.id;
        token.workspaceId = user.workspaceId;
      }
      return token;
    },
    async session({ session, token }: any) {
      if (token?.id) {
        session.user.id = token.id;
        session.user.workspaceId = token.workspaceId;
      }
      return session;
    },
  },
};

// Use any to avoid next-auth v5 beta type inference issues with isolatedModules
const _nextAuth = NextAuth(authConfig) as any;

export const handlers: { GET: any; POST: any } = _nextAuth.handlers;
export const auth: ((...args: any[]) => Promise<Session | null>) & ((...args: any[]) => any) = _nextAuth.auth;
export const signIn: (...args: any[]) => Promise<any> = _nextAuth.signIn;
export const signOut: (...args: any[]) => Promise<any> = _nextAuth.signOut;

type AuthSession = { user: { id: string; workspaceId: string; email: string; name?: string | null } };

// Helper: get session or throw
export async function requireSession(): Promise<AuthSession> {
  const session = await (_nextAuth.auth as () => Promise<Session | null>)();
  if (!session?.user) throw new Error('Unauthorized');
  return session as any as AuthSession;
}

// Helper: unauthorized response
export function unauthorizedResponse() {
  return NextResponse.json({ status: 'fail', message: 'Unauthorized' }, { status: 401 });
}
