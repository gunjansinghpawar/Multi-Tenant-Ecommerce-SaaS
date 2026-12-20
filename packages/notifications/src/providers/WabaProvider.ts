import { WhatsappProvider, SendWhatsappPayload, NotificationResult } from '../types';
import { MetaWhatsappProvider } from './MetaWhatsappProvider';

export class WabaProvider implements WhatsappProvider {
  public code: string;
  private provider: MetaWhatsappProvider;

  constructor(code: string, credentials: any) {
    this.code = code;
    // We proxy through MetaWhatsappProvider for standard WABA, 
    // assuming it uses the standard Cloud API.
    this.provider = new MetaWhatsappProvider(code, credentials);
  }

  async sendTemplate(payload: SendWhatsappPayload): Promise<NotificationResult> {
    return this.provider.sendTemplate(payload);
  }
}
