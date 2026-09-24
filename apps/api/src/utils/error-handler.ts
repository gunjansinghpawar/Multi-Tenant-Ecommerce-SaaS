import { ErrorHandler } from 'hono';
import { errorResponse } from './response';
import { HttpStatus } from './http-status';

export const globalErrorHandler: ErrorHandler = (err, c) => {
  // Never leak internal stack traces in production
  const isProd = process.env.NODE_ENV === 'production';
  
  if (!isProd) {
    console.error('[API Error]:', err);
  }

  // Handle standard HTTP errors thrown by Hono (e.g. HTTPException)
  if (err instanceof Error) {
    
    // Prisma Error Mapping
    if (err.name === 'PrismaClientKnownRequestError') {
      const code = (err as any).code;
      switch (code) {
        case 'P2002': // Unique constraint failed
          return errorResponse(c, HttpStatus.CONFLICT, 'UNIQUE_CONSTRAINT_VIOLATION', 'A resource with that identifier already exists.');
        case 'P2003': // Foreign key constraint failed
          return errorResponse(c, HttpStatus.CONFLICT, 'FOREIGN_KEY_CONSTRAINT_VIOLATION', 'Cannot perform action because related resources exist.');
        case 'P2025': // Record not found
          return errorResponse(c, HttpStatus.NOT_FOUND, 'RESOURCE_NOT_FOUND', 'The requested resource could not be found.');
        case 'P2024': // Connection timeout
          return errorResponse(c, HttpStatus.SERVICE_UNAVAILABLE, 'DATABASE_TIMEOUT', 'The database is currently overloaded. Please try again.');
        default:
          return errorResponse(c, HttpStatus.INTERNAL_SERVER_ERROR, 'DATABASE_ERROR', isProd ? 'A database error occurred.' : err.message);
      }
    }
    
    // Zod validation errors
    if (err.name === 'ZodError') {
      return errorResponse(c, HttpStatus.UNPROCESSABLE_ENTITY, 'VALIDATION_ERROR', 'Invalid request parameters', (err as any).errors);
    }
    
    // Security Errors
    if (err.message && err.message.includes('TENANT ISOLATION VIOLATION')) {
      return errorResponse(c, HttpStatus.FORBIDDEN, 'TENANT_ISOLATION_VIOLATION', 'You do not have permission to access or modify this resource.');
    }

    // Default 500
    return errorResponse(
      c, 
      HttpStatus.INTERNAL_SERVER_ERROR, 
      'INTERNAL_SERVER_ERROR', 
      isProd ? 'An unexpected error occurred.' : err.message
    );
  }

  // Fallback
  return errorResponse(c, HttpStatus.INTERNAL_SERVER_ERROR, 'UNKNOWN_ERROR', 'An unknown error occurred.');
};
