/**
 * Unified command dispatcher
 * Single entry point for all actions (CLI, Web, and future features)
 * Routes to appropriate core business logic and wraps results in CommandResponse
 */

export type { CommandName, CommandInput, CommandResponse } from './types';
export * from './types';

import { listOutlineDocuments, getOutlineDocument } from './core/outline';
import { listDatabaseDocuments, getDatabaseDocumentById, getSyncDebugState } from './core/database';
import { syncOutlineToDb } from './core/sync';
import { backfillParentIds } from './core/backfill';
import { runTests } from './core/tests';
import { generateChatNext, chat } from './core/chat';
import { listEvals, ingestEval, updateEval, runEval, runAllEvals, deleteEval, deleteAllEvals, exportEvalsToJson, importEvalsFromJson, runChatEval, runAllEvalsByMode, runSelectedEvals } from './core/evals';
import { vectorSearch } from './core/vectorSearch';
import { chunkDocument } from './core/chunking';
import { createDocumentChunks, generateChunkEmbeddings } from './core/chunkingPipeline';
import { runFullSync } from './core/fullSync';
import { CommandInput, CommandResponse, ChatParams } from './types';

/**
 * Main entry point for executing any command
 * Used by both CLI and Web interfaces
 */
export async function executeCommand(input: CommandInput): Promise<CommandResponse> {
  const { command, params = {} } = input;

  try {
    switch (command) {
      case 'listOutline': {
        const data = await listOutlineDocuments();
        return {
          success: true,
          command,
          data,
          summary: {
            count: data.length,
          },
          timestamp: new Date().toISOString(),
        };
      }

      case 'listDb': {
        const data = await listDatabaseDocuments();
        return {
          success: true,
          command,
          data,
          summary: {
            count: data.length,
            active: data.filter((d) => d.active && !d.deleted).length,
            deleted: data.filter((d) => d.deleted).length,
          },
          timestamp: new Date().toISOString(),
        };
      }

      case 'syncToDb': {
        const dryRun = (params.dryRun as boolean) || false;
        const full = (params.full as boolean) || false;
        const result = await syncOutlineToDb({ dryRun, full });

        if (!result.success) {
          return {
            success: false,
            command,
            error: result.error,
            timestamp: new Date().toISOString(),
          };
        }

        return {
          success: true,
          command,
          data: result.summary,
          summary: {
            created: result.summary.created,
            updated: result.summary.updated,
            deleted: result.summary.deleted,
            errors: result.summary.errors,
            timestamp: result.summary.timestamp,
            duration: result.summary.duration,
            full: result.summary.full,
          },
          timestamp: new Date().toISOString(),
        };
      }

      case 'viewDocument': {
        const documentId = params.documentId as string;
        if (!documentId) {
          return {
            success: false,
            command,
            error: 'documentId parameter is required',
            timestamp: new Date().toISOString(),
          };
        }

        const data = await getOutlineDocument(documentId);

        if (!data) {
          return {
            success: false,
            command,
            error: `Document not found: ${documentId}`,
            timestamp: new Date().toISOString(),
          };
        }

        return {
          success: true,
          command,
          data,
          timestamp: new Date().toISOString(),
        };
      }

      case 'viewDbDocument': {
        const id = params.id as string;
        if (!id) {
          return {
            success: false,
            command,
            error: 'id parameter is required',
            timestamp: new Date().toISOString(),
          };
        }

        const data = await getDatabaseDocumentById(id);

        if (!data) {
          return {
            success: false,
            command,
            error: `Document not found: ${id}`,
            timestamp: new Date().toISOString(),
          };
        }

        return {
          success: true,
          command,
          data,
          timestamp: new Date().toISOString(),
        };
      }

      case 'backfillParentIds': {
        const dryRun = (params.dryRun as boolean) || false;
        const data = await backfillParentIds({ dryRun });

        return {
          success: true,
          command,
          data,
          summary: {
            updated: data.updated,
            unchanged: data.unchanged,
            errors: data.errors,
            dryRun: data.dryRun,
            duration: data.duration,
          },
          timestamp: new Date().toISOString(),
        };
      }

      case 'runTests': {
        const testSetPath = params.testSetPath as string;
        if (!testSetPath) {
          return {
            success: false,
            command,
            error: 'testSetPath parameter is required',
            timestamp: new Date().toISOString(),
          };
        }

        const dryRun = (params.dryRun as boolean) || false;
        const data = await runTests({ testSetPath, dryRun });

        return {
          success: true,
          command,
          data,
          summary: {
            total: data.total,
            passed: data.passed,
            failed: data.failed,
            duration: data.duration,
          },
          timestamp: new Date().toISOString(),
        };
      }

      case 'generateChatNext': {
        const chatThreadId = params.chatThreadId as string;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const messages = params.messages as any[];
        const documentIds = params.documentIds as string[] | undefined;

        if (!chatThreadId || !messages) {
          return {
            success: false,
            command,
            error: 'chatThreadId and messages parameters are required',
            timestamp: new Date().toISOString(),
          };
        }

        const data = await generateChatNext({ chatThreadId, messages, documentIds });

        return {
          success: true,
          command,
          data,
          timestamp: new Date().toISOString(),
        };
      }

      case 'listEvals': {
        const data = await listEvals();
        return {
          success: true,
          command,
          data,
          summary: {
            count: data.length,
          },
          timestamp: new Date().toISOString(),
        };
      }

      case 'ingestEval': {
        const inputQuery = params.inputQuery as string;
        const expectedOutlineDocId = params.expectedOutlineDocId as string;
        const evalMode = params.evalMode as 'vector-search' | 'chat' | undefined;

        if (!inputQuery || !expectedOutlineDocId) {
          return {
            success: false,
            command,
            error: 'inputQuery and expectedOutlineDocId are required',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await ingestEval(inputQuery, expectedOutlineDocId, evalMode);
          return {
            success: true,
            command,
            data,
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to ingest eval',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'updateEval': {
        const evalId = params.evalId as number;
        const inputQuery = params.inputQuery as string;
        const expectedOutlineDocId = params.expectedOutlineDocId as string;
        const evalMode = params.evalMode as 'vector-search' | 'chat' | undefined;

        if (!evalId || typeof evalId !== 'number' || !inputQuery || !expectedOutlineDocId) {
          return {
            success: false,
            command,
            error: 'evalId, inputQuery, and expectedOutlineDocId are required',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await updateEval(evalId, inputQuery, expectedOutlineDocId, evalMode);
          return {
            success: true,
            command,
            data,
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to update eval',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'runEval': {
        const evalId = params.evalId as number;
        const topN = (params.topN as number) || 3;

        if (!evalId || typeof evalId !== 'number') {
          return {
            success: false,
            command,
            error: 'evalId is required and must be a number',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await runEval(evalId, topN);
          return {
            success: true,
            command,
            data,
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to run eval',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'runAllEvals': {
        const topN = (params.topN as number) || 3;

        try {
          const data = await runAllEvals(topN);
          return {
            success: true,
            command,
            data,
            summary: {
              total: data.summary.total,
              passed: data.summary.passed,
              failed: data.summary.failed,
              passRate: `${data.summary.passRate}%`,
              topN,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Failed to run all evals',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'runChatEval': {
        const evalId = params.evalId as number;

        if (!evalId || typeof evalId !== 'number') {
          return {
            success: false,
            command,
            error: 'evalId is required and must be a number',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await runChatEval(evalId);
          return {
            success: true,
            command,
            data,
            summary: {
              evalId,
              passed: data.passed,
              docIdFoundInResponse: data.docIdFoundInResponse,
              queryGenerated: data.queryGenerated,
              responseGenerated: data.responseGenerated,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to run chat eval',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'runAllEvalsByMode': {
        const mode = params.mode as 'vector-search' | 'chat';
        const topN = (params.topN as number) || 3;

        if (!mode || !['vector-search', 'chat'].includes(mode)) {
          return {
            success: false,
            command,
            error: 'mode is required and must be either "vector-search" or "chat"',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await runAllEvalsByMode(mode, topN);
          return {
            success: true,
            command,
            data,
            summary: {
              mode,
              total: data.summary.total,
              passed: data.summary.passed,
              failed: data.summary.failed,
              passRate: `${data.summary.passRate}%`,
              topN,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : `Failed to run ${mode} evals`,
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'runSelectedEvals': {
        const evalIds = params.evalIds as number[];
        const topN = (params.topN as number) || 3;

        if (!evalIds || !Array.isArray(evalIds) || evalIds.length === 0) {
          return {
            success: false,
            command,
            error: 'evalIds is required and must be a non-empty array of numbers',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await runSelectedEvals(evalIds, topN);
          return {
            success: true,
            command,
            data,
            summary: {
              total: data.summary.total,
              passed: data.summary.passed,
              failed: data.summary.failed,
              passRate: `${data.summary.passRate}%`,
              topN,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Failed to run selected evals',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'deleteEval': {
        const evalId = params.evalId as number;

        if (!evalId || typeof evalId !== 'number') {
          return {
            success: false,
            command,
            error: 'evalId is required and must be a number',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          await deleteEval(evalId);
          return {
            success: true,
            command,
            data: { deleted: true },
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to delete eval',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'deleteAllEvals': {
        try {
          const data = await deleteAllEvals();
          return {
            success: true,
            command,
            data,
            summary: {
              deletedCount: data.deletedCount,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to delete all evals',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'exportEvals': {
        try {
          const jsonContent = await exportEvalsToJson();
          return {
            success: true,
            command,
            data: { jsonContent },
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to export evals',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'importEvals': {
        const fileContent = params.fileContent as string;

        if (!fileContent) {
          return {
            success: false,
            command,
            error: 'fileContent is required',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await importEvalsFromJson(fileContent);
          return {
            success: true,
            command,
            data,
            summary: {
              importedCount: data.importedCount,
              errorCount: data.errors.length,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          return {
            success: false,
            command,
            error: err instanceof Error ? err.message : 'Failed to import evals',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'vectorSearch': {
        const query = params.query as string;
        const limit = params.limit as number | undefined;

        if (!query) {
          return {
            success: false,
            command,
            error: 'query is required',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await vectorSearch({ query, limit });
          return {
            success: true,
            command,
            data,
            summary: {
              resultsCount: data.results.length,
              limit: data.limit,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Unknown error',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'chat': {
        const chatParams = params as unknown as ChatParams;

        if (!chatParams.chatHistory || !Array.isArray(chatParams.chatHistory)) {
          return {
            success: false,
            command,
            error: 'chatHistory array is required',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await chat(chatParams);
          return {
            success: true,
            command,
            data,
            summary: {
              newMessagesCount: data.newMessages.length,
              docsRetrieved: data.metadata?.docsRetrieved?.length || 0,
              totalDuration: data.metadata?.durationMs,
              totalTokens:
                (data.metadata?.inputTokens || 0) + (data.metadata?.outputTokens || 0),
            },
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Chat action failed',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'chunkDocument': {
        const docId = params.docId as string;
        const strategy = params.strategy as 'asis' | 'llm' | undefined;
        const chunkSize = params.chunkSize as number | undefined;
        const overlapSize = params.overlapSize as number | undefined;

        if (!docId) {
          return {
            success: false,
            command,
            error: 'docId parameter is required',
            timestamp: new Date().toISOString(),
          };
        }

        if (strategy && !['asis', 'llm'].includes(strategy)) {
          return {
            success: false,
            command,
            error: 'strategy must be either "asis" or "llm"',
            timestamp: new Date().toISOString(),
          };
        }

        try {
          const data = await chunkDocument(
            docId,
            strategy || 'asis',
            { chunkSize, overlapSize }
          );

          return {
            success: true,
            command,
            data,
            summary: {
              totalChunks: data.metadata.totalChunks,
              strategy: data.strategy,
              originalLength: data.metadata.originalContentLength,
              totalChunkedLength: data.metadata.totalChunkedLength,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Chunking failed',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'createchunks': {
        const strategy = params.strategy as 'asis' | 'llm' | undefined;
        const chunkSize = params.chunkSize as number | undefined;
        const overlapSize = params.overlapSize as number | undefined;
        const docIds = params.docIds as number[] | undefined;
        const dryRun = params.dryRun as boolean | undefined;
        const full = params.full as boolean | undefined;

        try {
          const result = await createDocumentChunks({
            strategy,
            chunkSize,
            overlapSize,
            docIds,
            dryRun,
            full,
          });

          return {
            success: result.success,
            command,
            data: result.summary,
            summary: result.summary,
            error: result.error,
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Chunk creation failed',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'generateembeddings': {
        const batchSize = params.batchSize as number | undefined;
        const docIds = params.docIds as number[] | undefined;
        const dryRun = params.dryRun as boolean | undefined;
        const full = params.full as boolean | undefined;

        try {
          const result = await generateChunkEmbeddings({
            batchSize,
            docIds,
            dryRun,
            full,
          });

          return {
            success: result.success,
            command,
            data: result.summary,
            summary: result.summary,
            error: result.error,
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Embedding generation failed',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'fullSync': {
        const dryRun = params.dryRun as boolean | undefined;
        const full = params.full as boolean | undefined;

        try {
          const result = await runFullSync({
            dryRun,
            full,
          });

          return {
            success: result.success,
            command,
            data: result.summary,
            summary: result.summary,
            error: result.error,
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Full sync failed',
            timestamp: new Date().toISOString(),
          };
        }
      }

      case 'getSyncDebugState': {
        try {
          const data = await getSyncDebugState();
          return {
            success: true,
            command,
            data,
            summary: {
              docsTotal: data.documents.total,
              docsNeedingChunking: data.documents.needsChunking,
              chunksTotal: data.chunks.total,
              chunksEmbeddingCoverage: data.chunks.embeddingCoverage,
            },
            timestamp: new Date().toISOString(),
          };
        } catch (error) {
          return {
            success: false,
            command,
            error: error instanceof Error ? error.message : 'Failed to get sync debug state',
            timestamp: new Date().toISOString(),
          };
        }
      }

      default: {
        const _exhaustive: never = command;
        return {
          success: false,
          command: _exhaustive,
          error: `Unknown command: ${command as string}`,
          timestamp: new Date().toISOString(),
        };
      }
    }
  } catch (error) {
    return {
      success: false,
      command,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    };
  }
}
