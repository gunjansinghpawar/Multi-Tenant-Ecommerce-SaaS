import { PrismaClient, Prisma } from '@prisma/client';
import { prisma, createTenantScopedClient, PrismaTransactionClient, excludeDeleted, includeDeletedIf } from '@commercex/database';

export interface FindManyOptions {
  includeDeleted?: boolean;
}

/**
 * Base Repository pattern with built-in tenant scoping and transaction support.
 */
export abstract class BaseRepository {
  protected db: PrismaClient;
  protected tenantId?: string;

  /**
   * If a transaction client (tx) is provided, the repository will execute all operations within it.
   */
  constructor(tenantId?: string, tx?: PrismaTransactionClient) {
    this.tenantId = tenantId;
    
    if (tx) {
      // If we are in a transaction, use the transaction context directly.
      this.db = tx as unknown as PrismaClient;
    } else {
      this.db = (tenantId ? createTenantScopedClient(prisma, tenantId) : prisma) as unknown as PrismaClient;
    }
  }

  protected get isTenantScoped(): boolean {
    return !!this.tenantId;
  }

  /**
   * Helper to merge standard options (like soft-delete filtering) into query args
   */
  protected withActive<T extends { where?: any }>(args: T, options?: FindManyOptions): T {
    const includeDeleted = options?.includeDeleted ?? false;
    return {
      ...args,
      where: {
        ...(args?.where || {}),
        ...includeDeletedIf(includeDeleted)
      }
    };
  }

  /**
   * Helper to execute physical deletes only when explicitly requested,
   * though application logic should prefer DeletionService.
   */
  protected async executePhysicalDelete<T>(operation: () => Promise<T>): Promise<T> {
    // This could have extra safeguards or logs
    return operation();
  }
}
