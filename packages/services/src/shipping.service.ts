import { BaseService } from './base.service';
import { prisma } from '@commercex/database';
import { ShippingRateParams, ShippingRateResult, CreateLabelParams, CreateLabelResult, ShippingProvider } from './providers/shipping-provider.interface';

// Default mock/fallback implementation when no provider is configured
class DefaultShippingProvider implements ShippingProvider {
  code = 'default';

  async getRates(params: ShippingRateParams): Promise<ShippingRateResult[]> {
    return [
      {
        id: 'rate_standard',
        serviceName: 'Standard Shipping',
        amount: 10.00,
        currency: 'USD',
        estimatedDeliveryDays: 5
      }
    ];
  }

  async createLabel(params: CreateLabelParams): Promise<CreateLabelResult> {
    return {
      trackingNumber: `TRACK-${Date.now()}`,
      labelUrl: `https://dummy-label.commercex.dev/${params.orderId}`
    };
  }
}

export class ShippingService extends BaseService {
  constructor(tenantId?: string) {
    super(tenantId);
  }

  private async getProvider(): Promise<ShippingProvider> {
    if (!this.tenantId) throw new Error("Tenant ID required for shipping operations");
    
    // In a real implementation, we would fetch the configured provider from db
    // const config = await prisma.shippingProviderConfig.findFirst({ where: { tenantId: this.tenantId, isActive: true } });
    // if (config?.provider === 'shippo') return new ShippoProvider(config.credentials);
    
    // Fallback to default
    return new DefaultShippingProvider();
  }

  async getRates(params: ShippingRateParams) {
    const provider = await this.getProvider();
    return provider.getRates(params);
  }

  async createLabel(params: CreateLabelParams) {
    const provider = await this.getProvider();
    return provider.createLabel(params);
  }

  async getShippingZones() {
    if (!this.tenantId) throw new Error("Tenant ID required");
    return prisma.shippingZone.findMany({
      where: { tenantId: this.tenantId }
    });
  }
}
