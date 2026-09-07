import { PrismaClient, NotificationLog } from '@prisma/client';
import Handlebars from 'handlebars';
import { 
  NotificationChannel, 
  SendEmailPayload, 
  SendSmsPayload, 
  SendWhatsappPayload, 
  EmailProvider, 
  SmsProvider, 
  WhatsappProvider,
  TriggerEventParams
} from './types';
import { decryptCredentials } from '@commercex/utils';
import { SmtpProvider } from './providers/SmtpProvider';
import { ResendProvider } from './providers/ResendProvider';
import { SesProvider } from './providers/SesProvider';
import { SendgridProvider } from './providers/SendgridProvider';
import { MailgunProvider } from './providers/MailgunProvider';
import { TwilioSmsProvider } from './providers/TwilioSmsProvider';
import { Msg91SmsProvider } from './providers/Msg91SmsProvider';
import { VonageProvider } from './providers/VonageProvider';
import { TelnyxProvider } from './providers/TelnyxProvider';
import { MetaWhatsappProvider } from './providers/MetaWhatsappProvider';
import { Dialog360Provider } from './providers/Dialog360Provider';
import { WabaProvider } from './providers/WabaProvider';

export class NotificationService {
  constructor(private prisma: PrismaClient) {}

  /**
   * High-level event dispatcher that compiles templates and routes messages.
   * e.g., triggerEvent({ eventName: 'USER_REGISTER', variables: { name: 'John' }, recipients: { email: 'x@y.com' } })
   */
  async triggerEvent(params: TriggerEventParams): Promise<{ success: boolean; results: any[] }> {
    const settings = await this.prisma.notificationSettings.findUnique({
      where: { tenantId: params.tenantId }
    });

    if (!settings) {
      return { success: false, results: [{ error: 'Notification settings not configured for tenant' }] };
    }

    const results: any[] = [];

    // 1. Process EMAIL
    if (settings.emailEnabled && params.recipients.email) {
      const emailTemplate = await this.prisma.notificationTemplate.findFirst({
        where: { tenantId: params.tenantId, name: `EMAIL::${params.eventName}` }
      });

      if (emailTemplate && emailTemplate.content) {
        try {
          const parsed = JSON.parse(emailTemplate.content as string);
          const compiledHtml = Handlebars.compile(parsed.html || '')(params.variables);
          const compiledSubject = Handlebars.compile(parsed.subject || params.eventName)(params.variables);

          const result = await this.send({
            tenantId: params.tenantId,
            channel: 'EMAIL',
            eventType: params.eventName,
            payload: {
              to: params.recipients.email,
              subject: compiledSubject,
              html: compiledHtml,
            },
            userId: params.userId,
            customerId: params.customerId,
            category: params.category,
          });
          results.push({ channel: 'EMAIL', ...result });
        } catch (e: any) {
          results.push({ channel: 'EMAIL', success: false, error: e.message });
        }
      } else {
        results.push({ channel: 'EMAIL', success: false, error: 'Template not found' });
      }
    }

    // 2. Process SMS
    if (settings.smsEnabled && params.recipients.phone) {
      const smsTemplate = await this.prisma.notificationTemplate.findFirst({
        where: { tenantId: params.tenantId, name: `SMS::${params.eventName}` }
      });

      if (smsTemplate && smsTemplate.content) {
        try {
          const compiledContent = Handlebars.compile(smsTemplate.content as string)(params.variables);

          const result = await this.send({
            tenantId: params.tenantId,
            channel: 'SMS',
            eventType: params.eventName,
            payload: {
              to: params.recipients.phone,
              message: compiledContent,
            },
            userId: params.userId,
            customerId: params.customerId,
            category: params.category,
          });
          results.push({ channel: 'SMS', ...result });
        } catch (e: any) {
          results.push({ channel: 'SMS', success: false, error: e.message });
        }
      } else {
        results.push({ channel: 'SMS', success: false, error: 'Template not found' });
      }
    }

    // 3. Process WHATSAPP
    if (settings.whatsappEnabled && params.recipients.phone) {
      const waTemplate = await this.prisma.notificationTemplate.findFirst({
        where: { tenantId: params.tenantId, name: `WA::${params.eventName}` }
      });

      if (waTemplate && waTemplate.content) {
        try {
          // Note: Meta WhatsApp expects variables to be an array or object of strings.
          // Handlebars isn't needed for Meta API template matching unless we're just injecting into a generic text body.
          // Since it's a template payload, we just pass variables to the provider.
          const result = await this.send({
            tenantId: params.tenantId,
            channel: 'WHATSAPP',
            eventType: params.eventName,
            payload: {
              to: params.recipients.phone,
              templateName: waTemplate.content as string, // Meta template name
              language: 'en_US', // Should ideally come from the DB template record
              variables: params.variables,
            },
            userId: params.userId,
            customerId: params.customerId,
            category: params.category,
          });
          results.push({ channel: 'WHATSAPP', ...result });
        } catch (e: any) {
          results.push({ channel: 'WHATSAPP', success: false, error: e.message });
        }
      } else {
        results.push({ channel: 'WHATSAPP', success: false, error: 'Template not found' });
      }
    }

    return { 
      success: results.some(r => r.success), 
      results 
    };
  }

