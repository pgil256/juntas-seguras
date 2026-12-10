import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '../../../../../lib/db/connect';
import { PoolInvitation } from '../../../../../lib/db/models/poolInvitation';
import { getPoolModel } from '../../../../../lib/db/models/pool';
import { PoolMemberRole, PoolMemberStatus } from '../../../../../types/pool';
import { getCurrentUser } from '../../../../../lib/auth';
import { recordActivityLog } from '../../../../../lib/services/activity-log';
import { createNotification } from '../../../../../lib/services/notifications';
import { ActivityType } from '../../../../../types/security';

const Pool = getPoolModel();

/**
 * POST /api/pools/invitations/accept - Accept a pool invitation
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { invitationCode } = body;

    if (!invitationCode || typeof invitationCode !== 'string') {
      return NextResponse.json(
        { error: 'Invitation code is required' },
        { status: 400 }
      );
    }

    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: 'You must be logged in to accept an invitation' },
        { status: userResult.error.status }
      );
    }
    const user = userResult.user;

    await connectToDatabase();

    const invitation = await PoolInvitation.findValidByCode(invitationCode);
    if (!invitation) {
      return NextResponse.json(
        { error: 'Invalid or expired invitation code' },
        { status: 404 }
      );
    }

    // SECURITY: Non-shareable invitations are bound to the invited email address
    const isShareableLink = Boolean(invitation.email?.includes('@shareable.local'));
    if (
      !isShareableLink &&
      invitation.email?.trim().toLowerCase() !== user.email?.trim().toLowerCase()
    ) {
      return NextResponse.json(
        { error: 'This invitation was sent to a different email address' },
        { status: 403 }
      );
    }

    const pool = await Pool.findOne({ id: invitation.poolId });
    if (!pool) {
      return NextResponse.json(
        { error: 'Pool not found' },
        { status: 404 }
      );
    }

    // Check if user is already an active member
    const existingMember = pool.members.find((m: any) => {
      const userIdMatch = m.userId?.toString() === user._id.toString();
      const emailMatchWithUserId =
        m.userId && m.email?.toLowerCase() === user.email.toLowerCase();
      return userIdMatch || emailMatchWithUserId;
    });

    if (existingMember) {
      return NextResponse.json({
        success: true,
        message: 'You are already a member of this pool',
        alreadyMember: true,
        pool: {
          id: pool.id,
          name: pool.name,
          description: pool.description,
        },
      });
    }

    // Check if there is a placeholder member with matching email
    const placeholderMemberIndex = pool.members.findIndex(
      (m: any) => !m.userId && m.email?.toLowerCase() === user.email.toLowerCase()
    );

    if (placeholderMemberIndex !== -1) {
      const placeholderMember = pool.members[placeholderMemberIndex];
      placeholderMember.userId = user._id.toString();
      placeholderMember.name = user.name || placeholderMember.name || invitation.name || 'Member';
      placeholderMember.phone = user.phone || placeholderMember.phone || invitation.phone || '';
      placeholderMember.status = PoolMemberStatus.ACTIVE;
      placeholderMember.joinedDate = new Date();
    } else {
      // Enforce maxMembers limit before adding a brand-new member
      const maxMembers = pool.maxMembers || pool.totalRounds || 20;
      if (pool.members.length >= maxMembers) {
        return NextResponse.json(
          { error: 'This pool has reached its maximum number of members' },
          { status: 409 }
        );
      }

      const maxNumericId = pool.members.reduce(
        (max: number, m: any) => (typeof m.id === 'number' && m.id > max ? m.id : max),
        0
      );
      const maxPosition = pool.members.reduce(
        (max: number, m: any) => (typeof m.position === 'number' && m.position > max ? m.position : max),
        0
      );

      pool.members.push({
        id: maxNumericId + 1,
        userId: user._id.toString(),
        name: user.name || invitation.name || 'Member',
        email: user.email,
        phone: user.phone || invitation.phone || '',
        role: PoolMemberRole.MEMBER,
        status: PoolMemberStatus.ACTIVE,
        joinDate: new Date().toISOString(),
        joinedDate: new Date(),
        contributionAmount: pool.contributionAmount,
        position: maxPosition + 1,
        payoutReceived: false,
        hasReceivedPayout: false,
        paymentsOnTime: 0,
        paymentsMissed: 0,
        missedPayments: 0,
        totalContributed: 0,
      });
    }

    pool.memberCount = pool.members.length;
    await pool.save();

    if (!user.pools.includes(pool.id)) {
      user.pools.push(pool.id);
      await user.save();
    }

    if (!isShareableLink) {
      await invitation.accept(user._id.toString());
    }

    // Record activity directly in MongoDB (no unauthenticated self-fetch)
    await recordActivityLog(
      user._id.toString(),
      ActivityType.POOL_JOIN,
      {
        poolId: pool.id,
        poolName: pool.name,
        invitationId: invitation._id.toString(),
        invitedBy: invitation.invitedBy,
      },
      user.email
    );

    // Notify pool admins directly via notification service
    const admins = pool.members.filter(
      (m: any) => m.role === PoolMemberRole.ADMIN || m.role === PoolMemberRole.CREATOR
    );
    await Promise.allSettled(
      admins
        .filter((admin: any) => admin.userId)
        .map((admin: any) =>
          createNotification({
            userId: admin.userId.toString(),
            type: 'pool',
            message: `${user.name || user.email} has joined ${pool.name}`,
          })
        )
    );

    return NextResponse.json({
      success: true,
      message: 'Successfully joined the pool',
      pool: {
        id: pool.id,
        name: pool.name,
        description: pool.description,
      },
    });
  } catch (error) {
    console.error('Error accepting invitation:', error);
    return NextResponse.json(
      { error: 'Failed to accept invitation' },
      { status: 500 }
    );
  }
}
