import { BaseRepository, FindManyOptions } from './base.repository';
import { Prisma } from '@prisma/client';
import { PrismaTransactionClient, includeDeletedIf, softDeleteData } from '@commercex/database';

export class OrderRepository extends BaseRepository {
  constructor(tenantId?: string, tx?: PrismaTransactionClient) {
    super(tenantId, tx);
  }

  async findById(id: string, options?: FindManyOptions) {
    return this.db.order.findFirst({ 
      where: { 
        id,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      }, 
      include: { items: true, customer: true } 
    });
  }

  async findMany(args?: Prisma.OrderFindManyArgs, options?: FindManyOptions) {
    return this.db.order.findMany(this.withActive(args || {}, options));
  }

  async count(args?: Prisma.OrderCountArgs, options?: FindManyOptions) {
    return this.db.order.count(this.withActive(args || {}, options));
  }

  async create(data: Prisma.OrderCreateInput) {
    return this.db.order.create({ data, include: { items: true } });
  }

  async update(id: string, data: Prisma.OrderUpdateInput) {
    return this.db.order.update({ where: { id }, data, include: { items: true } });
  }

  async softDelete(id: string, actorId?: string, reason?: string) {
    return this.db.order.update({ 
      where: { id },
      data: {
        ...softDeleteData(actorId, reason),
        status: 'DELETED'
      }
    });
  }
}
