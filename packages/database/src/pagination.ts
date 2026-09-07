/**
 * Standard Pagination Utilities
 * 
 * Provides consistent pagination interfaces, calculations, and response wrapping
 * for all API endpoints across the platform.
 */

export interface PaginationQueryOptions {
  page?: number;
  pageSize?: number;
  limit?: number; // Alias for pageSize
  cursor?: string;
}

export interface OffsetPaginationResult {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface CursorPaginationResult {
  limit: number;
  nextCursor: string | null;
  hasNextPage: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: OffsetPaginationResult;
}

export interface CursorPaginatedResponse<T> {
  data: T[];
  pagination: CursorPaginationResult;
}

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const MAX_ADMIN_PAGE_SIZE = 500;

/**
 * Normalizes offset pagination parameters with strict bounds checking.
 * Prevents clients from requesting enormous pages that could cause OOM issues.
 */
export function getPaginationParams(
  options: PaginationQueryOptions,
  isAdminRoute = false
): { skip: number; take: number; page: number; pageSize: number } {
  let page = Math.max(1, options.page || 1);
  let pageSize = Math.max(1, options.pageSize || options.limit || DEFAULT_PAGE_SIZE);

  const maxAllowed = isAdminRoute ? MAX_ADMIN_PAGE_SIZE : MAX_PAGE_SIZE;
  if (pageSize > maxAllowed) {
    pageSize = maxAllowed;
  }

  const skip = (page - 1) * pageSize;

  return { skip, take: pageSize, page, pageSize };
}

/**
 * Formats standard offset pagination metadata.
 */
export function buildPaginationMeta(
  totalItems: number,
  page: number,
  pageSize: number
): OffsetPaginationResult {
  const totalPages = Math.ceil(totalItems / pageSize);

  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

/**
 * Normalizes cursor pagination parameters.
 * Cursor pagination is required for massive datasets (orders, logs) where offset becomes slow.
 */
export function getCursorParams(
  options: PaginationQueryOptions,
  isAdminRoute = false
): { take: number; cursorObj?: any } {
  let limit = Math.max(1, options.limit || options.pageSize || DEFAULT_PAGE_SIZE);
  
  const maxAllowed = isAdminRoute ? MAX_ADMIN_PAGE_SIZE : MAX_PAGE_SIZE;
  if (limit > maxAllowed) {
    limit = maxAllowed;
  }

  // We request limit + 1 from the DB to determine if there's a next page
  const take = limit + 1;
  
  let cursorObj = undefined;
  if (options.cursor) {
    // Assuming cursor is base64 encoded JSON for now, or just an ID string
    try {
      const decoded = Buffer.from(options.cursor, 'base64').toString('utf-8');
      cursorObj = JSON.parse(decoded);
    } catch {
      // If not base64 JSON, assume it's a raw ID string
      cursorObj = { id: options.cursor };
    }
  }

  return { take, cursorObj };
}

/**
 * Formats standard cursor pagination metadata and slices the data array.
 */
export function buildCursorResponse<T extends { id: string }>(
  dataWithExtra: T[],
  limit: number,
  cursorKey: keyof T = 'id'
): CursorPaginatedResponse<T> {
  const hasNextPage = dataWithExtra.length > limit;
  const data = hasNextPage ? dataWithExtra.slice(0, limit) : dataWithExtra;
  
  let nextCursor = null;
  if (hasNextPage && data.length > 0) {
    const lastItem = data[data.length - 1];
    // Create a cursor object and encode it
    const cursorPayload = { [cursorKey]: lastItem[cursorKey] };
    nextCursor = Buffer.from(JSON.stringify(cursorPayload)).toString('base64');
  }

  return {
    data,
    pagination: {
      limit,
      nextCursor,
      hasNextPage,
    }
  };
}
