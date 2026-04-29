import { GoogleGenAI } from '@google/genai';
import config from './config';
import { getLogger } from './logger';

const logger = getLogger('outline.embeddings');
const ai = new GoogleGenAI({ apiKey: config.google.apiKey });

// Byte-aware chunking helper
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function splitByBytes(text: string, maxBytes: number): string[] {
  const enc = new TextEncoder();
  const chunks: string[] = [];
  let start = 0;
  
  while (start < text.length) {
    let end = Math.min(text.length, start + Math.ceil(maxBytes / 2));
    // Expand end until byte length would exceed maxBytes
    let slice = text.slice(start, end);
    let bytes = enc.encode(slice).length;
    
    // If already too big reduce end
    while (bytes > maxBytes && end > start) {
      end = Math.floor((start + end) / 2);
      slice = text.slice(start, end);
      bytes = enc.encode(slice).length;
    }
    
    // Grow a bit forward if we can (coarse grow)
    while (end < text.length) {
      const nextEnd = Math.min(text.length, end + 1024);
      const nextSlice = text.slice(start, nextEnd);
      const nextBytes = enc.encode(nextSlice).length;
      if (nextBytes > maxBytes) break;
      end = nextEnd;
      slice = nextSlice;
      bytes = nextBytes;
    }
    
    if (slice.length === 0) break;
    chunks.push(slice);
    start = end;
  }
  
  return chunks;
}

/**
 * Build text for embedding from document name and content
 * Currently: "{docName}\n\n{content}"
 * Future: "{grandparentName} > {parentName} > {docName}\n\n{content}"
 * @param docName - Name of the document
 * @param content - Content of the document
 * @returns Combined text for embedding
 */
export function buildEmbeddingText(docName: string, content: string): string {
  // TODO: In the future, enhance this to include parent/grandparent hierarchy
  const textParts = [docName];
  if (content && content.trim().length > 0) {
    textParts.push(content);
  }
  return textParts.join('\n\n');
}

/**
 * Generate embeddings using Google Gemini Embedding Model
 * - Throws error for documents larger than 20KB (admin must fix)
 * @param text - Text to embed
 * @returns Vector embedding (1536 dimensions for embedding-001)
 * @throws Error if document exceeds 20KB limit
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  if (!text || text.trim().length === 0) {
    throw new Error('Text cannot be empty');
  }

  // Safe payload limit (bytes). Keep well below 36k to account for request overhead.
  const MAX_BYTES = 20000;
  const enc = new TextEncoder();
  const totalBytes = enc.encode(text).length;

  if (totalBytes > MAX_BYTES) {
    throw new Error(`Document exceeds maximum size of ${MAX_BYTES} bytes (current: ${totalBytes} bytes). Please reduce document size or split into smaller documents.`);
  }

  const MAX_RETRIES = 3;
  let retries = 0;
  let lastErr: Error | unknown;

  while (retries < MAX_RETRIES) {
    try {
      const response = await ai.models.embedContent({
        model: 'gemini-embedding-001',
        contents: text,
        config: {
          outputDimensionality: config.embeddings.dimensions || 768
        }
      });

      // Extract embedding from response
      const embedding = response.embeddings?.[0]?.values;

      if (!embedding || !Array.isArray(embedding) || embedding.length === 0) {
        throw new Error('No embedding data in response');
      }

      // Truncate to 768 dimensions if larger, or warn if smaller
      const EXPECTED_DIMS = 768;
      let finalEmbedding = embedding;

      if (embedding.length > EXPECTED_DIMS) {
        logger.warn({ dimensions: embedding.length, truncated_to: EXPECTED_DIMS }, 'embedding_dimension_mismatch');
        finalEmbedding = embedding.slice(0, EXPECTED_DIMS);
      } else if (embedding.length < EXPECTED_DIMS) {
        logger.warn({ expected: EXPECTED_DIMS, received: embedding.length }, 'embedding_dimension_mismatch');
      }

      return finalEmbedding;
    } catch (error: unknown) {
      lastErr = error;
      const err = error as { status?: number; message?: string };
      if (
        err.status === 503 ||
        err.status === 429 ||
        (err.message && err.message.includes('ECONNRESET'))
      ) {
        retries++;
        const delay = Math.pow(2, retries) * 1000;
        logger.warn(
          { attempt: retries, max_retries: MAX_RETRIES, error: err.message, retry_delay_ms: delay },
          'embedding_generation_retry'
        );
        await new Promise((r) => setTimeout(r, delay));
      } else {
        logger.error({ error: err.message }, 'embedding_generation_error_non_retriable');
        throw error;
      }
    }
  }

  throw lastErr || new Error('Failed to generate embedding after retries');
}

/**
 * Generate embeddings in batch using Google Gemini Embedding Model
 * - Makes single API call for multiple texts
 * - More efficient than individual calls
 * - Each text must be under 20KB
 * @param texts - Array of texts to embed
 * @returns Array of vector embeddings (one per input text)
 * @throws Error if any text exceeds 20KB limit
 */
