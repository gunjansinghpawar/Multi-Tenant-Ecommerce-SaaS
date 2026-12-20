import { redis } from '@commercex/cache';

/**
 * Service responsible for invalidating cached items when mutations occur.
 * Ties into the DeletionService and repository updates.
 */
export class CacheInvalidationService {
  /**
   * Invalidates all cache keys matching a pattern.
   * This uses Redis SCAN to safely remove keys in a non-blocking manner.
   */
  static async invalidatePattern(pattern: string) {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } while (cursor !== '0');
  }

  static async invalidateTenant(tenantId: string) {
    // Invalidate tenant settings, menus, generic lists
    await this.invalidatePattern(`tenant:${tenantId}:*`);
    await this.invalidatePattern(`store:${tenantId}:*`);
  }

  static async invalidateStore(storeId: string) {
    await this.invalidatePattern(`store:${storeId}:*`);
    await this.invalidatePattern(`storefront:${storeId}:*`); // Public storefront cache
  }

  static async invalidateProduct(productId: string, tenantId?: string) {
    await redis.del(`product:${productId}`);
    if (tenantId) {
      await this.invalidatePattern(`products:${tenantId}:*`); // Invalidate product lists
    }
  }

  static async invalidateUser(userId: string) {
    await redis.del(`user:${userId}`);
    await this.invalidatePattern(`session:${userId}:*`);
    await this.invalidatePattern(`membership:${userId}:*`);
  }
}
