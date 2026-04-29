/**
 * CLI output formatting
 * Transforms CommandResponse data into CLI-friendly output
 * Progress/logs go to stderr, data output goes to stdout
 */

import { CommandResponse } from '../types';
import { getLogger } from '@/lib/backend/logger';

const logger = getLogger('actions.cli-formatter');

/**
 * Format and output command response for CLI
 * Outputs data to stdout, logging to stderr
 */
export function formatCliOutput(
  response: CommandResponse,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  originalCommand: string
): void {
  if (!response.success) {
    logger.error(
      {
        command: response.command,
        error: response.error,
      },
      'command_failed'
    );
    console.error(`Error: ${response.error}`);
    process.exit(1);
  }

  // Command-specific output formatting
  switch (response.command) {
    case 'listOutline': {
      const documents = response.data as Array<{ id: string; title: string; updatedAt?: string; contentSize?: number }>;
      logger.debug({ count: documents.length }, 'documents_fetched');
      for (const doc of documents) {
        console.log(JSON.stringify(doc));
      }
      break;
    }

    case 'listDb': {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const documents = response.data as any[];
      logger.debug({ count: documents.length }, 'documents_found');
      for (const doc of documents) {
        console.log(JSON.stringify(doc));
      }
      break;
    }

    case 'syncToDb': {
      const summary = response.summary;
      logger.info(summary, 'sync_completed');
      console.log(JSON.stringify(summary, null, 2));
      break;
    }

    case 'viewDocument': {
      const doc = response.data as { id: string; title: string; content: string; metadata?: unknown };
      logger.debug({ doc_id: doc.id }, 'document_found');
      // Output raw content to stdout
      console.log(doc.content);
      break;
    }

    case 'viewDbDocument': {
      const doc = response.data as { docName: string; content: string; embeddedContent: string | null };
      logger.debug({ doc_name: doc.docName }, 'document_found');
      // Output with header + content to stdout
      console.log(`--- Document: ${doc.docName} ---\n`);
      console.log('Content:\n');
      console.log(doc.content);
      if (doc.embeddedContent) {
        console.log('\n\nEmbedded Content:\n');
        console.log(doc.embeddedContent);
      }
      break;
    }

    case 'backfillParentIds': {
      const summary = response.summary;
      logger.info(summary, 'backfill_completed');
      console.log(JSON.stringify(summary, null, 2));
      break;
    }

    case 'runTests': {
      const summary = response.summary;
      logger.info(summary, 'tests_completed');
      console.log(JSON.stringify(summary, null, 2));
      break;
    }

    case 'generateChatNext': {
      const result = response.data as { suggestedResponse: string; alternatives?: string[] };
      logger.debug({}, 'chat_response_generated');
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'listEvals': {
      const evals = response.data as Array<{ id: number; inputQuery: string; expectedOutlineDocId: string; createdAt: Date }>;
      logger.debug({ count: evals.length }, 'evals_listed');
      for (const eval_ of evals) {
        console.log(JSON.stringify(eval_));
      }
      break;
    }

    case 'ingestEval': {
      const eval_ = response.data as { id: number; inputQuery: string; expectedOutlineDocId: string; createdAt: Date };
      logger.info({ eval_id: eval_.id }, 'eval_ingested');
      console.log(JSON.stringify(eval_, null, 2));
      break;
    }

    case 'updateEval': {
      const eval_ = response.data as { id: number; inputQuery: string; expectedOutlineDocId: string; updatedAt: Date };
      logger.info({ eval_id: eval_.id }, 'eval_updated');
      console.log(JSON.stringify(eval_, null, 2));
      break;
    }

    case 'runEval': {
      const result = response.data as {
        evalId: number;
        inputQuery: string;
        expectedDocId: string;
        retrievedDocId: string;
        passed: boolean;
      };
      logger.info({ eval_id: result.evalId, passed: result.passed }, 'eval_run_completed');
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'runAllEvals': {
      const output = response.data as {
        results: Array<{
          evalId: number;
          inputQuery: string;
          expectedDocId: string;
          retrievedDocId: string;
          passed: boolean;
        }>;
        summary: {
          total: number;
          passed: number;
          failed: number;
          passRate: number;
        };
      };
      logger.info(
        {
          total: output.summary.total,
          passed: output.summary.passed,
          failed: output.summary.failed,
          passRate: `${output.summary.passRate}%`,
        },
        'evals_run_all_completed'
      );

      // Print summary first
      console.log(JSON.stringify(output.summary, null, 2));
      console.log('');

      // Print each result
      for (const result of output.results) {
        console.log(JSON.stringify(result));
      }
      break;
    }

    case 'vectorSearch': {
      const output = response.data as {
        results: Array<{ outlineDocId: string; similarity: number; docName: string }>;
        limit: number;
        queryLength: number;
      };
      logger.debug({ count: output.results.length, limit: output.limit }, 'vector_search_completed');
      for (const result of output.results) {
        console.log(JSON.stringify(result));
      }
      break;
    }

    case 'chat': {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const output = response.data as any;
      logger.debug(
        {
          newMessagesCount: output.newMessages.length,
          docsRetrieved: output.metadata?.docsRetrieved?.length,
          duration: output.metadata?.durationMs
        },
        'chat_completed'
      );
      // Output the full response as JSON
      console.log(JSON.stringify(output, null, 2));
      break;
    }

    case 'chunkDocument': {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = response.data as any;
      logger.info(
        {
          docId: result.docId,
          totalChunks: result.metadata.totalChunks,
          strategy: result.strategy
        },
        'document_chunked'
      );

      // Output chunks in XML format
      for (const chunk of result.chunks) {
        console.log('<chunk>');
        console.log(`${chunk.docName} (${chunk.index})`);
        console.log(chunk.content);
        console.log('</chunk>');
        console.log('');
      }
      break;
    }

    case 'createchunks': {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const summary = response.summary as any;
      logger.info(
        {
          processedDocs: summary.processedDocs,
          totalChunks: summary.totalChunks,
          skippedDocs: summary.skippedDocs,
          errors: summary.errors,
          strategy: summary.strategy,
          duration: summary.duration
        },
        'chunking_completed'
      );
      console.log(JSON.stringify(summary, null, 2));
      break;
    }

    case 'generateembeddings': {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const summary = response.summary as any;
      logger.info(
        {
          embeddedChunks: summary.embeddedChunks,
          skippedChunks: summary.skippedChunks,
          errors: summary.errors,
          batchesProcessed: summary.batchesProcessed,
          duration: summary.duration
        },
        'embedding_generation_completed'
      );
      console.log(JSON.stringify(summary, null, 2));
      break;
    }

    case 'fullSync': {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const summary = response.summary as any;
      logger.info(
        {
          syncCreated: summary.sync.created,
          syncUpdated: summary.sync.updated,
          syncDeleted: summary.sync.deleted,
          syncErrors: summary.sync.errors,
          chunkingProcessedDocs: summary.chunking.processedDocs,
          chunkingTotalChunks: summary.chunking.totalChunks,
          chunkingSkippedDocs: summary.chunking.skippedDocs,
          chunkingErrors: summary.chunking.errors,
          embeddingEmbeddedChunks: summary.embeddings.embeddedChunks,
          embeddingSkippedChunks: summary.embeddings.skippedChunks,
          embeddingErrors: summary.embeddings.errors,
          totalDuration: summary.duration
        },
        'full_sync_completed'
      );
      console.log(JSON.stringify(summary, null, 2));
      break;
    }

    default:
      logger.warn({ command: response.command }, 'unknown_command_in_formatter');
      console.log(JSON.stringify(response.data, null, 2));
  }
}
