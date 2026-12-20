import { OpenAPIHono } from '@hono/zod-openapi';
import { OrderRepository } from '@commercex/repositories';
import { OrderService } from '@commercex/services';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { tenantMiddleware, authGuard } from '../../middlewares/core';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';
import { rbacGuard } from '../../middlewares/rbac';

export const ordersRouter = new OpenAPIHono();

// Global middleware is applied in v1/index.ts

ordersRouter.get('/', rbacGuard(['orders.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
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

ordersRouter.get('/:id', rbacGuard(['orders.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new OrderRepository(tenantId);

  const order = await repo.findById(id);
  if (!order) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Order not found');
  }

  return successResponse(c, order);
});

ordersRouter.post('/', rbacGuard(['orders.create']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const service = new OrderService(tenantId);
  const body = await c.req.json();
  
  try {
    const order = await service.createOrder(body);
    return successResponse(c, order, {}, HttpStatus.CREATED);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'CREATE_FAILED', error.message);
  }
});

ordersRouter.put('/:id', rbacGuard(['orders.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const service = new OrderService(tenantId);
  const body = await c.req.json();

  try {
    let order;
    if (body.status) {
      order = await service.updateOrderStatus(id, body.status);
    } else {
      // For general updates, we would use a more generic update method
      // which we will delegate to the repository.
      const repo = new OrderRepository(tenantId);
      order = await repo.update(id, body);
    }
    return successResponse(c, order);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', error.message);
  }
});

ordersRouter.delete('/:id', rbacGuard(['orders.delete']), async (c) => {
  // We generally don't delete orders, but if we do, it's a soft-delete
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const actorId = c.get('userId' as any) as string;
  const repo = new OrderRepository(tenantId);

  try {
    const deletedOrder = await repo.softDelete(id, actorId, 'Admin soft delete');
    return successResponse(c, { message: 'Order successfully soft-deleted', id: deletedOrder.id });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', err.message);
  }
});
