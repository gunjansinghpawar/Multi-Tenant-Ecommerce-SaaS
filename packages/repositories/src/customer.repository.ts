import { Prisma } from '@prisma/client';
import { BaseRepository, FindManyOptions } from './base.repository';

export class CustomerRepository extends BaseRepository {
  async findMany(args: Prisma.CustomerFindManyArgs = {}, options?: FindManyOptions) {
    return this.db.customer.findMany(this.withActive(args, options));
  }

  async findById(id: string, options?: FindManyOptions) {
    return this.db.customer.findFirst(this.withActive({ where: { id } }, options));
  }

  async count(args: Prisma.CustomerCountArgs = {}, options?: FindManyOptions) {
    return this.db.customer.count(this.withActive(args, options));
  }

  async create(data: Prisma.CustomerCreateInput) {
    if (this.isTenantScoped && !data.tenant) {
      data.tenant = { connect: { id: this.tenantId } };
    }
    return this.db.customer.create({ data });
  }

  async update(id: string, data: Prisma.CustomerUpdateInput) {
    return this.db.customer.update({
      where: { id },
      data
    });
  }
}
