import { PrismaClient } from '@prisma/client';

export * from '@prisma/client';

export * from './tenant-context';
export * from './soft-delete';
export * from './pagination';
export * from './query-builder';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

export const prisma = globalThis.prismaGlobal ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

/**
 * Returns a Prisma client extension that automatically injects the userId 
 * into the createdById and updatedById fields for all models during mutations.
 */
export function getPrismaWithAudit(userId?: string) {
  if (!userId) return prisma;

  return prisma.$extends({
    query: {
      $allModels: {
        async create({ args, query }) {
          if (args.data && typeof args.data === 'object') {
            (args.data as any).createdById = userId;
            (args.data as any).updatedById = userId;
          }
          return query(args);
        },
        async createMany({ args, query }) {
          if (args.data) {
            const dataArray = Array.isArray(args.data) ? args.data : [args.data];
            dataArray.forEach((item: any) => {
              item.createdById = userId;
              item.updatedById = userId;
            });
          }
          return query(args);
        },
        async update({ args, query }) {
          if (args.data && typeof args.data === 'object') {
            (args.data as any).updatedById = userId;
          }
          return query(args);
        },
        async updateMany({ args, query }) {
          if (args.data && typeof args.data === 'object') {
            (args.data as any).updatedById = userId;
          }
          return query(args);
        },
        async upsert({ args, query }) {
          if (args.create && typeof args.create === 'object') {
            (args.create as any).createdById = userId;
            (args.create as any).updatedById = userId;
          }
          if (args.update && typeof args.update === 'object') {
            (args.update as any).updatedById = userId;
          }
          return query(args);
        }
      }
    }
  });
}

/**
 * Type alias for a Prisma transaction client.
 * This ensures services and repositories can pass the transaction safely.
 */
export type PrismaTransactionClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

/**
 * Wraps complex multi-step operations in an interactive transaction.
 * @param work The closure to execute inside the transaction.
 * @param isolationLevel Optional stricter isolation level (e.g., Serializable).
 */
export async function runInTransaction<T>(
  work: (tx: PrismaTransactionClient) => Promise<T>,
  isolationLevel?: import('@prisma/client').Prisma.TransactionIsolationLevel
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      return work(tx);
    },
    {
      isolationLevel,
      maxWait: 5000,
      timeout: 10000,
    }
  );
}

export * from '@prisma/client';
