import { createMiddleware } from 'hono/factory';
import { errorResponse } from '../utils/response';
import { HttpStatus } from '../utils/http-status';
import { supabase } from '@commercex/auth';
import { prisma } from '@commercex/database';

/**
 * Injects a unique requestId into every request.
 */
export const requestIdMiddleware = createMiddleware(async (c, next) => {
  const reqId = c.req.header('x-request-id') || 'req_' + crypto.randomUUID();
  c.set('requestId', reqId);
  await next();
});

/**
 * Verifies authentication status.
 */
export const authGuard = createMiddleware(async (c, next) => {
  const authHeader = c.req.header('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return errorResponse(c, HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', 'Missing or invalid authentication token.');
  }

  const token = authHeader.split(' ')[1];
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) {
    return errorResponse(c, HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', 'Invalid or expired authentication token.');
  }

  c.set('userId', user.id);
  await next();
});

/**
 * Resolves and secures the tenant context.
 * MANDATORY: Requires authGuard to run first to set userId.
 */
export const tenantMiddleware = createMiddleware(async (c, next) => {
  const tenantId = c.req.header('x-tenant-id');
  if (!tenantId) {
    return errorResponse(c, HttpStatus.UNAUTHORIZED, 'MISSING_TENANT', 'Tenant context is missing.');
  }

  const userId = c.get('userId');
  if (!userId) {
    return errorResponse(c, HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', 'Authentication required before tenant resolution.');
  }

  // 1. Check Platform Roles (Super Admins bypass tenant membership checks)
  const platformRoles = await prisma.userPlatformRole.findMany({
    where: { userId },
    include: { role: true }
  });

  const isPlatformAdmin = platformRoles.some(
    (pr: any) => pr.role.name === 'SUPER_ADMIN' || pr.role.name === 'PLATFORM_SUPPORT'
  );

  // 2. If not a platform admin, rigorously enforce Tenant Isolation
  if (!isPlatformAdmin) {
    const membership = await prisma.membership.findUnique({
      where: {
        userId_tenantId: {
          userId,
          tenantId
        }
      }
    });

    if (!membership || membership.isDeleted) {
      console.warn(`[Security] User ${userId} attempted unauthorized access to Tenant ${tenantId}`);
      return errorResponse(c, HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You do not have access to this tenant.');
    }
  }

  c.set('tenantId', tenantId);
  await next();
});

/**
 * Resolves tenant context for PUBLIC / STOREFRONT routes.
 * Does NOT require authentication (userId) or Membership.
 * Only validates that the tenant exists and is ACTIVE.
 */
export const publicTenantMiddleware = createMiddleware(async (c, next) => {
  const tenantId = c.req.header('x-tenant-id');
  if (!tenantId) {
    return errorResponse(c, HttpStatus.UNAUTHORIZED, 'MISSING_TENANT', 'Tenant context is missing.');
  }

  // Validate the tenant exists and is ACTIVE
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { status: true }
  });

  if (!tenant || tenant.status !== 'ACTIVE') {
    return errorResponse(c, HttpStatus.FORBIDDEN, 'FORBIDDEN', 'Store is unavailable.');
  }

  c.set('tenantId', tenantId);
  await next();
});
