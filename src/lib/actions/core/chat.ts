/**
 * Core chat action orchestrating the full RAG chat flow
 * Handles query generation, vector search, and response generation
 */

import { v4 as uuidv4 } from 'uuid';
import { generateQuery, generateResponse } from '../../backend/llm';
import { getSystemQueryPrompt, getSystemResponsePrompt } from '../../backend/promptEngine';
import { searchSimilarDocuments } from '../../backend/vectorStore';
import { getLogger } from '../../backend/logger';
import config from '../../backend/config';
import { parseAssistantResponse } from '../../responseParser';
import {
  ChatParams,
  ChatOutput,
  ChatMessage,
  ChatSystemResponseContent,
  AssistantMessageMetadata,
  ChatNextOutput,
  LLMInputDetails
} from '../types';

const logger = getLogger('actions.chat');
const CHAT_SESSION_LOGGER_ENABLED = process.env.CHAT_SESSION_LOGGER === 'true';

/**
 * Truncate content based on RAG_CONTENT_SIZE config
 * If size is 0 or -1, returns full content
 * Otherwise returns substring up to the specified size
 */
function truncateContentForLLM(content: string, maxSize: number): string {
  if (maxSize <= 0) {
    return content; // Return full content if 0 or -1
  }
  return content.substring(0, maxSize);
}

/**
 * Main chat action - orchestrates full RAG conversation flow
 * 1. Validates input
 * 2. Generates optimized search query
 * 3. Retrieves similar documents via vector search
 * 4. Generates response with context
 * 5. Returns new messages to add to conversation
 */
