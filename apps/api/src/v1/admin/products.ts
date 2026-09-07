import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { ProductRepository } from '@commercex/repositories';
import { DeletionService } from '@commercex/services';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { tenantMiddleware, authGuard } from '../../middlewares/core';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';

export const adminProductsRouter = new OpenAPIHono();

// Apply middleware
adminProductsRouter.use('*', authGuard);
adminProductsRouter.use('*', tenantMiddleware);

adminProductsRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId');
  const repo = new ProductRepository(tenantId);
  
  // Parse query parameters
  const query = c.req.query();
  const page = parseInt(query.page || '1', 10);
  const pageSize = parseInt(query.pageSize || '25', 10);
  
  const { skip, take } = getPaginationParams({ page, pageSize }, true);
  
  const { where, orderBy } = buildPrismaQuery(query, {
    allowedSearchFields: ['title', 'description', 'sku'],
    allowedFilters: ['status', 'isDigital', 'isCustomizable'],
    allowedSortFields: ['createdAt', 'title', 'price'],
  });

  const [products, totalItems] = await Promise.all([
    repo.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { variants: true }
    }),
    repo.count({ where })
  ]);

  return successResponse(c, products, {
    pagination: buildPaginationMeta(totalItems, page, take)
  });
});

adminProductsRouter.get('/:id', async (c) => {
  const tenantId = c.get('tenantId');
  const id = c.req.param('id');
  const repo = new ProductRepository(tenantId);

  const product = await repo.findById(id);
  if (!product) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Product not found or has been deleted.');
  }

  return successResponse(c, product);
});

adminProductsRouter.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const actorId = c.get('userId');
  
  try {
    const deletedProduct = await DeletionService.softDelete('Product', id, actorId, 'Admin soft delete');
    return successResponse(c, { message: 'Product successfully deleted', id: deletedProduct.id });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', err.message);
  }
});

adminProductsRouter.get('/:id/deletion-impact', async (c) => {
  const id = c.req.param('id');
  
  try {
    const impact = await DeletionService.getDeletionImpact('Product', id);
    return successResponse(c, impact);
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'IMPACT_FAILED', err.message);
  }
});

adminProductsRouter.post('/:id/restore', async (c) => {
  const id = c.req.param('id');
  const actorId = c.get('userId');
  
  try {
    const restoredProduct = await DeletionService.restore('Product', id, actorId);
    return successResponse(c, { message: 'Product successfully restored', id: restoredProduct.id });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.CONFLICT, 'RESTORE_FAILED', err.message);
  }
});

adminProductsRouter.post('/', async (c) => {
  // Mock create
  return successResponse(c, { message: 'Product created (STUB)' }, {}, HttpStatus.CREATED);
});

adminProductsRouter.put('/:id', async (c) => {
  // Mock update
  return successResponse(c, { message: 'Product updated (STUB)' });
});
