import { NextRequest, NextResponse } from 'next/server';
import { escapeHtml } from '../../../../lib/auth/pool-access';
import { sendEmail } from '../../../../lib/email/index';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, subject, message, category, priority, userId } = body;

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: 'Name, email, and message are required' },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (typeof email !== 'string' || !emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    const supportRecipient =
      process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || process.env.EMAIL_USER;
    if (!supportRecipient) {
      return NextResponse.json(
        { error: 'Support email service is not configured' },
        { status: 503 }
      );
    }

    const safeName = escapeHtml(String(name).slice(0, 120));
    const safeEmail = escapeHtml(email.slice(0, 255));
    const safeCategory = escapeHtml(String(category || 'General').slice(0, 50));
    const safePriority = escapeHtml(String(priority || 'Normal').slice(0, 50));
    const safeMessage = escapeHtml(String(message).slice(0, 5000)).replace(/\n/g, '<br>');
    const subjectLine = subject
      ? `[${category || 'General'}] ${String(subject).slice(0, 150)}`
      : `[${category || 'General'}] Support Request`;

    await sendEmail({
      to: supportRecipient,
      replyTo: email,
      subject: subjectLine,
      text: `Name: ${name}\nEmail: ${email}\nCategory: ${category || 'General'}\nPriority: ${priority || 'Normal'}\nUser ID: ${userId || 'Not provided'}\n\nMessage:\n${message}`,
      html: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2 style="color: #2563eb;">New Support Request</h2>
  <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;"><strong>Name:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${safeName}</td></tr>
    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;"><strong>Email:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${safeEmail}</td></tr>
    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;"><strong>Category:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${safeCategory}</td></tr>
    <tr><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;"><strong>Priority:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${safePriority}</td></tr>
  </table>
  <div style="background-color: #f9fafb; padding: 16px; border-radius: 4px; margin-bottom: 20px;">
    <h3 style="margin-top: 0; color: #374151;">Message:</h3>
    <p>${safeMessage}</p>
  </div>
</div>`,
    });

    const ticketId = `TKT-${Date.now().toString(36).toUpperCase()}`;
    return NextResponse.json({
      success: true,
      message: 'Support request submitted successfully',
      ticketId,
    });
  } catch (error) {
    console.error('Support email error:', error);
    return NextResponse.json(
      { error: 'Failed to send support request. Please try again later.' },
      { status: 500 }
    );
  }
}
