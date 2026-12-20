import { Prisma } from '@prisma/client';
import { BaseRepository, FindManyOptions } from './base.repository';

export class ThemeRepository extends BaseRepository {
  async findMany(args: Prisma.ThemeAssignmentFindManyArgs = {}, options?: FindManyOptions) {
    return this.db.themeAssignment.findMany(this.withActive(args, options));
  }

  async findById(id: string, options?: FindManyOptions) {
    return this.db.themeAssignment.findFirst(this.withActive({ where: { id } }, options));
  }

  async findByTenantId(tenantId: string, options?: FindManyOptions) {
    return this.db.themeAssignment.findFirst(this.withActive({ where: { tenantId } }, options));
  }

  async create(data: Prisma.ThemeAssignmentCreateInput) {
    if (this.isTenantScoped && !data.tenant) {
      data.tenant = { connect: { id: this.tenantId } };
    }
    return this.db.themeAssignment.create({ data });
  }

  async update(id: string, data: Prisma.ThemeAssignmentUpdateInput) {
    return this.db.themeAssignment.update({
      where: { id },
      data
    });
  }
}
