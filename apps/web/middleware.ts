import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default (auth as any)((req: NextRequest & { auth?: unknown }) => {
  if (!req.auth && req.nextUrl.pathname.startsWith('/dashboard')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('callbackUrl', req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
});

export const config = {
  matcher: ['/dashboard/:path*'],
};
