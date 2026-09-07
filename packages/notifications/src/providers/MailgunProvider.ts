import { EmailProvider, SendEmailPayload, NotificationResult } from '../types';

export class MailgunProvider implements EmailProvider {
  public code: string;
  private apiKey: string;
  private domain: string;
  private defaultFromEmail: string;

  constructor(code: string, credentials: any, defaultFromEmail: string) {
    this.code = code;
    if (!credentials || !credentials.apiKey || !credentials.domain) {
      throw new Error(`[MailgunProvider] Missing required Mailgun credentials for ${code}.`);
    }
    this.apiKey = credentials.apiKey;
    this.domain = credentials.domain;
    this.defaultFromEmail = defaultFromEmail;
  }

  async send(payload: SendEmailPayload): Promise<NotificationResult> {
    try {
      const formData = new URLSearchParams();
      formData.append('from', payload.fromEmail || this.defaultFromEmail);
      formData.append('to', payload.to);
      formData.append('subject', payload.subject);
      formData.append('html', payload.html);
      if (payload.text) formData.append('text', payload.text);
      if (payload.replyTo) formData.append('h:Reply-To', payload.replyTo);

      const response = await fetch(`https://api.mailgun.net/v3/${this.domain}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(`api:${this.apiKey}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const status = response.status;
        const isRetryable = status === 429 || status >= 500;
        return { success: false, error: errorData.message || 'Mailgun API Error', errorCode: String(status), isRetryable, rawResponse: errorData };
      }

      const data = await response.json();
      return { success: true, providerMessageId: data.id, isRetryable: false, rawResponse: data };
    } catch (error: any) {
      return { success: false, error: error.message, errorCode: 'NETWORK_ERROR', isRetryable: true };
    }
  }
}
