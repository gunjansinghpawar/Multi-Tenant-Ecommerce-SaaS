import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { CustomerRepository } from '@commercex/repositories';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { rbacGuard } from '../../middlewares/rbac';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';

export const customersRouter = new OpenAPIHono();

customersRouter.get('/', rbacGuard(['customers.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const repo = new CustomerRepository(tenantId);
  
  const query = c.req.query();
  const page = parseInt(query.page || '1', 10);
  const pageSize = parseInt(query.pageSize || '25', 10);
  const { skip, take } = getPaginationParams({ page, pageSize }, true);
  
  const { where, orderBy } = buildPrismaQuery(query, {
    allowedSearchFields: ['email', 'firstName', 'lastName'],
    allowedFilters: ['status'],
    allowedSortFields: ['createdAt', 'email', 'lastName'],
  });

  const [customers, totalItems] = await Promise.all([
    repo.findMany({ where, orderBy, skip, take }),
    repo.count({ where })
  ]);

  return successResponse(c, customers, {
    pagination: buildPaginationMeta(totalItems, page, take)
  });
});

customersRouter.get('/:id', rbacGuard(['customers.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new CustomerRepository(tenantId);

  const customer = await repo.findById(id);
  if (!customer) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Customer not found.');
  }

  return successResponse(c, customer);
});

customersRouter.post('/', rbacGuard(['customers.create']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const repo = new CustomerRepository(tenantId);
  const body = await c.req.json();
  
  try {
    const customer = await repo.create(body);
    return successResponse(c, customer, {}, HttpStatus.CREATED);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'CREATE_FAILED', error.message);
  }
});

customersRouter.put('/:id', rbacGuard(['customers.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new CustomerRepository(tenantId);
  const body = await c.req.json();

  try {
    const customer = await repo.update(id, body);
    return successResponse(c, customer);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', error.message);
  }
});

customersRouter.delete('/:id', rbacGuard(['customers.delete']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new CustomerRepository(tenantId);

  try {
    // Soft delete
    await repo.update(id, { isDeleted: true, deletedAt: new Date() } as any);
    return successResponse(c, { success: true });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', error.message);
  }
});

