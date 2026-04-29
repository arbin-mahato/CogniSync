# Actions Library - Unified Command Execution

## Overview

This library consolidates all application actions (commands) into a single, unified interface. Both CLI and web interfaces use the same underlying business logic, with only the output formatting differing based on the consumer.

## Architecture

```
src/lib/actions/
├── index.ts              # Main dispatcher - executeCommand()
├── types.ts              # All type definitions
├── core/                 # Pure business logic (no I/O formatting)
│   ├── outline.ts        # Outline document operations
│   ├── database.ts       # Database document operations
│   ├── sync.ts           # Outline → DB sync operations
│   ├── backfill.ts       # Parent ID backfill operations
│   ├── tests.ts          # LLM test evaluation (TODO)
│   └── chat.ts           # Chat response generation (TODO)
└── formatters/           # Output formatting per interface
    ├── cli.ts            # CLI-specific formatting
    └── response.ts       # Web API response formatting
```

## Key Principles

1. **Single Source of Truth**: All business logic lives in `core/` modules
2. **Output Agnostic**: Core logic returns typed data structures only
3. **Pluggable Formatters**: Different output formats don't affect business logic
4. **Type Safe**: Full TypeScript support with strict types
5. **Extensible**: New commands and formatters can be added easily

## Available Commands

### Document Operations

- **listOutline** - List all Outline documents
- **listDb** - List all database documents with status information
- **viewDocument** - Get specific Outline document content by ID
- **viewDbDocument** - Get specific database document content by ID

### Data Sync & Pipeline Operations

- **syncToDb** - Sync Outline documents to database (supports dry-run and full rebuild)
- **backfillParentIds** - Fill missing parent document IDs in database
- **fullSync** - Complete end-to-end sync pipeline (chunking → embeddings → sync)
- **getSyncDebugState** - Get debug information about sync state (document counts, chunk coverage, etc)

### Document Chunking

- **chunkDocument** - Chunk individual document with configurable strategy (asis, llm, markdown)
- **createchunks** - Batch create chunks for multiple documents or all documents

### Embeddings & Vector Operations

- **generateembeddings** - Generate vector embeddings for document chunks
- **vectorSearch** - Search for similar documents using vector embeddings (returns top-N results)

### Chat & Conversation

- **chat** - Full RAG chat orchestration (query generation → vector search → response generation)
- **generateChatNext** - Generate suggested next chat messages with context awareness

### Evaluation Management

- **listEvals** - List all evaluations
- **ingestEval** - Create new evaluation with input query and expected document ID
- **updateEval** - Update existing evaluation parameters
- **runEval** - Run single evaluation and get results (vector search mode)
- **runAllEvals** - Run all evaluations and get aggregate statistics
- **runChatEval** - Run evaluation using chat mode (tests end-to-end RAG pipeline)
- **runAllEvalsByMode** - Run all evaluations filtered by mode (vector-search or chat)
- **runSelectedEvals** - Run specific evaluations by ID list
- **deleteEval** - Delete single evaluation
- **deleteAllEvals** - Delete all evaluations
- **exportEvals** - Export all evaluations to JSON file
- **importEvals** - Import evaluations from JSON file

### Testing & Development

- **runTests** - Execute LLM evaluation tests from test set file

## Usage

### CLI Usage

#### Document Operations
```bash
# List Outline documents
npm run bot outlinelist

# View specific Outline document
npm run bot outlineview <documentId>

# View database document
npm run bot dbview <docName>

# List database documents
npm run bot dblist
```

#### Sync & Pipeline Operations
```bash
# Sync Outline to database
npm run bot outline2db
npm run bot outline2db --dry-run
npm run bot outline2db --full

# Backfill parent IDs
npm run bot backfill-parent-ids
npm run bot backfill-parent-ids --dry-run

# Full end-to-end sync
npm run bot fullsync
npm run bot fullsync --dry-run
npm run bot fullsync --full

# Get sync debug state
npm run bot getsyncstate
```

#### Document Chunking
```bash
# Chunk single document
npm run bot chunk <docId> --strategy asis
npm run bot chunk <docId> --strategy llm
npm run bot chunk <docId> --strategy markdown

# Batch create chunks
npm run bot createchunks --strategy asis --chunkSize 1000
npm run bot createchunks --full  # Delete and rebuild all
npm run bot createchunks --dry-run
```

#### Embeddings & Vector Search
```bash
# Generate embeddings for chunks
npm run bot generateembeddings
npm run bot generateembeddings --batchSize 50
npm run bot generateembeddings --dry-run

# Vector search
npm run bot vectorsearch "your search query"
npm run bot vectorsearch "query" --limit 20
```

#### Chat & Conversation
```bash
# Run chat (RAG pipeline)
npm run bot chat

# Generate chat suggestions
npm run bot generatechatnext <chatThreadId>
```

