import { OpenAPIHono } from '@hono/zod-openapi';
import { ProductRepository } from '@commercex/repositories';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { publicTenantMiddleware } from '../../middlewares/core';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';

export const productsRouter = new OpenAPIHono();

productsRouter.use('*', publicTenantMiddleware);

productsRouter.get('/', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const repo = new ProductRepository(tenantId);
  const query = c.req.query();
  
  const page = parseInt(query.page || '1', 10);
  const pageSize = parseInt(query.pageSize || '25', 10);
  const { skip, take } = getPaginationParams({ page, pageSize }, true);
  
  const { where, orderBy } = buildPrismaQuery(query, {
    allowedSearchFields: ['title', 'slug', 'description'],
    allowedFilters: ['categoryId', 'brandId'],
    allowedSortFields: ['createdAt', 'price', 'title'],
  });

  // Storefront can only see ACTIVE products
  where.status = 'ACTIVE';

  const [products, totalItems] = await Promise.all([
    repo.findMany({ 
      where, 
      orderBy, 
      skip, 
      take,
      include: { images: true, variants: true, category: true } 
    }),
    repo.count({ where })
  ]);

  return successResponse(c, products, {
    pagination: buildPaginationMeta(totalItems, page, take)
  });
});

productsRouter.get('/:slug', async (c) => {
  const tenantId = c.get('tenantId' as any) as string;
  const slug = c.req.param('slug'); // We get by slug on storefront
  const repo = new ProductRepository(tenantId);

  const product = await repo.findBySlug(slug, tenantId);
  
  if (!product || (product as any).status !== 'ACTIVE') {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Product not found.');
  }

  return successResponse(c, product);
});
