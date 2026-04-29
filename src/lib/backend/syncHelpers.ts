import { prisma } from "./database";
import { getAllDocuments } from "./outlineApi";
import { getLogger } from "./logger";
import 'dotenv/config'

const logger = getLogger('outline.sync');

/**
 * Build hierarchical document name from parent chain
 * e.g., "Main Page > Parent Page > Page"
 * @param doc - The document to build the name for
 * @param allDocuments - All documents to resolve parents
 * @returns Hierarchical document name
 */
function buildHierarchicalDocName(
  doc: { id: string; title: string; parentDocumentId?: string | null },
  allDocuments: { id: string; title: string; parentDocumentId?: string | null }[]
): string {
  const docMap = new Map(allDocuments.map(d => [d.id, d]));
  const path: string[] = [];

  // Walk up the parent chain
  let current: typeof doc | undefined = doc;
  while (current) {
    path.unshift(current.title); // Add to beginning of array
    current = current.parentDocumentId ? docMap.get(current.parentDocumentId) : undefined;
  }

  // Join with " > " separator
  return path.join(" > ");
}

export async function deleteDocument(outlineDocId: string) {
  await prisma.document.deleteMany({
    where: { outlineDocId },
  });
  logger.info({ doc_id: outlineDocId }, 'document_deleted');
}

/**
 * Save sync history
 */
async function saveSyncHistory(stats: {
  totalDocs: number;
  created: number;
  updated: number;
  deleted: number;
  errors: number;
  skipped: number;
}) {
  await prisma.syncHistory.create({
    data: {
      lastSyncAt: new Date(),
      totalDocs: stats.totalDocs,
      created: stats.created,
      updated: stats.updated,
      deleted: stats.deleted,
      errors: stats.errors,
      skipped: stats.skipped,
    },
  });
}

/**
 * Full reconciliation sync: Always fetch from Outline, compare against DB, and reconcile all differences
 * This is stateless and doesn't depend on sync history
 * @param options - Options for the sync (e.g., dryRun, full)
 */
