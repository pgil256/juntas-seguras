import { NextRequest } from 'next/server';
import connectToDatabase from '../../../../../lib/db/connect';
import { Pool } from '../../../../../lib/db/models/pool';
import { TransactionType, PoolMember, RoundPayment } from '../../../../../types/pool';
import { getCurrentUser } from '../../../../../lib/auth';
import { findPoolById, isPoolMember, isPoolAdmin } from '../../../../../lib/auth/pool-access';
import { ApiErrors, successResponse, errorResponse } from '../../../../../lib/api';
import { writeServerAuditLog } from '../../../../../lib/audit-server';
import { AuditLogType } from '../../../../../types/audit';

interface Params {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/pools/[id]/round-payout
 * Get the current round's payout status and recipient info
 */
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return errorResponse(userResult.error.message, { status: userResult.error.status });
    }
    const user = userResult.user;

    const { id } = await params;
    await connectToDatabase();

    const pool = await findPoolById(id);
    if (!pool) {
      return ApiErrors.notFound('Pool');
    }

    if (!isPoolMember(pool, user)) {
      return ApiErrors.notMember();
    }

    const currentRound = pool.currentRound || 1;
    const winner = pool.members.find((m: PoolMember) => m.position === currentRound);

    const payments: RoundPayment[] = pool.currentRoundPayments || [];
    const memberCount = pool.members?.length || 0;
    const allVerified =
      memberCount > 0 &&
      payments.length >= memberCount &&
      payments.every((p: RoundPayment) => p.status === 'admin_verified' || p.status === 'excused');

    const verifiedAmount = payments
      .filter((p: RoundPayment) => p.status === 'admin_verified')
      .reduce((sum: number, p: RoundPayment) => sum + p.amount, 0);

    return successResponse({
      currentRound,
      potAmount: pool.contributionAmount * memberCount,
      verifiedAmount,
      payoutStatus: pool.currentRoundPayoutStatus || 'pending_collection',
      payoutCompletedAt: pool.currentRoundPayoutCompletedAt,
      payoutMethod: pool.currentRoundPayoutMethod,
      payoutNotes: pool.currentRoundPayoutNotes,
      allVerified,
      winner: winner
        ? {
            id: winner.id,
            name: winner.name,
            email: winner.email,
            payoutMethods: winner.payoutMethods,
          }
        : null,
    });
  } catch (error) {
    console.error('Error fetching payout info:', error);
    return ApiErrors.internalError('Failed to fetch payout info');
  }
}

/**
 * POST /api/pools/[id]/round-payout
 * Confirm that the P2P payout has been sent to the round recipient.
 * Uses an atomic state guard (currentRound + ready_to_pay) to prevent double-payout races.
 */
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return errorResponse(userResult.error.message, { status: userResult.error.status });
    }
    const user = userResult.user;

    const { id } = await params;
    const body = await request.json();
    const { method, notes } = body;

    if (!method) {
      return ApiErrors.badRequest('Payment method is required');
    }

    const validMethods = ['venmo', 'cashapp', 'paypal', 'zelle', 'cash', 'other'];
    if (!validMethods.includes(method)) {
      return ApiErrors.badRequest('Invalid payment method');
    }

    await connectToDatabase();

    const pool = await findPoolById(id);
    if (!pool) {
      return ApiErrors.notFound('Pool');
    }

    if (!isPoolMember(pool, user)) {
      return ApiErrors.notMember();
    }

    if (!isPoolAdmin(pool, user)) {
      return ApiErrors.notAdmin();
    }

    const payoutStatus = pool.currentRoundPayoutStatus;
    if (payoutStatus !== 'ready_to_pay') {
      if (payoutStatus === 'paid' || payoutStatus === 'completed') {
        return ApiErrors.badRequest('Payout has already been completed');
      }
      return ApiErrors.badRequest('All payments must be verified before payout');
    }

    const currentRound = pool.currentRound || 1;
    const winner = pool.members.find((m: PoolMember) => m.position === currentRound);
    if (!winner) {
      return ApiErrors.badRequest('Could not find recipient for current round');
    }

    const potAmount = pool.contributionAmount * pool.members.length;
    const now = new Date();
    const transaction = {
      id: (pool.transactions?.length || 0) + 1,
      type: TransactionType.PAYOUT,
      amount: potAmount,
      date: now.toISOString(),
      member: winner.name,
      status: 'completed',
      round: currentRound,
      actualPayoutDate: now.toISOString(),
      wasEarlyPayout: false,
    };

    const winnerIndex = pool.members.findIndex((m: PoolMember) => m.id === winner.id);

    // Atomic state-machine guard prevents concurrent double-payouts
    const updatedPool = await Pool.findOneAndUpdate(
      {
        _id: pool._id,
        currentRound,
        currentRoundPayoutStatus: 'ready_to_pay',
      },
      {
        $set: {
          currentRoundPayoutStatus: 'paid',
          currentRoundPayoutCompletedAt: now,
          currentRoundPayoutMethod: method,
          currentRoundPayoutNotes: typeof notes === 'string' ? notes.slice(0, 500) : undefined,
          currentRoundPayoutConfirmedBy: user._id,
          [`members.${winnerIndex}.payoutReceived`]: true,
          [`members.${winnerIndex}.hasReceivedPayout`]: true,
          [`members.${winnerIndex}.payoutDate`]: now.toISOString(),
        },
        $push: {
          transactions: transaction,
        },
      },
      { new: true }
    );

    if (!updatedPool) {
      return ApiErrors.badRequest('Payout has already been processed or round state changed');
    }

    await writeServerAuditLog({
      userId: user._id.toString(),
      userEmail: user.email,
      type: AuditLogType.PAYMENT_PAYOUT,
      action: 'Round payout confirmed',
      metadata: {
        round: currentRound,
        amount: potAmount,
        method,
        recipient: winner.name,
        recipientMemberId: winner.id,
      },
      poolId: pool.id || id,
      success: true,
    });

    return successResponse({
      payoutStatus: 'paid',
      payoutCompletedAt: now,
      payoutMethod: method,
      transaction,
    });
  } catch (error) {
    console.error('Error confirming payout:', error);
    return ApiErrors.internalError('Failed to confirm payout');
  }
}

