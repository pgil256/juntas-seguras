import { NextResponse } from 'next/server';
import { getCurrentUser } from '../../../../lib/auth';

/**
 * Clients may check verified session status after MFA completes.
 * SECURITY: Never clears pendingMfaVerification here — MFA completion is only
 * recorded through verified MFA endpoints.
 */
export async function POST() {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }

    if (userResult.user.pendingMfaVerification) {
      return NextResponse.json(
        { error: 'Verification is still pending' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Session verified',
      mfaVerified: true,
    });
  } catch (error) {
    console.error('Error verifying session:', error);
    return NextResponse.json(
      { error: 'Failed to verify session' },
      { status: 500 }
    );
  }
}
