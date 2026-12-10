import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import connectToDatabase from '../../../../lib/db/connect';
import getAuditLogModel from '../../../../lib/db/models/auditLog';
import { getCurrentUser, isSystemAdmin } from '../../../../lib/auth';
import { AuditLogType } from '../../../../types/audit';

// POST /api/audit/log - Create a new audit log entry (system admins only;
// application handlers write directly via lib/audit.ts to prevent client forgery)
export async function POST(request: NextRequest) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }

    if (!isSystemAdmin(userResult.user.email)) {
      return NextResponse.json(
        { error: 'Forbidden: audit logs cannot be submitted directly by non-admin clients' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { type, action, metadata, poolId, success, errorMessage } = body;

    if (!type || !action) {
      return NextResponse.json(
        { error: 'Type and action are required' },
        { status: 400 }
      );
    }

    if (!Object.values(AuditLogType).includes(type as AuditLogType)) {
      return NextResponse.json(
        { error: 'Invalid audit log type' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const AuditLogModel = getAuditLogModel();
    const user = userResult.user;
    const userId = user._id.toString();

    const ip =
      request.headers.get('x-real-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';
    const userAgent = request.headers.get('user-agent') || 'unknown';

    const auditLog = await AuditLogModel.create({
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      userId,
      userEmail: user.email,
      type,
      action,
      ip,
      userAgent,
      metadata: metadata || {},
      poolId,
      success: success !== undefined ? success : true,
      errorMessage,
    });

    return NextResponse.json({
      success: true,
      log: auditLog,
    });
  } catch (error: any) {
    console.error('Error creating audit log:', error);
    return NextResponse.json(
      { error: 'Failed to create audit log entry' },
      { status: 500 }
    );
  }
}

// GET /api/audit/log - Query audit logs
export async function GET(request: NextRequest) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }

    const currentUser = userResult.user;
    const isAdmin = isSystemAdmin(currentUser.email);

    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const poolId = searchParams.get('poolId');
    const type = searchParams.get('type');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10), 1), 100);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

    const query: any = {};

    if (isAdmin && userId) {
      query.userId = userId;
    } else if (!isAdmin) {
      query.userId = currentUser._id.toString();
    }

    if (poolId) {
      query.poolId = poolId;
    }

    if (type) {
      const types = type.split(',');
      query.type = types.length > 1 ? { $in: types } : type;
    }

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = startDate;
      if (endDate) query.timestamp.$lte = endDate;
    }

    await connectToDatabase();
    const AuditLogModel = getAuditLogModel();

    const total = await AuditLogModel.countDocuments(query);
    const logs = await AuditLogModel.find(query)
      .sort({ timestamp: -1 })
      .skip(offset)
      .limit(limit);

    return NextResponse.json({
      success: true,
      logs,
      total,
    });
  } catch (error: any) {
    console.error('Error querying audit logs:', error);
    return NextResponse.json(
      { error: 'Failed to query audit logs' },
      { status: 500 }
    );
  }
}
