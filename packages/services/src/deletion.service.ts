import { prisma as globalPrisma, createTenantScopedClient, softDeleteData, restoreData, freeUniqueConstraint } from '@commercex/database';
import { AuditService } from './audit.service';
import { CacheInvalidationService } from './cache-invalidation.service';

/**
 * Registry defining how to handle dependent models when a parent is deleted.
 * ACTION 'PRESERVE': The child record remains intact.
 * ACTION 'SOFT_DELETE': The child record is soft-deleted alongside the parent.
 */
const DEPENDENCY_REGISTRY: Record<string, { model: string; action: 'PRESERVE' | 'SOFT_DELETE'; foreignKey: string }[]> = {
  Tenant: [
    { model: 'Membership', action: 'SOFT_DELETE', foreignKey: 'tenantId' },
    { model: 'TenantSettings', action: 'SOFT_DELETE', foreignKey: 'tenantId' },
    { model: 'Store', action: 'SOFT_DELETE', foreignKey: 'tenantId' },
    { model: 'Domain', action: 'SOFT_DELETE', foreignKey: 'tenantId' },
    { model: 'Order', action: 'PRESERVE', foreignKey: 'tenantId' },
    { model: 'Payment', action: 'PRESERVE', foreignKey: 'tenantId' },
    { model: 'AuditLog', action: 'PRESERVE', foreignKey: 'tenantId' },
  ],
  Store: [
    { model: 'StoreDomain', action: 'SOFT_DELETE', foreignKey: 'storeId' },
    { model: 'StorePage', action: 'SOFT_DELETE', foreignKey: 'storeId' },
    { model: 'StoreMenu', action: 'SOFT_DELETE', foreignKey: 'storeId' },
  ],
  Product: [
    { model: 'ProductVariant', action: 'SOFT_DELETE', foreignKey: 'productId' },
    { model: 'ProductImage', action: 'SOFT_DELETE', foreignKey: 'productId' },
    { model: 'ProductSeo', action: 'SOFT_DELETE', foreignKey: 'productId' },
    { model: 'OrderItem', action: 'PRESERVE', foreignKey: 'productId' },
  ],
  User: [
    { model: 'Membership', action: 'SOFT_DELETE', foreignKey: 'userId' },
    { model: 'Session', action: 'SOFT_DELETE', foreignKey: 'userId' },
    { model: 'AuditLog', action: 'PRESERVE', foreignKey: 'userId' },
    { model: 'Order', action: 'PRESERVE', foreignKey: 'customerId' }, // Customer logic if User is Customer
  ]
};

export class DeletionService {
  /**
   * Orchestrates a dependency-aware soft-delete.
   */
  static async softDelete(
    entityName: 'Tenant' | 'Store' | 'Product' | 'User',
    id: string,
    actorId: string,
    reason?: string,
    tenantId?: string
  ) {
    const db = tenantId ? createTenantScopedClient(globalPrisma, tenantId) : globalPrisma;
    
    // 1. Check if entity exists
    const modelDelegate = (db as any)[entityName.toLowerCase()];
    const record = await modelDelegate.findUnique({ where: { id } });
    
    if (!record) {
      throw new Error(`${entityName} with ID ${id} not found.`);
    }

    if (record.isDeleted) {
      return record; // Already deleted
    }

    // 2. Perform the update in a transaction
    return await (db as any).$transaction(async (tx: any) => {
      // Soft-delete the main entity
      const updateData: any = { ...softDeleteData(actorId, reason), status: 'DELETED' };
      
      // Free unique constraints if applicable
      if (record.slug) updateData.slug = freeUniqueConstraint(record.slug);
      if (record.email) updateData.email = freeUniqueConstraint(record.email);
      if (record.domainName) updateData.domainName = freeUniqueConstraint(record.domainName);

      const updatedRecord = await tx[entityName.toLowerCase()].update({
        where: { id },
        data: updateData
      });

      // 3. Cascade soft-deletes to children
      const dependencies = DEPENDENCY_REGISTRY[entityName] || [];
      for (const dep of dependencies) {
        if (dep.action === 'SOFT_DELETE') {
          await tx[dep.model.toLowerCase()].updateMany({
            where: { [dep.foreignKey]: id, isDeleted: false },
            data: softDeleteData(actorId, `Cascaded from ${entityName} deletion`)
          });
        }
      }

      // 4. Audit Log
      await AuditService.log({
        tenantId: record.tenantId, // Might be undefined for User
        userId: actorId,
        action: `SOFT_DELETE_${entityName.toUpperCase()}`,
        resourceType: entityName,
        resourceId: id,
        details: { reason, dependenciesAffected: dependencies.length }
      });

      // 5. Invalidate Cache
      if (entityName === 'Tenant') await CacheInvalidationService.invalidateTenant(id);
      if (entityName === 'Store') await CacheInvalidationService.invalidateStore(id);
      if (entityName === 'Product') await CacheInvalidationService.invalidateProduct(id, record.tenantId);
      if (entityName === 'User') await CacheInvalidationService.invalidateUser(id);

      return updatedRecord;
    });
  }

