/**
 * Core evaluation actions
 * Pure business logic for managing and running evaluations
 */

import { prisma } from '@/lib/backend/database';
import { searchSimilarDocuments } from '@/lib/backend/vectorStore';
import { getLogger } from '@/lib/backend/logger';
import { Eval, EvalResult, ChatEvalResult, ExecuteEvalsCoreParams, ExecuteEvalsCoreResult, PrismaEval } from '../types';
import { chat } from './chat';

const logger = getLogger('actions.evals');

/**
 * List all evaluations from the database
 */
export async function listEvals(): Promise<Eval[]> {
  const evals = await prisma.eval.findMany({
    orderBy: {
      createdAt: 'desc',
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return evals.map((e: any) => ({
    id: e.id,
    inputQuery: e.inputQuery,
    expectedOutlineDocId: e.expectedOutlineDocId,
    evalMode: (e.evalMode as 'vector-search' | 'chat') || 'vector-search',
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  }));
}

/**
 * Ingest a new evaluation
 */
export async function ingestEval(
  inputQuery: string,
  expectedOutlineDocId: string,
  evalMode: 'vector-search' | 'chat' = 'vector-search'
): Promise<Eval> {
  if (!inputQuery || !inputQuery.trim()) {
    throw new Error('inputQuery is required and cannot be empty');
  }

  if (!expectedOutlineDocId || !expectedOutlineDocId.trim()) {
    throw new Error('expectedOutlineDocId is required and cannot be empty');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const eval_ = await (prisma.eval as any).create({
    data: {
      inputQuery,
      expectedOutlineDocId,
      evalMode,
    },
  });

  return {
    id: eval_.id,
    inputQuery: eval_.inputQuery,
    expectedOutlineDocId: eval_.expectedOutlineDocId,
    evalMode: (eval_.evalMode as 'vector-search' | 'chat') || 'vector-search',
    createdAt: eval_.createdAt.toISOString(),
    updatedAt: eval_.updatedAt.toISOString(),
  };
}

/**
 * Update an existing evaluation
 */
export async function updateEval(
  evalId: number,
  inputQuery: string,
  expectedOutlineDocId: string,
  evalMode?: 'vector-search' | 'chat'
): Promise<Eval> {
  if (!inputQuery || !inputQuery.trim()) {
    throw new Error('inputQuery is required and cannot be empty');
  }

  if (!expectedOutlineDocId || !expectedOutlineDocId.trim()) {
    throw new Error('expectedOutlineDocId is required and cannot be empty');
  }

  const eval_ = await prisma.eval.findUnique({
    where: { id: evalId },
  });

  if (!eval_) {
    throw new Error(`Eval not found: ${evalId}`);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updated = await (prisma.eval as any).update({
    where: { id: evalId },
    data: {
      inputQuery,
      expectedOutlineDocId,
      ...(evalMode && { evalMode }),
    },
  });

  return {
    id: updated.id,
    inputQuery: updated.inputQuery,
    expectedOutlineDocId: updated.expectedOutlineDocId,
    evalMode: (updated.evalMode as 'vector-search' | 'chat') || 'vector-search',
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

/**
 * Delete a single evaluation
 */
export async function deleteEval(evalId: number): Promise<void> {
  const eval_ = await prisma.eval.findUnique({
    where: { id: evalId },
  });

  if (!eval_) {
    throw new Error(`Eval not found: ${evalId}`);
  }

  await prisma.eval.delete({
    where: { id: evalId },
  });

  logger.debug({ eval_id: evalId }, 'deleteEval_complete');
}

/**
 * Delete all evaluations
 */
export async function deleteAllEvals(): Promise<{ deletedCount: number }> {
  const result = await prisma.eval.deleteMany({});

  logger.info({ deleted_count: result.count }, 'deleteAllEvals_complete');

  return { deletedCount: result.count };
}

/**
 * Export all evaluations as JSON
 */
export async function exportEvalsToJson(): Promise<string> {
  const evals = await prisma.eval.findMany({
    orderBy: {
      createdAt: 'asc',
    },
  });

  const exportData = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    evals: evals.map((e) => ({
      inputQuery: e.inputQuery,
      expectedOutlineDocId: e.expectedOutlineDocId,
      evalMode: (e.evalMode as string) || 'vector-search',
    })),
  };

  logger.debug({ eval_count: evals.length }, 'exportEvalsToJson_complete');

  return JSON.stringify(exportData, null, 2);
}

/**
 * Import evaluations from JSON
 * Validates structure and bulk inserts
 */
export async function importEvalsFromJson(jsonContent: string): Promise<{ importedCount: number; errors: string[] }> {
  try {
    const data = JSON.parse(jsonContent);

    if (!Array.isArray(data.evals)) {
      throw new Error('Invalid format: evals must be an array');
    }

    const errors: string[] = [];
    let importedCount = 0;

    for (let i = 0; i < data.evals.length; i++) {
      const eval_ = data.evals[i];

      if (!eval_.inputQuery || !eval_.inputQuery.trim()) {
        errors.push(`Row ${i + 1}: inputQuery is required`);
        continue;
      }

      if (!eval_.expectedOutlineDocId || !eval_.expectedOutlineDocId.trim()) {
        errors.push(`Row ${i + 1}: expectedOutlineDocId is required`);
        continue;
      }

      // Validate evalMode if provided, default to vector-search
      let evalMode = 'vector-search';
      if (eval_.evalMode) {
        if (!['vector-search', 'chat'].includes(eval_.evalMode)) {
          errors.push(`Row ${i + 1}: evalMode must be "vector-search" or "chat", got "${eval_.evalMode}"`);
          continue;
        }
        evalMode = eval_.evalMode;
      }

      try {
        await prisma.eval.create({
          data: {
            inputQuery: eval_.inputQuery,
            expectedOutlineDocId: eval_.expectedOutlineDocId,
            evalMode,
          },
        });
        importedCount++;
      } catch (err) {
        errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : 'Failed to insert'}`);
      }
    }

    logger.info({ imported: importedCount, errors: errors.length }, 'importEvalsFromJson_complete');

    return { importedCount, errors };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse JSON';
    logger.error({ error: message }, 'importEvalsFromJson_failed');
    throw new Error(`Failed to import evals: ${message}`);
  }
}

/**
 * Run a single evaluation
 * Performs vector search on the query and checks if result is in top N documents
 */
export async function runEval(evalId: number, topN: number = 3): Promise<EvalResult | ChatEvalResult> {
  const eval_ = await prisma.eval.findUnique({
    where: { id: evalId },
  });

  if (!eval_) {
    throw new Error(`Eval not found: ${evalId}`);
  }

  logger.debug({ eval_id: evalId, query: eval_.inputQuery, topN, mode: eval_.evalMode }, 'runEval_start');

  // Route to appropriate runner based on eval mode
  if (eval_.evalMode === 'chat') {
    return runChatEval(evalId);
  }

  // Default to vector search mode
  try {
    // Perform vector search with top N results
    const results = await searchSimilarDocuments(eval_.inputQuery, topN);

    // Extract document IDs
    const retrievedDocIds = results.map((r) => r.outlineDocId);

    // Check if expected doc is in the results
    const retrievedPosition = retrievedDocIds.indexOf(eval_.expectedOutlineDocId);
    const passed = retrievedPosition !== -1;

    logger.debug(
      {
        eval_id: evalId,
        expected: eval_.expectedOutlineDocId,
        retrieved: retrievedDocIds,
        position: retrievedPosition,
        passed,
      },
      'runEval_complete'
    );

    return {
      evalId: eval_.id,
      inputQuery: eval_.inputQuery,
      expectedDocId: eval_.expectedOutlineDocId,
      retrievedDocIds,
      retrievedPosition: passed ? retrievedPosition : -1,
      topN,
      passed,
    };
  } catch (error) {
    logger.error(
      {
        eval_id: evalId,
        error: error instanceof Error ? error.message : String(error),
      },
      'runEval_failed'
    );
    throw error;
  }
}

/**
 * Core evaluation execution logic
 * Shared by runAllEvals, runAllEvalsByMode, and runSelectedEvals
 * Handles: running evals with mode-aware runner selection, error handling, and summary calculation
 */
async function executeEvalsCore(params: ExecuteEvalsCoreParams): Promise<ExecuteEvalsCoreResult> {
  const { evals, topN = 3, loggerPrefix } = params;

  logger.debug(
    { total_evals: evals.length, topN },
    `${loggerPrefix}_evaluating`
  );

  // Run each evaluation with appropriate runner based on mode
  const results: (EvalResult | ChatEvalResult)[] = [];
  for (const eval_ of evals) {
    try {
      let result: EvalResult | ChatEvalResult;
      if (eval_.evalMode === 'chat') {
        result = await runChatEval(eval_.id);
      } else {
        result = await runEval(eval_.id, topN);
      }
      results.push(result);
    } catch (error) {
      logger.warn(
        {
          eval_id: eval_.id,
          error: error instanceof Error ? error.message : String(error),
        },
        `${loggerPrefix}_eval_error`
      );
      // Continue with next eval even if one fails
    }
  }

  // Calculate summary statistics
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  const passRate = results.length > 0 ? (passed / results.length) * 100 : 0;

  return {
    results,
    summary: {
      total: results.length,
      passed,
      failed,
      passRate: Math.round(passRate * 10) / 10, // Round to 1 decimal
    },
  };
}

/**
 * Run all evaluations
 * Returns array of results and summary statistics
 */
export async function runAllEvals(topN: number = 3): Promise<{
  results: EvalResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    passRate: number;
  };
}> {
  logger.debug({ topN }, 'runAllEvals_start');

  try {
    // Get all evaluations
    const evals = await prisma.eval.findMany({
      orderBy: {
        createdAt: 'asc',
      },
    });

    if (evals.length === 0) {
      logger.info({}, 'runAllEvals_no_evals');
      return {
        results: [],
        summary: {
          total: 0,
          passed: 0,
          failed: 0,
          passRate: 0,
        },
      };
    }

    // Execute evals using shared core logic
    const result = await executeEvalsCore({
      evals: evals as PrismaEval[],
      topN,
      loggerPrefix: 'runAllEvals',
    });

    logger.info(
      {
        total: result.summary.total,
        passed: result.summary.passed,
        failed: result.summary.failed,
        passRate: result.summary.passRate.toFixed(1),
        topN,
      },
      'runAllEvals_complete'
    );

    return result;
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : String(error),
      },
      'runAllEvals_failed'
    );
    throw error;
  }
}

/**
 * Extract outline doc IDs from LLM response text
 * Looks for patterns like outlineDocId="xyz" or references to doc IDs
 */
function extractOutlineDocIdsFromResponse(response: string): string[] {
  const docIds: string[] = [];
  
  // Pattern 1: Look for outlineDocId="xxx" in the response
  const pattern1 = /outlineDocId=["']([^"']+)["']/g;
  let match;
  while ((match = pattern1.exec(response)) !== null) {
    if (!docIds.includes(match[1])) {
      docIds.push(match[1]);
    }
  }
  
  // Pattern 2: Look for docId="xxx" or similar patterns
  const pattern2 = /docId\s*[:=]\s*["']?([a-zA-Z0-9_-]+)["']?/gi;
  while ((match = pattern2.exec(response)) !== null) {
    if (!docIds.includes(match[1])) {
      docIds.push(match[1]);
    }
  }
  
  return docIds;
}

/**
 * Run a single chat evaluation
 * Tests if the LLM response actually references the expected document
 */
export async function runChatEval(evalId: number): Promise<ChatEvalResult> {
  const eval_ = await prisma.eval.findUnique({
    where: { id: evalId },
  });

  if (!eval_) {
    throw new Error(`Eval not found: ${evalId}`);
  }

  logger.debug({ eval_id: evalId, query: eval_.inputQuery }, 'runChatEval_start');

  try {
    // Run the chat action with a single user message
    const chatOutput = await chat({
      chatHistory: [
        {
          id: 'user-msg-1',
          type: 'user',
          content: eval_.inputQuery,
          timestamp: new Date().toISOString(),
        },
      ],
      conversationId: `eval-${evalId}`,
    });

    // Extract components from chat output
    const queryGenerated = chatOutput.newMessages.find(m => m.type === 'systemquery')?.content || '';
    const assistantMsg = chatOutput.newMessages.find(m => m.type === 'assistant')?.content;
    const assistantResponse = (typeof assistantMsg === 'string' ? assistantMsg : JSON.stringify(assistantMsg)) || '';

    // Extract doc IDs referenced in the response
    const llmReferencedDocIds = extractOutlineDocIdsFromResponse(assistantResponse);

    // Check if expected doc ID is in the response
    const docIdFoundInResponse = llmReferencedDocIds.includes(eval_.expectedOutlineDocId);

    logger.debug(
      {
        eval_id: evalId,
        expected: eval_.expectedOutlineDocId,
        referenced: llmReferencedDocIds,
        found: docIdFoundInResponse,
      },
      'runChatEval_complete'
    );

    return {
      evalId: eval_.id,
      inputQuery: eval_.inputQuery,
      expectedDocId: eval_.expectedOutlineDocId,
      retrievedDocIds: llmReferencedDocIds,
      retrievedPosition: docIdFoundInResponse ? 0 : -1, // 0 means found, -1 means not found
      topN: 1,
      passed: docIdFoundInResponse,
      mode: 'chat',
      llmReferencedDocIds,
      queryGenerated: (typeof queryGenerated === 'string' ? queryGenerated : JSON.stringify(queryGenerated)) || '',
      responseGenerated: assistantResponse,
      docIdFoundInResponse,
    };
  } catch (error) {
    logger.error(
      {
        eval_id: evalId,
        error: error instanceof Error ? error.message : String(error),
      },
      'runChatEval_failed'
    );
    throw error;
  }
}

/**
 * Run all evaluations matching a specific mode
 * Returns array of results and summary statistics
 */
export async function runAllEvalsByMode(
  mode: 'vector-search' | 'chat' = 'vector-search',
  topN: number = 3
): Promise<{
  results: (EvalResult | ChatEvalResult)[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    passRate: number;
  };
}> {
  logger.debug({ mode }, 'runAllEvalsByMode_start');

  try {
    // Get all evaluations of the specified mode
    const evals = await prisma.eval.findMany({
      where: { evalMode: mode },
      orderBy: {
        createdAt: 'asc',
      },
    });

    if (evals.length === 0) {
      logger.info({ mode }, 'runAllEvalsByMode_no_evals');
      return {
        results: [],
        summary: {
          total: 0,
          passed: 0,
          failed: 0,
          passRate: 0,
        },
      };
    }

    // Execute evals using shared core logic
    const result = await executeEvalsCore({
      evals: evals as PrismaEval[],
      topN,
      loggerPrefix: 'runAllEvalsByMode',
    });

    logger.info(
      {
        total: result.summary.total,
        passed: result.summary.passed,
        failed: result.summary.failed,
        passRate: result.summary.passRate.toFixed(1),
        mode,
      },
      'runAllEvalsByMode_complete'
    );

    return result;
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : String(error),
        mode,
      },
      'runAllEvalsByMode_failed'
    );
    throw error;
  }
}

/**
 * Run a selection of evaluations by their IDs
 * Returns array of results and summary statistics
 */
export async function runSelectedEvals(
  evalIds: number[],
  topN: number = 3
): Promise<{
  results: (EvalResult | ChatEvalResult)[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    passRate: number;
  };
}> {
  logger.debug({ eval_ids: evalIds, topN }, 'runSelectedEvals_start');

  try {
    if (evalIds.length === 0) {
      logger.info({}, 'runSelectedEvals_no_evals');
      return {
        results: [],
        summary: {
          total: 0,
          passed: 0,
          failed: 0,
          passRate: 0,
        },
      };
    }

    // Get selected evaluations
    const evals = await prisma.eval.findMany({
      where: { id: { in: evalIds } },
      orderBy: {
        createdAt: 'asc',
      },
    });

    if (evals.length === 0) {
      logger.info({ eval_ids: evalIds }, 'runSelectedEvals_no_matching_evals');
      return {
        results: [],
        summary: {
          total: 0,
          passed: 0,
          failed: 0,
          passRate: 0,
        },
      };
    }

    // Execute evals using shared core logic
    const result = await executeEvalsCore({
      evals: evals as PrismaEval[],
      topN,
      loggerPrefix: 'runSelectedEvals',
    });

    logger.info(
      {
        total: result.summary.total,
        passed: result.summary.passed,
        failed: result.summary.failed,
        passRate: result.summary.passRate.toFixed(1),
        topN,
      },
      'runSelectedEvals_complete'
    );

    return result;
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : String(error),
        eval_ids: evalIds,
      },
      'runSelectedEvals_failed'
    );
    throw error;
  }
}
