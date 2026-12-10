import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '../../../../../lib/db/connect';
import { PoolInvitation } from '../../../../../lib/db/models/poolInvitation';
import { getCurrentUser } from '../../../../../lib/auth';
import { recordActivityLog } from '../../../../../lib/services/activity-log';
import { ActivityType } from '../../../../../types/security';

/**
 * POST /api/pools/invitations/reject - Reject a pool invitation
 */
export async function POST(request: NextRequest) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: 'You must be logged in to reject an invitation' },
        { status: userResult.error.status }
      );
    }
    const user = userResult.user;

    const body = await request.json();
    const { invitationCode, reason } = body;

    if (!invitationCode || typeof invitationCode !== 'string') {
      return NextResponse.json(
        { error: 'Invitation code is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const invitation = await PoolInvitation.findValidByCode(invitationCode);
    if (!invitation) {
      return NextResponse.json(
        { error: 'Invalid or expired invitation code' },
        { status: 404 }
      );
    }

    // SECURITY: Shareable invite links cannot be killed by rejecting them, and
    // personal invitations can only be rejected by the invited email address.
    if (invitation.email?.includes('@shareable.local')) {
      return NextResponse.json(
        { error: 'Shareable invitation links cannot be rejected' },
        { status: 400 }
      );
    }

    if (invitation.email?.trim().toLowerCase() !== user.email?.trim().toLowerCase()) {
      return NextResponse.json(
        { error: 'You do not have permission to reject this invitation' },
        { status: 403 }
      );
    }

    await invitation.reject(typeof reason === 'string' ? reason : undefined);

    await recordActivityLog(
      user._id.toString(),
      ActivityType.PROFILE_UPDATE,
      {
        event: 'pool_invitation_rejected',
        poolId: invitation.poolId,
        invitationId: invitation._id.toString(),
        reason: typeof reason === 'string' ? reason : undefined,
      },
      user.email
    );

    return NextResponse.json({
      success: true,
      message: 'Invitation rejected successfully',
    });
  } catch (error) {
    console.error('Error rejecting invitation:', error);
    return NextResponse.json(
      { error: 'Failed to reject invitation' },
      { status: 500 }
    );
  }
}
