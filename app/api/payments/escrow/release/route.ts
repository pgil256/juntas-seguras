import { NextRequest, NextResponse } from 'next/server';
import { TransactionStatus, TransactionType } from '../../../../../types/payment';
import { getCurrentUser } from '../../../../../lib/auth';
import { findPoolById, isPoolMember, isPoolAdmin } from '../../../../../lib/auth/pool-access';
import connectToDatabase from '../../../../../lib/db/connect';
import { getPaymentModel, generatePaymentId } from '../../../../../lib/db/models/payment';
import { getPoolModel } from '../../../../../lib/db/models/pool';
import { writeServerAuditLog } from '../../../../../lib/audit-server';
import { AuditLogType } from '../../../../../types/audit';

interface ReleaseRequest {
  paymentId: string;
  poolId: string;
  releaseNow: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }
    const requestingUser = userResult.user;

    const body = (await request.json()) as ReleaseRequest;
    const { paymentId, poolId, releaseNow } = body;

    if (!paymentId || !poolId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const Payment = getPaymentModel();
    const Pool = getPoolModel();

    const payment = await Payment.findOne({ paymentId, poolId });
    if (!payment) {
      return NextResponse.json(
        { error: 'Payment not found' },
        { status: 404 }
      );
    }

    if (
      payment.type !== TransactionType.ESCROW ||
      (payment.status !== TransactionStatus.ESCROWED &&
        payment.status !== TransactionStatus.PENDING)
    ) {
      return NextResponse.json(
        { error: 'Payment is not pending release' },
        { status: 400 }
      );
    }

    const pool = await findPoolById(poolId);
    if (!pool) {
      return NextResponse.json(
        { error: 'Pool not found' },
        { status: 404 }
      );
    }

    if (!isPoolMember(pool, requestingUser)) {
      return NextResponse.json(
        { error: 'You are not a member of this pool' },
        { status: 403 }
      );
    }

    if (!isPoolAdmin(pool, requestingUser)) {
      return NextResponse.json(
        { error: 'Only pool administrators can release held round records' },
        { status: 403 }
      );
    }

    if (!releaseNow) {
      return NextResponse.json({
        success: true,
        payment: {
          id: payment.paymentId,
          amount: payment.amount,
          status: payment.status,
          poolId: payment.poolId,
          releaseDate: payment.releaseDate,
        },
        message: 'Payment can be released',
      });
    }

    const now = new Date();
    const releasePaymentId = generatePaymentId();

    // Atomic state transition prevents concurrent double-releases
    const lockedPayment = await Payment.findOneAndUpdate(
      {
        _id: payment._id,
        status: { $in: [TransactionStatus.ESCROWED, TransactionStatus.PENDING] },
      },
      {
        $set: {
          status: TransactionStatus.RELEASED,
          processedAt: now,
          releasedAt: now,
          releasedBy: requestingUser._id,
        },
      },
      { new: true }
    );

    if (!lockedPayment) {
      return NextResponse.json(
        { error: 'Payment has already been released' },
        { status: 409 }
      );
    }

    // Atomically increment tracked pool total
    await Pool.findByIdAndUpdate(pool._id, {
      $inc: { totalAmount: lockedPayment.amount },
    });

    const releaseRecord = new Payment({
      paymentId: releasePaymentId,
      userId: lockedPayment.userId,
      poolId: lockedPayment.poolId,
      amount: lockedPayment.amount,
      currency: lockedPayment.currency,
      type: TransactionType.ESCROW_RELEASE,
      status: TransactionStatus.COMPLETED,
      description: `Confirmed release for payment ${paymentId}`,
      member: lockedPayment.member,
      relatedPaymentId: paymentId,
      processedAt: now,
      releasedBy: requestingUser._id,
    });
    await releaseRecord.save();

    await writeServerAuditLog({
      userId: requestingUser._id.toString(),
      userEmail: requestingUser.email,
      type: AuditLogType.PAYMENT_ESCROW_RELEASE,
      action: 'Round funds release recorded',
      metadata: {
        poolId,
        amount: lockedPayment.amount,
        paymentId,
        releasePaymentId,
      },
      poolId,
      success: true,
    });

    return NextResponse.json({
      success: true,
      payment: {
        id: releaseRecord.paymentId,
        amount: releaseRecord.amount,
        status: releaseRecord.status,
        type: releaseRecord.type,
        processedAt: releaseRecord.processedAt,
      },
      message: 'Payment release recorded successfully',
    });
  } catch (error) {
    console.error('Release recording error:', error);
    return NextResponse.json(
      { error: 'Failed to record payment release' },
      { status: 500 }
    );
  }
}
