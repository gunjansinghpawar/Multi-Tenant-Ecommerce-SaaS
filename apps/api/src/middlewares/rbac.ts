import { createMiddleware } from 'hono/factory';
import { errorResponse } from '../utils/response';
import { HttpStatus } from '../utils/http-status';
import { prisma } from '@commercex/database';

/**
 * Validates granular RBAC permissions for the authenticated user within the current tenant context.
 * Requires authGuard and tenantMiddleware to run first.
 */
export const rbacGuard = (requiredPermissions: string[]) => {
  return createMiddleware(async (c, next) => {
    const userId = c.get('userId');
    const tenantId = c.get('tenantId'); // Might be optional for platform routes

    if (!userId) {
      return errorResponse(c, HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', 'Authentication required.');
    }

    // 1. Fetch User Platform Roles (Global Access)
    const platformRoles = await prisma.userPlatformRole.findMany({
      where: { userId },
      include: {
        role: {
          include: {
            permissions: { include: { permission: true } }
          }
        }
      }
    });

    const isPlatformAdmin = platformRoles.some(
      (pr: any) => pr.role.name === 'SUPER_ADMIN' || pr.role.name === 'PLATFORM_SUPPORT'
    );

    let allRoles = platformRoles.map((pr: any) => pr.role);

    // 2. Fetch Tenant Roles if tenant context exists
    if (tenantId) {
      const membership = await prisma.membership.findUnique({
        where: { userId_tenantId: { userId, tenantId } },
        include: {
          roles: {
            include: {
              role: {
                include: {
                  permissions: { include: { permission: true } }
                }
              }
            }
          }
        }
      });

      if (membership) {
        allRoles = [...allRoles, ...membership.roles.map((mr: any) => mr.role)];
      } else if (!isPlatformAdmin) {
        return errorResponse(c, HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You do not belong to this tenant.');
      }
    }

    // 3. Admin Override
    const isAdmin = allRoles.some(
      (r: any) => r.name === 'SUPER_ADMIN' || r.name === 'OWNER' || r.name === 'ADMIN'
    );

    if (isAdmin) {
      await next();
      return;
    }

    // 4. Granular permissions check
    const userPermissions = new Set<string>();
    allRoles.forEach((role: any) => {
      role.permissions.forEach((rp: any) => {
        userPermissions.add(rp.permission.key);
      });
    });

    const hasAllPermissions = requiredPermissions.every(p => userPermissions.has(p));

    if (!hasAllPermissions) {
      console.warn(`[RBAC] User ${userId} missing permissions: ${requiredPermissions.join(', ')}`);
      return errorResponse(c, HttpStatus.FORBIDDEN, 'FORBIDDEN', 'Insufficient permissions for this action.');
    }

    await next();
  });
};
