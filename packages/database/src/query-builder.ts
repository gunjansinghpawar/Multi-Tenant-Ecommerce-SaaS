/**
 * Safe Query Parser
 * 
 * Centralized utility to safely map API query parameters (search, filter, sort)
 * to Prisma where/orderBy clauses, preventing NoSQL injection and mapping errors.
 */

export interface QueryParseOptions {
  allowedSearchFields?: string[];
  allowedFilters?: string[];
  allowedSortFields?: string[];
  defaultSortBy?: string;
  defaultSortOrder?: 'asc' | 'desc';
}

/**
 * Safely parses search query against an allowlist of searchable text fields.
 */
export function parseSearch(search: string | undefined, allowedFields: string[]): any[] | undefined {
  if (!search || !search.trim() || allowedFields.length === 0) return undefined;
  
  const term = search.trim();
  return allowedFields.map(field => ({
    [field]: { contains: term, mode: 'insensitive' }
  }));
}

/**
 * Safely parses exact match filters from raw query params against an allowlist.
 */
export function parseFilters(query: Record<string, any>, allowedFilters: string[]): Record<string, any> {
  const filters: Record<string, any> = {};
  
  for (const field of allowedFilters) {
    if (query[field] !== undefined && query[field] !== '') {
      // Basic type inference (could be expanded)
      const val = query[field];
      if (val === 'true') filters[field] = true;
      else if (val === 'false') filters[field] = false;
      else filters[field] = val;
    }
  }
  
  return filters;
}

/**
 * Safely parses date range filters (from/to).
 */
export function parseDateRange(dateField: string, from?: string, to?: string): Record<string, any> | undefined {
  if (!from && !to) return undefined;

  const dateFilter: Record<string, Date> = {};
  
  if (from) {
    const fromDate = new Date(from);
    if (!isNaN(fromDate.getTime())) {
      dateFilter.gte = fromDate;
    }
  }
  
  if (to) {
    const toDate = new Date(to);
    if (!isNaN(toDate.getTime())) {
      dateFilter.lte = toDate;
    }
  }
  
  return Object.keys(dateFilter).length > 0 ? { [dateField]: dateFilter } : undefined;
}

/**
 * Safely parses sorting parameters against an allowlist.
 */
export function parseSort(
  sortBy?: string, 
  sortOrder?: string, 
  options?: Pick<QueryParseOptions, 'allowedSortFields' | 'defaultSortBy' | 'defaultSortOrder'>
): Record<string, 'asc' | 'desc'> {
  const { allowedSortFields = ['createdAt'], defaultSortBy = 'createdAt', defaultSortOrder = 'desc' } = options || {};
  
  const field = (sortBy && allowedSortFields.includes(sortBy)) ? sortBy : defaultSortBy;
  const order = (sortOrder === 'asc' || sortOrder === 'desc') ? sortOrder : defaultSortOrder;
  
  return { [field]: order };
}

/**
 * Parses all standard query parameters into Prisma where/orderBy clauses.
 * 
 * @param query Raw query object from request (e.g. c.req.query())
 * @param options Configuration for allowlists
 */
export function buildPrismaQuery(query: Record<string, any>, options: QueryParseOptions) {
  const where: any = {
    ...parseFilters(query, options.allowedFilters || []),
  };

  // Add date range if provided (assuming createdAt is standard, could be parameterized)
  const dateRange = parseDateRange('createdAt', query.dateFrom, query.dateTo);
  if (dateRange) {
    where.createdAt = dateRange.createdAt;
  }

  // Add search (OR clause)
  const searchOr = parseSearch(query.search, options.allowedSearchFields || []);
  if (searchOr) {
    where.OR = searchOr;
  }

  // Add sort
  const orderBy = parseSort(query.sortBy, query.sortOrder, {
    allowedSortFields: options.allowedSortFields,
    defaultSortBy: options.defaultSortBy,
    defaultSortOrder: options.defaultSortOrder,
  });

  return { where, orderBy };
}
