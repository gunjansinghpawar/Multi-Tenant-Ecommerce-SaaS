import { OpenAPIHono } from '@hono/zod-openapi';
import { OrderRepository } from '@commercex/repositories';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { tenantMiddleware, authGuard } from '../../middlewares/core';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';

export const ordersRouter = new OpenAPIHono();

ordersRouter.use('*', authGuard);
ordersRouter.use('*', tenantMiddleware);

ordersRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId');
  const repo = new OrderRepository(tenantId);
  const query = c.req.query();
  
  const page = parseInt(query.page || '1', 10);
  const pageSize = parseInt(query.pageSize || '25', 10);
  const { skip, take } = getPaginationParams({ page, pageSize }, true);
  
  const { where, orderBy } = buildPrismaQuery(query, {
    allowedSearchFields: ['orderNumber', 'customerEmail'],
    allowedFilters: ['status', 'paymentStatus', 'fulfillmentStatus'],
    allowedSortFields: ['createdAt', 'total'],
  });

  const [orders, totalItems] = await Promise.all([
    repo.findMany({ where, orderBy, skip, take }),
    repo.count({ where })
  ]);

  return successResponse(c, orders, {
    pagination: buildPaginationMeta(totalItems, page, take)
  });
});

ordersRouter.get('/:id', async (c) => {
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');
  const repo = new OrderRepository(tenantId);

  const order = await repo.findById(id);
  if (!order) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Order not found');
  }

  return successResponse(c, order);
});

ordersRouter.post('/', async (c) => {
  return successResponse(c, { message: 'Create order (STUB)' }, {}, HttpStatus.CREATED);
});

ordersRouter.put('/:id', async (c) => {
  return successResponse(c, { message: 'Update order (STUB)' });
});

ordersRouter.delete('/:id', async (c) => {
  // We generally don't delete orders, but if we do, it's a soft-delete
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');
  const actorId = c.get('userId');
  const repo = new OrderRepository(tenantId);

  try {
    const deletedOrder = await repo.softDelete(id, actorId, 'Admin soft delete');
    return successResponse(c, { message: 'Order successfully soft-deleted', id: deletedOrder.id });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', err.message);
  }
});
