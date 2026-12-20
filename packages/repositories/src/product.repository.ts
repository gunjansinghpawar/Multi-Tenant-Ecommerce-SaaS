import { BaseRepository, FindManyOptions } from './base.repository';
import { Prisma } from '@prisma/client';
import { softDeleteData, includeDeletedIf, freeUniqueConstraint } from '@commercex/database';

export class ProductRepository extends BaseRepository {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  async findById(id: string, options?: FindManyOptions) {
    return this.db.product.findFirst({ 
      where: { 
        id,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      } 
    });
  }

  async findBySlug(slug: string, tenantId: string, options?: FindManyOptions) {
    return this.db.product.findFirst({ 
      where: { 
        tenantId, 
        slug,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      } 
    });
  }

  async findMany(args?: Prisma.ProductFindManyArgs, options?: FindManyOptions) {
    return this.db.product.findMany(this.withActive(args || {}, options));
  }

  async count(args?: Prisma.ProductCountArgs, options?: FindManyOptions) {
    return this.db.product.count(this.withActive(args || {}, options));
  }

  async create(data: Prisma.ProductCreateInput) {
    return this.db.product.create({ data });
  }

  async update(id: string, data: Prisma.ProductUpdateInput) {
    return this.db.product.update({ where: { id }, data });
  }

  async softDelete(id: string, actorId?: string, reason?: string) {
    // Need to fetch current slug to free the unique constraint
    const product = await this.db.product.findUnique({ where: { id } });
    if (!product) throw new Error('Product not found');

    return this.db.product.update({ 
      where: { id }, 
      data: {
        ...softDeleteData(actorId, reason),
        slug: freeUniqueConstraint(product.slug),
        status: 'DELETED'
      }
    });
  }

  async purge(id: string) {
    return this.executePhysicalDelete(() => this.db.product.delete({ where: { id } }));
  }
}
