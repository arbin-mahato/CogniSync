import 'dotenv/config';
import { getDocumentContent, getAllDocuments, OutlineDocument, resolveAttachmentUrl } from './outlineApi';
import { getLogger } from './logger';

const logger = getLogger('outline.queries');

export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: string;
  contentSize: number;
}

/**
 * List all documents from Outline with key metadata
 */
export async function listOutlineDocuments(): Promise<DocumentSummary[]> {
  try {
    const documents = await getAllDocuments();
    
    logger.debug({ count: documents.length }, 'outline_documents_listed');
    return documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      updatedAt: doc.updatedAt,
      contentSize: doc.text.length,
    }));
  } catch (error) {
    logger.error({ error: error instanceof Error ? error.message : String(error) }, 'error_listing_outline_documents');
    throw error;
  }
}

/**
 * Get a single document from Outline by ID
 */
export async function getOutlineDocument(
  documentId: string
): Promise<OutlineDocument | null> {
  try {
    const documents = await getDocumentContent(documentId);
    
    if (!documents || documents.length === 0) {
      logger.debug({ doc_id: documentId }, 'outline_document_not_found');
      return null;
    }
    
    logger.debug({ doc_id: documentId }, 'outline_document_fetched');
    return documents[0];
  } catch (error) {
    logger.error({ doc_id: documentId, error: error instanceof Error ? error.message : String(error) }, 'error_fetching_outline_document');
    throw error;
  }
}

/**
 * Re-export resolveAttachmentUrl from outlineApi
 * for consistent public interface
 */
export { resolveAttachmentUrl };
