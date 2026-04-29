/**
 * Core sync operations
 * Pure business logic for syncing Outline to database
 */

import { fullSyncOutline } from '@/lib/backend/syncHelpers';
import { SyncSummary } from '../types';

/**
 * Sync all documents from Outline to the database
 * Optionally perform as dry-run or full reset
 */
export async function syncOutlineToDb(options: { dryRun?: boolean; full?: boolean } = {}): Promise<{
  success: boolean;
  summary: SyncSummary;
  error?: string;
}> {
  const startTime = Date.now();

  try {
    const result = await fullSyncOutline({ dryRun: options.dryRun, full: options.full });
    const duration = Date.now() - startTime;

    if (!result.success) {
      return {
        success: false,
        summary: {
          created: 0,
          updated: 0,
          deleted: 0,
          errors: 0,
          timestamp: new Date().toISOString(),
          duration,
          full: options.full,
        },
        error: result.error || 'Sync failed',
      };
    }

    const summaryData = result.summary as Record<string, unknown>;
    const summary: SyncSummary = {
      created: (summaryData?.created as number) || 0,
      updated: (summaryData?.updated as number) || 0,
      deleted: (summaryData?.deleted as number) || 0,
      errors: (summaryData?.errors as number) || 0,
      timestamp: new Date().toISOString(),
      duration,
      full: options.full,
    };

    return {
      success: true,
      summary,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    return {
      success: false,
      summary: {
        created: 0,
        updated: 0,
        deleted: 0,
        errors: 0,
        timestamp: new Date().toISOString(),
        duration,
        full: options.full,
      },
      error: error instanceof Error ? error.message : 'Unknown error during sync',
    };
  }
}