#### Evaluation Management
```bash
# List all evaluations
npm run bot listevals

# Ingest new evaluation
npm run bot ingesteval --query "search query" --docId "outline-doc-id"
npm run bot ingesteval --query "query" --docId "id" --mode vector-search
npm run bot ingesteval --query "query" --docId "id" --mode chat

# Update evaluation
npm run bot updateeval <evalId> --query "new query" --docId "new-doc-id"

# Run single evaluation
npm run bot runeval <evalId>
npm run bot runeval <evalId> --topN 10

# Run all evaluations
npm run bot runallevals
npm run bot runallevals --topN 10

# Run chat evaluation
npm run bot runchatevals <evalId>

# Run evaluations by mode
npm run bot runevalbymode vector-search
npm run bot runevalbymode chat --topN 5

# Run selected evaluations
npm run bot runselectedevals <evalId1> <evalId2> <evalId3>

# Delete evaluation
npm run bot deleteval <evalId>

# Delete all evaluations
npm run bot deleteallevals

# Export/Import evaluations
npm run bot exportevals > evals.json
npm run bot importevals < evals.json
```

#### Testing
```bash
# Run tests
npm run bot runtests --path ./test-set.json
npm run bot runtests --path ./test-set.json --dry-run
```

### Web/Server Usage

#### Document Operations
```typescript
import { executeCommand } from '@/lib/actions';

// List Outline documents
const response = await executeCommand({ command: 'listOutline' });

// List database documents
const response = await executeCommand({ command: 'listDb' });

// View specific document
const response = await executeCommand({
  command: 'viewDocument',
  params: { documentId: 'doc-123' }
});

// View database document
const response = await executeCommand({
  command: 'viewDbDocument',
  params: { id: 'db-doc-123' }
});
```

#### Sync & Pipeline Operations
```typescript
// Sync with dry-run
const response = await executeCommand({
  command: 'syncToDb',
  params: { dryRun: true }
});

// Full rebuild
const response = await executeCommand({
  command: 'syncToDb',
  params: { full: true }
});

// Backfill parent IDs
const response = await executeCommand({
  command: 'backfillParentIds',
  params: { dryRun: false }
});

// Full end-to-end sync
const response = await executeCommand({
  command: 'fullSync',
  params: { dryRun: true, full: false }
});

// Get sync debug state
const response = await executeCommand({
  command: 'getSyncDebugState'
});
```

#### Document Chunking
```typescript
// Chunk single document
const response = await executeCommand({
  command: 'chunkDocument',
  params: {
    docId: 'doc-123',
    strategy: 'asis', // or 'llm', 'markdown'
    chunkSize: 1000,
    overlapSize: 100
  }
});

// Batch create chunks
const response = await executeCommand({
  command: 'createchunks',
  params: {
    strategy: 'asis',
    chunkSize: 1000,
    overlapSize: 100,
    docIds: [1, 2, 3], // optional: specific docs
    dryRun: false,
    full: false
  }
});
```

#### Embeddings & Vector Search
```typescript
// Generate embeddings
const response = await executeCommand({
  command: 'generateembeddings',
  params: {
    batchSize: 50,
    docIds: [1, 2, 3], // optional
    dryRun: false,
    full: false
  }
});

// Vector search
const response = await executeCommand({
  command: 'vectorSearch',
  params: {
    query: 'search query text',
    limit: 10 // optional, defaults from VECTOR_SIMILARITY_N env
  }
});
```

#### Chat & Conversation
```typescript
// Full chat orchestration
const response = await executeCommand({
  command: 'chat',
  params: {
    chatHistory: [
      { role: 'user', content: 'What is...?' },
      // ... previous messages
    ],
    conversationId: 'conv-123', // optional
    prompts: { /* custom prompts */ } // optional
  }
});

// Generate chat suggestions
const response = await executeCommand({
  command: 'generateChatNext',
  params: {
    chatThreadId: 'thread-123',
    messages: [/* chat messages */],
    documentIds: ['doc-1', 'doc-2'] // optional
  }
});
```

