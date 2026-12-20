import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { CheckoutService } from '@commercex/services';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { tenantMiddleware, authGuard } from '../../middlewares/core';
import { rateLimiter } from '../../middlewares/rate-limiter';
import { idempotencyMiddleware } from '../../middlewares/idempotency';

export const checkoutRouter = new OpenAPIHono();

const CheckoutItemSchema = z.object({
  productId: z.string(),
  variantId: z.string(),
  quantity: z.number().int().positive()
});

const CheckoutBodySchema = z.object({
  items: z.array(CheckoutItemSchema).min(1)
});

// Apply rate limiting (e.g. 5 checkout attempts per minute)
checkoutRouter.use('/process', rateLimiter({ windowMs: 60000, limit: 5, keyPrefix: 'checkout' }));
// Ensure checkout is idempotent
checkoutRouter.use('/process', idempotencyMiddleware);

checkoutRouter.openapi(createRoute({
  method: 'post',
  path: '/process',
  summary: 'Process Checkout',
  description: 'Transactional checkout processing ensuring inventory and payment consistency.',
  request: {
    body: {
      content: { 'application/json': { schema: CheckoutBodySchema } }
    }
  },
  responses: {
    201: { description: 'Checkout successful' },
    400: { description: 'Bad Request' },
    409: { description: 'Conflict (Inventory)' }
  }
}), async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const userId = c.get('userId' as any) as string | undefined; // Optional for guest checkout
  
  const body = c.req.valid('json');
  const service = new CheckoutService(tenantId);
  
  try {
    const result = await service.processCheckout(userId, body.items);
    return successResponse(c, result, {}, HttpStatus.CREATED);
  } catch (err: any) {
    if (err.message.includes('Insufficient inventory')) {
      return errorResponse(c, HttpStatus.CONFLICT, 'INVENTORY_CONFLICT', err.message);
    }
    throw err; // handled by global error handler
  }
});

