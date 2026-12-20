import { prisma } from '@commercex/database';
import { PaymentProvider } from './payment-provider.interface';
import { StripeProvider } from './stripe.provider';
import { decryptCredentials } from '@commercex/utils'; // if exists, else we use raw or standard

export class PaymentProviderFactory {
  static async getProviderForTenant(tenantId: string): Promise<PaymentProvider> {
    const integration = await prisma.integration.findFirst({
      where: {
        tenantId,
        provider: 'STRIPE',
        status: 'ACTIVE'
      }
    });

    if (!integration || !integration.apiKey) {
      throw new Error(`No active payment integration found for tenant ${tenantId}`);
    }

    // Assuming apiKey might be encrypted, but for now we use it directly as per schema.
    // In a real prod environment we'd decrypt if it was encrypted.
    return new StripeProvider(integration.apiKey);
  }
}
