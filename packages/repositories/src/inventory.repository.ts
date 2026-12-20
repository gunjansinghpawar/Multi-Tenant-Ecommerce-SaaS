import { BaseRepository, FindManyOptions } from './base.repository';
import { Prisma } from '@prisma/client';
import { softDeleteData, includeDeletedIf } from '@commercex/database';

export class InventoryRepository extends BaseRepository {
  // Inventory doesn't have tenantId directly, it belongs to ProductVariant -> Product -> Tenant
  constructor(tenantId?: string) {
    super(tenantId);
  }

  private async verifyVariantOwnership(variantId: string) {
    if (!this.tenantId) return;
    const variant = await this.db.productVariant.findFirst({
      where: { id: variantId, product: { tenantId: this.tenantId } },
      select: { id: true }
    });
    if (!variant) {
      throw new Error(`TENANT ISOLATION VIOLATION: Inventory IDOR prevented for variant ${variantId}`);
    }
  }

  async findByVariantId(productVariantId: string, options?: FindManyOptions) {
    await this.verifyVariantOwnership(productVariantId);
    return this.db.inventoryLevel.findFirst({ 
      where: { 
        productVariantId,
        ...includeDeletedIf(options?.includeDeleted ?? false)
      } 
    });
  }

  async update(productVariantId: string, data: Prisma.InventoryLevelUpdateInput) {
    await this.verifyVariantOwnership(productVariantId);
    return this.db.inventoryLevel.update({
      where: { productVariantId },
      data,
    });
  }

  // Atomic reservation update
  async reserveInventory(productVariantId: string, quantity: number) {
    await this.verifyVariantOwnership(productVariantId);
    return this.db.inventoryLevel.update({
      where: { productVariantId },
      data: {
        reserved: {
          increment: quantity
        }
      }
    });
  }

  // Atomic reservation release
  async releaseReservation(productVariantId: string, quantity: number) {
    await this.verifyVariantOwnership(productVariantId);
    return this.db.inventoryLevel.update({
      where: { productVariantId },
      data: {
        reserved: {
          decrement: quantity
        }
      }
    });
  }

  // Atomic stock fulfillment
  async fulfillInventory(productVariantId: string, quantity: number) {
    await this.verifyVariantOwnership(productVariantId);
    return this.db.inventoryLevel.update({
      where: { productVariantId },
      data: {
        available: {
          decrement: quantity
        },
        reserved: {
          decrement: quantity
        }
      }
    });
  }

  async softDelete(productVariantId: string, actorId?: string, reason?: string) {
    await this.verifyVariantOwnership(productVariantId);
    return this.db.inventoryLevel.update({ 
      where: { productVariantId },
      data: softDeleteData(actorId, reason)
    });
  }
}