export async function fullSyncOutline(options: { dryRun?: boolean; full?: boolean } = {}): Promise<{
  success: boolean;
  summary?: unknown;
  errors?: unknown[];
  error?: string;
}> {
  const dryRun = !!options.dryRun;
  const full = !!options.full;
  const startTime = Date.now();
  
  try {
    logger.info({ mode: 'reconciliation', dry_run: dryRun, full_reset: full }, 'sync_started');

    // If full reset is requested, delete all documents from DB first
    if (full) {
      if (dryRun) {
        logger.info({}, 'would_delete_all_documents_full_reset');
      } else {
        const deleteResult = await prisma.document.deleteMany({});
        logger.info({ deleted_count: deleteResult.count }, 'deleted_all_documents_full_reset');
      }
    }

    // Fetch all documents from Outline
    const outlineDocuments = await getAllDocuments();

    if (!outlineDocuments || outlineDocuments.length === 0) {
      logger.error({ reason: 'no_documents_found' }, 'sync_failed');
      return {
        success: false,
        error: "No documents found in Outline",
      };
    }

    logger.info({ count: outlineDocuments.length, source: 'outline' }, 'documents_fetched');

    // Get all non-deleted documents from DB
    const dbDocuments = await prisma.document.findMany({
      where: { deleted: false },
      select: {
        id: true,
        outlineDocId: true,
        docName: true,
        docUpdatedAt: true,
      },
    });

    const dbDocMap = new Map(
      dbDocuments.map((doc) => [doc.outlineDocId, doc])
    );
    const outlineDocSet = new Set(outlineDocuments.map((d) => d.id));

    // Stats tracking
    const stats = {
      totalDocs: outlineDocuments.length,
      created: 0,
      updated: 0,
      deleted: 0,
      errors: 0,
      skipped: 0,
    };
    const errors: unknown[] = [];
    const { indexDocument } = await import("./vectorStore");

    // Process all documents from Outline - determine if new or updated
    for (const doc of outlineDocuments) {
      try {
        const dbDoc = dbDocMap.get(doc.id);
        const isExisting = !!dbDoc;

        // Determine if document needs updating
        let shouldUpdate = false;
        if (isExisting && dbDoc?.docUpdatedAt) {
          const dbUpdatedAt = new Date(dbDoc.docUpdatedAt);
          const outlineUpdatedAt = new Date(doc.updatedAt);
          shouldUpdate = outlineUpdatedAt > dbUpdatedAt;
        } else if (!isExisting) {
          shouldUpdate = true;
        }

        if (shouldUpdate) {
          if (dryRun) {
            // In dry-run mode, just log what would happen
            if (isExisting) {
              stats.updated++;
              logger.debug({ doc_id: doc.id, doc_title: doc.title }, 'would_update_document');
            } else {
              stats.created++;
              logger.debug({ doc_id: doc.id, doc_title: doc.title }, 'would_create_document');
            }
          } else {
            // Build hierarchical document name
            const hierarchicalDocName = buildHierarchicalDocName(doc, outlineDocuments);
            
            // Create a modified document with hierarchical name for indexing
            const docWithHierarchicalName = {
              ...doc,
              title: hierarchicalDocName,
            };
            
            // Re-index the document (new or updated)
            const result = await indexDocument(docWithHierarchicalName, outlineDocuments);

            if (result?.embeddingSkipped) {
              stats.skipped++;
            }

            if (isExisting) {
              stats.updated++;
              logger.info({ doc_id: doc.id, doc_title: doc.title }, 'document_updated');
            } else {
              stats.created++;
              logger.info({ doc_id: doc.id, doc_title: doc.title }, 'document_created');
            }
          }
        }
      } catch (error) {
        stats.errors++;
        logger.error({ doc_id: doc.id, doc_title: doc.title, error: error instanceof Error ? error.message : String(error) }, 'error_processing_document');
        errors.push({
          docId: doc.id,
          docName: doc.title,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    // Handle deleted documents (exist in DB but not in Outline)
    // Mark them as deleted instead of removing from DB for audit trail
    const deletedDocIds = Array.from(dbDocMap.keys()).filter(
      (id) => !outlineDocSet.has(id)
    );

    if (deletedDocIds.length > 0) {
      logger.info({ count: deletedDocIds.length, dry_run: dryRun }, 'marking_deleted_documents');
      for (const docId of deletedDocIds) {
        try {
          if (dryRun) {
            stats.deleted++;
            logger.debug({ doc_id: docId }, 'would_mark_deleted');
          } else {
            await prisma.document.updateMany({
              where: { outlineDocId: docId },
              data: { deleted: true },
            });
            stats.deleted++;
            logger.info({ doc_id: docId }, 'document_marked_deleted');
          }
        } catch (error) {
          stats.errors++;
          logger.error({ doc_id: docId, error: error instanceof Error ? error.message : String(error) }, 'error_marking_deleted');
          errors.push({
            docId,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }
    }

    // Save sync history only if not in dry-run mode
    if (!dryRun) {
      await saveSyncHistory(stats);
    }

    const duration = Date.now() - startTime;
    logger.info(
      { created: stats.created, updated: stats.updated, deleted: stats.deleted, errors: stats.errors, skipped_embeddings: stats.skipped, duration_ms: duration },
      'sync_completed'
    );

    const summary = {
      timestamp: new Date().toISOString(),
      dryRun: dryRun,
      full: full,
      totalDocuments: stats.totalDocs,
      created: stats.created,
      updated: stats.updated,
      deleted: stats.deleted,
      errors: stats.errors,
      skippedEmbeddings: stats.skipped,
    };

    return {
      success: true,
      summary,
      errors: errors.length > 0 ? errors : undefined,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error({ error: error instanceof Error ? error.message : String(error), duration_ms: duration }, 'sync_failed');
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
