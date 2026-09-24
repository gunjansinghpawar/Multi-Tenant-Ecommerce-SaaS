import { prisma } from "@commercex/database";

export type OrderStatus = "Processing" | "Fulfilled" | "Cancelled";

export type Order = {
  id: string;
  customer: string;
  amount: number;
  status: OrderStatus;
  createdAt: Date;
};

export type StoreMetrics = {
  revenue: number;
  orders: number;
  customers: number;
  products: number;
  visitors: number;
  conversion: number;
  inventoryValue: number;
  marketingROI: number;
  seoScore: number;
  securityScore: number;
  performanceScore: number;
  storageUsedGB: number;
  storageLimitGB: number;
  liveVisitors: number;
};

/**
 * Service to manage store-specific operations for a tenant
 */
export const StoreService = {
  /**
   * Get store dashboard metrics
   */
  async getMetrics(tenantId?: string): Promise<StoreMetrics> {
    if (!tenantId) {
      throw new Error("Tenant ID is required for getMetrics");
    }

    // Parallelize aggregate queries
    const [
      ordersCount,
      customersCount,
      productsCount,
      orders
    ] = await Promise.all([
      prisma.order.count({ where: { tenantId } }),
      prisma.customer.count({ where: { tenantId } }),
      prisma.product.count({ where: { tenantId, status: 'ACTIVE' } }),
      prisma.order.findMany({ 
        where: { tenantId, status: { in: ['COMPLETED', 'PAID'] } },
        select: { total: true, createdAt: true }
      })
    ]);

    const revenue = orders.reduce((acc, order) => acc + Number(order.total), 0);

    // Simple bucket by month for chart data (last 12 months)
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const chartData = monthNames.map(name => ({ name, total: 0, orders: 0 }));
    
    orders.forEach(order => {
      const monthIndex = order.createdAt.getMonth();
      chartData[monthIndex].total += Number(order.total);
      chartData[monthIndex].orders += 1;
    });

    return {
      revenue,
      orders: ordersCount,
      customers: customersCount,
      products: productsCount,
      chartData,
      // The following are stubs since we don't have these models yet or they require complex external data (analytics)
      visitors: 0,
      conversion: 0,
      inventoryValue: 0,
      marketingROI: 0,
      seoScore: 100,
      securityScore: 100,
      performanceScore: 100,
      storageUsedGB: 0,
      storageLimitGB: 10,
      liveVisitors: 0,
    };
  },

  /**
   * Get recent orders for the store
   */
  async getRecentOrders(tenantId?: string, limit = 5): Promise<Order[]> {
    if (!tenantId) {
      throw new Error("Tenant ID is required for getRecentOrders");
    }

    const recentOrders = await prisma.order.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { customer: true }
    });

    return recentOrders.map(order => ({
      id: order.id,
      customer: order.customer ? `${order.customer.firstName} ${order.customer.lastName}` : "Guest",
      amount: Number(order.total),
      status: order.status as OrderStatus,
      createdAt: order.createdAt
    }));
  },

  /**
   * Get recent audit log activity
   */
  async getRecentActivity(tenantId?: string, limit = 5): Promise<any[]> {
    if (!tenantId) {
      throw new Error("Tenant ID is required for getRecentActivity");
    }

    const logs = await prisma.auditLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { actor: true }
    });

    return logs.map(log => ({
      id: log.id,
      action: log.action,
      actorEmail: log.actor?.email || 'System',
      resourceType: log.resource,
      createdAt: log.createdAt,
      details: typeof log.details === 'string' ? JSON.parse(log.details) : log.details
    }));
  }
};