export async function generateEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  if (!texts || texts.length === 0) {
    throw new Error('Texts array cannot be empty');
  }

  // Validate each text
  const MAX_BYTES = 20000;
  const enc = new TextEncoder();
  
  for (let i = 0; i < texts.length; i++) {
    if (!texts[i] || texts[i].trim().length === 0) {
      throw new Error(`Text at index ${i} cannot be empty`);
    }
    
    const totalBytes = enc.encode(texts[i]).length;
    if (totalBytes > MAX_BYTES) {
      throw new Error(`Text at index ${i} exceeds maximum size of ${MAX_BYTES} bytes (current: ${totalBytes} bytes)`);
    }
  }

  const MAX_RETRIES = 3;
  let retries = 0;
  let lastErr: Error | unknown;

  while (retries < MAX_RETRIES) {
    try {
      const response = await ai.models.embedContent({
        model: 'gemini-embedding-001',
        contents: texts,
        config: {
          outputDimensionality: config.embeddings.dimensions || 768
        }
      });

      // Extract embeddings from response
      const embeddings = response.embeddings;

      if (!embeddings || !Array.isArray(embeddings) || embeddings.length === 0) {
        throw new Error('No embedding data in response');
      }

      if (embeddings.length !== texts.length) {
        throw new Error(`Response embeddings count (${embeddings.length}) does not match input texts count (${texts.length})`);
      }

      // Process each embedding
      const EXPECTED_DIMS = 768;
      const finalEmbeddings: number[][] = [];

      for (let i = 0; i < embeddings.length; i++) {
        const embedding = embeddings[i]?.values;

        if (!embedding || !Array.isArray(embedding) || embedding.length === 0) {
          throw new Error(`No embedding data for index ${i}`);
        }

        let finalEmbedding = embedding;

        if (embedding.length > EXPECTED_DIMS) {
          logger.warn(
            { index: i, dimensions: embedding.length, truncated_to: EXPECTED_DIMS },
            'embedding_dimension_mismatch'
          );
          finalEmbedding = embedding.slice(0, EXPECTED_DIMS);
        } else if (embedding.length < EXPECTED_DIMS) {
          logger.warn(
            { index: i, expected: EXPECTED_DIMS, received: embedding.length },
            'embedding_dimension_mismatch'
          );
        }

        finalEmbeddings.push(finalEmbedding);
      }

      return finalEmbeddings;
    } catch (error: unknown) {
      lastErr = error;
      const err = error as { status?: number; message?: string };
      if (
        err.status === 503 ||
        err.status === 429 ||
        (err.message && err.message.includes('ECONNRESET'))
      ) {
        retries++;
        const delay = Math.pow(2, retries) * 1000;
        logger.warn(
          { attempt: retries, max_retries: MAX_RETRIES, error: err.message, retry_delay_ms: delay },
          'embedding_batch_generation_retry'
        );
        await new Promise((r) => setTimeout(r, delay));
      } else {
        logger.error({ error: err.message }, 'embedding_batch_generation_error_non_retriable');
        throw error;
      }
    }
  }

  throw lastErr || new Error('Failed to generate embeddings batch after retries');
}

/**
 * Generate query embedding for similarity search
 * @param query - Query text
 * @returns Query vector embedding
 */
export async function generateQueryEmbedding(query: string): Promise<number[]> {
  return await generateEmbedding(query);
}

/**
 * Count tokens in text using Google Gemini API
 * @param text - Text to count tokens for
 * @returns Token count for the text
 */
export async function countTokens(text: string): Promise<number> {
  try {
    if (!text || text.trim().length === 0) {
      return 0;
    }

    const response = await ai.models.countTokens({
      model: config.llm.modelName,
      contents: text,
    });

    const tokenCount = response.totalTokens;
    if (tokenCount === undefined) {
      throw new Error('No token count in response');
    }

    return tokenCount;
  } catch (error) {
    logger.error({ error: error instanceof Error ? error.message : String(error) }, 'error_counting_tokens');
    throw error;
  }
}