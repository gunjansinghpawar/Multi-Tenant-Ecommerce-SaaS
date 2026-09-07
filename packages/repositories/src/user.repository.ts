import { BaseRepository, FindManyOptions } from './base.repository';
import { Prisma } from '@prisma/client';
import { softDeleteData, includeDeletedIf } from '@commercex/database';

export class UserRepository extends BaseRepository {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  async findAll(params?: Prisma.UserFindManyArgs, options?: FindManyOptions) {
    return this.db.user.findMany(this.withActive({
      ...params,
      include: {
        platformRoles: {
          include: { role: true }
        },
        ...params?.include,
      },
      orderBy: params?.orderBy || { createdAt: 'desc' }
    }, options));
  }

  async findById(id: string, options?: FindManyOptions) {
    return this.db.user.findFirst({ 
      where: { 
        id,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      } 
    });
  }

  async findByEmail(email: string, options?: FindManyOptions) {
    return this.db.user.findFirst({ 
      where: { 
        email,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      } 
    });
  }

  async create(data: Prisma.UserCreateInput) {
    return this.db.user.create({ data });
  }

  async update(id: string, data: Prisma.UserUpdateInput) {
    return this.db.user.update({ where: { id }, data });
  }

  async softDelete(id: string, actorId?: string, reason?: string) {
    return this.db.user.update({ 
      where: { id },
      data: softDeleteData(actorId, reason)
    });
  }

  async purge(id: string) {
    return this.executePhysicalDelete(() => this.db.user.delete({ where: { id } }));
  }
}
