/**
 * Next.js Middleware
 *
 * [SEC-005]  Widget endpoints restrict CORS to ALLOWED_ORIGINS
 * [SEC-013]  /api/v1/* public endpoints get CORS headers (Access-Control-Allow-Origin: *)
 *
 * Auth (NextAuth) protects dashboard routes.
 * /api/v1/* is protected via Bearer API key in route handlers.
 * /api/webhooks/stripe is public (verified by Stripe signature).
 * /api/cron/* is protected via CRON_SECRET in route handlers.
 */
import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from 'next-auth/middleware';

// --- CORS helpers (duplicated here to avoid edge-runtime import issues) ---

function publicCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

function addCorsToResponse(res: NextResponse, headers: Record<string, string>): NextResponse {
  const newHeaders = new Headers(res.headers);
  for (const [k, v] of Object.entries(headers)) {
    newHeaders.set(k, v);
  }
  return new NextResponse(res.body, { status: res.status, statusText: res.statusText, headers: newHeaders });
}

// --- Main middleware ---

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // [SEC-013] Handle OPTIONS preflight for /api/v1/* routes
  if (req.method === 'OPTIONS' && pathname.startsWith('/api/v1/')) {
    return new NextResponse(null, {
      status: 204,
      headers: publicCorsHeaders(),
    });
  }

  // [SEC-013] Inject CORS headers on all /api/v1/* responses
  if (pathname.startsWith('/api/v1/')) {
    const res = NextResponse.next();
    return addCorsToResponse(res, publicCorsHeaders());
  }

  // Dashboard auth via NextAuth
  if (pathname.startsWith('/dashboard/') || pathname === '/dashboard') {
    // Delegate to withAuth
    return (withAuth({ pages: { signIn: '/login' } }) as any)(req);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/api/v1/:path*',
  ],
};
