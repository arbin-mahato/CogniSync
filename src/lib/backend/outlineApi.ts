import config from './config';
import { getLogger } from './logger';

const logger = getLogger('outline.api');

export interface OutlineDocument {
  id: string;
  title: string;
  text: string;
  url: string;
  updatedAt: string;
  createdAt: string;
  publishedAt?: string;
  collectionId: string;
  parentDocumentId?: string | null;
  teamId: string;
}

export interface OutlineCollection {
  id: string;
  urlId: string;
  name: string;
  description?: string;
  documents?: OutlineDocument[];
}

class OutlineApiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
    this.name = 'OutlineApiError';
  }
}

async function makeOutlineRequest(endpoint: string, options: RequestInit = {}) {
  const url = `${config.outline.baseUrl}/api/${endpoint}`;
  
  const response = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Bearer ${config.outline.token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new OutlineApiError(
      `Outline API error: ${response.status} ${response.statusText} @ ${url}`,
      response.status
    );
  }

  return response.json();
}

/**
 * Get all collections from Outline
 */
export async function getAllCollections(): Promise<OutlineCollection[]> {
  try {
    const allCollections: OutlineCollection[] = [];
    let offset = 0;
    const limit = 100;
    let hasMore = true;

    while (hasMore) {
      const data = await makeOutlineRequest('collections.list', {
        method: 'POST',
        body: JSON.stringify({
          offset,
          limit,
          sort: 'updatedAt',
          direction: 'DESC',
          query: '',
          statusFilter: [], // Include all collections
        }),
      });

      const collections = data.data || [];
      allCollections.push(...collections);

      // Check if we got fewer collections than the limit (indicates last page)
      if (collections.length < limit) {
        hasMore = false;
      } else {
        offset += limit;
      }
    }

    return allCollections;
  } catch (error) {
    logger.error({ error: error instanceof Error ? error.message : String(error) }, 'error_fetching_collections');
    throw error;
  }
}

/**
 * Resolve collection ID from urlId
 * Fetches all collections and finds the one matching the urlId
 */
export async function resolveCollectionId(urlId: string): Promise<string | null> {
  try {
    const collections = await getAllCollections();
    const collection = collections.find((c) => c.urlId === urlId);
    
    if (!collection) {
      logger.warn({ url_id: urlId }, 'collection_not_found');
      return null;
    }

    logger.info({ collection_name: collection.name, url_id: urlId, collection_id: collection.id }, 'collection_resolved');
    return collection.id;
  } catch (error) {
    logger.error({ url_id: urlId, error: error instanceof Error ? error.message : String(error) }, 'error_resolving_collection');
    throw error;
  }
}

/**
 * Get collection ID from environment or resolve from urlId
 */
async function getCollectionIdFromEnv(): Promise<string | null> {
  const urlId = process.env.OUTLINE_COLLECTION_ID;
  
  if (!urlId) {
    return null; // No collection specified, fetch all
  }

  return resolveCollectionId(urlId);
}

/**
 * Get a specific document by ID
 */
export async function getDocumentContent(documentId: string): Promise<OutlineDocument[]> {
  try {
    const data = await makeOutlineRequest('documents.info', {
      method: 'POST',
      body: JSON.stringify({ id: documentId }),
    });
    
    return data.data ? [data.data] : [];
  } catch (error) {
    logger.error({ doc_id: documentId, error: error instanceof Error ? error.message : String(error) }, 'error_fetching_document_content');
    throw error;
  }
}

/**
 * Get all documents with optional filtering by collection
 * If collectionId is provided, uses it directly
 * Otherwise, resolves OUTLINE_COLLECTION_ID environment variable (urlId) to actual collection ID
 */
export async function getAllDocuments(collectionId?: string): Promise<OutlineDocument[]> {
  try {
    // Determine which collection ID to use
    let targetCollectionId: string | null = null;
    
    if (collectionId) {
      // Use provided collectionId directly
      targetCollectionId = collectionId;
    } else {
      // Try to resolve from environment variable (contains urlId)
      targetCollectionId = await getCollectionIdFromEnv();
    }

    const allDocuments: OutlineDocument[] = [];
    let offset = 0;
    const limit = 100;
    let hasMore = true;

    while (hasMore) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const requestBody: Record<string, any> = {
        offset,
        limit,
        sort: 'updatedAt',
        direction: 'ASC',
      };

      // Add collectionId parameter if provided (uses API's native support)
      if (targetCollectionId) {
        requestBody.collectionId = targetCollectionId;
      }

      const data = await makeOutlineRequest('documents.list', {
        method: 'POST',
        body: JSON.stringify(requestBody),
      });

      const documents = data.data || [];
      allDocuments.push(...documents);

      // Check if we got fewer documents than the limit (indicates last page)
      if (documents.length < limit) {
        hasMore = false;
      } else {
        offset += limit;
      }
    }

    return allDocuments;
  } catch (error) {
    logger.error({ error: error instanceof Error ? error.message : String(error) }, 'error_fetching_all_documents');
    throw error;
  }
}

/**
 * Resolve an attachment URL by ID
 * Makes authenticated request to Outline to get the signed URL
 * Follows 302 redirect to get the actual download URL
 */
export async function resolveAttachmentUrl(attachmentId: string): Promise<string> {
  try {
    const url = `${config.outline.baseUrl}/api/attachments.redirect`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.outline.token}`,
      },
      body: JSON.stringify({ id: attachmentId }),
      redirect: 'follow', // Follow 302 redirects
    });

    if (!response.ok) {
      throw new OutlineApiError(
        `Failed to resolve attachment: ${response.status} ${response.statusText}`,
        response.status
      );
    }

    // Get the final URL after following redirects
    const resolvedUrl = response.url;
    return resolvedUrl;
  } catch (error) {
    if (error instanceof OutlineApiError) {
      throw error;
    }
    throw new OutlineApiError(
      `Error resolving attachment: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
