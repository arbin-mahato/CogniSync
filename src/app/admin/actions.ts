'use server';

import { executeCommand, CommandName, WebCommandName, CommandResponse, SyncDebugState } from '@/lib/actions';
import { ChatMessage } from '@/lib/actions/types';
import { generateBotToken, BotTokenPayload } from '@/lib/jwt';

export async function executeCommandAction(command: WebCommandName | CommandName): Promise<CommandResponse> {
  // Filter out UI-only panel names that are not real commands
  const panelOnlyNames = ['pipelineControl', 'documentStatus', 'chunkStatus'];
  if (panelOnlyNames.includes(command)) {
    throw new Error(`Cannot execute panel-only command: ${command}`);
  }
  return executeCommand({ command: command as CommandName });
}

export async function executeCommandWithParamsAction(
  command: CommandName, 
  params?: Record<string, unknown>
): Promise<CommandResponse> {
  return executeCommand({ command, params });
}

export async function fetchDocumentContentAction(documentId: string): Promise<CommandResponse> {
  return executeCommand({ 
    command: 'viewDocument', 
    params: { documentId } 
  });
}

export async function fetchDbDocumentContentAction(documentId: string): Promise<CommandResponse> {
  return executeCommand({ 
    command: 'viewDbDocument', 
    params: { id: documentId } 
  });
}

export async function executeSyncAction(dryRun: boolean, full: boolean = false): Promise<CommandResponse> {
  return executeCommand({ 
    command: 'syncToDb', 
    params: { dryRun, full } 
  });
}

export async function listEvalsAction(): Promise<CommandResponse> {
  return executeCommand({
    command: 'listEvals',
  });
}

export async function ingestEvalAction(inputQuery: string, expectedOutlineDocId: string, evalMode?: 'vector-search' | 'chat'): Promise<CommandResponse> {
  return executeCommand({
    command: 'ingestEval',
    params: { inputQuery, expectedOutlineDocId, ...(evalMode && { evalMode }) },
  });
}

export async function updateEvalAction(evalId: number, inputQuery: string, expectedOutlineDocId: string, evalMode?: 'vector-search' | 'chat'): Promise<CommandResponse> {
  return executeCommand({
    command: 'updateEval',
    params: { evalId, inputQuery, expectedOutlineDocId, ...(evalMode && { evalMode }) },
  });
}

export async function runEvalAction(evalId: number, topN: number = 3): Promise<CommandResponse> {
  return executeCommand({
    command: 'runEval',
    params: { evalId, topN },
  });
}

export async function runAllEvalsAction(topN: number = 3): Promise<CommandResponse> {
  return executeCommand({
    command: 'runAllEvals',
    params: { topN },
  });
}

export async function runAllEvalsByModeAction(mode: 'vector-search' | 'chat', topN: number = 3): Promise<CommandResponse> {
  return executeCommand({
    command: 'runAllEvalsByMode',
    params: { mode, topN },
  });
}

export async function runSelectedEvalsAction(evalIds: number[], topN: number = 3): Promise<CommandResponse> {
  return executeCommand({
    command: 'runSelectedEvals',
    params: { evalIds, topN },
  });
}

export async function deleteEvalAction(evalId: number): Promise<CommandResponse> {
  return executeCommand({
    command: 'deleteEval',
    params: { evalId },
  });
}

export async function deleteAllEvalsAction(): Promise<CommandResponse> {
  return executeCommand({
    command: 'deleteAllEvals',
  });
}

export async function exportEvalsAction(): Promise<CommandResponse> {
  return executeCommand({
    command: 'exportEvals',
  });
}

export async function importEvalsAction(fileContent: string): Promise<CommandResponse> {
  return executeCommand({
    command: 'importEvals',
    params: { fileContent },
  });
}

export async function executeVectorSearchAction(
  query: string,
  limit?: number
): Promise<CommandResponse> {
  return executeCommand({
    command: 'vectorSearch',
    params: { query, limit },
  });
}

export async function executeChatAction(
  chatHistory: ChatMessage[],
  conversationId?: string,
  prompts?: Record<string, string>
): Promise<CommandResponse> {
  return executeCommand({
    command: 'chat',
    params: { chatHistory, conversationId, prompts },
  });
}

export async function getDefaultPromptsAction(): Promise<{ systemQueryPrompt: string; systemResponsePrompt: string }> {
  // Import here to avoid circular dependencies
  const { getSystemQueryPrompt, getSystemResponsePrompt } = await import('@/lib/backend/promptEngine');
  
  return {
    systemQueryPrompt: getSystemQueryPrompt(),
    systemResponsePrompt: getSystemResponsePrompt(),
  };
}

export async function getSyncDebugStateAction(): Promise<CommandResponse<SyncDebugState>> {
  return executeCommand({
    command: 'getSyncDebugState',
  }) as Promise<CommandResponse<SyncDebugState>>;
}

export async function generateBotTokenAction(
  email: string,
  name: string,
  expirationDays: number
): Promise<{ token: string; url: string; expiresAt: string }> {
  if (!email || !name) {
    throw new Error('Email and name are required');
  }

  if (expirationDays <= 0) {
    throw new Error('Expiration must be at least 1 day');
  }

  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + expirationDays * 86400;

  const payload: Omit<BotTokenPayload, 'iat' | 'exp'> = {
    iss: 'CogniSync',
    sub: `users/${email}`,
    ukid: Math.random() * 1000000, // Placeholder - you can customize this
    email,
    phone: '', // Optional field from request
    userType: 'bot-user',
    verificationStatus: '',
    name,
    adminRoles: [],
    jti: `jti-${Date.now()}-${Math.random()}`, // Unique JWT ID
  };

  const token = generateBotToken(payload, expirationDays * 86400);
  const url = `/b/${token}`;
  const expiresAtDate = new Date(expiresAt * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return { token, url, expiresAt: expiresAtDate };
}