export async function chat(params: ChatParams): Promise<ChatOutput> {
  const { chatHistory, conversationId = 'default', prompts } = params;

  // Validate that chatHistory has at least one user message
  if (chatHistory.length === 0) {
    throw new Error('chatHistory cannot be empty. Must contain at least one user message.');
  }

  const lastMessage = chatHistory[chatHistory.length - 1];
  if (lastMessage.type !== 'user') {
    throw new Error('Last message in history must be of type "user"');
  }

  // Extract the user message content (should be string for user type)
  const userMessage = Array.isArray(lastMessage.content) 
    ? JSON.stringify(lastMessage.content)
    : lastMessage.content;

  logger.info(
    {
      conversationId,
      userMessageLength: userMessage.length,
      historyLength: chatHistory.length,
      hasCustomPrompts: !!prompts
    },
    'chat_action_start'
  );

  // Filter out the last user message for context building (we already have it)
  const priorHistory = chatHistory.slice(0, -1);

  try {
    // Use provided prompts or fall back to filesystem defaults
    const systemQueryPrompt = prompts?.systemQueryPrompt || getSystemQueryPrompt();
    const systemResponsePrompt = prompts?.systemResponsePrompt || getSystemResponsePrompt();

    // =====================================================================
    // Phase 1: Generate Search Query
    // =====================================================================
    logger.debug({ conversationId }, 'generating_search_query');

    // Build conversation context for query generation (last N messages, user/assistant only)
    const recentUserMessages = chatHistory
      .filter(m => m.type === 'user' || m.type === 'assistant')
      .slice(-config.rag.historyMessages)
      .map(m => {
        const role = m.type === 'user' ? 'You' : 'Assistant';
        return `${role}: ${Array.isArray(m.content) ? JSON.stringify(m.content) : m.content}`;
      })
      .join('\n');

    const queryGenerationInput: LLMInputDetails = {
      systemPrompt: systemQueryPrompt,
      userMessage,
      conversationContext: recentUserMessages
    };

    const queryResult = await generateQuery(
      userMessage,
      recentUserMessages,
      systemQueryPrompt
    );

    logger.info(
      {
        conversationId,
        queryLength: queryResult.text.length,
        tokens: queryResult.inputTokens + queryResult.outputTokens,
        duration: queryResult.durationMs
      },
      'query_generated'
    );

    // =====================================================================
    // Phase 2: Vector Search for Relevant Documents
    // =====================================================================
    logger.debug({ conversationId, query: queryResult.text }, 'searching_documents');

    const searchResults = await searchSimilarDocuments(queryResult.text, config.rag.count);

    logger.info(
      {
        conversationId,
        docsRetrieved: searchResults.length,
        similarities: searchResults.map(r => r.similarity.toFixed(3))
      },
      'documents_retrieved'
    );

    if (searchResults.length === 0) {
      logger.warn({ conversationId, query: queryResult.text }, 'no_documents_retrieved');
    }

    // =====================================================================
    // Phase 3: Generate Response with Retrieved Documents
    // =====================================================================
    logger.debug({ conversationId, docCount: searchResults.length }, 'generating_response');

    // Convert retrieved documents to format for LLM
    const retrievedDocs = searchResults.map(r => ({
      docId: r.outlineDocId,
      content: r.content || '',
      docName: r.docName
    }));

    // Convert chat history for LLM (use all message types for full context)
    // Use priorHistory to get all prior messages, then add the current user message
    const llmChatHistory = priorHistory
      .filter(m => m.type === 'user' || m.type === 'assistant')
      .map(m => ({
        role: m.type as 'user' | 'assistant',
        content: Array.isArray(m.content) ? JSON.stringify(m.content) : m.content
      }));

    // Add the current user message
    llmChatHistory.push({
      role: 'user' as const,
      content: userMessage
    });

    // Add system search query phase context
    llmChatHistory.push({
      role: 'system' as const,
      name: 'search',
      content: queryResult.text
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    // Add system search response phase context with retrieved documents
    const formattedRetrievedDocs = retrievedDocs
      .map(doc => `<doc docId="${doc.docId}" name="${doc.docName}">${truncateContentForLLM(doc.content, config.rag.contentSize)}</doc>`)
      .join('\n');

    llmChatHistory.push({
      role: 'system' as const,
      name: 'searchresponse',
      content: `Retrieved ${retrievedDocs.length} relevant documents from memory:\n${formattedRetrievedDocs}`
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    const responseGenerationInput: LLMInputDetails = {
      systemPrompt: systemResponsePrompt,
      chatHistory: llmChatHistory,
      retrievedDocuments: retrievedDocs.map(d => ({
        docId: d.docId,
        docName: d.docName,
        snippet: truncateContentForLLM(d.content, config.rag.contentSize)
      }))
    };

    const responseResult = await generateResponse(
      llmChatHistory,
      retrievedDocs,
      systemResponsePrompt
    );

    logger.info(
      {
        conversationId,
        responseLength: responseResult.text.length,
        tokens: responseResult.inputTokens + responseResult.outputTokens,
        duration: responseResult.durationMs
      },
      'response_generated'
    );

    // =====================================================================
    // Phase 4: Build Response Messages Array
    // =====================================================================

    const newMessages: ChatMessage[] = [];
    const now = new Date().toISOString();

    // Message 1: System Query (stored but not displayed in UI)
    newMessages.push({
      id: uuidv4(),
      type: 'systemquery',
      content: queryResult.text,
      timestamp: now
    });

    // Message 2: System Response (retrieved documents, stored but not displayed in UI)
    const systemResponseContent: ChatSystemResponseContent[] = retrievedDocs.map(doc => ({
      docId: doc.docId,
      content: doc.content,
      docName: doc.docName
    }));

    newMessages.push({
      id: uuidv4(),
      type: 'systemresponse',
      content: systemResponseContent,
      timestamp: now
    });

    // Message 3: Assistant Response (displayed to user)
    // Parse the response to extract scroll attributes from docId references
    const parsedResponse = parseAssistantResponse(responseResult.text);
    
    // Build a map of docId -> scroll phrase for metadata
    const responseScroll: Record<string, string> = {};
    parsedResponse.responses.forEach(item => {
      if (item.docId && item.scroll) {
        responseScroll[item.docId] = item.scroll;
      }
    });
    
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const metadata: AssistantMessageMetadata = {
      docIds: retrievedDocs.map(d => d.docId),
      inputTokens: responseResult.inputTokens,
      outputTokens: responseResult.outputTokens,
      durationMs: responseResult.durationMs,
      queryUsed: queryResult.text,
      ...(Object.keys(responseScroll).length > 0 && { responseScroll })
    };

    newMessages.push({
      id: uuidv4(),
      type: 'assistant',
      content: responseResult.text,
      timestamp: now
    });

    logger.info(
      {
        conversationId,
        messagesCreated: newMessages.length,
        totalCost:
          (queryResult.inputTokens +
            queryResult.outputTokens +
            responseResult.inputTokens +
            responseResult.outputTokens) * 0.00001 // Rough estimate for Gemini pricing
      },
      'chat_action_complete'
    );

    // Log session data for analytics/debugging (if enabled via env variable)
    if (CHAT_SESSION_LOGGER_ENABLED) {
      logger.info(
        {
          sessionid: conversationId,
          user_email: params.userEmail,
          chat_query: userMessage,
          system_query: queryResult.text,
          chat_response: responseResult.text,
          rag_docs: retrievedDocs.map(d => d.docId)
        },
        'session_log'
      );
    }

    return {
      newMessages,
      assistantMessage: responseResult.text,
      metadata: {
        // Existing metrics
        queryGenerated: queryResult.text,
        docsRetrieved: retrievedDocs.map(d => ({ docId: d.docId, docName: d.docName })),
        inputTokens: queryResult.inputTokens + responseResult.inputTokens,
        outputTokens: queryResult.outputTokens + responseResult.outputTokens,
        durationMs: queryResult.durationMs + responseResult.durationMs,
        
        // NEW: Prompting details for query generation
        systemQueryPrompt,
        queryGenerationInput,
        
        // NEW: Prompting details for response generation
        systemResponsePrompt,
        responseGenerationInput,
        responseGenerationMessages: llmChatHistory
      }
    };
  } catch (error) {
    logger.error(
      {
        conversationId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      },
      'chat_action_error'
    );
    throw error;
  }
}

/**
 * Generate the next response in a chat thread (legacy compatibility)
 * @deprecated Use chat() instead
 */
export async function generateChatNext(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  options: {
    chatThreadId: string;
    messages: ChatMessage[];
    documentIds?: string[];
  }
): Promise<ChatNextOutput> {
  // This is a legacy function kept for backward compatibility
  // In reality, this should use the new chat() function
  return {
    suggestedResponse: 'Chat generation moved to chat() action',
    alternatives: [],
    metadata: {
      deprecated: true
    }
  };
}
