import type { EmailAddress, EmailProvider, SendEmailOptions, SendEmailResult } from '../types';

function formatAddress(addr: EmailAddress | string): string {
  if (typeof addr === 'string') return addr;
  return addr.name ? `${addr.name} <${addr.email}>` : addr.email;
}

/**
 * Zero-dependency Resend REST API email provider for reliable production email delivery.
 * Activated automatically when RESEND_API_KEY is set in the environment.
 */
export class ResendProvider implements EmailProvider {
  public readonly name = 'resend';
  private apiKey: string;
  private defaultFrom: string;

  constructor(apiKey: string, defaultFrom: EmailAddress | string) {
    this.apiKey = apiKey;
    this.defaultFrom = formatAddress(defaultFrom);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.defaultFrom);
  }

  async send(options: SendEmailOptions): Promise<SendEmailResult> {
    if (!this.isConfigured()) {
      return { success: false, error: 'Resend provider is not configured', provider: this.name };
    }

    try {
      const rawRecipients = Array.isArray(options.to) ? options.to : [options.to];
      const recipients = rawRecipients.map(formatAddress);

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: options.from ? formatAddress(options.from) : this.defaultFrom,
          to: recipients,
          subject: options.subject,
          html: options.html,
          text: options.text,
          reply_to: options.replyTo ? formatAddress(options.replyTo) : undefined,
        }),
      });

      const data = (await response.json()) as { id?: string; message?: string };
      if (!response.ok) {
        return {
          success: false,
          error: data.message || `Resend API error (${response.status})`,
          provider: this.name,
        };
      }

      return {
        success: true,
        messageId: data.id,
        provider: this.name,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send via Resend',
        provider: this.name,
      };
    }
  }
}
