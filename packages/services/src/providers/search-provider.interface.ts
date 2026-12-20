export interface SearchDocument {
  id: string;
  type: string; // 'product', 'category', 'article'
  title: string;
  description?: string;
  attributes: Record<string, any>;
  createdAt: string;
}

export interface SearchQueryParams {
  query: string;
  filters?: Record<string, string | number | boolean | Array<string | number>>;
  limit?: number;
  offset?: number;
  sort?: { field: string; direction: 'asc' | 'desc' }[];
}

export interface SearchResult {
  hits: any[];
  total: number;
  facets?: Record<string, any>;
}

/**
 * Common abstraction for Search Providers (Algolia, Meilisearch, ElasticSearch, etc.)
 */
export interface SearchProvider {
  readonly code: string;

  /**
   * Initialize or update index settings (synonyms, searchable attributes)
   */
  configureIndex(indexName: string, settings: any): Promise<void>;

  /**
   * Add or update a document in the search index
   */
  indexDocument(indexName: string, document: SearchDocument): Promise<void>;

  /**
   * Remove a document from the search index
   */
  removeDocument(indexName: string, id: string): Promise<void>;

  /**
   * Perform a search query
   */
  search(indexName: string, params: SearchQueryParams): Promise<SearchResult>;
}
