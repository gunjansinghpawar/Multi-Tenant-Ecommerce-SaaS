import { OpenAPIHono } from '@hono/zod-openapi';
import { TenantRepository } from '@commercex/repositories';
import { TenantService, DeletionService } from '@commercex/services';
import { successResponse, errorResponse } from '../../utils/response';
import { HttpStatus } from '../../utils/http-status';
import { getPaginationParams, buildPaginationMeta, buildPrismaQuery } from '@commercex/database';
// import { authGuard } from '../../middlewares/core';

export const tenantsRouter = new OpenAPIHono();

// Super Admin requires authentication but doesn't require tenant context
// Global middleware is applied in v1/index.ts

tenantsRouter.get('/', async (c) => {
  const repo = new TenantRepository();
  const query = c.req.query();
  
  const page = parseInt(query.page || '1', 10);
  const pageSize = parseInt(query.pageSize || '25', 10);
  const { skip, take } = getPaginationParams({ page, pageSize }, true);
  
  // Platform admins can optionally view deleted tenants if they pass the flag
  // (In a real app, you'd check if they have the 'view_deleted' permission first)
  const includeDeleted = query.includeDeleted === 'true';

  const { where, orderBy } = buildPrismaQuery(query, {
    allowedSearchFields: ['name', 'slug', 'customDomain'],
    allowedFilters: ['status'],
    allowedSortFields: ['createdAt', 'name'],
  });

  const [tenants, totalItems] = await Promise.all([
    repo.findMany({ where, orderBy, skip, take }, { includeDeleted }),
    repo.count({ where }, { includeDeleted })
  ]);

  return successResponse(c, tenants, {
    pagination: buildPaginationMeta(totalItems, page, take)
  });
});

tenantsRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const query = c.req.query();
  const includeDeleted = query.includeDeleted === 'true';
  const repo = new TenantRepository();

  const tenant = await repo.findById(id, { includeDeleted });
  
  if (!tenant) {
    return errorResponse(c, HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Tenant not found');
  }

  return successResponse(c, tenant);
});

tenantsRouter.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const actorId = c.get('userId' as any) as string;
  
  try {
    const deletedTenant = await DeletionService.softDelete('Tenant', id, actorId, 'Platform admin soft delete');
    return successResponse(c, { message: 'Tenant successfully deleted', id: deletedTenant.id });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'DELETE_FAILED', err.message);
  }
});

tenantsRouter.get('/:id/deletion-impact', async (c) => {
  const id = c.req.param('id');
  
  try {
    const impact = await DeletionService.getDeletionImpact('Tenant', id);
    return successResponse(c, impact);
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'IMPACT_FAILED', err.message);
  }
});

tenantsRouter.post('/:id/restore', async (c) => {
  const id = c.req.param('id');
  const actorId = c.get('userId' as any) as string;
  
  try {
    const restoredTenant = await DeletionService.restore('Tenant', id, actorId);
    return successResponse(c, { message: 'Tenant successfully restored', id: restoredTenant.id });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.CONFLICT, 'RESTORE_FAILED', err.message);
  }
});

tenantsRouter.post('/:id/purge', async (c) => {
  // Hard delete, restricted to super-admins
  const id = c.req.param('id');
  const repo = new TenantRepository();
  
  try {
    // We would need to verify the user is a super admin here
    await repo.purge(id);
    return successResponse(c, { message: 'Tenant permanently purged' });
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'PURGE_FAILED', err.message);
  }
});

tenantsRouter.post('/', async (c) => {
  const service = new TenantService();
  const body = await c.req.json();
  
  try {
    const tenant = await service.createTenant(body);
    return successResponse(c, tenant, {}, HttpStatus.CREATED);
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'CREATE_FAILED', err.message);
  }
});

tenantsRouter.put('/:id', async (c) => {
  const id = c.req.param('id');
  const service = new TenantService();
  const body = await c.req.json();
  
  try {
    const tenant = await service.updateTenant(id, body);
    return successResponse(c, tenant);
  } catch (err: any) {
    return errorResponse(c, HttpStatus.BAD_REQUEST, 'UPDATE_FAILED', err.message);
  }
});
