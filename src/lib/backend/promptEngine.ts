/**
 * Prompt engine for loading and templating system prompts
 * Handles variable substitution and prompt file management
 */

import fs from 'fs';
import path from 'path';
import config from './config';
import { getLogger } from './logger';

const logger = getLogger('backend.promptEngine');

interface PromptVariables {
  companyName?: string;
  responseLanguage?: string;
  maxResponseWords?: number;
  [key: string]: string | number | undefined;
}

/**
 * Load prompt from file with error handling
 */
function loadPromptFile(filePath: string): string {
  try {
    const fullPath = path.resolve(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) {
      logger.warn({ filePath: fullPath }, 'prompt_file_not_found');
      return '';
    }
    return fs.readFileSync(fullPath, 'utf-8').trim();
  } catch (error) {
    logger.error(
      { filePath, error: error instanceof Error ? error.message : String(error) },
      'prompt_file_read_error'
    );
    return '';
  }
}

/**
 * Replace template variables in prompt text
 * Converts {{VARIABLE_NAME}} to actual values
 */
function replaceVariables(template: string, variables: PromptVariables): string {
  let result = template;

  Object.entries(variables).forEach(([key, value]) => {
    if (value !== undefined) {
      const pattern = new RegExp(`{{${key}}}`, 'g');
      result = result.replace(pattern, String(value));
    }
  });

  return result;
}

/**
 * Get all prompt variables from environment and config
 */
function getPromptVariables(): PromptVariables {
  return {
    companyName: config.company.name,
    responseLanguage: config.response.language,
    maxResponseWords: config.response.maxWords
  };
}

/**
 * Load and process system prompt for query generation
 */
export function getSystemQueryPrompt(): string {
  const queryPromptPath = process.env.SYSTEM_PROMPT_QUERY_PATH || 'prompts/system-query.txt';
  const template = loadPromptFile(queryPromptPath);
  const variables = getPromptVariables();

  if (!template) {
    logger.warn('using_default_query_prompt');
    return 'You are a search query optimization assistant. Generate a concise search query based on the user message.';
  }

  return replaceVariables(template, variables);
}

/**
 * Load and process system prompt for response generation
 */
export function getSystemResponsePrompt(): string {
  const responsePromptPath =
    process.env.SYSTEM_PROMPT_RESPONSE_PATH || 'prompts/system-response.txt';
  const template = loadPromptFile(responsePromptPath);
  const variables = getPromptVariables();

  if (!template) {
    logger.warn('using_default_response_prompt');
    return 'You are a helpful assistant. Provide a clear and accurate response based on the provided documents.';
  }

  return replaceVariables(template, variables);
}

/**
 * Load and process system prompt for document chunking
 */
export function getSystemChunkingPrompt(): string {
  const chunkPromptPath =
    process.env.SYSTEM_PROMPT_CHUNK_PATH || 'prompts/system-chunk.txt';
  const template = loadPromptFile(chunkPromptPath);
  const variables = getPromptVariables();

  if (!template) {
    logger.warn('using_default_chunk_prompt');
    return 'You are an expert document chunker. Break the content into logical chunks wrapped in <chunk> tags.';
  }

  return replaceVariables(template, variables);
}

/**
 * Validate that prompt files are accessible
 * Call this during initialization/startup
 */
export function validatePrompts(): { queryOk: boolean; responseOk: boolean } {
  const queryPath = process.env.SYSTEM_PROMPT_QUERY_PATH || 'prompts/system-query.txt';
  const responsePath = process.env.SYSTEM_PROMPT_RESPONSE_PATH || 'prompts/system-response.txt';

  const queryPrompt = loadPromptFile(queryPath);
  const responsePrompt = loadPromptFile(responsePath);

  const queryOk = !!queryPrompt;
  const responseOk = !!responsePrompt;

  if (!queryOk || !responseOk) {
    logger.warn(
      { queryOk, responseOk, queryPath, responsePath },
      'some_prompts_not_found_will_use_defaults'
    );
  }

  return { queryOk, responseOk };
}
