'use server';

import { getOutlineDocument } from '@/lib/actions/core/outline';
import { preprocessMarkdown } from '@/lib/markdown-plugins';
import { getLogger } from '@/lib/backend/logger';

const logger = getLogger('chatbot.feedback');

/**
 * Log user feedback (thumbs up/down) for a chat session
 * Clears the conversation context after feedback is recorded
 */
export async function logChatFeedbackAction(
  sessionId: string,
  feedback: 'thumbs_up' | 'thumbs_down',
  userEmail?: string,
): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const feedbackData = {
      sessionId,
      feedback,
      userEmail,
      timestamp: new Date().toISOString(),
    };

    logger.info(feedbackData, `Chat feedback received: ${feedback}`);

    return {
      success: true,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to log feedback';
    logger.error({ error: errorMessage, sessionId }, 'Error logging chat feedback');
    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Fetch and fully process document content via server action
 * Performs all URL resolution and transformation on the backend
 * Returns ready-to-render content with resolved attachment URLs and video embeds
 * 
 * Used in /b/ mode for non-authenticated document access
 * Single-call API - no follow-up requests needed from frontend
 */
export async function fetchAndProcessDocumentAction(documentId: string): Promise<{
  success: boolean;
  error?: string;
  data?: {
    document: {
      id: string;
      title: string;
      content: string;
    };
  };
}> {
  try {
    // Fetch document with all URLs resolved and videos transformed
    const document = await getOutlineDocument(documentId);
    
    if (!document) {
      return {
        success: false,
        error: `Document not found: ${documentId}`,
      };
    }

    // Clean up any remaining markdown artifacts (backslashes, etc.)
    const processedContent = preprocessMarkdown(document.content);

    return {
      success: true,
      data: {
        document: {
          id: document.id,
          title: document.title,
          content: processedContent,
        },
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch document';
    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Fetch document content via server action
 * Used in /b/ mode for non-authenticated document access
 * Fetches from Outline API (not database)
 * 
 * @deprecated Use fetchAndProcessDocumentAction instead for better performance
 */
export async function fetchDocumentAction(documentId: string): Promise<{
  success: boolean;
  error?: string;
  data?: {
    document: {
      id: string;
      title: string;
      content: string;
    };
  };
}> {
  try {
    const document = await getOutlineDocument(documentId);
    
    if (!document) {
      return {
        success: false,
        error: `Document not found: ${documentId}`,
      };
    }

    return {
      success: true,
      data: {
        document: {
          id: document.id,
          title: document.title,
          content: document.content,
        },
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to fetch document';
    return {
      success: false,
      error: errorMessage,
    };
  }
}
