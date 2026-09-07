import { createMiddleware } from 'hono/factory';
import { redis } from '@commercex/cache';

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyGenerator?: (c: any) => string;
}

/**
 * Creates a rate limiting middleware backed by Redis.
 * Implements a fixed window counter for distributed rate limiting.
 */
export const rateLimit = (config: RateLimitConfig) => {
  return createMiddleware(async (c, next) => {
    // Generate a key based on IP (or user ID if authenticated)
    const ip = c.req.header('x-forwarded-for') || '127.0.0.1';
    
    // Prefix with rate-limit to avoid collision in Redis
    const baseKey = config.keyGenerator ? config.keyGenerator(c) : ip;
    const windowId = Math.floor(Date.now() / config.windowMs);
    const redisKey = `rate-limit:${baseKey}:${windowId}`;
    
    let currentCount = 0;
    
    try {
      // Atomic increment and TTL set via pipeline
      const p = redis.pipeline();
      p.incr(redisKey);
      p.pexpire(redisKey, config.windowMs);
      const results = await p.exec();
      
      if (results && results[0] && results[0][1] !== null) {
        currentCount = results[0][1] as number;
      }
    } catch (error) {
      // Fallback: if Redis fails, allow the request but log it.
      // In strict environments, we might want to fail closed (block request).
      console.error('[RateLimiter] Redis error:', error);
      currentCount = 1; 
    }

    if (currentCount > config.maxRequests) {
      const resetTime = (windowId + 1) * config.windowMs;
      c.header('Retry-After', Math.ceil((resetTime - Date.now()) / 1000).toString());
      
      return c.json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: config.message || 'Too many requests, please try again later.'
        }
      }, 429);
    }

    // Set RateLimit headers
    const resetTime = (windowId + 1) * config.windowMs;
    c.header('X-RateLimit-Limit', config.maxRequests.toString());
    c.header('X-RateLimit-Remaining', Math.max(0, config.maxRequests - currentCount).toString());
    c.header('X-RateLimit-Reset', Math.ceil(resetTime / 1000).toString());

    await next();
  });
};

// --- Pre-configured limiters for critical paths ---

export const publicRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100,
});

export const authenticatedRateLimit = rateLimit({
  windowMs: 60 * 1000,
  maxRequests: 300,
  keyGenerator: (c) => c.get('userId') || c.req.header('x-forwarded-for') || 'anon',
});

export const adminRateLimit = rateLimit({
  windowMs: 60 * 1000,
  maxRequests: 600,
  keyGenerator: (c) => c.get('userId') || c.req.header('x-forwarded-for') || 'anon',
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 10, // Strict limit for login/register/OTP to prevent brute force
  message: 'Too many authentication attempts. Please try again later.'
});

export const webhookRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 200, 
});

export const searchRateLimit = rateLimit({
  windowMs: 60 * 1000, 
  maxRequests: 60,
  keyGenerator: (c) => `search:${c.get('userId') || c.req.header('x-forwarded-for') || 'anon'}`,
});
