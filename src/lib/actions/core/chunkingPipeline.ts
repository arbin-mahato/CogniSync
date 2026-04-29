/**
 * Chunking Pipeline - Separated from embedding for independent processing
 * Handles document chunking with configurable strategies
 */

import { prisma } from '@/lib/backend/database';
import { getLogger } from '@/lib/backend/logger';
import { chunkDocument } from './chunking';
import { countTokens } from '@/lib/backend/embeddings';

const logger = getLogger('chunking.pipeline');

/**
 * Create document chunks for all documents marked for chunking
 * Strategy: Per-run configuration (all documents use same strategy)
 * Decision 1: Per-Run strategy (not per-document)
 */
export async function createDocumentChunks(options: {
  strategy?: 'asis' | 'llm' | 'markdown';
  chunkSize?: number;
  overlapSize?: number;
  docIds?: number[]; // If provided, only chunk these specific documents
  dryRun?: boolean;
  full?: boolean; // If true, delete all chunks and rebuild from scratch (no dry-run support)
} = {}): Promise<{
  success: boolean;
  summary: {
    processedDocs: number;
    totalChunks: number;
    skippedDocs: number;
    errors: number;
    duration: number;
    strategy: string;
  };
  error?: string;
}> {
  const startTime = Date.now();
  const strategy = options.strategy || 'asis';

  try {
    // Validate: --full and --dry-run are mutually exclusive
    if (options.full && options.dryRun) {
      throw new Error('Cannot use --full and --dry-run together');
    }

    // If --full flag is set, delete all chunks first
    if (options.full) {
      logger.info('Clearing all document chunks for full rebuild');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (prisma.documentChunk as any).deleteMany({});
      
      // Reset needsChunking flag so all eligible documents will be processed
      logger.info('Resetting needsChunking flag for all eligible documents');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (prisma.document as any).updateMany({
        where: {
          active: true,
          deleted: false,
          content: { not: '' },
        },
        data: { needsChunking: true },
      });
    }

    // Handle empty content documents: mark them as not needing chunking
    if (!options.dryRun) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (prisma.document as any).updateMany({
        where: {
          active: true,
          deleted: false,
          content: '', // Empty content
          needsChunking: true,
        },
        data: { needsChunking: false },
      });
    }

    // Build where clause for document query
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whereClause: any = {
      active: true,
      deleted: false,
      content: { not: '' }, // Exclude empty content
    };

    // If not full rebuild, only get documents that need chunking
    if (!options.full) {
      whereClause.needsChunking = true;
    }

    // Get documents to chunk
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let documentsToChunk = await (prisma.document as any).findMany({
      where: whereClause,
      select: {
        id: true,
        outlineDocId: true,
        docName: true,
        content: true,
      },
    });

    // Filter by specific IDs if provided
    if (options.docIds && options.docIds.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      documentsToChunk = documentsToChunk.filter((doc: any) => options.docIds!.includes(doc.id));
    }

    let processedDocs = 0;
    let totalChunks = 0;
    let skippedDocs = 0;
    let errors = 0;

    logger.info(
      { total_docs: documentsToChunk.length, strategy, dry_run: options.dryRun },
      'Starting document chunking'
    );

    for (const doc of documentsToChunk) {
      try {
        // Call chunking action for this document using integer ID
        const result = await chunkDocument(doc.id.toString(), strategy, {
          chunkSize: options.chunkSize,
          overlapSize: options.overlapSize,
        });

        // Count tokens for each chunk
        let chunkIndex = 1;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const chunksToCreate: any[] = [];

        for (const chunk of result.chunks) {
          // Prepend docName to chunk content as first line
          const contentWithDocName = `${doc.docName}\n${chunk.content}`;

          let tokenCount: number | null = null;
          try {
            tokenCount = await countTokens(contentWithDocName);
          } catch (error) {
            logger.warn(
              { doc_id: doc.id, chunk_index: chunkIndex, error: error instanceof Error ? error.message : String(error) },
              'Failed to count tokens for chunk'
            );
          }

          chunksToCreate.push({
            documentId: doc.id,
            chunkIndex,
            content: contentWithDocName,
            tokenCount,
            charLength: contentWithDocName.length,
            embeddingSkipped: false, // Will be populated by embedding pipeline
            createdAt: new Date(),
            updatedAt: new Date(),
          });

          chunkIndex++;
        }

        if (!options.dryRun) {
          // Execute delete, create, and update in a transaction to ensure atomicity
          // If any operation fails, all are rolled back
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (prisma as any).$transaction(async (tx: any) => {
            // Delete existing chunks for this document
            await tx.documentChunk.deleteMany({
              where: { documentId: doc.id },
            });

            // Create new chunks
            if (chunksToCreate.length > 0) {
              await tx.documentChunk.createMany({
                data: chunksToCreate,
              });
            }

            // Mark document as chunked
            await tx.document.update({
              where: { id: doc.id },
              data: { needsChunking: false },
            });
          });
        }

        totalChunks += result.chunks.length;
        processedDocs++;

        logger.debug(
          { doc_id: doc.id, doc_name: doc.docName, chunks_created: result.chunks.length },
          'Document chunked successfully'
        );
      } catch (error) {
        logger.error(
          { doc_id: doc.id, doc_name: doc.docName, error: error instanceof Error ? error.message : String(error) },
          'Error chunking document'
        );
        errors++;
        skippedDocs++;
      }
    }

    const duration = Date.now() - startTime;

    logger.info(
      { processed: processedDocs, total_chunks: totalChunks, skipped: skippedDocs, errors, duration_ms: duration },
      'Document chunking completed'
    );

    return {
      success: true,
      summary: {
        processedDocs,
        totalChunks,
        skippedDocs,
        errors,
        duration,
        strategy,
      },
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMsg = error instanceof Error ? error.message : String(error);

    logger.error({ error: errorMsg, duration_ms: duration }, 'Document chunking failed');

    return {
      success: false,
      summary: {
        processedDocs: 0,
        totalChunks: 0,
        skippedDocs: 0,
        errors: 1,
        duration,
        strategy,
      },
      error: errorMsg,
    };
  }
}