  /**
   * Reverses a soft-delete, bringing back the entity.
   */
  static async restore(
    entityName: 'Tenant' | 'Store' | 'Product' | 'User',
    id: string,
    actorId: string,
    tenantId?: string
  ) {
    const db = tenantId ? createTenantScopedClient(globalPrisma, tenantId) : globalPrisma;
    const modelDelegate = (db as any)[entityName.toLowerCase()];
    const record = await modelDelegate.findUnique({ where: { id } });

    if (!record || !record.isDeleted) {
      return record; // Doesn't exist or already active
    }

    // Conflict check for unique fields if they were suffixed with '-deleted-'
    // Restoring might require the user to pick a new slug if the old one was taken.
    // For simplicity, we just strip the suffix and try to restore, failing if collision occurs.
    const updateData: any = { ...restoreData(actorId), status: 'ACTIVE' };
    
    if (record.slug && record.slug.includes('-deleted-')) {
      updateData.slug = record.slug.split('-deleted-')[0];
    }
    if (record.email && record.email.includes('-deleted-')) {
      updateData.email = record.email.split('-deleted-')[0];
    }

    try {
      const restored = await modelDelegate.update({
        where: { id },
        data: updateData
      });

      await AuditService.log({
        tenantId: record.tenantId,
        userId: actorId,
        action: `RESTORE_${entityName.toUpperCase()}`,
        resourceType: entityName,
        resourceId: id,
      });

      return restored;
    } catch (err: any) {
      if (err.code === 'P2002') {
        throw new Error(`Cannot restore ${entityName} because the original unique identifier is now taken by another record.`);
      }
      throw err;
    }
  }

  /**
   * Generates a report of what will happen if this entity is soft-deleted.
   */
  static async getDeletionImpact(
    entityName: 'Tenant' | 'Store' | 'Product' | 'User',
    id: string,
    tenantId?: string
  ) {
    const db = tenantId ? createTenantScopedClient(globalPrisma, tenantId) : globalPrisma;
    const impact: Record<string, any> = {
      target: { entity: entityName, id },
      willBeSoftDeleted: [],
      willBePreserved: [],
      blocksDeletion: false
    };

    const dependencies = DEPENDENCY_REGISTRY[entityName] || [];
    
    for (const dep of dependencies) {
      const count = await (db as any)[dep.model.toLowerCase()].count({
        where: { [dep.foreignKey]: id, isDeleted: false }
      });

      if (count > 0) {
        if (dep.action === 'SOFT_DELETE') {
          impact.willBeSoftDeleted.push({ model: dep.model, count });
        } else {
          impact.willBePreserved.push({ model: dep.model, count });
        }
      }
    }

    return impact;
  }
}
