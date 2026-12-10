import { NextRequest, NextResponse } from 'next/server';
import { ActivityType } from '../../../../types/security';
import { getCurrentUser, isSystemAdmin } from '../../../../lib/auth';
import { recordActivityLog, fetchActivityLogs } from '../../../../lib/services/activity-log';

export async function POST(request: NextRequest) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }

    const body = await request.json();
    const { type, metadata = {} } = body;

    if (!type) {
      return NextResponse.json(
        { error: 'Activity type is required' },
        { status: 400 }
      );
    }

    if (!Object.values(ActivityType).includes(type as ActivityType)) {
      return NextResponse.json(
        { error: 'Invalid activity type' },
        { status: 400 }
      );
    }

    const ipAddress =
      request.headers.get('x-real-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';
    const userAgent = request.headers.get('user-agent') || '';

    const activityLog = await recordActivityLog(
      userResult.user._id.toString(),
      type as ActivityType,
      { ...metadata, ipAddress, userAgent },
      userResult.user.email
    );

    return NextResponse.json({
      success: true,
      id: activityLog?.id,
    });
  } catch (error) {
    console.error('Activity log error:', error);
    return NextResponse.json(
      { error: 'Failed to log activity' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedUserId = searchParams.get('userId');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const type = (searchParams.get('type') as ActivityType) || undefined;

    const currentUserId = userResult.user._id.toString();
    const userId =
      isSystemAdmin(userResult.user.email) && requestedUserId
        ? requestedUserId
        : currentUserId;

    const result = await fetchActivityLogs(userId, page, limit, type);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Activity log fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve activity logs' },
      { status: 500 }
    );
  }
}
