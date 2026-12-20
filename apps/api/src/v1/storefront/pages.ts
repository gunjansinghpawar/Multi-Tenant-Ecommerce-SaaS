import { OpenAPIHono } from '@hono/zod-openapi';
import { prisma } from '@commercex/database';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { publicTenantMiddleware } from '../../middlewares/core';

export const pagesRouter = new OpenAPIHono();

pagesRouter.use('*', publicTenantMiddleware);

pagesRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  
  const pages = await prisma.cmsPost.findMany({
    where: { tenantId, type: 'PAGE', status: 'PUBLISHED', isDeleted: false },
    select: { id: true, title: true, slug: true, excerpt: true, createdAt: true }
  });
  
  return successResponse(c, pages);
});

pagesRouter.get('/:slug', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const slug = c.req.param('slug');
  
  const page = await prisma.cmsPost.findFirst({
    where: { tenantId, slug, type: 'PAGE', status: 'PUBLISHED', isDeleted: false }
  });
  
  if (!page) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Page not found');
  }
  
  return successResponse(c, page);
});
