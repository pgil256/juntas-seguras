import { NextRequest, NextResponse } from 'next/server';
import { confirmAuthenticatorEnrollment } from '../../../../../lib/services/authenticator-enrollment';
import speakeasy from 'speakeasy';
import { ActivityType } from '../../../../../types/security';
import connectToDatabase from '../../../../../lib/db/connect';
import { getUserModel } from '../../../../../lib/db/models/user';
import { getCurrentUser } from '../../../../../lib/auth';
import { recordActivityLog } from '../../../../../lib/services/activity-log';
import { verifyEmailCode, verifyTotpCode } from '../../../../../lib/services/mfa';
import { RateLimiters, getClientIp, resetRateLimit } from '../../../../../lib/utils/rate-limiter';

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimitResult = RateLimiters.mfaVerification(clientIp);
    if (!rateLimitResult.allowed) {
      const retryAfterSeconds = Math.ceil(rateLimitResult.retryAfterMs / 1000);
      return NextResponse.json(
        { error: `Too many verification attempts. Try again in ${retryAfterSeconds}s.` },
        { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
      );
    }

    const { code, recoveryCode, confirmEnrollment } = await request.json();
    const userResult = await getCurrentUser({ requireCompletedSignIn: confirmEnrollment === true });
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }

    const user = userResult.user;

    if (!code && !recoveryCode) {
      return NextResponse.json(
        { error: 'Authentication code or recovery code is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const UserModel = getUserModel();
    const userId = user._id.toString();
    let success = false;
    let usedRecoveryCode = false;

    if (confirmEnrollment === true) {
      success = typeof code === 'string' && await confirmAuthenticatorEnrollment(user, code);
    } else if (recoveryCode) {
      const backupCodes = user.twoFactorAuth?.backupCodes || [];
      if (backupCodes.includes(recoveryCode)) {
        success = true;
        usedRecoveryCode = true;
        await UserModel.findByIdAndUpdate(user._id, {
          $pull: { 'twoFactorAuth.backupCodes': recoveryCode },
          $set: {
            'twoFactorAuth.verified': true,
            'twoFactorAuth.enabled': true,
            pendingMfaVerification: false,
            mfaSetupComplete: true,
          },
        });
      }
    } else if (code && typeof code === 'string') {
      const pendingSecret = user.twoFactorAuth?.pendingTotpSecret;
      if (pendingSecret) {
        success = speakeasy.totp.verify({
          secret: pendingSecret,
          encoding: 'base32',
          token: code.trim(),
          window: 1,
        });
        if (success) {
          await UserModel.findByIdAndUpdate(user._id, {
            $set: {
              'twoFactorAuth.totpSecret': pendingSecret,
              'twoFactorAuth.method': 'app',
              'twoFactorAuth.verified': true,
              'twoFactorAuth.enabled': true,
              pendingMfaVerification: false,
              mfaSetupComplete: true,
            },
            $unset: { 'twoFactorAuth.pendingTotpSecret': '' },
          });
        }
      } else {
        const method = user.twoFactorAuth?.method === 'totp' ? 'app' : user.twoFactorAuth?.method;
        if (method === 'app') {
          success = await verifyTotpCode(userId, code);
        } else {
          success = await verifyEmailCode(userId, code);
        }

        if (success) {
          await UserModel.findByIdAndUpdate(user._id, {
            $set: {
              'twoFactorAuth.verified': true,
              'twoFactorAuth.enabled': true,
              pendingMfaVerification: false,
              mfaSetupComplete: true,
            },
          });
        }
      }
    }

    if (!success) {
      await recordActivityLog(userId, ActivityType.SUSPICIOUS_ACTIVITY, {
        method: user.twoFactorAuth?.method || 'unknown',
        event: 'two_factor_failed',
      }, user.email);

      return NextResponse.json(
        { error: 'Invalid authentication code' },
        { status: 401 }
      );
    }

    resetRateLimit(clientIp, 'mfa');

    await recordActivityLog(userId, ActivityType.TWO_FACTOR_SETUP, {
      usedRecoveryCode,
      method: user.twoFactorAuth?.method || 'unknown',
      verified: true,
    }, user.email);

    return NextResponse.json({
      success: true,
      message: 'Two-factor authentication verified successfully',
    });
  } catch (error) {
    console.error('2FA verification error:', error);
    return NextResponse.json(
      { error: 'Failed to verify two-factor authentication' },
      { status: 500 }
    );
  }
}
