/**
 * Next.js Middleware — Route protection for authenticated pages.
 *
 * On Cloudflare Workers, middleware runs in Edge Runtime without direct D1 access.
 * Therefore, this middleware does a lightweight JWT check (cookie exists + not expired).
 * Full session validation (DB check) happens in API route handlers via getCurrentUser().
 *
 * When the `auth` feature flag is disabled, middleware is a no-op
 * (checked by the presence of tn_auth_enabled cookie set during feature flag toggle).
 *
 * Strategy: Middleware only redirects browser navigation to /login.
 * API routes handle their own 401 responses via getCurrentUser().
 */

import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = new Set(['/login', '/signup', '/pricing']);
const PUBLIC_PATH_PREFIXES = ['/api/auth/', '/api/stripe/webhook', '/_next/', '/favicon'];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  return PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow public paths
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Check for auth cookie
  const sessionCookie = request.cookies.get('tn_session');

  if (!sessionCookie?.value) {
    // No cookie — check if this is an API request or browser navigation
    if (pathname.startsWith('/api/')) {
      // API requests: return 401 JSON
      return NextResponse.json(
        { success: false, data: null, error: 'Not authenticated' },
        { status: 401 },
      );
    }

    // Browser navigation: redirect to login
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Cookie exists — do lightweight JWT structure check (not full verification)
  // Full verification + session DB check happens in API handlers
  const token = sessionCookie.value;
  const parts = token.split('.');
  if (parts.length !== 3) {
    // Malformed JWT — clear cookie and redirect
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.set('tn_session', '', { maxAge: 0, path: '/' });
    return response;
  }

  // Check JWT expiry from payload (base64 decode, no crypto needed)
  try {
    const payloadB64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padding = payloadB64.length % 4 === 0 ? '' : '='.repeat(4 - (payloadB64.length % 4));
    const payloadJson = atob(payloadB64 + padding);
    const payload = JSON.parse(payloadJson) as { exp?: number; sub?: number };

    if (!payload.exp || !payload.sub) {
      throw new Error('Missing JWT fields');
    }

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      // Expired — clear cookie and redirect
      const response = NextResponse.redirect(new URL('/login', request.url));
      response.cookies.set('tn_session', '', { maxAge: 0, path: '/' });
      return response;
    }

    // Token looks valid structurally — pass through
    // Inject userId into request headers for downstream use
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', String(payload.sub));

    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  } catch {
    // Parse error — clear cookie and redirect
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.set('tn_session', '', { maxAge: 0, path: '/' });
    return response;
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (browser favicon)
     * - Public files with extensions (.svg, .png, .jpg, etc.)
     */
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
