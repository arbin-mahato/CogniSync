import { prisma } from './database';
import { generateEmbedding, countTokens } from './embeddings';
import { getLogger } from './logger';

const logger = getLogger('outline.vectorstore');

interface DocumentRecord {
  id: number;
  outlineDocId: string;
  docName: string;
  collectionId: string | null;
  parentDocumentId: string | null;
  active: boolean;
  deleted: boolean;
  tokenCount: number | null;
  content: string;
  embeddedContent: string | null;
  embedding: string | null;
  embeddingSkipped: boolean;
  createdAt: Date;
  updatedAt: Date;
  docCreatedAt: Date | null;
  docUpdatedAt: Date | null;
}

interface SearchResult extends DocumentRecord {
  similarity: number;
}

interface OutlineDocument {
  id: string;
  title: string;
  text: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  collectionId?: string | null;
  parentDocumentId?: string | null;
}

/**
 * Build the hierarchy path from root to current document
 * Recursively walks up the parent chain (max 10 levels)
 * @param doc - Current document
 * @param documentsMap - Map of all documents by id for O(1) lookup
 * @returns Array of document names from root to current
 */
function buildHierarchyPath(
  doc: OutlineDocument,
  documentsMap: Map<string, OutlineDocument>
): string[] {
  const MAX_DEPTH = 10;
  const path: string[] = [];
  let current: OutlineDocument | undefined = doc;
  let depth = 0;

  // Walk up the parent chain
  while (current && depth < MAX_DEPTH) {
    path.unshift(current.title || 'Untitled');
    
    if (!current.parentDocumentId) {
      break;
    }
    
    current = documentsMap.get(current.parentDocumentId);
    depth++;
  }

  return path;
}

/**
 * Build embedded content with hierarchical path
 * Format: "MNO > XYZ > ABC\n\n{content}"
 * Only builds if content is present
 * @param doc - Current document
 * @param documentsMap - Map of all documents by id for O(1) lookup
 * @param content - Document content
 * @returns Embedded content string or null if no content
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function buildEmbeddedContent(
  doc: OutlineDocument,
  documentsMap: Map<string, OutlineDocument>,
  content: string
): string | null {
  // Only build embedded content if content exists
  if (!content || content.trim().length === 0) {
    return null;
  }

  const hierarchyPath = buildHierarchyPath(doc, documentsMap);
  const pathString = hierarchyPath.join(' > ');
  
  return `${pathString}\n\n${content}`;
}

/**
 * Index a document from Outline API (no chunking - store entire document)
 * Large documents (>20KB) are stored without embeddings
 * @param doc - Document to index
 * @param allDocuments - All documents for building hierarchy (optional)
 * @returns { record, embeddingSkipped } - Document record and flag indicating if embedding was skipped
 */
export async function indexDocument(
  doc: OutlineDocument,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _allDocuments?: OutlineDocument[]
): Promise<{ record: DocumentRecord; embeddingSkipped: boolean } | null> {
  const outlineDocId = doc.id;
  const docName = doc.title || '';
  const collectionId = doc.collectionId || null;
  const parentDocumentId = doc.parentDocumentId || null;
  const content = doc.text || '';
  const docCreatedAt = new Date(doc.createdAt);
  const docUpdatedAt = new Date(doc.updatedAt);

  // Count tokens for the content
  let tokenCount: number | null = null;
  try {
    tokenCount = await countTokens(content);
    logger.debug({ doc_name: docName, token_count: tokenCount }, 'token_count_calculated');
  } catch (error) {
    logger.warn({ doc_name: docName, error: error instanceof Error ? error.message : String(error) }, 'token_count_failed');
    // Continue with null tokenCount rather than failing
  }

  // NOTE: Embedding generation removed - now handled by separate generateembeddings pipeline
  // Documents are stored without embeddings; chunks are embedded separately in DocumentChunk table

  // Use raw SQL for upsert to handle the vector field properly
  // Cast embedding to text in RETURNING clause to avoid deserialization issues
  // NOTE: embeddedContent and embeddingSkipped removed - now handled by DocumentChunk table
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await prisma.$queryRaw<any[]>`
    INSERT INTO "Document" 
    ("outlineDocId", "docName", "collectionId", "parentDocumentId", "content", "tokenCount", "active", "deleted", "docCreatedAt", "docUpdatedAt", "createdAt", "updatedAt", "needsChunking")
    VALUES (${outlineDocId}, ${docName}, ${collectionId}, ${parentDocumentId}, ${content}, ${tokenCount}, true, false, ${docCreatedAt}, ${docUpdatedAt}, NOW(), NOW(), true)
    ON CONFLICT ("outlineDocId") 
    DO UPDATE SET 
      "docName" = ${docName},
      "collectionId" = ${collectionId},
      "parentDocumentId" = COALESCE(${parentDocumentId}, "Document"."parentDocumentId"),
      "content" = ${content},
      "tokenCount" = ${tokenCount},
      "active" = true,
      "deleted" = false,
      "docCreatedAt" = ${docCreatedAt},
      "docUpdatedAt" = ${docUpdatedAt},
      "needsChunking" = true,
      "updatedAt" = NOW()
    RETURNING 
      "id",
      "outlineDocId",
      "docName",
      "collectionId",
      "parentDocumentId",
      "content",
      "tokenCount",
      "active",
      "deleted",
      "createdAt",
      "updatedAt",
      "docCreatedAt",
      "docUpdatedAt"
  `;

  return {
    record: result[0] as DocumentRecord,
    embeddingSkipped: false, // Always false now - embeddings handled separately
  };
}
/**
 * Search for similar documents using vector similarity
 * Uses DISTINCT ON to ensure each document appears at most once (most relevant chunk only)
 */
