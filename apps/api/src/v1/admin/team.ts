import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { prisma } from '@commercex/database';
import { successResponse } from '../../utils/response';
import { rbacGuard } from '../../middlewares/rbac';
import { PaginationSchema } from '../../utils/query-schemas';

export const teamRouter = new OpenAPIHono();

const TeamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
  status: z.enum(['Active', 'Invited'])
});

const getTeamRoute = createRoute({
  method: 'get',
  path: '/',
  summary: 'List team members',
  description: 'Retrieve team members for the tenant.',
  request: {
    query: PaginationSchema
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: z.any() // Simplified for now
        }
      },
      description: 'Successful retrieval of team members'
    }
  }
});

teamRouter.use('/', rbacGuard(['team.read']));

teamRouter.openapi(getTeamRoute, async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  
  // Find all memberships for the current tenant
  const memberships = await prisma.membership.findMany({
    where: { tenantId },
    include: {
      user: true,
      role: true
    }
  });

  const members = memberships.map(m => ({
    id: m.id,
    name: m.user.name || m.user.email.split('@')[0],
    email: m.user.email,
    role: m.role.name,
    status: m.user.status === 'ACTIVE' ? 'Active' : 'Invited'
  }));

  return successResponse(c, members) as any;
});
