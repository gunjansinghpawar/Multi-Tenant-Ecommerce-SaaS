import { BaseService } from './base.service';
import { prisma } from '@commercex/database';
import { PaymentProviderFactory } from './providers';

export interface CheckoutItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export class CheckoutService extends BaseService {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  /**
   * Transactional Checkout flow:
   * 1. Validates input
   * 2. Locks inventory rows
   * 3. Checks availability
   * 4. Calculates totals
   * 5. Reserves inventory
   * 6. Creates Order
   */
  async processCheckout(customerId: string | undefined, items: CheckoutItem[]) {
    const currentTenantId = this.tenantId;
    if (!currentTenantId) throw new Error("Tenant ID required for checkout");
    if (!items || items.length === 0) throw new Error("Checkout requires at least one item");

    // Must use the global prisma to access $transaction with raw queries if needed,
    // but we can also rely on the tenant scoped client if it exposes $transaction and $queryRaw.
    // In BaseService, we can just use `prisma` and pass tenantId where needed, or `this.db` if it's available.
    
    // We will use global prisma here for full transactional control and raw queries for locking.
    const order = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      const orderItemsToCreate = [];

      // Sort items by variantId to prevent deadlocks when locking multiple rows
      const sortedItems = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));

      for (const item of sortedItems) {
        // 1. Pessimistic Lock on Inventory
        // We lock the row to prevent concurrent checkouts from overselling the same variant.
        const inventoryRows = await tx.$queryRaw<any[]>`
          SELECT "available", "reserved" 
          FROM "InventoryLevel" 
          WHERE "productVariantId" = ${item.variantId} 
          FOR UPDATE
        `;

        if (!inventoryRows || inventoryRows.length === 0) {
          throw new Error(`Inventory not found for variant: ${item.variantId}`);
        }

        const inv = inventoryRows[0];
        const purchasable = Number(inv.available) - Number(inv.reserved);

        if (purchasable < item.quantity) {
          throw new Error(`Insufficient inventory for variant: ${item.variantId}. Requested: ${item.quantity}, Available: ${purchasable}`);
        }

        // 2. Fetch Product & Variant Details
        // Scoped by tenantId to prevent cross-tenant purchases
        const product = await tx.product.findFirst({
          where: { id: item.productId, tenantId: currentTenantId }
        });
        
        if (!product) throw new Error(`Product not found or access denied: ${item.productId}`);

        // Assuming product variant price exists, fallback to product price
        const price = Number(product.price); // Simplified: Should fetch variant specific price
        totalAmount += price * item.quantity;

        orderItemsToCreate.push({
          productId: product.id,
          variantId: item.variantId,
          quantity: item.quantity,
          price: price,
        });

        // 3. Reserve Inventory
        await tx.inventoryLevel.update({
          where: { productVariantId: item.variantId },
          data: {
            reserved: { increment: item.quantity }
          }
        });
      }

      // 4. Create Order
      const order = await tx.order.create({
        data: {
          tenantId: currentTenantId,
          customerId: customerId || undefined,
          status: 'PENDING',
          paymentStatus: 'UNPAID',
          totalAmount,
          items: {
            create: orderItemsToCreate
          }
        }
      });

      return order;
    }, {
      isolationLevel: 'ReadCommitted', // Sufficient with FOR UPDATE locks
      maxWait: 5000, // 5s timeout
      timeout: 10000 // 10s transaction timeout
    });

    // Generate Payment Intent Outside of Transaction
    try {
      const paymentProvider = await PaymentProviderFactory.getProviderForTenant(currentTenantId);
      const paymentIntent = await paymentProvider.createPaymentIntent({
        amount: Number(order.totalAmount),
        currency: 'usd', // This should dynamically come from tenant/order config
        orderId: order.id,
        customerId
      });
      return { order, paymentIntent };
    } catch (error: any) {
      // If payment integration doesn't exist or fails, just return the order.
      // The frontend can display an error or fallback to manual payment.
      return { order, error: error.message };
    }
  }
}