/**
 * PUT /api/pools/[id]/round-payout
 * Advance to the next round after payout is complete.
 * Uses an atomic state guard (currentRound + paid) to prevent double-advancing.
 */
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return errorResponse(userResult.error.message, { status: userResult.error.status });
    }
    const user = userResult.user;

    const { id } = await params;
    await connectToDatabase();

    const pool = await findPoolById(id);
    if (!pool) {
      return ApiErrors.notFound('Pool');
    }

    if (!isPoolMember(pool, user)) {
      return ApiErrors.notMember();
    }

    if (!isPoolAdmin(pool, user)) {
      return ApiErrors.notAdmin();
    }

    if (pool.currentRoundPayoutStatus !== 'paid') {
      return ApiErrors.badRequest('Payout must be completed before advancing');
    }

    const currentRound = pool.currentRound || 1;
    const nextRound = currentRound + 1;
    const totalRounds = pool.totalRounds || pool.members.length;

    const calculateNextPayoutDate = () => {
      const nextDate = new Date();
      const frequency = pool.frequency?.toLowerCase() || 'weekly';

      switch (frequency) {
        case 'weekly':
          nextDate.setDate(nextDate.getDate() + 7);
          break;
        case 'biweekly':
          nextDate.setDate(nextDate.getDate() + 14);
          break;
        case 'monthly':
          nextDate.setMonth(nextDate.getMonth() + 1);
          break;
        default:
          nextDate.setDate(nextDate.getDate() + 7);
      }

      return nextDate.toISOString();
    };

    const updateData: Record<string, unknown> = {
      currentRound: nextRound,
      currentCycle: nextRound,
      currentRoundPayoutStatus: 'pending_collection',
      currentRoundPayments: [],
      currentRoundPayoutCompletedAt: null,
      currentRoundPayoutMethod: null,
      currentRoundPayoutNotes: null,
      currentRoundPayoutConfirmedBy: null,
      nextPayoutDate: calculateNextPayoutDate(),
    };

    if (nextRound > totalRounds) {
      updateData.status = 'completed';
    }

    const updatedPool = await Pool.findOneAndUpdate(
      {
        _id: pool._id,
        currentRound,
        currentRoundPayoutStatus: 'paid',
      },
      { $set: updateData },
      { new: true }
    );

    if (!updatedPool) {
      return ApiErrors.badRequest('Round has already been advanced');
    }

    return successResponse({
      currentRound: nextRound,
      isComplete: nextRound > totalRounds,
      nextPayoutDate: updatedPool.nextPayoutDate,
    });
  } catch (error) {
    console.error('Error advancing round:', error);
    return ApiErrors.internalError('Failed to advance round');
  }
}
