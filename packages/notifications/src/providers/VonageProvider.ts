import { SmsProvider, SendSmsPayload, NotificationResult } from '../types';

export class VonageProvider implements SmsProvider {
  public code: string;
  private apiKey: string;
  private apiSecret: string;
  private fromNumber: string;

  constructor(code: string, credentials: any, fromNumber: string) {
    this.code = code;
    if (!credentials || !credentials.apiKey || !credentials.apiSecret) {
      throw new Error(`[VonageProvider] Missing required Vonage credentials for ${code}.`);
    }
    this.apiKey = credentials.apiKey;
    this.apiSecret = credentials.apiSecret;
    this.fromNumber = fromNumber;
  }

  async send(payload: SendSmsPayload): Promise<NotificationResult> {
    try {
      const response = await fetch('https://rest.nexmo.com/sms/json', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          api_key: this.apiKey,
          api_secret: this.apiSecret,
          to: payload.to.replace('+', ''), // Vonage prefers without +
          from: this.fromNumber,
          text: payload.message,
        }),
      });

      const data = await response.json();
      
      if (data.messages && data.messages[0].status !== '0') {
        const errorMsg = data.messages[0]['error-text'];
        const status = data.messages[0].status;
        return {
          success: false,
          error: errorMsg || 'Vonage API Error',
          errorCode: status,
          isRetryable: ['1', '5', '9'].includes(status), 
          rawResponse: data,
        };
      }

      return {
        success: true,
        providerMessageId: data.messages[0]['message-id'],
        isRetryable: false,
        rawResponse: data,
      };
    } catch (error: any) {
      return { success: false, error: error.message, errorCode: 'NETWORK_ERROR', isRetryable: true };
    }
  }
}
