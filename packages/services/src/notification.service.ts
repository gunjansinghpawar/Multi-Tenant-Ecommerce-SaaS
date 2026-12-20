import { BaseService } from './base.service';
import { prisma } from '@commercex/database';
import { QueueService } from '@commercex/queue';
import { decryptCredentials } from '@commercex/utils';

export interface SendNotificationParams {
  channel: 'EMAIL' | 'SMS' | 'WHATSAPP' | 'PUSH';
  to: string;
  templateCode: string;
  payload: Record<string, any>;
  idempotencyKey?: string;
}

export class NotificationService extends BaseService {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  async sendNotification(params: SendNotificationParams) {
    if (!this.tenantId) throw new Error("Tenant ID required for sending notifications");

    // 1. Idempotency Check
    // We let BullMQ handle idempotency natively via jobId when enqueuing.
    // If you need DB level idempotency, query metadata or providerMessageId here.

    // 2. Fetch Provider
    const provider = await prisma.notificationProvider.findFirst({
      where: { tenantId: this.tenantId, channel: params.channel, status: 'ACTIVE' }
    });

    if (!provider) {
      // We do not silently fail. If no provider is configured, we record a failure log.
      const log = await prisma.notificationLog.create({
        data: {
          tenantId: this.tenantId,
          channel: params.channel,
          providerCode: 'NONE',
          recipient: params.to,
          status: 'FAILED',
          errorMessage: `No active provider configured for channel ${params.channel}`
        }
      });
      return { status: 'FAILED', log };
    }

    // 3. Decrypt Credentials Safely
    let credentials = {};
    try {
      credentials = JSON.parse(decryptCredentials(provider.credentials as string));
    } catch (e: any) {
      const log = await prisma.notificationLog.create({
        data: {
          tenantId: this.tenantId,
          channel: params.channel,
          providerCode: provider.code,
          recipient: params.to,
          status: 'FAILED',
          errorMessage: 'Failed to decrypt provider credentials'
        }
      });
      return { status: 'FAILED', log };
    }

    // 4. Implement Architecture Safely (Without fake success)
    // We would inject the specific provider class (e.g. TwilioProvider, SendGridProvider)
    // For now, we simulate the abstract dispatch step logging the attempt as PENDING/QUEUED
    // as it should normally be handed off to BullMQ.

    const log = await prisma.notificationLog.create({
      data: {
        tenantId: this.tenantId,
        channel: params.channel,
        providerCode: provider.code,
        recipient: params.to,
        status: 'QUEUED'
      }
    });

    // We enqueue the job to BullMQ via QueueService
    await QueueService.enqueue('notifications', 'send-notification', { logId: log.id, params, credentials }, { jobId: params.idempotencyKey });

    return { status: 'QUEUED', log };
  }
}
