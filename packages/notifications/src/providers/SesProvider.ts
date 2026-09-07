import { EmailProvider, SendEmailPayload, NotificationResult } from '../types';
import { SmtpProvider } from './SmtpProvider';

export class SesProvider implements EmailProvider {
  public code: string;
  private smtpProvider: SmtpProvider;

  constructor(code: string, credentials: any, defaultFromEmail: string) {
    this.code = code;
    if (!credentials || !credentials.region || !credentials.smtpUser || !credentials.smtpPassword) {
      throw new Error(`[SesProvider] Missing required SES credentials for ${code}.`);
    }

    const region = credentials.region;
    
    this.smtpProvider = new SmtpProvider(code, {
      host: `email-smtp.${region}.amazonaws.com`,
      port: 587,
      secure: false,
      user: credentials.smtpUser,
      pass: credentials.smtpPassword
    }, defaultFromEmail);
  }

  async send(payload: SendEmailPayload): Promise<NotificationResult> {
    return this.smtpProvider.send(payload);
  }
}
