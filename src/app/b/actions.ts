'use server';

import { executeCommand, CommandResponse } from '@/lib/actions';
import config from '@/lib/backend/config';

/**
 * Fetch document content via server action
 * Used in /b/ mode for non-authenticated document access
 */
export async function fetchDocumentAction(documentId: string): Promise<CommandResponse> {
  return executeCommand({
    command: 'viewDbDocument',
    params: { id: documentId },
  });
}

/**
 * Get the chat history limit from server config
 * Used to cull old messages on the frontend
 */
export async function getChatHistoryLimitAction(): Promise<number> {
  return config.rag.historyMessages;
}
