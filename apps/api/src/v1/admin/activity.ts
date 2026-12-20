import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { prisma } from '@commercex/database';
import { successResponse } from '../../utils/response';
import { rbacGuard } from '../../middlewares/rbac';
import { PaginationSchema } from '../../utils/query-schemas';

export const activityRouter = new OpenAPIHono();

const getActivityRoute = createRoute({
  method: 'get',
  path: '/',
  summary: 'List audit logs',
  description: 'Retrieve paginated activity/audit logs for the tenant.',
  request: {
    query: PaginationSchema
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: z.any() // Simplified for brevity
        }
      },
      description: 'Activity logs retrieved successfully'
    }
  }
});

activityRouter.use('/', rbacGuard(['settings.read']));

activityRouter.openapi(getActivityRoute, async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const { pageSize = 50 } = c.req.valid('query');
  
  const logs = await prisma.auditLog.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
    take: pageSize > 100 ? 100 : Number(pageSize),
    include: { actor: true }
  });

  const formattedLogs = logs.map(log => ({
    id: log.id,
    action: log.action,
    actorEmail: log.actor?.email || 'System',
    resourceType: log.resource,
    createdAt: log.createdAt,
    details: typeof log.details === 'string' ? JSON.parse(log.details) : log.details
  }));

  return successResponse(c, formattedLogs) as any;
});
