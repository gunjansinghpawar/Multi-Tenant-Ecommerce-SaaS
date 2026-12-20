import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { ProductRepository } from '@commercex/repositories';
import { ProductService, DeletionService } from '@commercex/services';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { tenantMiddleware, authGuard } from '../../middlewares/core';
import { rbacGuard } from '../../middlewares/rbac';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';

export const adminProductsRouter = new OpenAPIHono();

// Global middleware is applied in v1/index.ts

adminProductsRouter.get('/', rbacGuard(['products.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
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

adminProductsRouter.get('/form-data', rbacGuard(['products.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const { prisma } = require('@commercex/database');
  
  try {
    const [categories, attributes, warehouses] = await Promise.all([
      prisma.category.findMany({ where: { tenantId } }),
      prisma.productAttribute.findMany({ where: { tenantId } }),
      prisma.warehouse.findMany({ where: { tenantId } })
    ]);
    return successResponse(c, { categories, attributes, warehouses });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.INTERNAL_SERVER_ERROR, 'FETCH_FAILED', error.message);
  }
});

adminProductsRouter.post('/bulk', rbacGuard(['products.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const { prisma } = require('@commercex/database');
  const { QueueService } = require('@commercex/queue');
  const body = await c.req.json();
  const { action, productIds } = body;

  try {
    const jobRecord = await prisma.backgroundJob.create({
      data: {
        queue: "product-bulk-ops",
        payload: { action, productIds } as any,
        status: "PENDING",
        tenantId,
        jobType: "BULK",
        totalRecords: productIds.length
      }
    });

    await QueueService.enqueue('product-bulk-ops', `bulk-${action.toLowerCase()}`, {
      action,
      productIds,
      tenantId,
      recordId: jobRecord.id
    }, {
      jobId: jobRecord.id
    });

    return successResponse(c, { jobId: jobRecord.id, status: jobRecord.status });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.INTERNAL_SERVER_ERROR, 'BULK_ENQUEUE_FAILED', error.message);
  }
});

adminProductsRouter.post('/export', rbacGuard(['products.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const userId = c.get('userId' as any) as string;
  const { prisma } = require('@commercex/database');
  const { QueueService } = require('@commercex/queue');
  const body = await c.req.json();
  const { filters } = body;

  try {
    const jobRecord = await prisma.backgroundJob.create({
      data: {
        queue: "product-exports",
        payload: { filters } as any,
        status: "PENDING",
        tenantId,
        jobType: "EXPORT",
      }
    });

    await QueueService.enqueue('product-exports', `export-${jobRecord.id}`, {
      filters,
      tenantId,
      recordId: jobRecord.id,
      userId
    }, {
      jobId: jobRecord.id
    });

    return successResponse(c, { jobId: jobRecord.id, status: jobRecord.status });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.INTERNAL_SERVER_ERROR, 'EXPORT_FAILED', error.message);
  }
});

adminProductsRouter.post('/import', rbacGuard(['products.create']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const userId = c.get('userId' as any) as string;
  const { prisma } = require('@commercex/database');
  const { QueueService } = require('@commercex/queue');
  const body = await c.req.json();
  const { csvData } = body;

  if (!csvData) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'BAD_REQUEST', 'No CSV data provided');
  }

  try {
    const jobRecord = await prisma.backgroundJob.create({
      data: {
        queue: "product-imports",
        payload: { size: csvData.length } as any,
        status: "PENDING",
        tenantId,
        jobType: "IMPORT",
      }
    });

    await QueueService.enqueue('product-imports', `import-${jobRecord.id}`, {
      csvData,
      tenantId,
      recordId: jobRecord.id,
      userId
    }, {
      jobId: jobRecord.id
    });

    return successResponse(c, { jobId: jobRecord.id, status: jobRecord.status });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.INTERNAL_SERVER_ERROR, 'IMPORT_FAILED', error.message);
  }
});

adminProductsRouter.get('/:id', rbacGuard(['products.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new ProductRepository(tenantId);

  const product = await repo.findById(id);
  if (!product) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Product not found or has been deleted.');
  }

  return successResponse(c, product);
});

adminProductsRouter.delete('/:id', rbacGuard(['products.delete']), async (c) => {
  const id = c.req.param('id');
  const actorId = c.get('userId' as any) as string;
  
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

adminProductsRouter.post('/:id/restore', rbacGuard(['products.delete']), async (c) => {
  const id = c.req.param('id');
  const actorId = c.get('userId' as any) as string;
  
  try {
    const restoredProduct = await DeletionService.restore('Product', id, actorId);
    return successResponse(c, { message: 'Product successfully restored', id: restoredProduct.id });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.CONFLICT, 'RESTORE_FAILED', err.message);
  }
});

adminProductsRouter.post('/', rbacGuard(['products.create']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const actorId = c.get('userId' as any) as string;
  const service = new ProductService(tenantId);
  const body = await c.req.json();

  try {
    const product = await service.createProduct(body, actorId);
    return successResponse(c, product, {}, HttpStatus.CREATED);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'CREATE_FAILED', error.message);
  }
});

adminProductsRouter.put('/:id', rbacGuard(['products.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const actorId = c.get('userId' as any) as string;
  const id = c.req.param('id');
  const service = new ProductService(tenantId);
  const body = await c.req.json();

  try {
    const product = await service.updateProduct(id, body, actorId);
    return successResponse(c, product);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', error.message);
  }
});
