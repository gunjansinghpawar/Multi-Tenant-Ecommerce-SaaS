export interface CreatePaymentIntentParams {
  amount: number;
  currency: string;
  orderId: string;
  customerId?: string;
  metadata?: Record<string, string>;
}

export interface PaymentIntentResult {
  clientSecret: string;
  transactionId: string;
  status: 'requires_payment_method' | 'requires_confirmation' | 'requires_action' | 'processing' | 'requires_capture' | 'canceled' | 'succeeded';
  rawResponse?: any;
}

export interface RefundParams {
  transactionId: string;
  amount?: number; // if undefined, full refund
  reason?: string;
}

export interface RefundResult {
  success: boolean;
  refundId?: string;
  error?: string;
}

/**
 * Common abstraction for all Payment Providers (Stripe, PayPal, Razorpay, etc.)
 */
export interface PaymentProvider {
  /**
   * Unique identifier for the provider implementation (e.g. 'stripe')
   */
  readonly code: string;
  
  /**
   * Initialize a payment intent for checkout
   */
  createPaymentIntent(params: CreatePaymentIntentParams): Promise<PaymentIntentResult>;
  
  /**
   * Capture an authorized payment (if manual capture is used)
   */
  capturePayment?(transactionId: string, amount?: number): Promise<boolean>;
  
  /**
   * Refund a captured or partially captured payment
   */
  refundPayment(params: RefundParams): Promise<RefundResult>;
  
  /**
   * Verify an incoming webhook signature
   */
  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean;
}
