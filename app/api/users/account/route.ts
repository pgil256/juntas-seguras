import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '../../../../lib/db/connect';
import { getUserModel } from '../../../../lib/db/models/user';
import { getPoolModel } from '../../../../lib/db/models/pool';
import { getCurrentUser } from '../../../../lib/auth';
import { PoolStatus } from '../../../../types/pool';
import { writeServerAuditLog } from '../../../../lib/audit-server';
import { AuditLogType } from '../../../../types/audit';

/**
 * DELETE /api/users/account
 * Permanently delete the authenticated user's account.
 * Blocks deletion while the user is an active member of an active pool.
 */
export async function DELETE(request: NextRequest) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }
    const user = userResult.user;

    await connectToDatabase();
    const Pool = getPoolModel();
    const UserModel = getUserModel();

    // Prevent deleting an account while actively participating in an in-progress pool
    const activePools = await Pool.find({
      status: PoolStatus.ACTIVE,
      $or: [
        { 'members.userId': user._id.toString() },
        { 'members.email': user.email.toLowerCase() },
      ],
    })
      .select('id name')
      .lean();

    if (activePools.length > 0) {
      return NextResponse.json(
        {
          error:
            'You cannot delete your account while participating in an active savings pool. Complete or leave your active pools first.',
          activePools: activePools.map((p: any) => p.name),
        },
        { status: 409 }
      );
    }

    await writeServerAuditLog({
      userId: user._id.toString(),
      userEmail: user.email,
      type: AuditLogType.ACCOUNT,
      action: 'Account deleted by user',
      metadata: {
        ip: request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || 'unknown',
      },
      success: true,
    });

    await UserModel.findByIdAndDelete(user._id);

    return NextResponse.json({
      success: true,
      message: 'Account deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting account:', error);
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 }
    );
  }
}
