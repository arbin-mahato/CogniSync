/**
 * Core backfill operations
 * Pure business logic for filling missing parent document IDs
 */

import { prisma } from '@/lib/backend/database';
import { getDocumentContent } from '@/lib/backend/outlineApi';
import { BackfillSummary } from '../types';

/**
 * Backfill missing parentDocumentId values
 * Fetches parent IDs from Outline API and updates the database
 */
export async function backfillParentIds(options: { dryRun?: boolean } = {}): Promise<BackfillSummary> {
  const startTime = Date.now();
  const dryRun = !!options.dryRun;

  // Fetch candidates from DB where parentDocumentId is null
  const candidates = await prisma.document.findMany({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    where: { parentDocumentId: null, deleted: false } as any,
    select: { id: true, outlineDocId: true, docName: true },
    orderBy: { id: 'asc' },
  });

  if (candidates.length === 0) {
    return {
      updated: 0,
      unchanged: 0,
      errors: 0,
      dryRun,
      duration: Date.now() - startTime,
    };
  }

  let updated = 0;
  let unchanged = 0;
  let errors = 0;

  const batchSize = 20;
  for (let i = 0; i < candidates.length; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);

    await Promise.all(
      batch.map(async (row) => {
        try {
          const docs = await getDocumentContent(row.outlineDocId);
          const doc = docs[0];
          const parentId = doc?.parentDocumentId ?? null;

          if (!parentId) {
            unchanged++;
            return;
          }

          if (dryRun) {
            updated++;
            return;
          }

          await prisma.document.update({
            where: { outlineDocId: row.outlineDocId },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            data: { parentDocumentId: parentId } as any,
          });
          updated++;
        } catch {
          errors++;
        }
      })
    );
  }

  return {
    updated,
    unchanged,
    errors,
    dryRun,
    duration: Date.now() - startTime,
  };
}
