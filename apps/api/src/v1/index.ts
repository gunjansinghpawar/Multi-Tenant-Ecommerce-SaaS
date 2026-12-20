import { OpenAPIHono } from '@hono/zod-openapi';

// --- Shared Routers (Mounted across namespaces or at root if necessary) ---
import { authRouter } from './auth';
import { paymentsRouter } from './payments';
import { shippingRouter } from './shipping';
import { authGuard, tenantMiddleware, publicTenantMiddleware } from '../middlewares/core';
import { rateLimiter } from '../middlewares/rate-limiter';

// --- Storefront Routers ---
import { cartRouter } from './storefront/cart';
import { checkoutRouter } from './storefront/checkout';
import { pagesRouter } from './storefront/pages';
import { productsRouter as storefrontProductsRouter } from './storefront/products';

// --- Admin Routers ---
import { adminProductsRouter } from './admin/products';
import { categoriesRouter } from './admin/categories';
import { ordersRouter } from './admin/orders';
import { customersRouter } from './admin/customers';
import { themesRouter } from './admin/themes';
import { analyticsRouter } from './admin/analytics';
import { notificationsApi } from './admin/notifications';
import { settingsRouter } from './admin/settings';
import { teamRouter } from './admin/team';
import { activityRouter } from './admin/activity';
import { whatsappRouter } from './admin/whatsapp';

// --- Platform / Super Admin Routers ---
import { tenantsRouter } from './platform/tenants';

// --- Public / Marketing Routers ---
import { webhooksRouter } from './public/webhooks';

const apiV1 = new OpenAPIHono();

// --- 1. STOREFRONT API (/api/v1/storefront) ---
const storefront = new OpenAPIHono();
// Storefront routes must resolve tenant context but do not require platform auth
storefront.use('*', publicTenantMiddleware);
storefront.route('/cart', cartRouter);
storefront.route('/checkout', checkoutRouter);
storefront.route('/pages', pagesRouter);
storefront.route('/products', storefrontProductsRouter);
apiV1.route('/storefront', storefront);

// --- 2. ADMIN API (/api/v1/admin) ---
const admin = new OpenAPIHono();
// Admin APIs have a higher threshold but must be protected from abuse
admin.use('*', rateLimiter({ windowMs: 60000, limit: 300, keyPrefix: 'admin_api' }));
admin.use('*', authGuard);
admin.use('*', tenantMiddleware);
admin.route('/products', adminProductsRouter);
admin.route('/categories', categoriesRouter);
admin.route('/orders', ordersRouter);
admin.route('/customers', customersRouter);
admin.route('/themes', themesRouter);
admin.route('/analytics', analyticsRouter);
admin.route('/notifications', notificationsApi);
admin.route('/settings', settingsRouter);
admin.route('/team', teamRouter);
admin.route('/activity', activityRouter);
admin.route('/whatsapp', whatsappRouter);
apiV1.route('/admin', admin);

// --- 3. SUPER ADMIN API (/api/v1/platform) ---
const platform = new OpenAPIHono();
platform.use('*', authGuard);
platform.route('/tenants', tenantsRouter);
apiV1.route('/platform', platform);

// --- 4. MARKETING API (/api/v1/public) ---
const publicApi = new OpenAPIHono();
publicApi.route('/webhooks', webhooksRouter);
apiV1.route('/public', publicApi);

// --- Shared (Pending Domain specific splitting) ---
const authLimiter = rateLimiter({ windowMs: 60000, limit: 10, keyPrefix: 'auth' });
apiV1.use('/auth/*', authLimiter);
apiV1.route('/auth', authRouter); // Consider moving this to a dedicated auth app or apply authLimiter directly inside authRouter

const paymentLimiter = rateLimiter({ windowMs: 60000, limit: 20, keyPrefix: 'payments' });
apiV1.use('/payments/*', paymentLimiter);
apiV1.route('/payments', paymentsRouter);

apiV1.route('/shipping', shippingRouter);

export { apiV1 };
