import { SmsProvider, SendSmsPayload, NotificationResult } from '../types';

export class TelnyxProvider implements SmsProvider {
  public code: string;
  private apiKey: string;
  private fromNumber: string;

  constructor(code: string, credentials: any, fromNumber: string) {
    this.code = code;
    if (!credentials || !credentials.apiKey) {
      throw new Error(`[TelnyxProvider] Missing required Telnyx credentials for ${code}.`);
    }
    this.apiKey = credentials.apiKey;
    this.fromNumber = fromNumber;
  }

  async send(payload: SendSmsPayload): Promise<NotificationResult> {
    try {
      const response = await fetch('https://api.telnyx.com/v2/messages', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromNumber,
          to: payload.to,
          text: payload.message,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const status = response.status;
        return {
          success: false,
          error: errorData?.errors?.[0]?.detail || 'Telnyx API Error',
          errorCode: String(status),
          isRetryable: status === 429 || status >= 500,
          rawResponse: errorData,
        };
      }

      const data = await response.json();
      return { success: true, providerMessageId: data.data.id, isRetryable: false, rawResponse: data };
    } catch (error: any) {
      return { success: false, error: error.message, errorCode: 'NETWORK_ERROR', isRetryable: true };
    }
  }
}
