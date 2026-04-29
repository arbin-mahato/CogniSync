/**
 * Core chunking action - implements multiple strategies for document chunking
 * Supports: asis (character-based), markdown (structure-aware), and llm (semantic LLM-based)
 */

import { getDatabaseDocumentById } from './database';
import { chunkWithLlm } from '../../backend/llm';
import { getSystemChunkingPrompt } from '../../backend/promptEngine';
import { getLogger } from '../../backend/logger';
import config from '../../backend/config';
import {
  DocumentChunk,
  ChunkingResult,
  ChunkingOptions
} from '../types';
import { MarkdownTextSplitter } from '@langchain/textsplitters';
import { writeFileSync, mkdirSync } from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { join } from 'path';

const logger = getLogger('actions.chunking');

/**
 * Character-based chunking strategy (asis)
 * Breaks content into fixed-size chunks with overlap
 * Attempts to break at nearest newline for better semantic boundaries
 */
function chunkAsisStrategy(
  content: string,
  chunkSize: number,
  overlapSize: number
): DocumentChunk[] {
  // Return empty if content is empty
  if (!content || content.length === 0) {
    return [];
  }

  const chunks: DocumentChunk[] = [];
  let index = 0;

  // Step size per iteration (advance by chunk size minus overlap)
  const stepSize = chunkSize - overlapSize;

  for (let i = 0; i < content.length; i += stepSize) {
    // Calculate chunk bounds
    const chunkStart = i;
    let chunkEnd = Math.min(i + chunkSize, content.length);

    // Try to break at nearest newline if not at end of content
    if (chunkEnd < content.length) {
      // Search for nearest newline within ±25% of ideal break point
      const searchStart = Math.max(chunkStart, chunkEnd - chunkSize / 4);
      const searchEnd = Math.min(content.length, chunkEnd + chunkSize / 4);
      
      let nearestNewline = -1;
      let nearestDistance = Infinity;

      for (let j = searchStart; j < searchEnd; j++) {
        if (content[j] === '\n') {
          const distance = Math.abs(j - chunkEnd);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestNewline = j;
          }
        }
      }

      // Use newline if found, otherwise use ideal position
      if (nearestNewline !== -1) {
        chunkEnd = nearestNewline + 1; // Include the newline
      }
    }

    const chunkContent = content.substring(chunkStart, chunkEnd);
    if (chunkContent.trim().length > 0) {
      chunks.push({
        index: index + 1,
        content: chunkContent,
        originalLength: chunkContent.length
      });
      index++;
    }
  }

  return chunks;
}

/**
 * Markdown-aware chunking strategy
 * Breaks content at semantic boundaries (headers, code blocks, lists)
 * Uses LangChain's MarkdownTextSplitter for intelligent markdown parsing
 */
async function chunkMarkdownStrategy(
  content: string,
  chunkSize: number,
  overlapSize: number
): Promise<DocumentChunk[]> {
  // Return empty if content is empty
  if (!content || content.length === 0) {
    return [];
  }

  try {
    // Create markdown splitter with specified parameters
    const splitter = new MarkdownTextSplitter({
      chunkSize,
      chunkOverlap: overlapSize,
    });

    // Split the markdown content
    // splitText returns a Promise<string[]>
    const textChunks = await splitter.splitText(content);

    if (textChunks.length === 0) {
      logger.warn('Markdown splitter returned no chunks, falling back to empty result');
      return [];
    }

    // Convert text chunks to DocumentChunk format
    const chunks: DocumentChunk[] = textChunks
      .filter((chunkContent: string) => chunkContent.trim().length > 0) // Filter out empty chunks
      .map((chunkContent: string, index: number) => ({
        index: index + 1,
        content: chunkContent,
        originalLength: chunkContent.length,
      }));

    logger.debug(
      { totalChunks: chunks.length, inputLength: content.length },
      'markdown_chunking_complete'
    );

    return chunks;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error(
      { error: errorMsg, contentLength: content.length },
      'markdown_chunking_failed_error'
    );
    throw error;
  }
}

/**
 * Parse <chunk> tags from LLM response
 * Handles both properly formatted and malformed chunk tags
 */
