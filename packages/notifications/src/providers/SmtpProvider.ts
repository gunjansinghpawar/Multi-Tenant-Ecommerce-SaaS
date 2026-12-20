import nodemailer from 'nodemailer';
import { EmailProvider, SendEmailPayload, NotificationResult, SendEmailPayloadSchema } from '../types';

export class SmtpProvider implements EmailProvider {
  public code: string;
  private transporter: nodemailer.Transporter;
  private defaultFromEmail: string;

  constructor(code: string, credentials?: any, defaultFromEmail?: string) {
    this.code = code;
    
    if (!credentials || !credentials.host || !credentials.user || !credentials.pass) {
      throw new Error(`[SmtpProvider] Missing required SMTP credentials for ${code}.`);
    }

    const host = credentials.host;
    const port = credentials.port || 587;
    const secure = credentials.secure !== undefined ? credentials.secure : false;
    const user = credentials.user;
    const pass = credentials.pass;

    this.defaultFromEmail = defaultFromEmail || 'noreply@localhost';

    this.transporter = nodemailer.createTransport({
      host,
      port: Number(port),
      secure,
      auth: {
        user,
        pass,
      },
    });
  }

  async send(payload: SendEmailPayload): Promise<NotificationResult> {
    try {
      // 1. Validate Payload
      const validatedPayload = SendEmailPayloadSchema.parse(payload);

      // 2. Execute
      const info = await this.transporter.sendMail({
        from: validatedPayload.fromEmail || this.defaultFromEmail,
        to: validatedPayload.to,
        subject: validatedPayload.subject,
        html: validatedPayload.html,
        text: validatedPayload.text,
        replyTo: validatedPayload.replyTo,
      });

      return {
        success: true,
        providerMessageId: info.messageId,
        isRetryable: false,
        rawResponse: info,
      };
    } catch (error: any) {
      console.error(`[SmtpProvider] Error sending email:`, error);
      
      // Zod Validation Error
      if (error.name === 'ZodError') {
        return {
          success: false,
          error: `Validation Error: ${error.errors.map((e: any) => e.message).join(', ')}`,
          errorCode: 'VALIDATION_ERROR',
          isRetryable: false,
        };
      }
      
      // Determine if error is retryable (e.g. connection timeout vs authentication failure)
      const isAuthError = error.responseCode === 535 || error.code === 'EAUTH';
      const isRetryable = !isAuthError; 

      return {
        success: false,
        error: error.message,
        errorCode: error.code || String(error.responseCode),
        isRetryable,
      };
    }
  }
}
