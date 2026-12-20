import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { prisma } from '@commercex/database';
import { successResponse } from '../../utils/response';
// import { tenantMiddleware, authGuard } from '../../middlewares/core';
import { idempotencyMiddleware } from '../../middlewares/idempotency';
import { PaginationSchema, createSortSchema, IdempotencyHeaderSchema } from '../../utils/query-schemas';
import { HttpStatus } from '../../utils/http-status';
import { rbacGuard } from '../../middlewares/rbac';

export type AppEnv = {
  Variables: {
    tenantId: string;
    userId: string;
    requestId: string;
  }
};

export const analyticsRouter = new OpenAPIHono<AppEnv>();

// Reusable standard response schemas
const ErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.any().optional()
});

const StandardResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) => z.object({
  success: z.boolean(),
  data: dataSchema.nullable(),
  meta: z.object({
    requestId: z.string()
  }).passthrough(),
  error: ErrorSchema.nullable()
});

// Analytics Models
const AnalyticsEventSchema = z.object({
  id: z.string(),
  eventType: z.string(),
  createdAt: z.string()
});

const getAnalyticsRoute = createRoute({
  method: 'get',
  path: '/',
  summary: 'List analytics events',
  description: 'Retrieve paginated analytics events for the current tenant.',
  request: {
    query: PaginationSchema.merge(createSortSchema(['createdAt', 'eventType'])).merge(
      z.object({
        // Safe allowlisted filters
        eventType: z.enum(['PAGE_VIEW', 'CLICK', 'PURCHASE', 'SIGNUP']).optional().openapi({
          description: 'Filter by event type',
        }),
        startDate: z.string().datetime().optional().openapi({
          description: 'Filter events after this date (ISO 8601)',
        }),
        endDate: z.string().datetime().optional().openapi({
          description: 'Filter events before this date (ISO 8601)',
        }),
      })
    )
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: StandardResponseSchema(z.array(AnalyticsEventSchema))
        }
      },
      description: 'Successful retrieval of analytics events'
    }
  }
});

const postAnalyticsRoute = createRoute({
  method: 'post',
  path: '/',
  summary: 'Create an analytics event (Idempotent)',
  description: 'Demonstrates idempotency. Repeated requests with the same Idempotency-Key return the cached response.',
  request: {
    headers: IdempotencyHeaderSchema,
    body: {
      content: {
        'application/json': {
          schema: z.object({
            eventType: z.string()
          })
        }
      }
    }
  },
  responses: {
    201: {
      content: {
        'application/json': {
          schema: StandardResponseSchema(AnalyticsEventSchema)
        }
      },
      description: 'Event created successfully'
    }
  }
});

// We can chain middlewares before the handler
// Global middleware is applied in v1/index.ts
analyticsRouter.use('/', rbacGuard(['analytics.read']));
analyticsRouter.use(idempotencyMiddleware);

analyticsRouter.openapi(getAnalyticsRoute, async (c) => {
  const { pageSize, cursor, sortBy, sortOrder, eventType, startDate, endDate } = c.req.valid('query');
  const tenantId = c.get('tenantId' as any) as string;

  const where: any = { tenantId };
  if (eventType) where.eventType = eventType;
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) where.createdAt.lte = new Date(endDate);
  }

  const events = await prisma.analyticsEvent.findMany({
    where,
    take: pageSize ? parseInt(pageSize) : 25,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: {
      [sortBy || 'createdAt']: sortOrder || 'desc',
    }
  });

  const nextCursor = events.length > 0 ? events[events.length - 1].id : null;

  return successResponse(c, events, { 
    pagination: { pageSize, nextCursor },
    sorting: { sortBy, sortOrder },
    filters: { eventType, startDate, endDate }
  }) as any;
});

const getDashboardRoute = createRoute({
  method: 'get',
  path: '/dashboard',
  summary: 'Get dashboard metrics',
  description: 'Retrieve real-time store metrics and recent orders for the tenant.',
  responses: {
    200: {
      content: {
        'application/json': {
          schema: StandardResponseSchema(z.object({
            metrics: z.any(),
            recentOrders: z.any(),
            recentActivity: z.any()
          }))
        }
      },
      description: 'Dashboard data retrieved successfully'
    }
  }
});

import { StoreService } from '@commercex/services';

analyticsRouter.openapi(getDashboardRoute, async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  
  const [metrics, recentOrders, recentActivity] = await Promise.all([
    StoreService.getMetrics(tenantId),
    StoreService.getRecentOrders(tenantId),
    StoreService.getRecentActivity(tenantId)
  ]);

  return successResponse(c, { metrics, recentOrders, recentActivity }) as any;
});

analyticsRouter.openapi(postAnalyticsRoute, async (c) => {
  const { eventType, ...rest } = c.req.valid('json');
  const tenantId = c.get('tenantId' as any) as string;
  
  const newEvent = await prisma.analyticsEvent.create({
    data: {
      tenantId,
      eventType,
      metadata: rest,
    }
  });

  return successResponse(c, newEvent, {}, HttpStatus.CREATED) as any;
});
