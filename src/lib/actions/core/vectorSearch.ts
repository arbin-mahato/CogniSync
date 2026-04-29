/**
 * Core vector search action
 * Searches for similar documents using vector embeddings
 * N (limit) is controlled by VECTOR_SIMILARITY_N env variable, defaults to 10
 */

import { searchSimilarDocuments } from '@/lib/backend/vectorStore';
import { getLogger } from '@/lib/backend/logger';

const logger = getLogger('actions.vectorSearch');

// Get limit from env or default to 10
function getDefaultLimit(): number {
  const envLimit = process.env.VECTOR_SIMILARITY_N;
  if (envLimit) {
    const parsed = parseInt(envLimit, 10);
    if (!isNaN(parsed) && parsed > 0) {
      return parsed;
    }
    logger.warn({ env_value: envLimit }, 'invalid_vector_similarity_n');
  }
  return 10;
}

export interface VectorSearchOptions {
  query: string;
  limit?: number;
}

export interface VectorSearchResult {
  id: string;
  outlineDocId: string;
  similarity: number;
  docName: string;
}

export interface VectorSearchOutput {
  results: VectorSearchResult[];
  limit: number;
  queryLength: number;
}

/**
 * Search for similar documents using vector embeddings
 * @param options - Search options with query and optional limit
 * @returns Results with outlineDocId, similarity score, and doc name
 */
export async function vectorSearch(
  options: VectorSearchOptions
): Promise<VectorSearchOutput> {
  const { query, limit = getDefaultLimit() } = options;

  // Validate query
  if (!query || typeof query !== 'string') {
    throw new Error('Query must be a non-empty string');
  }

  if (query.trim().length === 0) {
    throw new Error('Query cannot be empty');
  }

  // Validate limit
  if (limit < 1 || limit > 100) {
    throw new Error('Limit must be between 1 and 100');
  }

  logger.debug({ query, limit }, 'vectorSearch_start');

  // Call backend search
  const results = await searchSimilarDocuments(query, limit);

  // Format results - only include needed fields
  const formattedResults: VectorSearchResult[] = results.map((result) => ({
    id: String(result.id),
    outlineDocId: result.outlineDocId,
    similarity: result.similarity,
    docName: result.docName,
  }));

  logger.debug(
    { query, results_count: formattedResults.length },
    'vectorSearch_complete'
  );

  return {
    results: formattedResults,
    limit,
    queryLength: query.length,
  };
}
