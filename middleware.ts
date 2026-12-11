import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { applySecurityHeaders, rateLimitAsync } from './middleware/security';

// Public page routes that do not require authentication
const publicPageRoutes = [
  '/',
  '/auth/signin',
  '/auth/signup',
  '/auth/error',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/case-study',
  '/help',
  '/help/documentation',
  '/help/contact',
  '/opengraph-image',
  '/privacy',
  '/terms',
];

// Public API routes (unauthenticated auth flows + health check)
const publicApiRoutes = [
  '/api/health',
  '/api/auth/signin',
  '/api/auth/signout',
  '/api/auth/callback',
  '/api/auth/session',
  '/api/auth/csrf',
  '/api/auth/providers',
  '/api/auth/error',
  '/api/auth/register',
  '/api/auth/verify',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/send-verification-code',
  '/api/auth/check-token',
];

// API routes allowed while a user has a pending MFA challenge
const mfaPendingAllowedApiRoutes = [
  '/api/auth/verify-mfa',
  '/api/auth/resend-mfa',
  '/api/auth/signout',
  '/api/auth/session',
  '/api/auth/csrf',
];

// Explicit static asset extensions allowed without auth (prevents dot-in-path auth bypass)
const STATIC_ASSET_REGEX = /\.(?:ico|png|jpg|jpeg|gif|webp|avif|svg|css|js|map|woff|woff2|ttf|eot|txt|xml|json)$/i;

function matchesRouteList(pathname: string, routes: string[]): boolean {
  return routes.some((route) =>
    route === '/'
      ? pathname === '/'
      : pathname === route || pathname.startsWith(route + '/')
  );
}

export default async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const secureResponse = (response: NextResponse) =>
    applySecurityHeaders(response, request);

  // Webhooks and scheduled cron jobs authenticate via signature or CRON_SECRET, not cookies.
  // The route handlers themselves verify signatures/secrets before trusting any input.
  if (pathname.startsWith('/api/webhooks/') || pathname.startsWith('/api/cron/')) {
    return secureResponse(NextResponse.next());
  }

  if (pathname.startsWith('/api/')) {
    const limitedResponse = await rateLimitAsync(request);
    if (limitedResponse) {
      return secureResponse(limitedResponse);
    }
  }

  // Allow static files and Next.js internal routes (never bypass auth for dotted API paths)
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/images') ||
    pathname.startsWith('/favicon') ||
    (!pathname.startsWith('/api/') && STATIC_ASSET_REGEX.test(pathname))
  ) {
    return secureResponse(NextResponse.next());
  }

  // Allow explicitly public page & API routes
  if (
    matchesRouteList(pathname, publicPageRoutes) ||
    matchesRouteList(pathname, publicApiRoutes)
  ) {
    return secureResponse(NextResponse.next());
  }

  // Allow unauthenticated POST to /api/support/tickets (public contact form)
  if (pathname === '/api/support/tickets' && request.method === 'POST') {
    return secureResponse(NextResponse.next());
  }

  try {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token) {
      if (pathname.startsWith('/api/')) {
        return secureResponse(
          new NextResponse(
            JSON.stringify({ error: 'Authentication required' }),
            { status: 401, headers: { 'content-type': 'application/json' } }
          )
        );
      }

      const signInUrl = new URL('/auth/signin', request.url);
      signInUrl.searchParams.set('callbackUrl', pathname);
      return secureResponse(NextResponse.redirect(signInUrl));
    }

    // Enforce pending MFA challenge across both page and API routes
    if (token.requiresMfa) {
      if (pathname === '/mfa/verify' || matchesRouteList(pathname, mfaPendingAllowedApiRoutes)) {
        return secureResponse(NextResponse.next());
      }

      if (pathname.startsWith('/api/')) {
        return secureResponse(
          new NextResponse(
            JSON.stringify({ error: 'MFA verification required', requiresMfa: true }),
            { status: 403, headers: { 'content-type': 'application/json' } }
          )
        );
      }

      return secureResponse(NextResponse.redirect(new URL('/mfa/verify', request.url)));
    }

    return secureResponse(NextResponse.next());
  } catch (error) {
    console.error('Middleware error:', error);
    // SECURITY: Never fail-open
    if (pathname.startsWith('/api/')) {
      return secureResponse(
        new NextResponse(
          JSON.stringify({ error: 'Authentication error' }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        )
      );
    }

    const signInUrl = new URL('/auth/signin', request.url);
    signInUrl.searchParams.set('error', 'SessionError');
    return secureResponse(NextResponse.redirect(signInUrl));
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};
