/**
 * Core database-related actions
 * Pure business logic for database document operations
 */

import { prisma } from '@/lib/backend/database';
import config from '@/lib/backend/config';
import { DbDocument, DocumentWithChunkStatus, DocumentChunkInfo, SyncDebugState } from '../types';

/**
 * List all documents from the database
 * Includes metadata like token count, update time, deletion status
 */
export async function listDatabaseDocuments(): Promise<DbDocument[]> {
  const documents = await prisma.document.findMany({
    select: {
      id: true,
      outlineDocId: true,
      docName: true,
      deleted: true,
      active: true,
      docUpdatedAt: true,
      tokenCount: true,
      content: true,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    orderBy: {
      docUpdatedAt: 'desc',
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return documents.map((doc: any) => ({
    id: doc.id.toString(),
    outlineDocId: doc.outlineDocId,
    docName: doc.docName,
    deleted: doc.deleted,
    active: doc.active,
    docUpdatedAt: doc.docUpdatedAt?.toISOString(),
    tokenCount: doc.tokenCount || 0,
    contentLength: doc.content?.length || 0,
  }));
}

/**
 * Get a specific document from the database by ID (integer primary key)
 * Returns document content
 */
export async function getDatabaseDocumentById(id: string): Promise<{ docName: string; content: string } | null> {
  const idAsInt = parseInt(id, 10);
  
  if (isNaN(idAsInt)) {
    return null;
  }

  const document = await prisma.document.findUnique({
    where: {
      id: idAsInt,
    },
    select: {
      docName: true,
      content: true,
    },
  });

  return document;
}

/**
 * Get enriched document list with chunk status and details
 * Includes chunk count, embedding coverage, and chunk details
 * Used by DocumentStatusPanel
 */
export async function getDocumentsWithChunkStatus(): Promise<DocumentWithChunkStatus[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const documents = await (prisma as any).document.findMany({
    include: {
      chunks: {
        select: {
          id: true,
          chunkIndex: true,
          content: true,
          tokenCount: true,
          charLength: true,
          embeddedAt: true,
          embeddingSkipped: true,
          createdAt: true,
        },
        orderBy: {
          chunkIndex: 'asc',
        },
      },
    },
    orderBy: {
      docUpdatedAt: 'desc',
    },
  }) as Array<{
    id: number;
    outlineDocId: string;
    docName: string;
    content: string;
    contentLength?: number;
    tokenCount?: number;
    active: boolean;
    deleted: boolean;
    needsChunking: boolean;
    chunks: Array<{
      id: number;
      chunkIndex: number;
      content: string;
      tokenCount?: number;
      charLength?: number;
      embeddedAt: Date | null;
      embeddingSkipped: boolean;
      createdAt: Date;
    }>;
  }>;

  return documents.map((doc) => {
    const chunkCount = doc.chunks.length;
    // A chunk is embedded if it has an embeddedAt timestamp (not just "not skipped")
    const embeddedChunkCount = doc.chunks.filter((c) => c.embeddedAt !== null).length;
    const embeddingCoverage = chunkCount > 0 ? Math.round((embeddedChunkCount / chunkCount) * 100) : 0;

    return {
      id: doc.id.toString(),
      outlineDocId: doc.outlineDocId,
      docName: doc.docName,
      content: doc.content,
      contentLength: doc.content?.length || 0,
      tokenCount: doc.tokenCount || 0,
      active: doc.active,
      deleted: doc.deleted,
      needsChunking: doc.needsChunking,
      chunkCount,
      embeddedChunkCount,
      embeddingCoverage,
      chunks: doc.chunks.map((c) => ({
        id: c.id,
        chunkIndex: c.chunkIndex,
        content: c.content,
        tokenCount: c.tokenCount || 0,
        charLength: c.charLength || 0,
        // A chunk is embedded if it has an embeddedAt timestamp
        embedded: c.embeddedAt !== null,
        embeddedAt: c.embeddedAt?.toISOString(),
        createdAt: c.createdAt.toISOString(),
      })),
    };
  });
}

/**
 * Get chunk status details for ChunkStatusPanel
 * Returns all chunks with their parent document info
 */
export async function getChunkStatus(): Promise<Array<DocumentChunkInfo & { docName: string; documentId: number }>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chunks = await (prisma as any).documentChunk.findMany({
    include: {
      document: {
        select: {
          docName: true,
        },
      },
    },
    orderBy: [
      { documentId: 'asc' },
      { chunkIndex: 'asc' },
    ],
  }) as Array<{
    id: string;
    documentId: number;
    chunkIndex: number;
    content: string;
    tokenCount?: number;
    charLength?: number;
    embeddedAt: Date | null;
    embeddingSkipped: boolean;
    createdAt: Date;
    document: {
      docName: string;
    };
  }>;

  return chunks.map((chunk) => ({
    id: parseInt(chunk.id, 10),
    documentId: chunk.documentId,
    chunkIndex: chunk.chunkIndex,
    content: chunk.content,
    tokenCount: chunk.tokenCount || 0,
    charLength: chunk.charLength || 0,
    embedded: !chunk.embeddingSkipped,
    embeddedAt: chunk.embeddedAt?.toISOString(),
    createdAt: chunk.createdAt.toISOString(),
    docName: chunk.document.docName,
  }));
}

/**
 * Get unified sync debug state
 * Combines document and chunk statistics for admin panel visibility
 */
export async function getSyncDebugState(): Promise<SyncDebugState> {
  // Get documents with chunk info
  const documentsWithChunks = await getDocumentsWithChunkStatus();

  // Get all chunks for statistics
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allChunks = await (prisma as any).documentChunk.findMany({
    select: {
      id: true,
      tokenCount: true,
      charLength: true,
      embeddedAt: true,
      embeddingSkipped: true,
    },
  }) as Array<{
    id: string;
    tokenCount?: number;
    charLength?: number;
    embeddedAt: Date | null;
    embeddingSkipped: boolean;
  }>;

  // Calculate statistics
  const totalChunks = allChunks.length;
  // A chunk is embedded if it has an embeddedAt timestamp
  const embeddedChunks = allChunks.filter((c) => c.embeddedAt !== null).length;
  const skippedChunks = allChunks.filter((c) => c.embeddingSkipped).length;

  const avgTokensPerChunk = totalChunks > 0 
    ? Math.round(allChunks.reduce((sum: number, c) => sum + (c.tokenCount || 0), 0) / totalChunks)
    : 0;

  const avgCharsPerChunk = totalChunks > 0
    ? Math.round(allChunks.reduce((sum: number, c) => sum + (c.charLength || 0), 0) / totalChunks)
    : 0;

  const embeddingCoverage = totalChunks > 0 ? Math.round((embeddedChunks / totalChunks) * 100) : 0;

  // Document statistics
  const totalDocs = documentsWithChunks.length;
  const activeDocs = documentsWithChunks.filter((d) => d.active && !d.deleted).length;
  const deletedDocs = documentsWithChunks.filter((d) => d.deleted).length;
  const docsNeedingChunking = documentsWithChunks.filter((d) => d.needsChunking).length;
  const docsWithChunks = documentsWithChunks.filter((d) => d.chunkCount > 0).length;
  const docsFullEmbedded = documentsWithChunks.filter((d) => d.embeddingCoverage === 100).length;
  const docsPartialEmbedded = documentsWithChunks.filter((d) => d.embeddingCoverage > 0 && d.embeddingCoverage < 100).length;

  return {
    documents: {
      total: totalDocs,
      active: activeDocs,
      deleted: deletedDocs,
      needsChunking: docsNeedingChunking,
      withChunks: docsWithChunks,
      fullEmbedded: docsFullEmbedded,
      partialEmbedded: docsPartialEmbedded,
      list: documentsWithChunks,
    },
    chunks: {
      total: totalChunks,
      embedded: embeddedChunks,
      skipped: skippedChunks,
      avgTokensPerChunk,
      avgCharsPerChunk,
      embeddingCoverage,
    },
    pipeline: {
      documentsNeedingChunking: docsNeedingChunking,
      chunksNeedingEmbedding: skippedChunks,
      failedChunks: 0, // TODO: track failed chunks if needed
    },
    config: {
      strategy: (process.env.CHUNKING_STRATEGY as 'asis' | 'llm') || 'asis',
      asisChunkSize: config.chunking.asisChunkSize,
      asisOverlapSize: config.chunking.asisOverlapSize,
      llmMinChunkSize: config.chunking.llmMinChunkSize,
      llmMaxChunkSize: config.chunking.llmMaxChunkSize,
    },
  };
}