  /**
   * Main entry point for sending a notification.
   * Handles tenant settings, preferences, primary/fallback routing, and logging.
   */
  async send(params: {
    tenantId: string;
    channel: NotificationChannel;
    eventType: string;
    payload: any; // SendEmailPayload | SendSmsPayload | SendWhatsappPayload
    userId?: string;
    customerId?: string;
    category?: string; 
  }): Promise<{ success: boolean; logId?: string; error?: string }> {
    
    // 1. Check Tenant Settings
    const settings = await this.prisma.notificationSettings.findUnique({
      where: { tenantId: params.tenantId }
    });

    if (!settings) {
      return { success: false, error: 'Notification settings not configured for tenant' };
    }

    if (params.channel === 'EMAIL' && !settings.emailEnabled) return { success: false, error: 'Email disabled' };
    if (params.channel === 'SMS' && !settings.smsEnabled) return { success: false, error: 'SMS disabled' };
    if (params.channel === 'WHATSAPP' && !settings.whatsappEnabled) return { success: false, error: 'WhatsApp disabled' };

    // 2. Check User Preferences (if applicable)
    if (params.category && (params.userId || params.customerId)) {
      const pref = await this.prisma.notificationPreference.findFirst({
        where: {
          tenantId: params.tenantId,
          channel: params.channel,
          category: params.category,
          ...(params.userId ? { userId: params.userId } : {}),
          ...(params.customerId ? { customerId: params.customerId } : {}),
        }
      });
      
      if (pref && !pref.isOptedIn) {
        return { success: false, error: 'User opted out of this notification category' };
      }
    }

    // 3. Determine Providers
    let primaryProviderId: string | null = null;
    let fallbackProviderId: string | null = null;

    if (params.channel === 'EMAIL') {
      primaryProviderId = settings.primaryEmailProviderId;
      fallbackProviderId = settings.fallbackEmailProviderId;
    } else if (params.channel === 'SMS') {
      primaryProviderId = settings.primarySmsProviderId;
      fallbackProviderId = settings.fallbackSmsProviderId;
    } else if (params.channel === 'WHATSAPP') {
      primaryProviderId = settings.primaryWaProviderId;
      fallbackProviderId = settings.fallbackWaProviderId;
    }

    if (!primaryProviderId) {
      console.warn(`[NotificationService] No primary provider configured for ${params.channel}, attempting platform fallback`);
      primaryProviderId = 'PLATFORM_FALLBACK';
    }

    // 4. Create Initial Log
    const log = await this.prisma.notificationLog.create({
      data: {
        tenantId: params.tenantId,
        channel: params.channel,
        providerCode: 'PENDING',
        eventType: params.eventType,
        recipient: params.payload.to,
        status: 'PROCESSING',
      }
    });

    // 5. Attempt Primary
    let result = await this.executeProvider(primaryProviderId, params.channel, params.payload, settings);
    
    // 6. Attempt Fallback if Primary Failed
    if (!result.success) {
      let nextFallback = fallbackProviderId;
      
      // Auto-fallback to platform if no explicit fallback is configured by the tenant
      if (!nextFallback && primaryProviderId !== 'PLATFORM_FALLBACK') {
        nextFallback = 'PLATFORM_FALLBACK';
      }

      // Execute fallback if valid and different from the failed primary
      if (nextFallback && nextFallback !== primaryProviderId) {
        console.warn(`[NotificationService] Primary failed, attempting fallback for log ${log.id}`);
        const fallbackResult = await this.executeProvider(nextFallback, params.channel, params.payload, settings);
        
        if (fallbackResult.success) {
          result = fallbackResult;
        } else {
          result.error = `Primary Error: ${result.error} | Fallback Error: ${fallbackResult.error}`;
        }
      }
    }

    // 7. Update Log
    await this.prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: result.success ? 'SENT' : 'FAILED',
        providerCode: result.providerCode || 'UNKNOWN',
        providerMessageId: (result as any).providerMessageId,
        errorCode: (result as any).errorCode,
        errorMessage: result.error,
        sentAt: result.success ? new Date() : null,
        failedAt: !result.success ? new Date() : null,
        metadata: (result as any).rawResponse ? ((result as any).rawResponse as any) : undefined,
        attempts: 1, // In a real queue context, this would increment
      }
    });

    // 8. Return
    // If it failed and isRetryable is true, we could throw an error here so the Queue Worker retries it.
    if (!result.success && result.isRetryable) {
      throw new Error(`RETRYABLE_ERROR: ${result.error}`);
    }

    return { success: result.success, logId: log.id, error: result.error };
  }

  private async executeProvider(providerId: string, channel: NotificationChannel, payload: any, settings: any) {
    try {
      let credentials: any = {};
      let providerCode = '';

      if (providerId === 'PLATFORM_FALLBACK') {
        const platformProvider = await this.prisma.notificationProvider.findFirst({
          where: { tenantId: 'PLATFORM', channel: channel, status: 'ACTIVE' }
        });
        if (!platformProvider) {
          return { success: false, error: `No platform fallback provider configured for channel ${channel}`, providerCode: 'UNKNOWN' };
        }
        credentials = JSON.parse(decryptCredentials(platformProvider.credentials));
        providerCode = platformProvider.code;
      } else {
        const providerRecord = await this.prisma.notificationProvider.findUnique({
          where: { id: providerId }
        });

        if (!providerRecord || providerRecord.status !== 'ACTIVE') {
          return { success: false, error: 'Provider not found or inactive', providerCode: providerRecord?.code };
        }
        credentials = JSON.parse(decryptCredentials(providerRecord.credentials));
        providerCode = providerRecord.code;
      }

      let providerInstance: EmailProvider | SmsProvider | WhatsappProvider;

      // Instantiate Provider Adapter
      if (channel === 'EMAIL') {
        if (providerCode === 'RESEND') {
          providerInstance = new ResendProvider(providerCode, credentials, settings.defaultFromEmail);
        } else if (providerCode === 'SES') {
          providerInstance = new SesProvider(providerCode, credentials, settings.defaultFromEmail);
        } else if (providerCode === 'SENDGRID') {
          providerInstance = new SendgridProvider(providerCode, credentials, settings.defaultFromEmail);
        } else if (providerCode === 'MAILGUN') {
          providerInstance = new MailgunProvider(providerCode, credentials, settings.defaultFromEmail);
        } else {
          providerInstance = new SmtpProvider(providerCode, credentials, settings.defaultFromEmail);
        }
        const res = await (providerInstance as EmailProvider).send(payload as SendEmailPayload);
        return { ...res, providerCode };
      } 
      
      else if (channel === 'SMS') {
        if (providerCode === 'TWILIO') {
          providerInstance = new TwilioSmsProvider(providerCode, credentials, credentials.fromNumber);
        } else if (providerCode === 'VONAGE') {
          providerInstance = new VonageProvider(providerCode, credentials, credentials.fromNumber);
        } else if (providerCode === 'TELNYX') {
          providerInstance = new TelnyxProvider(providerCode, credentials, credentials.fromNumber);
        } else {
          providerInstance = new Msg91SmsProvider(providerCode, credentials, credentials.senderId);
        }
        const res = await (providerInstance as SmsProvider).send(payload as SendSmsPayload);
        return { ...res, providerCode };
      }

      else if (channel === 'WHATSAPP') {
        if (providerCode === 'META') {
          providerInstance = new MetaWhatsappProvider(providerCode, credentials);
        } else if (providerCode === '360DIALOG') {
          providerInstance = new Dialog360Provider(providerCode, credentials);
        } else if (providerCode === 'WABA') {
          providerInstance = new WabaProvider(providerCode, credentials);
        } else {
          // Fallback to Meta for now if not matched
          providerInstance = new MetaWhatsappProvider(providerCode, credentials);
        }
        const res = await (providerInstance as WhatsappProvider).sendTemplate(payload as SendWhatsappPayload);
        return { ...res, providerCode };
      }

      return { success: false, error: 'Unsupported channel/provider combination', providerCode };
    } catch (err: any) {
      return { success: false, error: err.message, isRetryable: false, providerCode: 'UNKNOWN' };
    }
  }
}
