import { prisma } from '@commercex/database';
import { logger } from '@commercex/logger';

export interface AuditLogData {
  tenantId?: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

export class AuditService {
  /**
   * Logs an action both to the structured logger and the database AuditLog table.
   * Useful for compliance, security monitoring, and displaying historical logs to users.
   */
  static async log(data: AuditLogData) {
    // 1. Send to structured JSON logger
    logger.audit({
      action: data.action,
      actorId: data.userId || 'SYSTEM',
      actorEmail: '', // Could be hydrated if needed
      tenantId: data.tenantId,
      resourceType: data.resourceType,
      resourceId: data.resourceId,
      details: data.details,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
    });

    // 2. Persist to database for tenant visibility
    // We execute this in a background-like unawaited promise to not block the main request,
    // though in high throughput scenarios, this should be moved to a Queue (BullMQ).
    try {
      await prisma.auditLog.create({
        data: {
          tenantId: data.tenantId,
          actorId: data.userId || 'SYSTEM_USER_ID',
          actorEmail: 'system@example.com',
          action: data.action,
          resourceType: data.resourceType,
          resourceId: data.resourceId,
          details: data.details ? JSON.stringify(data.details) : undefined,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
        }
      });
    } catch (err) {
      logger.error('Failed to write audit log to database', err);
    }
  }
}
