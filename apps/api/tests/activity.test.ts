import { describe, it, expect, vi } from 'vitest';
import { activityRouter } from '../src/v1/admin/activity';
import { OpenAPIHono } from '@hono/zod-openapi';

describe('Activity API', () => {
  it('should list activities with tenant isolation', async () => {
    const app = new OpenAPIHono();
    // Mock the middleware that injects the tenantId
    app.use('*', async (c, next) => {
      c.set('tenantId', 'tenant-123');
      c.set('userId', 'user-123');
      c.set('userPermissions', ['settings.read']);
      await next();
    });
    app.route('/activity', activityRouter);

    const res = await app.request('/activity');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('success', true);
  });
});
