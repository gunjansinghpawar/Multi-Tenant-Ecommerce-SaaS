import { EmailProvider, SendEmailPayload, NotificationResult } from '../types';

export class SendgridProvider implements EmailProvider {
  public code: string;
  private apiKey: string;
  private defaultFromEmail: string;

  constructor(code: string, credentials: any, defaultFromEmail: string) {
    this.code = code;
    if (!credentials || !credentials.apiKey) {
      throw new Error(`[SendgridProvider] Missing required SendGrid credentials for ${code}.`);
    }
    this.apiKey = credentials.apiKey;
    this.defaultFromEmail = defaultFromEmail;
  }

  async send(payload: SendEmailPayload): Promise<NotificationResult> {
    try {
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [
            {
              to: [{ email: payload.to }],
              subject: payload.subject,
            },
          ],
          from: { email: payload.fromEmail || this.defaultFromEmail, name: payload.fromName },
          reply_to: payload.replyTo ? { email: payload.replyTo } : undefined,
          content: [
            { type: 'text/html', value: payload.html },
            ...(payload.text ? [{ type: 'text/plain', value: payload.text }] : []),
          ],
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const status = response.status;
        const isRetryable = status === 429 || status >= 500;

        return {
          success: false,
          error: errorData?.errors?.[0]?.message || 'SendGrid API Error',
          errorCode: String(status),
          isRetryable,
          rawResponse: errorData,
        };
      }

      return {
        success: true,
        providerMessageId: response.headers.get('x-message-id') || 'unknown',
        isRetryable: false,
      };
    } catch (error: any) {
      return { success: false, error: error.message, errorCode: 'NETWORK_ERROR', isRetryable: true };
    }
  }
}
