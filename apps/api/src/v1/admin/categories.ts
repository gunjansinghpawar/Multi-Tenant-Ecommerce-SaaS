import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { CategoryRepository } from '@commercex/repositories';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { rbacGuard } from '../../middlewares/rbac';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';

export const categoriesRouter = new OpenAPIHono();

categoriesRouter.get('/', rbacGuard(['categories.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const repo = new CategoryRepository(tenantId);
  
  const query = c.req.query();
  const page = parseInt(query.page || '1', 10);
  const pageSize = parseInt(query.pageSize || '25', 10);
  const { skip, take } = getPaginationParams({ page, pageSize }, true);
  
  const { where, orderBy } = buildPrismaQuery(query, {
    allowedSearchFields: ['name', 'description', 'slug'],
    allowedFilters: ['status'],
    allowedSortFields: ['createdAt', 'name'],
  });

  const [categories, totalItems] = await Promise.all([
    repo.findMany({ where, orderBy, skip, take }),
    repo.count({ where })
  ]);

  return successResponse(c, categories, {
    pagination: buildPaginationMeta(totalItems, page, take)
  });
});

categoriesRouter.get('/:id', rbacGuard(['categories.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new CategoryRepository(tenantId);

  const category = await repo.findById(id);
  if (!category) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Category not found.');
  }

  return successResponse(c, category);
});

categoriesRouter.post('/', rbacGuard(['categories.create']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const repo = new CategoryRepository(tenantId);
  const body = await c.req.json();
  
  try {
    const category = await repo.create(body);
    return successResponse(c, category, {}, HttpStatus.CREATED);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'CREATE_FAILED', error.message);
  }
});

categoriesRouter.put('/:id', rbacGuard(['categories.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new CategoryRepository(tenantId);
  const body = await c.req.json();

  try {
    const category = await repo.update(id, body);
    return successResponse(c, category);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', error.message);
  }
});

categoriesRouter.delete('/:id', rbacGuard(['categories.delete']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new CategoryRepository(tenantId);

  try {
    // Soft delete
    await repo.update(id, { isDeleted: true, deletedAt: new Date() } as any);
    return successResponse(c, { success: true });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', error.message);
  }
});