/**
 * Generate embeddings for document chunks
 * Strategy: Sequential with batch support for parallel API calls
 * Decision 3: Sequential processing, batch of up to 10 for Gemini's multi-embedding API
 * Decision 2: Skip individual failures (embeddingSkipped = true)
 */
export async function generateChunkEmbeddings(options: {
  batchSize?: number;
  docIds?: number[]; // If provided, only embed chunks for these documents
  dryRun?: boolean;
  full?: boolean; // If true, clear all embeddings and regenerate from scratch (no dry-run support)
} = {}): Promise<{
  success: boolean;
  summary: {
    embeddedChunks: number;
    skippedChunks: number;
    errors: number;
    batchesProcessed: number;
    duration: number;
  };
  error?: string;
}> {
  const startTime = Date.now();
  const batchSize = options.batchSize || 10;

  try {
    // Validate: --full and --dry-run are mutually exclusive
    if (options.full && options.dryRun) {
      throw new Error('Cannot use --full and --dry-run together');
    }

    // If --full flag is set, clear all embeddings first
    if (options.full) {
      logger.info('Clearing all embeddings for full rebuild');
      // Use raw SQL to handle vector field (can't update via ORM)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (prisma as any).$queryRaw`
        UPDATE "DocumentChunk"
        SET 
          "embedding" = NULL,
          "embeddedAt" = NULL,
          "embeddingSkipped" = false,
          "updatedAt" = NOW()
      `;
    }

    // Build where clause for chunk query
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whereClause: any = {
      embeddedAt: null, // Not yet embedded
    };

    // Note: We don't filter by embeddingSkipped here because:
    // - embeddedAt: null already filters for unemebedded chunks
    // - This includes chunks that failed before (embeddingSkipped = true)
    // - We want to retry those failed chunks on the next run
    // - Only in --full rebuild do we reset the skipped flag

    // Filter by document IDs if provided
    if (options.docIds && options.docIds.length > 0) {
      whereClause.documentId = { in: options.docIds };
    }

    // Get chunks without embeddings
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chunks = await (prisma.documentChunk as any).findMany({
      where: whereClause,
      include: {
        document: {
          select: { docName: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (chunks.length === 0) {
      logger.info('No chunks to embed');
      return {
        success: true,
        summary: {
          embeddedChunks: 0,
          skippedChunks: 0,
          errors: 0,
          batchesProcessed: 0,
          duration: Date.now() - startTime,
        },
      };
    }

    logger.info(
      { total_chunks: chunks.length, batch_size: batchSize },
      'Starting chunk embedding generation'
    );

    // Import embeddings utilities dynamically
    const { generateEmbeddingsBatch } = await import('@/lib/backend/embeddings');

    let embeddedChunks = 0;
    let skippedChunks = 0;
    let errors = 0;
    let batchesProcessed = 0;

    // Process chunks in batches (single API call per batch)
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      batchesProcessed++;

      logger.debug(
        { batch_number: batchesProcessed, batch_size: batch.length },
        'Processing embedding batch'
      );

      try {
        // Extract texts from batch for batch embedding generation
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const texts = batch.map((chunk: any) => chunk.content);
        
        // Single API call for entire batch
        const embeddings = await generateEmbeddingsBatch(texts);

        logger.debug(
          { batch_number: batchesProcessed, embeddings_generated: embeddings.length },
          'Batch embeddings generated successfully'
        );

        // Save embeddings to database
        for (let j = 0; j < batch.length; j++) {
          const chunk = batch[j];
          const embedding = embeddings[j];

          try {
            if (!options.dryRun) {
              const embeddingStr = `[${embedding.join(',')}]`;
              // Use raw SQL to handle vector type
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              await (prisma as any).$queryRaw`
                UPDATE "DocumentChunk"
                SET "embedding" = ${embeddingStr}::vector, "embeddedAt" = NOW(), "embeddingSkipped" = false, "updatedAt" = NOW()
                WHERE "id" = ${chunk.id}
              `;
            }

            embeddedChunks++;
            logger.debug(
              { chunk_id: chunk.id, doc_name: chunk.document.docName, batch_number: batchesProcessed },
              'Chunk embedded successfully'
            );
          } catch (dbError) {
            const errorMsg = dbError instanceof Error ? dbError.message : String(dbError);

            // Skip individual failures
            if (!options.dryRun) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              await (prisma.documentChunk as any).update({
                where: { id: chunk.id },
                data: { embeddingSkipped: true },
              });
            }

            skippedChunks++;
            errors++;

            logger.warn(
              { chunk_id: chunk.id, doc_name: chunk.document.docName, error: errorMsg },
              'Failed to save embedding to database, marked as skipped'
            );
          }
        }
      } catch (batchError) {
        const errorMsg = batchError instanceof Error ? batchError.message : String(batchError);

        // Check if error is due to individual chunk size (not batch size)
        const isSizeError = errorMsg.includes('exceeds maximum size') || errorMsg.includes('too large');

        if (isSizeError && batch.length > 1) {
          // Fallback: Try processing each chunk individually
          logger.warn(
            { batch_number: batchesProcessed, batch_size: batch.length, error: errorMsg },
            'Batch embedding failed due to size, falling back to individual processing'
          );

          for (const chunk of batch) {
            try {
              // Try to embed this chunk individually
              const singleEmbedding = await generateEmbeddingsBatch([chunk.content]);

              if (singleEmbedding.length > 0) {
                const embedding = singleEmbedding[0];
                try {
                  if (!options.dryRun) {
                    const embeddingStr = `[${embedding.join(',')}]`;
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    await (prisma as any).$queryRaw`
                      UPDATE "DocumentChunk"
                      SET "embedding" = ${embeddingStr}::vector, "embeddedAt" = NOW(), "embeddingSkipped" = false, "updatedAt" = NOW()
                      WHERE "id" = ${chunk.id}
                    `;
                  }

                  embeddedChunks++;
                  logger.debug(
                    { chunk_id: chunk.id, doc_name: chunk.document.docName, fallback: true },
                    'Chunk embedded successfully (fallback individual processing)'
                  );
                } catch (dbError) {
                  const dbErrorMsg = dbError instanceof Error ? dbError.message : String(dbError);

                  if (!options.dryRun) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    await (prisma.documentChunk as any).update({
                      where: { id: chunk.id },
                      data: { embeddingSkipped: true },
                    });
                  }

                  skippedChunks++;
                  errors++;

                  logger.warn(
                    { chunk_id: chunk.id, doc_name: chunk.document.docName, error: dbErrorMsg },
                    'Failed to save embedding to database (fallback), marked as skipped'
                  );
                }
              }
            } catch (individualError) {
              const individualErrorMsg = individualError instanceof Error ? individualError.message : String(individualError);

              // Individual chunk also failed - skip it
              if (!options.dryRun) {
                try {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  await (prisma.documentChunk as any).update({
                    where: { id: chunk.id },
                    data: { embeddingSkipped: true },
                  });
                } catch (markError) {
                  logger.error(
                    { chunk_id: chunk.id, error: markError instanceof Error ? markError.message : String(markError) },
                    'Failed to mark chunk as skipped'
                  );
                }
              }

              skippedChunks++;
              errors++;

              logger.warn(
                { chunk_id: chunk.id, doc_name: chunk.document.docName, error: individualErrorMsg },
                'Individual chunk embedding also failed, marked as skipped'
              );
            }
          }
        } else {
          // Not a size error or only 1 chunk - mark entire batch as skipped
          logger.warn(
            { batch_number: batchesProcessed, batch_size: batch.length, error: errorMsg },
            'Batch embedding generation failed, skipping entire batch'
          );

          for (const chunk of batch) {
            try {
              if (!options.dryRun) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                await (prisma.documentChunk as any).update({
                  where: { id: chunk.id },
                  data: { embeddingSkipped: true },
                });
              }
            } catch (markError) {
              logger.error(
                { chunk_id: chunk.id, error: markError instanceof Error ? markError.message : String(markError) },
                'Failed to mark chunk as skipped'
              );
            }
          }

          skippedChunks += batch.length;
          errors += batch.length;
        }
      }
    }

    const duration = Date.now() - startTime;

    logger.info(
      { embedded: embeddedChunks, skipped: skippedChunks, errors, batches: batchesProcessed, duration_ms: duration },
      'Chunk embedding generation completed'
    );

    return {
      success: true,
      summary: {
        embeddedChunks,
        skippedChunks,
        errors,
        batchesProcessed,
        duration,
      },
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMsg = error instanceof Error ? error.message : String(error);

    logger.error({ error: errorMsg, duration_ms: duration }, 'Chunk embedding generation failed');

    return {
      success: false,
      summary: {
        embeddedChunks: 0,
        skippedChunks: 0,
        errors: 1,
        batchesProcessed: 0,
        duration,
      },
      error: errorMsg,
    };
  }
}