function parseChunkTags(response: string): string[] {
  const chunks: string[] = [];
  const regex = /<chunk>\s*([\s\S]*?)\s*<\/chunk>/g;
  let match;

  while ((match = regex.exec(response)) !== null) {
    const chunkContent = match[1].trim();
    if (chunkContent.length > 0) {
      chunks.push(chunkContent);
    }
  }

  // If no proper closing tags found, try to extract partial chunks
  if (chunks.length === 0 && response.includes('<chunk>')) {
    logger.warn(
      { responseLength: response.length, responsePreview: response.substring(0, 300) },
      'chunk_tags_not_properly_closed_attempting_fallback'
    );
    
    // Split by opening tags and try to salvage content
    const parts = response.split('<chunk>');
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i];
      const closeIndex = part.indexOf('</chunk>');
      const content = closeIndex !== -1 
        ? part.substring(0, closeIndex).trim()
        : part.trim();
      
      if (content.length > 0) {
        chunks.push(content);
      }
    }
  }

  // Log detailed chunk parsing information
  logger.debug(
    { 
      totalChunksFound: chunks.length, 
      responseLengthChars: response.length,
      chunkSizes: chunks.map(c => c.length)
    },
    'chunk_parsing_complete'
  );

  return chunks;
}

/**
 * Determine which chunking strategy to use based on content size
 * 
 * Strategy selection logic:
 * - If content size < llmMinChunkSize: Use "asis" (simple character-based chunking)
 * - If content size >= llmMinChunkSize: Use requested strategy (llm or markdown)
 * 
 * The llmMinChunkSize is NOT a minimum chunk output size, but rather a threshold
 * to determine whether content is substantial enough to justify processing costs.
 */
function selectChunkingStrategy(
  contentLength: number,
  requestedStrategy: 'asis' | 'llm' | 'markdown',
  llmMinChunkSize: number
): 'asis' | 'llm' | 'markdown' {
  // If user explicitly requested 'asis', always use it
  if (requestedStrategy === 'asis') {
    return 'asis';
  }

  // If user requested 'llm' or 'markdown' but content is too small, fall back to 'asis'
  if ((requestedStrategy === 'llm' || requestedStrategy === 'markdown') && contentLength < llmMinChunkSize) {
    logger.info(
      { contentLength, threshold: llmMinChunkSize, requestedStrategy },
      'content_below_threshold_using_asis_strategy'
    );
    return 'asis';
  }

  // Otherwise use requested strategy
  return requestedStrategy;
}

/**
 * Save LLM output to a temporary file for debugging (dev mode only)
 * Creates tmp directory if it doesn't exist and saves output with UUID filename
 * Only writes files if NODE_ENV is 'development'
 */
function saveLlmOutputToTempFile(
  llmOutput: string,
  docId: string,
  contentLength: number,
  error: string
): string {
  // Only save tmp files in development mode
  if (process.env.NODE_ENV !== 'development') {
    return '';
  }

  try {
    const tmpDir = join(process.cwd(), 'tmp');
    mkdirSync(tmpDir, { recursive: true });

    const uuid = uuidv4();
    const filename = `${uuid}.log`;
    const filepath = join(tmpDir, filename);

    // Create structured debug output
    const debugOutput = `[LLM Chunking Failure Debug Log]
Timestamp: ${new Date().toISOString()}
UUID: ${uuid}
Document ID: ${docId}
Content Length: ${contentLength}
Error: ${error}

=== LLM OUTPUT START ===
${llmOutput}
=== LLM OUTPUT END ===
`;

    writeFileSync(filepath, debugOutput, 'utf-8');
    return filepath;
  } catch (writeError) {
    logger.warn(
      { error: writeError instanceof Error ? writeError.message : String(writeError) },
      'Failed to write LLM output to temporary file'
    );
    return '';
  }
}


/**
 * LLM-based chunking strategy
 * Uses LLM to semantically chunk content
 * All chunks returned by LLM are accepted regardless of size
 */
