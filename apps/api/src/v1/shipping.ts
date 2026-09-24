import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { ShippingService } from '@commercex/services';
import { successResponse, errorResponse } from '../utils/response';
import { HttpStatus } from '../utils/http-status';
import { authGuard, tenantMiddleware } from '../middlewares/core';

export const shippingRouter = new OpenAPIHono();

// Apply auth and tenant middlewares to all shipping routes
shippingRouter.use('*', authGuard);
shippingRouter.use('*', tenantMiddleware);

shippingRouter.get('/zones', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const service = new ShippingService(tenantId);
  try {
    const zones = await service.getShippingZones();
    return successResponse(c, zones);
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'FETCH_FAILED', err.message);
  }
});

shippingRouter.post('/rates', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const service = new ShippingService(tenantId);
  const body = await c.req.json();
  try {
    const rates = await service.getRates(body);
    return successResponse(c, rates);
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'RATES_FAILED', err.message);
  }
});

shippingRouter.post('/labels', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const service = new ShippingService(tenantId);
  const body = await c.req.json();
  try {
    const label = await service.createLabel(body);
    return successResponse(c, label, {}, HttpStatus.CREATED);
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'LABEL_FAILED', err.message);
  }
});
