/**
 * Full Sync Pipeline - Runs all three steps together
 * 1. outline2db - Sync documents from Outline to database
 * 2. createchunks - Create chunks for documents that need chunking
 * 3. generateembeddings - Generate embeddings for chunks that need embedding
 */

import { syncOutlineToDb } from './sync';
import { createDocumentChunks } from './chunkingPipeline';
import { generateChunkEmbeddings } from './chunkingPipeline';
import { getLogger } from '../../backend/logger';

const logger = getLogger('actions.fullsync');

export interface FullSyncResult {
  success: boolean;
  summary: {
    sync: {
      created: number;
      updated: number;
      deleted: number;
      errors: number;
    };
    chunking: {
      processedDocs: number;
      totalChunks: number;
      skippedDocs: number;
      errors: number;
    };
    embeddings: {
      embeddedChunks: number;
      skippedChunks: number;
      errors: number;
    };
    duration: number;
  };
  error?: string;
}

/**
 * Run the complete sync pipeline: outline2db -> createchunks -> generateembeddings
 */
export async function runFullSync(options: {
  dryRun?: boolean;
  full?: boolean;
} = {}): Promise<FullSyncResult> {
  const startTime = Date.now();

  try {
    logger.info(
      { dryRun: options.dryRun, full: options.full },
      'Starting full sync pipeline'
    );

    // Step 1: Sync from Outline to Database
    logger.info('Step 1/3: Syncing from Outline to database');
    const syncResult = await syncOutlineToDb({
      dryRun: options.dryRun,
      full: options.full,
    });

    if (!syncResult.success) {
      throw new Error(`Sync failed: ${syncResult.error}`);
    }

    const syncSummary = syncResult.summary;
    logger.info(
      {
        created: syncSummary.created,
        updated: syncSummary.updated,
        deleted: syncSummary.deleted,
        errors: syncSummary.errors,
      },
      'Sync completed'
    );

    // Step 2: Create chunks for documents that need chunking
    logger.info('Step 2/3: Creating chunks for documents');
    const chunkResult = await createDocumentChunks({
      strategy: 'asis',
      dryRun: options.dryRun,
      full: options.full,
    });

    if (!chunkResult.success) {
      throw new Error(`Chunking failed: ${chunkResult.error}`);
    }

    logger.info(
      {
        processedDocs: chunkResult.summary.processedDocs,
        totalChunks: chunkResult.summary.totalChunks,
        skippedDocs: chunkResult.summary.skippedDocs,
        errors: chunkResult.summary.errors,
      },
      'Chunking completed'
    );

    // Step 3: Generate embeddings for chunks that need embedding
    logger.info('Step 3/3: Generating embeddings for chunks');
    const embeddingResult = await generateChunkEmbeddings({
      dryRun: options.dryRun,
      full: options.full,
    });

    if (!embeddingResult.success) {
      throw new Error(`Embedding generation failed: ${embeddingResult.error}`);
    }

    logger.info(
      {
        embeddedChunks: embeddingResult.summary.embeddedChunks,
        skippedChunks: embeddingResult.summary.skippedChunks,
        errors: embeddingResult.summary.errors,
      },
      'Embedding generation completed'
    );

    const duration = Date.now() - startTime;

    logger.info(
      {
        totalDuration: duration,
        dryRun: options.dryRun,
        full: options.full,
      },
      'Full sync pipeline completed successfully'
    );

    return {
      success: true,
      summary: {
        sync: {
          created: syncSummary.created,
          updated: syncSummary.updated,
          deleted: syncSummary.deleted,
          errors: syncSummary.errors,
        },
        chunking: {
          processedDocs: chunkResult.summary.processedDocs,
          totalChunks: chunkResult.summary.totalChunks,
          skippedDocs: chunkResult.summary.skippedDocs,
          errors: chunkResult.summary.errors,
        },
        embeddings: {
          embeddedChunks: embeddingResult.summary.embeddedChunks,
          skippedChunks: embeddingResult.summary.skippedChunks,
          errors: embeddingResult.summary.errors,
        },
        duration,
      },
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMsg = error instanceof Error ? error.message : String(error);

    logger.error(
      { error: errorMsg, duration },
      'Full sync pipeline failed'
    );

    return {
      success: false,
      summary: {
        sync: { created: 0, updated: 0, deleted: 0, errors: 0 },
        chunking: { processedDocs: 0, totalChunks: 0, skippedDocs: 0, errors: 0 },
        embeddings: { embeddedChunks: 0, skippedChunks: 0, errors: 0 },
        duration,
      },
      error: errorMsg,
    };
  }
}
