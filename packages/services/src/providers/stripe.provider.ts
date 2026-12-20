import Stripe from 'stripe';
import { 
  PaymentProvider, 
  CreatePaymentIntentParams, 
  PaymentIntentResult, 
  RefundParams, 
  RefundResult 
} from './payment-provider.interface';

export class StripeProvider implements PaymentProvider {
  readonly code = 'stripe';
  private stripe: Stripe;

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error("Stripe API key is required");
    }
    this.stripe = new Stripe(apiKey, {
      apiVersion: '2024-06-20' as any,
    });
  }

  async createPaymentIntent(params: CreatePaymentIntentParams): Promise<PaymentIntentResult> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(params.amount * 100), // Stripe expects cents
        currency: params.currency.toLowerCase(),
        metadata: {
          orderId: params.orderId,
          ...(params.customerId ? { customerId: params.customerId } : {}),
          ...params.metadata
        }
      });

      return {
        clientSecret: paymentIntent.client_secret!,
        transactionId: paymentIntent.id,
        status: paymentIntent.status as any,
        rawResponse: paymentIntent
      };
    } catch (error: any) {
      throw new Error(`Failed to create Stripe payment intent: ${error.message}`);
    }
  }

  async capturePayment(transactionId: string, amount?: number): Promise<boolean> {
    try {
      const intent = await this.stripe.paymentIntents.capture(transactionId, {
        ...(amount ? { amount_to_capture: Math.round(amount * 100) } : {})
      });
      return intent.status === 'succeeded';
    } catch (error: any) {
      throw new Error(`Failed to capture Stripe payment: ${error.message}`);
    }
  }

  async refundPayment(params: RefundParams): Promise<RefundResult> {
    try {
      const refund = await this.stripe.refunds.create({
        payment_intent: params.transactionId,
        ...(params.amount ? { amount: Math.round(params.amount * 100) } : {}),
        reason: (params.reason as Stripe.RefundCreateParams.Reason) || undefined
      });

      return {
        success: refund.status === 'succeeded' || refund.status === 'pending',
        refundId: refund.id
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
    try {
      this.stripe.webhooks.constructEvent(payload, signature, secret);
      return true;
    } catch (err) {
      return false;
    }
  }
}
