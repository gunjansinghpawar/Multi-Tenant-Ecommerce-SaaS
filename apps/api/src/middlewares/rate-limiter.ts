import { createMiddleware } from 'hono/factory';
import { redis } from '@commercex/cache';
import { errorResponse } from '../utils/response';
import { HttpStatus } from '../utils/http-status';

interface RateLimiterOptions {
  windowMs: number;
  limit: number;
  keyPrefix: string;
}

/**
 * Distributed rate limiter middleware using Redis.
 * Falls back to allowing the request if Redis is unreachable (fail-open) to prevent total outages.
 */
export const rateLimiter = (options: RateLimiterOptions) => {
  return createMiddleware(async (c, next) => {
    // Determine identifier: Prioritize Auth ID, then Tenant ID, then IP address
    const identifier = c.get('userId') || c.get('tenantId') || c.req.header('x-forwarded-for') || 'anonymous';
    const key = `ratelimit:${options.keyPrefix}:${identifier}`;

    try {
      const current = await redis.incr(key);
      
      // Set expiry on the first increment
      if (current === 1) {
        await redis.pexpire(key, options.windowMs);
      }

      if (current > options.limit) {
        c.header('X-RateLimit-Limit', options.limit.toString());
        c.header('X-RateLimit-Remaining', '0');
        c.header('Retry-After', Math.ceil(options.windowMs / 1000).toString());
        
        return errorResponse(c, HttpStatus.TOO_MANY_REQUESTS, 'TOO_MANY_REQUESTS', 'Rate limit exceeded. Please try again later.');
      }

      c.header('X-RateLimit-Limit', options.limit.toString());
      c.header('X-RateLimit-Remaining', (options.limit - current).toString());

      await next();
    } catch (err) {
      console.error('[RateLimiter] Redis error, failing open:', err);
      await next();
    }
  });
};
