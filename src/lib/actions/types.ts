/**
 * Unified types for all actions (CLI, Web, and future features)
 * Single source of truth for command definitions and responses
 */

// ============================================================================
// Response Types (used by both CLI and Web)
// ============================================================================

export interface CommandResponse<T = unknown> {
  success: boolean;
  command: string;
  data?: T;
  summary?: Record<string, unknown>;
  error?: string;
  timestamp: string;
}

// ============================================================================
// Document Types
// ============================================================================

export interface OutlineDocument {
  id: string;
  title: string;
  path?: string;
  updatedAt?: string;
  createdAt?: string;
  parentId?: string;
  content?: string;
  contentSize?: number;
}

export interface DbDocument {
  id: string;
  outlineDocId: string;
  docName: string;
  deleted: boolean;
  active: boolean;
  docUpdatedAt?: string;
  tokenCount?: number;
  contentLength?: number;
}

export interface DocumentContent {
  id: string;
  title: string;
  content: string;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Chunking Types
// ============================================================================

export interface DocumentChunk {
  index: number;
  docName?: string;
  content: string;
  originalLength?: number;
  tokenCount?: number;
}

export interface ChunkingOptions {
  chunkSize?: number;
  overlapSize?: number;
  llmMinChunkSize?: number;
  llmMaxChunkSize?: number;
}

export interface ChunkingResult {
  docId: string;
  docName: string;
  strategy: 'asis' | 'llm' | 'markdown';
  chunks: DocumentChunk[];
  metadata: {
    totalChunks: number;
    originalContentLength: number;
    totalChunkedLength: number;
  };
}

// ============================================================================
// Eval Types
// ============================================================================

/**
 * Raw Eval from Prisma - has Date objects
 */
export interface PrismaEval {
  id: number;
  inputQuery: string;
  expectedOutlineDocId: string;
  evalMode: string; // string because Prisma doesn't enforce the enum
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Normalized Eval for external use - has string dates
 */
export interface Eval {
  id: number;
  inputQuery: string;
  expectedOutlineDocId: string;
  evalMode: 'vector-search' | 'chat';
  createdAt: string;
  updatedAt: string;
}

export interface EvalResult {
  evalId: number;
  inputQuery: string;
  expectedDocId: string;
  retrievedDocIds: string[];
  retrievedPosition: number;  // -1 if not found, otherwise 0-indexed position
  topN: number;
  passed: boolean;
}

/**
 * Chat Eval Result - extends EvalResult with chat-specific details
 * Tests if the LLM response actually references the expected document
 */
export interface ChatEvalResult extends EvalResult {
  mode: 'chat';
  llmReferencedDocIds: string[];      // Which docs the assistant mentioned
  queryGenerated: string;              // The search query generated
  responseGenerated: string;           // The full LLM response
  docIdFoundInResponse: boolean;       // Whether expected doc was mentioned
}

// ============================================================================
// Operation Summary Types
// ============================================================================

export interface SyncSummary {
  created: number;
  updated: number;
  deleted: number;
  errors: number;
  timestamp: string;
  duration?: number;
  full?: boolean;
}

export interface BackfillSummary {
  updated: number;
  unchanged: number;
  errors: number;
  dryRun: boolean;
  duration: number;
  [key: string]: unknown;
}

export interface TestResult {
  testId: string;
  passed: boolean;
  input: unknown;
  expected: unknown;
  actual?: unknown;
  error?: string;
}

export interface TestSummary {
  total: number;
  passed: number;
  failed: number;
  duration: number;
  results: TestResult[];
}

export interface EvalSummary {
  total: number;
  passed: number;
  failed: number;
  passRate: number;
}

/**
 * Parameters for the executeEvalsCore helper function
 * Encapsulates eval execution configuration
 */
export interface ExecuteEvalsCoreParams {
  evals: PrismaEval[];
  topN?: number;
  loggerPrefix: string;
}

/**
 * Result from executeEvalsCore helper function
 * Contains all eval results and aggregated summary statistics
 */
export interface ExecuteEvalsCoreResult {
  results: (EvalResult | ChatEvalResult)[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    passRate: number;
  };
}

// ============================================================================
// Sync Pipeline Debug State Types (for admin panel visibility)
// ============================================================================

export interface DocumentWithChunkStatus {
  id: string;
  outlineDocId: string;
  docName: string;
  content: string;
  contentLength: number;
  tokenCount?: number;
  active: boolean;
  deleted: boolean;
  needsChunking: boolean;
  chunkCount: number;
  embeddedChunkCount: number;
  embeddingCoverage: number; // percentage 0-100
  chunks: DocumentChunkInfo[]; // NEW: include chunk details
}

export interface DocumentChunkInfo {
  id: number;
  chunkIndex: number;
  content: string;
  tokenCount?: number;
  charLength?: number;
  embedded: boolean;
  embeddedAt?: string;
  createdAt: string;
}

export interface SyncDebugState {
  documents: {
    total: number;
    active: number;
    deleted: number;
    needsChunking: number;
    withChunks: number;
    fullEmbedded: number;
    partialEmbedded: number;
    list: DocumentWithChunkStatus[];
  };
  chunks: {
    total: number;
    embedded: number;
    skipped: number;
    avgTokensPerChunk: number;
    avgCharsPerChunk: number;
    embeddingCoverage: number; // percentage 0-100
  };
  pipeline: {
    documentsNeedingChunking: number;
    chunksNeedingEmbedding: number;
    failedChunks: number;
  };
  config: {
    strategy: 'asis' | 'llm';
    asisChunkSize: number;
    asisOverlapSize: number;
    llmMinChunkSize: number;
    llmMaxChunkSize: number;
  };
}

/**
 * Chat message with support for system messages (stored but not displayed)
 * All message types stored in history for LLM context, but UI filters display
 */
export type ChatMessageType = 'user' | 'assistant' | 'systemquery' | 'systemresponse';

export interface ChatMessage {
  id: string;
  type: ChatMessageType;
  content: string | ChatSystemResponseContent[];
  timestamp: string;
}

/**
 * Content structure for systemresponse type messages
 */
export interface ChatSystemResponseContent {
  docId: string;
  content: string;
  docName: string;
}

/**
 * Metadata attached to assistant messages for tracking
 */
export interface AssistantMessageMetadata {
  docIds: string[];
  inputTokens?: number;
  outputTokens?: number;
  durationMs?: number;
  queryUsed?: string;
  responseScroll?: Record<string, string>; // Maps docId to scroll phrase
}

export interface ChatNextOutput {
  suggestedResponse: string;
  alternatives?: string[];
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Chat Prompting Types
// ============================================================================

export interface ChatPrompts {
  systemQueryPrompt?: string;
  systemResponsePrompt?: string;
}

export interface LLMInputDetails {
  systemPrompt: string;
  userMessage?: string;
  conversationContext?: string;
  chatHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
  retrievedDocuments?: Array<{ docId: string; docName: string; snippet: string }>;
}

export interface ChatMetadata {
  queryGenerated?: string;
  docsRetrieved?: Array<{ docId: string; docName: string }>;
  inputTokens?: number;
  outputTokens?: number;
  durationMs?: number;
  systemQueryPrompt?: string;
  queryGenerationInput?: LLMInputDetails;
  queryGenerationMessages?: Array<{ role: string; content: string }>;
  systemResponsePrompt?: string;
  responseGenerationInput?: LLMInputDetails;
  responseGenerationMessages?: Array<{ role: string; content: string }>;
}

// ============================================================================
// Command Types - All supported commands
// ============================================================================

export type CommandName =
  | 'listOutline'
  | 'listDb'
  | 'syncToDb'
  | 'viewDocument'
  | 'viewDbDocument'
  | 'backfillParentIds'
  | 'runTests'
  | 'generateChatNext'
  | 'listEvals'
  | 'ingestEval'
  | 'updateEval'
  | 'runEval'
  | 'runAllEvals'
  | 'runChatEval'
  | 'runAllEvalsByMode'
  | 'runSelectedEvals'
  | 'deleteEval'
  | 'deleteAllEvals'
  | 'exportEvals'
  | 'importEvals'
  | 'vectorSearch'
  | 'chat'
  | 'chunkDocument'
  | 'createchunks'
  | 'generateembeddings'
  | 'fullSync'
  | 'getSyncDebugState';

/**
 * Commands exposed in web UI admin panel (subset of all commands)
 * Also includes UI-only panel names for routing (pipelineControl, documentStatus, chunkStatus)
 */
export type WebCommandName = 'listOutline' | 'listDb' | 'syncToDb' | 'viewDbDocument' | 'listEvals' | 'ingestEval' | 'updateEval' | 'runEval' | 'runAllEvals' | 'runSelectedEvals' | 'deleteEval' | 'deleteAllEvals' | 'exportEvals' | 'importEvals' | 'vectorSearch' | 'chat' | 'pipeline' | 'pipelineControl' | 'documentStatus' | 'chunkStatus';

/**
 * Commands available only in CLI
 */
export type CliOnlyCommandName = 'viewDocument' | 'viewDbDocument' | 'backfillParentIds' | 'runTests' | 'generateChatNext' | 'chunkDocument' | 'createchunks' | 'generateembeddings' | 'fullSync';

// ============================================================================
// Command Input/Parameter Types
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ListOutlineParams {
  // No parameters
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ListDbParams {
  // No parameters
}

export interface SyncToDbParams {
  dryRun?: boolean;
  full?: boolean;
}

export interface ViewDocumentParams {
  documentId: string;
}

export interface ViewDbDocumentParams {
  id: string;
}

export interface BackfillParentIdsParams {
  dryRun?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ListEvalsParams {
  // No parameters
}

export interface IngestEvalParams {
  inputQuery: string;
  expectedOutlineDocId: string;
}

export interface UpdateEvalParams {
  evalId: number;
  inputQuery: string;
  expectedOutlineDocId: string;
}

export interface RunEvalParams {
  evalId: number;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface RunAllEvalsParams {
  // No parameters
}

export interface RunTestsParams {
  testSetPath: string;
  dryRun?: boolean;
}

export interface GenerateChatNextParams {
  chatThreadId: string;
  messages: ChatMessage[];
  documentIds?: string[];
}

export interface VectorSearchParams {
  query: string;
  limit?: number;
}

export interface VectorSearchResult {
  outlineDocId: string;
  similarity: number;
  docName: string;
}

export interface VectorSearchOutput {
  results: VectorSearchResult[];
  limit: number;
  queryLength: number;
}

export interface CreateChunksParams {
  strategy?: 'asis' | 'llm';
  chunkSize?: number;
  overlapSize?: number;
  docIds?: number[];
  dryRun?: boolean;
  full?: boolean;
}

export interface CreateChunksSummary {
  processedDocs: number;
  totalChunks: number;
  skippedDocs: number;
  errors: number;
  duration: number;
  strategy: string;
}

export interface GenerateEmbeddingsParams {
  batchSize?: number;
  docIds?: number[];
  dryRun?: boolean;
  full?: boolean;
}

export interface GenerateEmbeddingsSummary {
  embeddedChunks: number;
  skippedChunks: number;
  errors: number;
  batchesProcessed: number;
  duration: number;
}

export interface FullSyncParams {
  dryRun?: boolean;
  full?: boolean;
}

export interface ChatParams {
  chatHistory: ChatMessage[];
  conversationId?: string;
  prompts?: ChatPrompts;
  userEmail?: string;
}

export interface ChatOutput {
  newMessages: ChatMessage[];
  assistantMessage: string;
  metadata?: ChatMetadata;
}

/**
 * Union type for all command parameters
 */
export type CommandParams =
  | ListOutlineParams
  | ListDbParams
  | SyncToDbParams
  | ViewDocumentParams
  | ViewDbDocumentParams
  | BackfillParentIdsParams
  | ListEvalsParams
  | IngestEvalParams
  | UpdateEvalParams
  | RunEvalParams
  | RunAllEvalsParams
  | RunTestsParams
  | GenerateChatNextParams
  | VectorSearchParams
  | CreateChunksParams
  | GenerateEmbeddingsParams
  | FullSyncParams
  | ChatParams;

/**
 * Generic command input - used by dispatcher
 */
export interface CommandInput {
  command: CommandName;
  params?: Record<string, unknown>;
}

// ============================================================================
// Backward Compatibility (exports from old types.ts)
// ============================================================================

export type { CommandResponse as OldCommandResponse };
