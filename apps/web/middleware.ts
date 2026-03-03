import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';

const protectedPaths = ['/files', '/usage', '/api-keys', '/settings'];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default (auth as any)((req: NextRequest & { auth?: unknown }) => {
  const { pathname } = req.nextUrl;
  const isProtected = protectedPaths.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );

  if (!req.auth && isProtected) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
});

export const config = {
  matcher: ['/files/:path*', '/usage/:path*', '/api-keys/:path*', '/settings/:path*'],
};
