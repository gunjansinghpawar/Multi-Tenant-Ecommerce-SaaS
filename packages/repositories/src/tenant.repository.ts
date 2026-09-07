import { BaseRepository, FindManyOptions } from './base.repository';
import { Prisma } from '@prisma/client';
import { softDeleteData, excludeDeleted, includeDeletedIf } from '@commercex/database';

export class TenantRepository extends BaseRepository {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  /**
   * Finds a tenant by ID. By default, returns only active tenants.
   */
  async findById(id: string, options?: FindManyOptions) {
    // We use findFirst to allow non-unique combinations (id + isDeleted)
    return this.db.tenant.findFirst({
      where: {
        id,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      }
    });
  }

  /**
   * Finds a tenant by Slug. By default, returns only active tenants.
   */
  async findBySlug(slug: string, options?: FindManyOptions) {
    return this.db.tenant.findFirst({
      where: {
        slug,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      }
    });
  }

  async findMany(args?: Prisma.TenantFindManyArgs, options?: FindManyOptions) {
    return this.db.tenant.findMany(this.withActive(args || {}, options));
  }

  async count(args?: Prisma.TenantCountArgs, options?: FindManyOptions) {
    return this.db.tenant.count(this.withActive(args || {}, options));
  }

  async create(data: Prisma.TenantCreateInput) {
    return this.db.tenant.create({ data });
  }

  async update(id: string, data: Prisma.TenantUpdateInput) {
    return this.db.tenant.update({ where: { id }, data });
  }

  /**
   * Soft deletes a tenant by ID.
   * Prefer using DeletionService for dependency-aware deletion.
   */
  async softDelete(id: string, actorId?: string, reason?: string) {
    return this.db.tenant.update({
      where: { id },
      data: softDeleteData(actorId, reason)
    });
  }

  /**
   * Physically deletes a tenant from the database. 
   * WARNING: DANGEROUS. Should only be used by cleanup scripts or Super Admin purges.
   */
  async purge(id: string) {
    return this.executePhysicalDelete(() => this.db.tenant.delete({ where: { id } }));
  }
}
