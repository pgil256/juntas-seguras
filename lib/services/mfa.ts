import crypto from 'crypto';
import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import nodemailer from 'nodemailer';
import connectToDatabase from '../db/connect';
import { getUserModel } from '../db/models/user';
import { isValidObjectId } from '../utils/objectId';
import { sendEmail } from '../email/index';

// Email configuration
const createTransporter = () => {
  if (process.env.SMTP_URL) return nodemailer.createTransport(process.env.SMTP_URL);
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
    console.warn('[MFA] Email credentials not configured - emails will not be sent');
    return null;
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });
};

let transporter: nodemailer.Transporter | null = null;
const getTransporter = () => {
  if (!transporter) {
    transporter = createTransporter();
  }
  return transporter;
};

// Generate a cryptographically secure random 6-digit code
function generateEmailCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

function timingSafeCodeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Send verification code via email
export async function sendEmailVerificationCode(userId: string): Promise<boolean> {
  try {
    if (!isValidObjectId(userId)) {
      console.error('[MFA] Invalid user ID format:', userId);
      return false;
    }

    await connectToDatabase();
    const UserModel = getUserModel();
    const user = await UserModel.findById(userId);

    if (!user || !user.email) {
      console.error('User not found or email not set for user:', userId);
      return false;
    }

    let verificationCode: string;
    let isReusingCode = false;

    if (user.twoFactorAuth?.temporaryCode && user.twoFactorAuth?.codeGeneratedAt) {
      const codeGeneratedAt = new Date(user.twoFactorAuth.codeGeneratedAt);
      const codeAgeInMinutes = (Date.now() - codeGeneratedAt.getTime()) / (1000 * 60);

      if (codeAgeInMinutes < 2) {
        verificationCode = user.twoFactorAuth.temporaryCode;
        isReusingCode = true;
      } else {
        verificationCode = generateEmailCode();
      }
    } else {
      verificationCode = generateEmailCode();
    }

    if (!isReusingCode) {
      const updateResult = await UserModel.findByIdAndUpdate(
        user._id,
        {
          $set: {
            'twoFactorAuth.temporaryCode': verificationCode,
            'twoFactorAuth.codeGeneratedAt': new Date().toISOString(),
            pendingMfaVerification: true,
          },
        },
        { new: true }
      );

      if (!updateResult) {
        console.error('Failed to update user with verification code');
        return false;
      }
    } else if (!user.pendingMfaVerification) {
      await UserModel.findByIdAndUpdate(user._id, {
        $set: { pendingMfaVerification: true },
      });
    }

    try {
      const subject = 'Your Juntas Seguras Verification Code';
      const text = `Your verification code for Juntas Seguras is: ${verificationCode}\n\nThis code will expire in 10 minutes.`;
      const html = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Juntas Seguras Verification</h2>
            <p>Your verification code is:</p>
            <div style="background-color: #f4f4f4; padding: 12px; font-size: 24px; font-weight: bold; text-align: center; letter-spacing: 4px;">
              ${verificationCode}
            </div>
            <p>This code will expire in 10 minutes.</p>
          </div>
        `;

      if (process.env.RESEND_API_KEY) {
        const res = await sendEmail({ to: user.email, subject, text, html });
        if (!res.success) {
          console.error('[MFA] Resend delivery failed:', res.error);
          return false;
        }
      } else {
        const emailTransporter = getTransporter();
        if (!emailTransporter) {
          console.error('[MFA] Email transporter not configured. Cannot deliver verification code.');
          return process.env.NODE_ENV === 'test';
        }
        await emailTransporter.sendMail({
          from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
          to: user.email,
          subject,
          text,
          html,
        });
      }
    } catch (emailError: any) {
      console.error('[MFA] Failed to send email:', {
        message: emailError.message,
        code: emailError.code,
        command: emailError.command,
      });
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error setting email verification code:', error);
    return false;
  }
}

// Verify email code
export async function verifyEmailCode(userId: string, code: string): Promise<boolean> {
  try {
    if (!isValidObjectId(userId)) {
      console.error('[MFA] Invalid user ID format for verifyEmailCode:', userId);
      return false;
    }

    await connectToDatabase();
    const UserModel = getUserModel();
    const user = await UserModel.findById(userId);

    if (!user || !user.twoFactorAuth?.enabled) {
      console.error('User not found or MFA not enabled for user:', userId);
      return false;
    }

    const storedCode = user.twoFactorAuth.temporaryCode?.trim();
    const inputCode = code?.trim();

    if (!storedCode) {
      console.error('[MFA] No temporary code found for user:', userId);
      return false;
    }

    if (!inputCode || !timingSafeCodeCompare(storedCode, inputCode)) {
      console.warn('[MFA] Incorrect verification code');
      return false;
    }

    const codeGeneratedAt = new Date(user.twoFactorAuth.codeGeneratedAt || 0);
    const codeAgeInMinutes = (Date.now() - codeGeneratedAt.getTime()) / (1000 * 60);

    if (codeAgeInMinutes > 10) {
      return false;
    }

    const updateResult = await UserModel.findByIdAndUpdate(
      user._id,
      {
        $set: {
          pendingMfaVerification: false,
        },
        $unset: {
          'twoFactorAuth.temporaryCode': '',
          'twoFactorAuth.codeGeneratedAt': '',
        },
      },
      { new: true }
    );

    if (!updateResult) {
      console.error('Failed to update user after code verification');
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error verifying email code:', error);
    return false;
  }
}

// Generate TOTP secret and QR code
export async function generateTotpSecret(userId: string): Promise<{ secret: string; qrCode: string }> {
  if (!isValidObjectId(userId)) {
    throw new Error('Invalid user ID format');
  }

  await connectToDatabase();
  const UserModel = getUserModel();

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  const secret = speakeasy.generateSecret({
    name: `Juntas Seguras:${user.email}`,
  });

  if (!secret.otpauth_url) {
    throw new Error('Failed to generate TOTP secret');
  }

  const qrCode = await qrcode.toDataURL(secret.otpauth_url);

  user.twoFactorAuth.pendingTotpSecret = secret.base32;
  await user.save();

  return {
    secret: secret.base32,
    qrCode,
  };
}

// Verify TOTP code
export async function verifyTotpCode(userObjectId: string, code: string): Promise<boolean> {
  try {
    if (!isValidObjectId(userObjectId)) {
      console.error('[MFA] Invalid user ID format for verifyTotpCode:', userObjectId);
      return false;
    }

    await connectToDatabase();
    const UserModel = getUserModel();
    const user = await UserModel.findById(userObjectId);

    if (!user || !user.twoFactorAuth?.enabled || !user.twoFactorAuth.totpSecret) {
      console.error('User not found, MFA not enabled, or TOTP secret missing for _id:', userObjectId);
      return false;
    }

    const verified = speakeasy.totp.verify({
      secret: user.twoFactorAuth.totpSecret,
      encoding: 'base32',
      token: code,
      window: 1,
    });

    if (verified) {
      user.pendingMfaVerification = false;
      await user.save();
    }

    return verified;
  } catch (error) {
    console.error('Error verifying TOTP code:', error);
    return false;
  }
}

export async function sendVerificationEmail(email: string, code: string) {
  const emailTransporter = getTransporter();
  if (!emailTransporter) {
    throw new Error('Email transporter not configured - check EMAIL_USER and EMAIL_PASSWORD env vars');
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: email,
    subject: 'Your Juntas Seguras Verification Code',
    text: `Your verification code is: ${code}\n\nThis code will expire in 10 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Verification Code</h2>
        <p>Your verification code is:</p>
        <div style="background-color: #f4f4f4; padding: 12px; font-size: 24px; font-weight: bold; text-align: center;">
          ${code}
        </div>
        <p>This code will expire in 10 minutes.</p>
      </div>
    `,
  };

  await emailTransporter.sendMail(mailOptions);
  return true;
}

export async function enableTOTP(userId: string, secret: string) {
  if (!isValidObjectId(userId)) {
    throw new Error('Invalid user ID format');
  }

  await connectToDatabase();
  const UserModel = getUserModel();

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  await UserModel.findByIdAndUpdate(userId, {
    $set: {
      'twoFactorAuth.totpSecret': secret,
      'twoFactorAuth.method': 'app',
      'twoFactorAuth.enabled': true,
    },
  });

  return true;
}

export async function disableTOTP(userId: string) {
  if (!isValidObjectId(userId)) {
    throw new Error('Invalid user ID format');
  }

  await connectToDatabase();
  const UserModel = getUserModel();

  const user = await UserModel.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  await UserModel.findByIdAndUpdate(userId, {
    $unset: {
      'twoFactorAuth.totpSecret': '',
    },
    $set: {
      'twoFactorAuth.method': 'email',
      'twoFactorAuth.enabled': true,
    },
  });

  return true;
}

export async function verifyTOTP(userId: string, token: string) {
  if (!isValidObjectId(userId)) {
    throw new Error('Invalid user ID format');
  }

  await connectToDatabase();
  const UserModel = getUserModel();

  const user = await UserModel.findById(userId);
  if (!user || !user.twoFactorAuth?.totpSecret) {
    throw new Error('TOTP not enabled for user');
  }

  return speakeasy.totp.verify({
    secret: user.twoFactorAuth.totpSecret,
    encoding: 'base32',
    token,
    window: 1,
  });
}
