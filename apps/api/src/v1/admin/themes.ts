import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { ThemeRepository } from '@commercex/repositories';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { rbacGuard } from '../../middlewares/rbac';

export const themesRouter = new OpenAPIHono();

themesRouter.get('/', rbacGuard(['themes.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const repo = new ThemeRepository(tenantId);
  
  const themes = await repo.findMany();
  return successResponse(c, themes);
});

themesRouter.get('/:id', rbacGuard(['themes.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new ThemeRepository(tenantId);

  const theme = await repo.findById(id);
  if (!theme) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Theme assignment not found.');
  }

  return successResponse(c, theme);
});

themesRouter.post('/', rbacGuard(['themes.create']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const repo = new ThemeRepository(tenantId);
  const body = await c.req.json();
  
  try {
    const theme = await repo.create(body);
    return successResponse(c, theme, {}, HttpStatus.CREATED);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'CREATE_FAILED', error.message);
  }
});

themesRouter.put('/:id', rbacGuard(['themes.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new ThemeRepository(tenantId);
  const body = await c.req.json();

  try {
    const theme = await repo.update(id, body);
    return successResponse(c, theme);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', error.message);
  }
});

themesRouter.delete('/:id', rbacGuard(['themes.delete']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const repo = new ThemeRepository(tenantId);

  try {
    // Soft delete
    await repo.update(id, { isDeleted: true, deletedAt: new Date() } as any);
    return successResponse(c, { success: true });
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', error.message);
  }
});
