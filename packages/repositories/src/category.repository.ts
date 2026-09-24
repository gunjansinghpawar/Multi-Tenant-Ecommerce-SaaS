import { Prisma } from '@prisma/client';
import { BaseRepository, FindManyOptions } from './base.repository';

export class CategoryRepository extends BaseRepository {
  async findMany(args: Prisma.CategoryFindManyArgs = {}, options?: FindManyOptions) {
    return this.db.category.findMany(this.withActive(args, options));
  }

  async findById(id: string, options?: FindManyOptions) {
    return this.db.category.findFirst(this.withActive({ where: { id } }, options));
  }

  async findBySlug(slug: string, options?: FindManyOptions) {
    return this.db.category.findFirst(this.withActive({ where: { slug } }, options));
  }

  async count(args: Prisma.CategoryCountArgs = {}, options?: FindManyOptions) {
    return this.db.category.count(this.withActive(args, options));
  }

  async create(data: Prisma.CategoryCreateInput) {
    if (this.isTenantScoped && !data.tenant) {
      data.tenant = { connect: { id: this.tenantId } };
    }
    return this.db.category.create({ data });
  }

  async update(id: string, data: Prisma.CategoryUpdateInput) {
    return this.db.category.update({
      where: { id },
      data
    });
  }
}
