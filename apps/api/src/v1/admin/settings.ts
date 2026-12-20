import { OpenAPIHono } from '@hono/zod-openapi';
import { SettingsService } from '@commercex/services';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { rbacGuard } from '../../middlewares/rbac';

export const settingsRouter = new OpenAPIHono();

settingsRouter.get('/', rbacGuard(['settings.read']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  
  try {
    const settings = await SettingsService.getSettings(tenantId);
    return successResponse(c, settings);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'FETCH_FAILED', error.message);
  }
});

settingsRouter.put('/', rbacGuard(['settings.update']), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const body = await c.req.json();
  
  try {
    const settings = await SettingsService.upsertSettings(tenantId, body);
    return successResponse(c, settings);
  } catch (error: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', error.message);
  }
});
