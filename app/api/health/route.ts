import { NextResponse } from 'next/server';
import { healthCheck } from '../../../lib/db/connect';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/health
 * Lightweight operational health probe for uptime monitoring and load balancers.
 */
export async function GET() {
  const startedAt = Date.now();
  try {
    const db = await healthCheck();
    const ok = db.status === 'healthy';

    return NextResponse.json(
      {
        status: ok ? 'ok' : 'degraded',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        checks: {
          database: db.status,
          latencyMs: Date.now() - startedAt,
        },
      },
      { status: ok ? 200 : 503 }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        checks: {
          database: 'unhealthy',
          latencyMs: Date.now() - startedAt,
        },
      },
      { status: 503 }
    );
  }
}
