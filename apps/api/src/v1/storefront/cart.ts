import { OpenAPIHono } from '@hono/zod-openapi';
import { prisma } from '@commercex/database';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { publicTenantMiddleware, authGuard } from '../../middlewares/core';

export const cartRouter = new OpenAPIHono();

// Cart can be anonymous, but belongs to a tenant
cartRouter.use('*', publicTenantMiddleware);

cartRouter.get('/:id', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  
  const cart = await prisma.cart.findFirst({
    where: { id, tenantId },
    include: { items: { include: { product: true, variant: true } } }
  });
  
  if (!cart) return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Cart not found');
  return successResponse(c, cart);
});

cartRouter.post('/', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  // Optional auth
  let customerId = undefined;
  try {
    // Attempt to extract user if token exists (Hono auth middleware isn't strict here)
    // For now we just create an anonymous cart
  } catch (e) {}

  const cart = await prisma.cart.create({
    data: { tenantId, customerId }
  });
  return successResponse(c, cart, {}, HttpStatus.CREATED);
});

cartRouter.post('/:id/items', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const body = await c.req.json();
  
  // Verify cart ownership implicitly
  const cart = await prisma.cart.findFirst({ where: { id, tenantId } });
  if (!cart) return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Cart not found');

  const item = await prisma.cartItem.create({
    data: {
      cartId: id,
      productId: body.productId,
      variantId: body.variantId,
      quantity: body.quantity || 1,
    }
  });
  return successResponse(c, item, {}, HttpStatus.CREATED);
});

cartRouter.delete('/:id/items/:itemId', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  const itemId = c.req.param('itemId');
  
  // Verify cart ownership implicitly
  const cart = await prisma.cart.findFirst({ where: { id, tenantId } });
  if (!cart) return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Cart not found');

  await prisma.cartItem.deleteMany({
    where: { id: itemId, cartId: id } // Ensuring it belongs to this cart
  });
  return successResponse(c, { success: true });
});
