import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

// Mock Redis to prevent connection errors
vi.mock('ioredis', () => {
  const MockRedis = class {
    on = vi.fn();
    get = vi.fn().mockResolvedValue(null);
    set = vi.fn().mockResolvedValue('OK');
    del = vi.fn().mockResolvedValue(1);
    quit = vi.fn();
  };
  return { default: MockRedis };
});

// Mock Supabase Auth
vi.mock('@commercex/auth', () => {
  return {
    supabase: {
      auth: {
        getUser: vi.fn().mockImplementation(async (token) => {
          if (token === 'valid-test-token') {
            return { data: { user: { id: 'test-user-id' } }, error: null };
          }
          return { data: { user: null }, error: { message: 'Invalid token' } };
        }),
      },
    },
    createServerSupabaseClient: vi.fn(),
  };
});

// Mock Prisma
vi.mock('@commercex/database', () => {
  return {
    prisma: {
      tenant: {
        create: vi.fn().mockResolvedValue({ id: 'mock-tenant-id', name: 'Mock Tenant', status: 'ACTIVE' }),
        update: vi.fn().mockResolvedValue({ id: 'mock-tenant-id' }),
        delete: vi.fn().mockResolvedValue({ id: 'mock-tenant-id' }),
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.id === 'inactive-tenant-id') {
            return { id: 'inactive-tenant-id', status: 'INACTIVE' };
          }
          return { id: where.id, status: 'ACTIVE' };
        }),
      },
      userPlatformRole: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      membership: {
        findUnique: vi.fn().mockResolvedValue(null),
      }
    },
    getPaginationParams: vi.fn().mockReturnValue({ skip: 0, take: 10 }),
    buildPaginationMeta: vi.fn().mockReturnValue({}),
    buildPrismaQuery: vi.fn().mockReturnValue({ where: {}, orderBy: {} }),
    createTenantScopedClient: vi.fn().mockReturnValue({
      product: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
      category: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
    })
  };
});

import { apiV1 } from '../../apps/api/src/v1';
import { prisma } from '@commercex/database';
import { OpenAPIHono } from '@hono/zod-openapi';

describe('E2E FLOW #1: Authentication & Tenant Resolution', () => {
  const app = new OpenAPIHono();
  app.route('/api/v1', apiV1);

  let testTenantId: string;
  let testUserId: string;
  let authToken: string;

  beforeAll(async () => {
    // We could seed a tenant here for the test, but Better-Auth
    // is external or handles its own DB. Let's just create a mock DB tenant
    // so we can test the APIs that rely on `tenantId`.
    const tenant = await prisma.tenant.create({
      data: {
        name: 'E2E Test Tenant ' + Date.now(),
        slug: 'e2e-tenant-' + Date.now(),
        status: 'ACTIVE'
      }
    });
    testTenantId = tenant.id;
  });

  afterAll(async () => {
    // Cleanup
    await prisma.tenant.update({
      where: { id: testTenantId },
      data: { isDeleted: true, status: 'INACTIVE' }
    });
  });

  it('Storefront API should resolve tenant using x-tenant-id header (publicTenantMiddleware)', async () => {
    const res = await app.request('/api/v1/storefront/products', {
      headers: {
        'x-tenant-id': testTenantId
      }
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('Storefront API should reject missing tenant header', async () => {
    const res = await app.request('/api/v1/storefront/products');
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe('MISSING_TENANT');
  });

  it('Storefront API should reject inactive/deleted tenant', async () => {
    const res = await app.request('/api/v1/storefront/products', {
      headers: {
        'x-tenant-id': 'inactive-tenant-id'
      }
    });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.code).toBe('FORBIDDEN');
  });

  it('Admin API should reject unauthenticated access', async () => {
    const res = await app.request('/api/v1/admin/products', {
      headers: {
        'x-tenant-id': testTenantId
      }
    });
    expect(res.status).toBe(401);
  });
});
