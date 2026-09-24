import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { CategoryService } from '@commercex/services';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { rbacGuard } from '../../middlewares/rbac';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';

export const categoriesRouter = new OpenAPIHono();

categoriesRouter.get('/', rbacGuard(['categories.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const service = new CategoryService(tenantId);
  
  try {
    const rootNodes = await service.getCategoriesAsTree();
    return successResponse(c, rootNodes);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'FETCH_FAILED', error.message);
  }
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
  const actorId = c.get('userId' as any) as string;
  const service = new CategoryService(tenantId);
  const body = await c.req.json();
  
  try {
    const category = await service.createCategory(body, actorId);
    return successResponse(c, category, {}, HttpStatus.CREATED);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'CREATE_FAILED', error.message);
  }
});

categoriesRouter.put('/:id', rbacGuard(['categories.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const actorId = c.get('userId' as any) as string;
  const id = c.req.param('id');
  const service = new CategoryService(tenantId);
  const body = await c.req.json();

  try {
    const category = await service.updateCategory(id, body, actorId);
    return successResponse(c, category);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', error.message);
  }
});

categoriesRouter.delete('/:id', rbacGuard(['categories.delete']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const actorId = c.get('userId' as any) as string;
  const id = c.req.param('id');
  const service = new CategoryService(tenantId);

  try {
    await service.deleteCategory(id, actorId);
    return successResponse(c, { success: true });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', error.message);
  }
});