async function chunkWithLlmStrategy(
  content: string,
  systemPrompt: string,
  options: ChunkingOptions,
  docId?: string
): Promise<DocumentChunk[]> {
  logger.info(
    { contentLength: content.length },
    'chunking_with_llm_start'
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let llmResult: any = null;
  
  try {
    // Call LLM with chunking prompt and content
    llmResult = await chunkWithLlm(
      content,
      systemPrompt
    );

    const chunkTexts = parseChunkTags(llmResult.text);

    if (chunkTexts.length === 0) {
      throw new Error('LLM returned no valid <chunk> tags. Response: ' + llmResult.text.substring(0, 200));
    }

    // Accept all chunks from LLM (no minimum size filtering)
    // LLM-generated chunks are semantically valid regardless of size
    const chunks: DocumentChunk[] = [];

    for (let i = 0; i < chunkTexts.length; i++) {
      const chunkContent = chunkTexts[i];
      const chunkLength = chunkContent.length;

      chunks.push({
        index: i + 1,
        content: chunkContent,
        originalLength: chunkLength
      });
      
      logger.debug(
        { chunkIndex: i, size: chunkLength },
        'chunk_accepted'
      );
    }

    logger.info(
      { totalChunks: chunks.length, inputTokens: llmResult.inputTokens, outputTokens: llmResult.outputTokens },
      'chunking_with_llm_complete'
    );

    return chunks;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    
    // Try to save LLM output to temporary file for debugging
    let tempFilePath = '';
    if (llmResult && llmResult.text) {
      tempFilePath = saveLlmOutputToTempFile(
        llmResult.text,
        docId || 'unknown',
        content.length,
        errorMsg
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const logData: any = { error: errorMsg, contentLength: content.length };
    if (tempFilePath) {
      logData.llmOutputLog = tempFilePath;
    }

    logger.error(logData, 'chunking_with_llm_failed');
    throw error;
  }
}

/**
 * Main chunking action
 * Takes a document and returns chunks using specified strategy
 * 
 * Strategy selection:
 * - If requested strategy is 'asis': always use 'asis'
 * - If requested strategy is 'llm' or 'markdown' but content < llmMinChunkSize: fall back to 'asis'
 * - Otherwise: use requested strategy
 */
export async function chunkDocument(
  docId: string,
  strategy: 'asis' | 'llm' | 'markdown' = 'asis',
  options: ChunkingOptions = {}
): Promise<ChunkingResult> {
  logger.info(
    { docId, strategy, options },
    'chunk_document_start'
  );

  // Get document from database
  const document = await getDatabaseDocumentById(docId);

  if (!document) {
    throw new Error(`Document not found: ${docId}`);
  }

  if (!document.content || document.content.trim().length === 0) {
    throw new Error(`Document has no content: ${docId}`);
  }

  const originalContentLength = document.content.length;
  const llmMinChunkSize = config.chunking.llmMinChunkSize;
  
  // Determine which strategy to actually use based on content size
  const selectedStrategy = selectChunkingStrategy(originalContentLength, strategy, llmMinChunkSize);
  
  if (selectedStrategy !== strategy) {
    logger.info(
      { requestedStrategy: strategy, selectedStrategy, contentLength: originalContentLength, threshold: llmMinChunkSize },
      'strategy_adjusted_based_on_content_size'
    );
  }

  let chunks: DocumentChunk[] = [];

  try {
    if (selectedStrategy === 'asis') {
      const {
        chunkSize = config.chunking.asisChunkSize,
        overlapSize = config.chunking.asisOverlapSize
      } = options;

      logger.info(
        { docId, chunkSize, overlapSize },
        'chunking_asis_strategy'
      );

      chunks = chunkAsisStrategy(document.content, chunkSize, overlapSize);
    } else if (selectedStrategy === 'markdown') {
      const {
        chunkSize = config.chunking.asisChunkSize,
        overlapSize = config.chunking.asisOverlapSize
      } = options;

      logger.info(
        { docId, chunkSize, overlapSize },
        'chunking_markdown_strategy'
      );

      chunks = await chunkMarkdownStrategy(document.content, chunkSize, overlapSize);
    } else if (selectedStrategy === 'llm') {
      const systemPrompt = getSystemChunkingPrompt();

      if (!systemPrompt) {
        throw new Error('Failed to load chunking system prompt');
      }

      chunks = await chunkWithLlmStrategy(document.content, systemPrompt, options, docId);
    } else {
      throw new Error(`Unknown chunking strategy: ${selectedStrategy}`);
    }

    // Add docName to each chunk
    const chunksWithDocName = chunks.map(chunk => ({
      ...chunk,
      docName: document.docName
    }));

    // Calculate total chunked length
    const totalChunkedLength = chunksWithDocName.reduce(
      (sum, chunk) => sum + chunk.content.length,
      0
    );

    const result: ChunkingResult = {
      docId,
      docName: document.docName,
      strategy,
      chunks: chunksWithDocName,
      metadata: {
        totalChunks: chunksWithDocName.length,
        originalContentLength,
        totalChunkedLength
      }
    };

    logger.info(
      {
        docId,
        requestedStrategy: strategy,
        selectedStrategy,
        totalChunks: result.metadata.totalChunks,
        originalLength: originalContentLength,
        totalChunkedLength
      },
      'chunk_document_complete'
    );

    return result;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    logger.error(
      { docId, requestedStrategy: strategy, selectedStrategy, error: errorMsg },
      'chunk_document_failed'
    );
    throw error;
  }
}
