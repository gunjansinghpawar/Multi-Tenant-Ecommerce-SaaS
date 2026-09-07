import { WhatsappProvider, SendWhatsappPayload, NotificationResult } from '../types';

export class Dialog360Provider implements WhatsappProvider {
  public code: string;
  private apiKey: string;
  private namespace: string;

  constructor(code: string, credentials: any) {
    this.code = code;
    if (!credentials || !credentials.apiKey || !credentials.namespace) {
      throw new Error(`[Dialog360Provider] Missing required 360Dialog credentials for ${code}.`);
    }
    this.apiKey = credentials.apiKey;
    this.namespace = credentials.namespace;
  }

  async sendTemplate(payload: SendWhatsappPayload): Promise<NotificationResult> {
    try {
      const response = await fetch('https://waba.360dialog.io/v1/messages', {
        method: 'POST',
        headers: {
          'D360-API-KEY': this.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: payload.to.replace('+', ''),
          type: 'template',
          template: {
            namespace: this.namespace,
            name: payload.templateName,
            language: {
              policy: 'deterministic',
              code: payload.language || 'en_US'
            },
            components: this.formatVariables(payload.variables)
          }
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const status = response.status;
        return {
          success: false,
          error: errorData?.meta?.api_status || '360Dialog API Error',
          errorCode: String(status),
          isRetryable: status >= 500 || status === 429,
          rawResponse: errorData,
        };
      }

      const data = await response.json();
      return { success: true, providerMessageId: data.messages?.[0]?.id, isRetryable: false, rawResponse: data };
    } catch (error: any) {
      return { success: false, error: error.message, errorCode: 'NETWORK_ERROR', isRetryable: true };
    }
  }

  private formatVariables(variables?: Record<string, any>) {
    if (!variables) return [];
    // Convert generic key-value variables into 360Dialog component structure (assuming body parameters)
    const parameters = Object.keys(variables).map(key => ({
      type: 'text',
      text: String(variables[key])
    }));
    return [
      {
        type: 'body',
        parameters
      }
    ];
  }
}