export async function searchSimilarDocuments(
  query: string,
  limit: number = 10
): Promise<SearchResult[]> {
  try {
    // Generate embedding for the query
    const queryEmbedding = await generateEmbedding(query);
    const queryEmbeddingStr = `[${queryEmbedding.join(',')}]`;

    // Perform vector similarity search on chunks
    // Use DISTINCT ON to return only the most relevant chunk per document
    // PostgreSQL DISTINCT ON requires ORDER BY to start with the DISTINCT ON column
    // So we use a subquery: inner query gets best chunk per doc, outer query orders by similarity
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results = await (prisma as any).$queryRaw<SearchResult[]>`
      SELECT 
        id,
        "outlineDocId",
        "docName",
        "collectionId",
        "parentDocumentId",
        active,
        deleted,
        "tokenCount",
        content,
        "embeddedContent",
        embedding,
        "embeddingSkipped",
        "createdAt",
        "updatedAt",
        "docCreatedAt",
        "docUpdatedAt",
        similarity
      FROM (
        SELECT DISTINCT ON (d."outlineDocId")
          d.id,
          d."outlineDocId",
          d."docName",
          d."collectionId",
          d."parentDocumentId",
          d.active,
          d.deleted,
          d."tokenCount",
          d.content,
          NULL::text as "embeddedContent",
          NULL::text as embedding,
          false as "embeddingSkipped",
          d."createdAt",
          d."updatedAt",
          d."docCreatedAt",
          d."docUpdatedAt",
          1 - (dc.embedding <=> ${queryEmbeddingStr}::vector) as similarity
        FROM "DocumentChunk" dc
        JOIN "Document" d ON dc."documentId" = d.id
        WHERE d.active = true
          AND d.deleted = false
          AND dc.embedding IS NOT NULL
          AND dc."embeddingSkipped" = false
        ORDER BY d."outlineDocId", dc.embedding <=> ${queryEmbeddingStr}::vector
      ) AS ranked
      ORDER BY similarity DESC
      LIMIT ${limit}
    ` as SearchResult[];

    logger.debug({ count: results.length }, 'similar_documents_found');
    return results;
  } catch (error) {
    logger.error({ error: error instanceof Error ? error.message : String(error) }, 'error_searching_documents');
    throw error;
  }
}
export async function fetchSingleDocument(outlineDocId: string): Promise<DocumentRecord | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const document = await (prisma as any).document.findUnique({
      where: { outlineDocId },
      select: {
        id: true,
        outlineDocId: true,
        docName: true,
        collectionId: true,
        parentDocumentId: true,
        active: true,
        deleted: true,
        tokenCount: true,
        content: true,
        embeddedContent: true,
        embedding: true,
        embeddingSkipped: true,
        createdAt: true,
        updatedAt: true,
        docCreatedAt: true,
        docUpdatedAt: true,
      },
    }) as DocumentRecord | null;
    
    if (!document) {
      logger.warn({ doc_id: outlineDocId }, 'document_not_found');
      return null;
    }
    
    return document;
  } catch (error) {
    logger.error({ doc_id: outlineDocId, error: error instanceof Error ? error.message : String(error) }, 'error_fetching_document');
    throw error;
  }
}