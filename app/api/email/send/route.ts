import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { getCurrentUser, isSystemAdmin } from '../../../../lib/auth';

const createTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });
};

/**
 * POST /api/email/send
 * Restricted strictly to configured system administrators (ADMIN_EMAILS)
 * to prevent open email relay / phishing abuse.
 */
export async function POST(request: Request) {
  try {
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }

    if (!isSystemAdmin(userResult.user.email)) {
      return NextResponse.json(
        { error: 'Forbidden: administrator privileges required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { to, subject, text, html } = body;

    if (!to || !subject || typeof to !== 'string' || typeof subject !== 'string') {
      return NextResponse.json(
        { error: 'Missing required fields: to, subject' },
        { status: 400 }
      );
    }

    if (!text && !html) {
      return NextResponse.json(
        { error: 'Either text or html content is required' },
        { status: 400 }
      );
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      return NextResponse.json(
        { error: 'Email service not configured' },
        { status: 500 }
      );
    }

    const transporter = createTransporter();
    const result = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      text: text || undefined,
      html: html || undefined,
    });

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
    });
  } catch (error: any) {
    console.error('[EMAIL API] Error sending email:', error?.message);
    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    );
  }
}
