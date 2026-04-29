/**
 * Core LLM abstraction layer with OpenAI-compatible API support
 * Handles query generation, response generation, and retry logic
 * Also includes legacy Google AI code (kept but not used)
 */

import axios from 'axios';
import { GoogleGenAI } from '@google/genai';
import config from './config';
import { getLogger } from './logger';

const logger = getLogger('backend.llm');

// Legacy Google AI client (kept for reference, not used)
const googleAi = new GoogleGenAI({ apiKey: config.google.apiKey });

interface GenerateResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
}

interface OpenAiMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Retry wrapper with exponential backoff
 * Retries up to maxAttempts times with exponential delay
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
  operationName = 'LLM call'
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt === maxAttempts) {
        logger.error(
          { attempt, error: lastError.message, operationName },
          'llm_max_retries_exceeded'
        );
        throw lastError;
      }

      const delayMs = Math.pow(2, attempt - 1) * 1000;
      logger.warn(
        {
          attempt,
          maxAttempts,
          delayMs,
          error: lastError.message,
          operationName
        },
        'llm_retry'
      );

      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  throw lastError || new Error(`${operationName} failed after ${maxAttempts} attempts`);
}

/**
 * Call OpenAI-compatible chat completions API
 */
async function callOpenAiCompatibleApi(
  messages: OpenAiMessage[],
  temperature: number = 0.7,
  maxTokens: number = 1024
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const payload = {
    model: config.llm.modelName,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: false
  };

  logger.debug(
    { endpoint: config.llm.endpoint, model: config.llm.modelName },
    'calling_llm_api'
  );

  const response = await axios.post(config.llm.endpoint, payload, {
    headers: {
      'Authorization': `Bearer ${config.llm.apiKey}`,
      'Content-Type': 'application/json'
    },
    timeout: 60000
  });

  if (response.status !== 200) {
    throw new Error(`LLM API returned status ${response.status}: ${response.statusText}`);
  }

  const choice = response.data.choices?.[0];
  if (!choice || !choice.message) {
    throw new Error('Invalid response structure from LLM API');
  }

  const text = choice.message.content?.trim();
  if (!text) {
    throw new Error('Empty response from LLM API');
  }

  return {
    text,
    inputTokens: response.data.usage?.prompt_tokens || 0,
    outputTokens: response.data.usage?.completion_tokens || 0
  };
}

/**
 * Generate search query from user message and conversation context
 */
export async function generateQuery(
  userMessage: string,
  conversationContext: string,
  systemPrompt: string
): Promise<GenerateResult> {
  const startTime = Date.now();

  return withRetry(async () => {
    const contextPart = conversationContext ? `Conversation context:\n${conversationContext}\n\n` : '';
    const fullPrompt = `${contextPart}User: ${userMessage}`;

    const messages: OpenAiMessage[] = [
      {
        role: 'user',
        content: fullPrompt
      }
    ];

    // Add system prompt as first user message if present (OpenAI-compatible format)
    if (systemPrompt) {
      messages.unshift({
        role: 'user',
        content: systemPrompt
      });
    }

    const result = await callOpenAiCompatibleApi(messages, 0.3, 100);

    return {
      text: result.text,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      durationMs: Date.now() - startTime
    };
  }, 3, 'query-generation');
}

/**
 * Generate assistant response based on chat history and retrieved documents
 */
export async function generateResponse(
  chatHistory: Array<{ role: 'user' | 'assistant'; content: string }>,
  retrievedDocuments: Array<{ docId: string; content: string; docName: string }>,
  systemPrompt: string
): Promise<GenerateResult> {
  const startTime = Date.now();

  return withRetry(async () => {
    // Build messages for OpenAI-compatible API
    const messages: OpenAiMessage[] = [];

    // Add system prompt as first message if available
    if (systemPrompt) {
      messages.push({
        role: 'user',
        content: systemPrompt
      });
    }

    // Add chat history
    messages.push(...chatHistory);

    // Append document context as final user message
    messages.push({
      role: 'user',
      content: `Retrieved documents from memory.\nPlease provide your response with references.`
    });

    const result = await callOpenAiCompatibleApi(messages, 0.7, 1024);

    return {
      text: result.text,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      durationMs: Date.now() - startTime
    };
  }, 3, 'response-generation');
}

// ============================================================================
// LEGACY GOOGLE AI CODE (Kept for reference, not currently used)
// ============================================================================

/**
 * Legacy Google AI query generation (unused - kept for reference)
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function generateQueryViaGoogle(
  userMessage: string,
  conversationContext: string,
  systemPrompt: string
): Promise<GenerateResult> {
  const startTime = Date.now();
  const systemPart = systemPrompt ? `${systemPrompt}\n\n` : '';
  const contextPart = conversationContext ? `Conversation context:\n${conversationContext}\n\n` : '';
  const fullPrompt = `${systemPart}${contextPart}User: ${userMessage}`;

  const response = await googleAi.models.generateContent({
    model: config.llm.modelName,
    contents: [{ role: 'user', parts: [{ text: fullPrompt }] }]
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error('Empty response from Google AI');
  }

  return {
    text,
    inputTokens: response.usageMetadata?.promptTokenCount || 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount || 0,
    durationMs: Date.now() - startTime
  };
}

/**
 * Legacy Google AI response generation (unused - kept for reference)
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function generateResponseViaGoogle(
  chatHistory: Array<{ role: 'user' | 'assistant'; content: string }>,
  retrievedDocuments: Array<{ docId: string; content: string; docName: string }>,
  systemPrompt: string
): Promise<GenerateResult> {
  const startTime = Date.now();

  const history = chatHistory.map(msg => ({
    role: msg.role,
    parts: [{ text: msg.content }]
  }));

  const docContext = retrievedDocuments
    .map((doc, i) => {
      const snippet = doc.content.substring(0, 1000);
      return `Document ${i + 1} (ID: ${doc.docId}, Name: ${doc.docName}):\n${snippet}`;
    })
    .join('\n\n---\n\n');

  const systemPart = systemPrompt ? `${systemPrompt}\n\n` : '';
  
  history.push({
    role: 'user',
    parts: [{ text: `${systemPart}Retrieved documents:\n\n${docContext}\n\nPlease provide your response.` }]
  });

  const response = await googleAi.models.generateContent({
    model: config.llm.modelName,
    contents: history
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error('Empty response from Google AI');
  }

  return {
    text,
    inputTokens: response.usageMetadata?.promptTokenCount || 0,
    outputTokens: response.usageMetadata?.candidatesTokenCount || 0,
    durationMs: Date.now() - startTime
  };
}

/**
 * Call LLM for chunking with high token limits
 * Used for semantic document chunking
 */
export async function chunkWithLlm(
  content: string,
  systemPrompt: string
): Promise<GenerateResult> {
  const startTime = Date.now();

  return withRetry(async () => {
    const messages: OpenAiMessage[] = [
      {
        role: 'user',
        content: `${systemPrompt}\n\n---DOCUMENT START---\n${content}\n---DOCUMENT END---`
      }
    ];

    // Use higher token limit for chunking (8000 tokens to handle large documents)
    const result = await callOpenAiCompatibleApi(messages, 0.3, 8000);

    return {
      text: result.text,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      durationMs: Date.now() - startTime
    };
  }, 3, 'chunking');
}