#### Evaluation Management
```typescript
// List all evaluations
const response = await executeCommand({ command: 'listEvals' });

// Ingest new evaluation
const response = await executeCommand({
  command: 'ingestEval',
  params: {
    inputQuery: 'search query',
    expectedOutlineDocId: 'doc-123',
    evalMode: 'vector-search' // or 'chat'
  }
});

// Update evaluation
const response = await executeCommand({
  command: 'updateEval',
  params: {
    evalId: 1,
    inputQuery: 'updated query',
    expectedOutlineDocId: 'doc-456',
    evalMode: 'chat'
  }
});

// Run single evaluation
const response = await executeCommand({
  command: 'runEval',
  params: {
    evalId: 1,
    topN: 3 // number of top results to check
  }
});

// Run all evaluations
const response = await executeCommand({
  command: 'runAllEvals',
  params: { topN: 3 }
});

// Run chat evaluation
const response = await executeCommand({
  command: 'runChatEval',
  params: { evalId: 1 }
});

// Run evals by mode
const response = await executeCommand({
  command: 'runAllEvalsByMode',
  params: {
    mode: 'vector-search', // or 'chat'
    topN: 3
  }
});

// Run selected evaluations
const response = await executeCommand({
  command: 'runSelectedEvals',
  params: {
    evalIds: [1, 2, 3],
    topN: 3
  }
});

// Delete evaluation
const response = await executeCommand({
  command: 'deleteEval',
  params: { evalId: 1 }
});

// Delete all evaluations
const response = await executeCommand({ command: 'deleteAllEvals' });

// Export evaluations
const response = await executeCommand({ command: 'exportEvals' });

// Import evaluations
const response = await executeCommand({
  command: 'importEvals',
  params: { fileContent: jsonString }
});
```

#### Testing
```typescript
// Run tests
const response = await executeCommand({
  command: 'runTests',
  params: {
    testSetPath: './test-set.json',
    dryRun: false
  }
});
```

## Response Format

All commands return a `CommandResponse` object:

```typescript
interface CommandResponse<T = unknown> {
  success: boolean;           // Operation succeeded
  command: string;            // Command name
  data?: T;                   // Operation result data
  summary?: Record<string, unknown>;  // Summary statistics
  error?: string;            // Error message if failed
  timestamp: string;         // ISO timestamp
}
```

## Adding New Commands

### 1. Define Types (in `types.ts`)

```typescript
export interface MyNewCommandParams {
  param1: string;
  param2?: number;
}

// Add to CommandName type union
export type CommandName = 
  | 'existingCommand'
  | 'myNewCommand';
```

### 2. Implement Core Logic (in `core/newfeature.ts`)

```typescript
export async function myNewCommand(options: { param1: string; param2?: number }) {
  // Pure business logic here
  // No formatting, no I/O structure concerns
  return result;
}
```

### 3. Add to Dispatcher (in `index.ts`)

```typescript
case 'myNewCommand': {
  const param1 = params.param1 as string;
  if (!param1) return { success: false, error: 'param1 required', ... };
  
  const data = await myNewCommand({ param1, param2: params.param2 as number });
  
  return {
    success: true,
    command,
    data,
    timestamp: new Date().toISOString(),
  };
}
```

### 4. Add CLI Output Handler (in `formatters/cli.ts`)

```typescript
case 'myNewCommand': {
  const result = response.data as { /* your type */ };
  console.log(JSON.stringify(result));
  break;
}
```

### 5. Add CLI Command Handler (in `cli/outline.ts`)

```typescript
case 'my-new-command':
  canonicalCommand = 'myNewCommand';
  params.param1 = commandArgs[0];
  break;
```

## Migration from Old Structure

### Old Structure (DEPRECATED)

- `src/lib/cli/commands/` - Individual CLI command files
- `src/lib/commands/executors/` - Individual web executor files  
- Duplicated logic between CLI and web

### New Structure

- Everything routes through `src/lib/actions/`
- CLI and web both use the same core logic
- Different output formatting via `formatters/`

### Backward Compatibility

The old imports still work via re-exports:

```typescript
// Old way (still works)
import { executeCommand } from '@/lib/commands';

// New way (recommended)
import { executeCommand } from '@/lib/actions';
```

## Error Handling

All commands follow consistent error handling:

```typescript
// Validation errors
if (!requiredParam) {
  return {
    success: false,
    command,
    error: 'requiredParam is required',
    timestamp: new Date().toISOString(),
  };
}

// Runtime errors are automatically caught and returned
// in the catch block of executeCommand()
```

## Testing

Each core module can be tested independently:

```typescript
import { listOutlineDocuments } from '@/lib/actions/core/outline';

// Test core logic directly
const docs = await listOutlineDocuments();
expect(docs.length).toBeGreaterThan(0);
```

## Performance Considerations

- Core modules use efficient database queries with proper `select()` clauses
- Batch operations use configurable batch sizes (default: 20)
- Results are ordered/paginated as needed
- Consider adding pagination for large document lists in future

## Future Improvements

1. Add pagination to document listing (for large document sets)
2. Implement streaming for large operations (chunks, embeddings)
3. Add comprehensive request/response logging and metrics
4. Add caching layer for frequently accessed data
5. Implement advanced filtering for evaluations (by date range, mode, pass/fail status)
6. Add batch operation progress tracking and cancellation support
7. Implement evaluation result persistence and historical tracking
8. Add webhook support for long-running operations
9. Implement query optimization for vector search (hybrid search with BM25)
10. Add support for custom chunking strategies
