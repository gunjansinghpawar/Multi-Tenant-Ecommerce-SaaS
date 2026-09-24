export interface ShippingRateParams {
  destination: {
    country: string;
    state?: string;
    city: string;
    postalCode: string;
    addressLine1: string;
  };
  items: Array<{
    weight?: number;
    dimensions?: { length: number; width: number; height: number };
    quantity: number;
    price: number;
  }>;
}

export interface ShippingRateResult {
  id: string;
  serviceName: string;
  amount: number;
  currency: string;
  estimatedDeliveryDays?: number;
}

export interface CreateLabelParams {
  rateId: string;
  orderId: string;
}

export interface CreateLabelResult {
  trackingNumber: string;
  labelUrl: string;
  rawResponse?: any;
}

/**
 * Common abstraction for all Shipping Providers (Shippo, EasyPost, ShipStation, etc.)
 */
export interface ShippingProvider {
  /**
   * Unique identifier for the provider (e.g. 'shippo')
   */
  readonly code: string;

  /**
   * Fetch live shipping rates based on destination and items
   */
  getRates(params: ShippingRateParams): Promise<ShippingRateResult[]>;

  /**
   * Create a shipping label for a specific rate
   */
  createLabel(params: CreateLabelParams): Promise<CreateLabelResult>;
}
