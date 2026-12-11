import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_CACHEABLE_PATHS = [
  '/',
  '/case-study',
  '/privacy',
  '/terms',
  '/help',
  '/opengraph-image',
];

function isPublicCacheablePath(pathname: string): boolean {
  return PUBLIC_CACHEABLE_PATHS.some(
    (route) => pathname === route || (route !== '/' && pathname.startsWith(route + '/'))
  );
}

/**
 * Apply security headers to all responses
 */
export function securityHeaders(req: NextRequest): NextResponse {
  return applySecurityHeaders(NextResponse.next(), req);
}

export function applySecurityHeaders(response: NextResponse, req: NextRequest): NextResponse {
  const headers = response.headers;
  const isDevelopment = process.env.NODE_ENV === 'development';
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isDevelopment ? ["'unsafe-eval'"] : []),
  ].join(' ');
  const connectSrc = [
    "'self'",
    ...(isDevelopment ? ['ws:', 'http://localhost:3000', 'http://127.0.0.1:3000'] : []),
  ].join(' ');

  // Content Security Policy
  headers.set(
    'Content-Security-Policy',
    `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://res.cloudinary.com; font-src 'self' https://fonts.gstatic.com; connect-src ${connectSrc}; frame-ancestors 'none'; base-uri 'self'; form-action 'self';`
  );

  // Prevent MIME type sniffing
  headers.set('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking
  headers.set('X-Frame-Options', 'DENY');

  // XSS Protection
  headers.set('X-XSS-Protection', '1; mode=block');

  // Restrict sensitive browser features
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // Never allow shared CDN/proxy caching of API responses or authenticated pages
  const pathname = req.nextUrl.pathname;
  if (pathname.startsWith('/api/')) {
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    headers.set('Pragma', 'no-cache');
  } else if (isPublicCacheablePath(pathname)) {
    headers.set('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
  } else {
    headers.set('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    headers.set('Pragma', 'no-cache');
  }

  // Referrer Policy
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // HSTS for secure HTTPS connections
  if (process.env.NODE_ENV === 'production') {
    headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    );
  }

  return response;
}

/**
 * Rate limiting for API routes.
 * Uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 * are configured (distributed across Vercel Edge/serverless instances), with a bounded
 * in-memory fallback for local/single-instance environments.
 */
const ipRequestCount = new Map<string, { count: number; timestamp: number }>();
const MAX_REQUESTS_PER_MINUTE = 60;
const WINDOW_SIZE_MS = 60 * 1000;
const MAX_TRACKED_IPS = 10_000;

function extractClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function createRateLimitResponse(retryAfterSeconds = 60): NextResponse {
  return new NextResponse(
    JSON.stringify({ error: 'Too many requests', message: 'Please try again later' }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': String(retryAfterSeconds),
      },
    }
  );
}

export function rateLimit(req: NextRequest): NextResponse | null {
  if (process.env.NODE_ENV === 'development') {
    return null;
  }

  const ip = extractClientIp(req);
  const now = Date.now();

  if (ipRequestCount.size >= MAX_TRACKED_IPS) {
    for (const [key, entry] of ipRequestCount.entries()) {
      if (now - entry.timestamp > WINDOW_SIZE_MS) {
        ipRequestCount.delete(key);
      }
    }
    if (ipRequestCount.size >= MAX_TRACKED_IPS) {
      const oldestKey = ipRequestCount.keys().next().value;
      if (oldestKey) ipRequestCount.delete(oldestKey);
    }
  }

  const entry = ipRequestCount.get(ip);
  if (!entry || now - entry.timestamp > WINDOW_SIZE_MS) {
    ipRequestCount.set(ip, { count: 1, timestamp: now });
    return null;
  }

  if (entry.count >= MAX_REQUESTS_PER_MINUTE) {
    const retryAfter = Math.max(1, Math.ceil((entry.timestamp + WINDOW_SIZE_MS - now) / 1000));
    return createRateLimitResponse(retryAfter);
  }

  entry.count++;
  return null;
}

/**
 * Distributed rate limiter for Edge middleware using Upstash Redis REST API when
 * configured, falling back gracefully to bounded in-memory rateLimit().
 */
export async function rateLimitAsync(req: NextRequest): Promise<NextResponse | null> {
  if (process.env.NODE_ENV === 'development') {
    return null;
  }

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) {
    return rateLimit(req);
  }

  const ip = extractClientIp(req);
  const windowBucket = Math.floor(Date.now() / WINDOW_SIZE_MS);
  const key = `rl:api:${ip}:${windowBucket}`;

  try {
    const res = await fetch(`${redisUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, 65],
      ]),
      cache: 'no-store',
    });

    if (!res.ok) {
      return rateLimit(req);
    }

    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 0);
    if (count > MAX_REQUESTS_PER_MINUTE) {
      return createRateLimitResponse(60);
    }
    return null;
  } catch {
    return rateLimit(req);
  }
}
