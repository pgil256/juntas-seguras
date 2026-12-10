import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectToDatabase from '../../../../lib/db/connect';
import { getUserModel } from '../../../../lib/db/models/user';
import nodemailer from 'nodemailer';
import { generateVerificationCode } from '../../../../lib/utils/verification';
import { RateLimiters, getClientIp } from '../../../../lib/utils/rate-limiter';
import { sendEmail } from '../../../../lib/email/index';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createTransporter() {
  if (process.env.SMTP_URL) {
    return nodemailer.createTransport(process.env.SMTP_URL);
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS || process.env.EMAIL_PASSWORD,
    },
  });
}

// POST /api/auth/register - Register a new user (email-first verification)
export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimitResult = RateLimiters.registration(clientIp);
    if (!rateLimitResult.allowed) {
      const retryAfter = Math.ceil(rateLimitResult.retryAfterMs / 1000);
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Expected a registration form' }, { status: 400 });
    }
    const { name, email, password, verificationMethod } = body;

    if (!name || !email || !password || !verificationMethod) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !['email', 'app', 'totp'].includes(verificationMethod)
    ) {
      return NextResponse.json({ error: 'Invalid registration fields' }, { status: 400 });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 1 || trimmedName.length > 100) {
      return NextResponse.json(
        { error: 'Name must be between 1 and 100 characters' },
        { status: 400 }
      );
    }

    if (trimmedEmail.length > 255 || !EMAIL_REGEX.test(trimmedEmail)) {
      return NextResponse.json(
        { error: 'Please provide a valid email address' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const UserModel = getUserModel();

    await UserModel.deleteMany({
      email: trimmedEmail,
      isTemporary: true,
      isVerified: false,
    });

    const existingUser = await UserModel.findOne({
      email: trimmedEmail,
      $or: [{ isTemporary: false }, { isVerified: true }],
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'User already exists' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const code = generateVerificationCode();
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    const userData = {
      name: trimmedName,
      email: trimmedEmail,
      hashedPassword,
      verificationCode: code,
      verificationExpiry: expiry,
      verificationMethod: 'email',
      isVerified: false,
      isTemporary: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      twoFactorAuth: {
        enabled: true,
        method: 'email',
        verified: false,
        temporaryCode: code,
        codeGeneratedAt: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
      },
    };

    const user = await UserModel.create(userData);

    try {
      const subject = 'Verify your Juntas Seguras account';
      const text = `Your verification code is: ${code}\n\nThis code will expire in 10 minutes.`;
      const html = `<p>Your verification code is: <strong>${code}</strong></p><p>This code will expire in 10 minutes.</p>`;

      if (process.env.RESEND_API_KEY) {
        const res = await sendEmail({ to: trimmedEmail, subject, text, html });
        if (!res.success) {
          throw new Error(res.error || 'Resend delivery failed');
        }
      } else {
        await createTransporter().sendMail({
          from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
          to: trimmedEmail,
          subject,
          text,
          html,
        });
      }
    } catch {
      await UserModel.deleteOne({ _id: user._id, isTemporary: true });
      return NextResponse.json(
        { error: 'Failed to send verification email' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        user: {
          userId: user._id.toString(),
          mfaMethod: 'email',
          isTemporary: true,
        },
        mfaSetup: null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Registration failed' },
      { status: 500 }
    );
  }
}
