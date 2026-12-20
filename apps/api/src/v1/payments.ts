import { OpenAPIHono } from '@hono/zod-openapi';
import { prisma } from '@commercex/database';
import { successResponse, errorResponse } from '../utils/response';
import { HttpStatus } from '../utils/http-status';
import { authGuard, tenantMiddleware } from '../middlewares/core';

export const paymentsRouter = new OpenAPIHono();

paymentsRouter.use('*', authGuard);
paymentsRouter.use('*', tenantMiddleware);

paymentsRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const payments = await prisma.payment.findMany({
    where: { tenantId }
  });
  return successResponse(c, payments);
});

paymentsRouter.get('/:id', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const id = c.req.param('id');
  
  const payment = await prisma.payment.findFirst({
    where: { id, tenantId }
  });
  
  if (!payment) return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Payment not found');
  return successResponse(c, payment);
});
