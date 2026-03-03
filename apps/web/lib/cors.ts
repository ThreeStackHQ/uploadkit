/**
 * [SEC-005] CORS helpers for /api/v1/* endpoints.
 * [SEC-013] CORS headers on all public API endpoints.
 *
 * For /api/v1/* (public API): we allow all origins but require Bearer auth.
 * For widget embed endpoints: we restrict to ALLOWED_ORIGINS from env.
 */
import { NextRequest, NextResponse } from 'next/server';

const CORS_HEADERS_PUBLIC: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Workspace-Id',
  'Access-Control-Max-Age': '86400',
};

/**
 * Returns CORS headers for /api/v1/* public endpoints.
 * We use `*` here because these routes are authenticated via Bearer token.
 * The widget/browser can call these from any origin.
 */
export function publicCorsHeaders(): Record<string, string> {
  return { ...CORS_HEADERS_PUBLIC };
}

/**
 * Returns CORS headers restricted to ALLOWED_ORIGINS for widget endpoints.
 * Falls back to '*' if ALLOWED_ORIGINS is not set or is '*'.
 */
export function widgetCorsHeaders(req: NextRequest, allowedOrigins: string): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const origins = allowedOrigins === '*'
    ? ['*']
    : allowedOrigins.split(',').map(o => o.trim());

  const allowOrigin = origins.includes('*') || origins.includes(origin)
    ? (origins.includes('*') ? '*' : origin)
    : 'null'; // Deny unknown origins

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Api-Key',
    'Access-Control-Max-Age': '86400',
    ...(allowOrigin !== '*' ? { 'Vary': 'Origin' } : {}),
  };
}

/** Handle OPTIONS preflight for any route */
export function handlePreflight(corsHeaders: Record<string, string>): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

/** Attach CORS headers to an existing response */
export function withCors(res: NextResponse, corsHeaders: Record<string, string>): NextResponse {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(corsHeaders)) {
    headers.set(k, v);
  }
  return new NextResponse(res.body, { status: res.status, headers });
}
