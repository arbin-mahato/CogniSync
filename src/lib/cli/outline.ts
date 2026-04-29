import { executeCommand, CommandName } from '../actions';
import { formatCliOutput } from '../actions/formatters/cli';
import { getLogger } from '../backend/logger';
import fs from 'fs';
import path from 'path';

const logger = getLogger('cli.outline');

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    printHelp();
    process.exit(0);
  }

  const command = args[0];
  const commandArgs = args.slice(1);

  try {
    // Map CLI command names to canonical command names
    let canonicalCommand: CommandName | null = null;
    const params: Record<string, unknown> = {};

    switch (command) {
      case 'outlinelist':
        canonicalCommand = 'listOutline';
        break;

      case 'outlineview':
        if (commandArgs.length === 0) {
          logger.error({}, 'outlineview_missing_argument');
          console.error('Error: Document ID is required for outlineview command');
          console.error('Usage: npm run bot -- outlineview <id>');
          process.exit(1);
        }
        canonicalCommand = 'viewDocument';
        params.documentId = commandArgs[0];
        break;

      case 'outline2db':
        {
          const hasDryRun = commandArgs.includes('--dry-run');
          const hasFull = commandArgs.includes('--full');

          // Validate mutual exclusivity
          if (hasDryRun && hasFull) {
            logger.error({}, 'outline2db_conflicting_flags');
            console.error('Error: --dry-run and --full are mutually exclusive');
            console.error('Usage: npm run bot -- outline2db [--dry-run|--full]');
            process.exit(1);
          }

          canonicalCommand = 'syncToDb';
          if (hasDryRun) {
            params.dryRun = true;
          }
          if (hasFull) {
            params.full = true;
          }
        }
        break;

      case 'dblist':
        canonicalCommand = 'listDb';
        break;

      case 'dbview':
        if (commandArgs.length === 0) {
          logger.error({}, 'dbview_missing_argument');
          console.error('Error: Document ID is required for dbview command');
          console.error('Usage: npm run bot -- dbview <id>');
          process.exit(1);
        }
        canonicalCommand = 'viewDbDocument';
        params.id = commandArgs[0];
        break;

      case 'backfill-parent-ids':
        canonicalCommand = 'backfillParentIds';
        params.dryRun = args.includes('--dry-run');
        break;

      case 'evals':
        if (commandArgs.length === 0) {
          logger.error({}, 'evals_missing_subcommand');
          console.error('Error: Subcommand is required for evals');
          console.error('Usage: npm run bot -- evals <list|ingest|run>');
          process.exit(1);
        }

        const subcommand = commandArgs[0];
        const subcommandArgs = commandArgs.slice(1);

        switch (subcommand) {
          case 'list':
            canonicalCommand = 'listEvals';
            break;

          case 'ingest':
            if (subcommandArgs.length < 2) {
              logger.error({}, 'evals_ingest_missing_arguments');
              console.error('Error: inputQuery and expectedOutlineDocId are required');
              console.error('Usage: npm run bot -- evals ingest "<query>" "<docId>" [--mode vector-search|chat] [--update <id>]');
              process.exit(1);
            }
            params.inputQuery = subcommandArgs[0];
            params.expectedOutlineDocId = subcommandArgs[1];

            // Check for --mode flag
            const modeFlagIndex = subcommandArgs.indexOf('--mode');
            if (modeFlagIndex !== -1 && modeFlagIndex + 1 < subcommandArgs.length) {
              const modeValue = subcommandArgs[modeFlagIndex + 1];
              if (!['vector-search', 'chat'].includes(modeValue)) {
                logger.error({ mode: modeValue }, 'evals_ingest_invalid_mode');
                console.error(`Error: Invalid mode "${modeValue}". Must be "vector-search" or "chat"`);
                process.exit(1);
              }
              params.evalMode = modeValue;
            }

            // Check for --update flag
            const updateFlagIndex = subcommandArgs.indexOf('--update');
            if (updateFlagIndex !== -1 && updateFlagIndex + 1 < subcommandArgs.length) {
              const evalId = parseInt(subcommandArgs[updateFlagIndex + 1], 10);
              if (isNaN(evalId)) {
                logger.error({}, 'evals_update_invalid_id');
                console.error('Error: evalId must be a valid number');
                process.exit(1);
              }
              canonicalCommand = 'updateEval';
              params.evalId = evalId;
            } else {
              canonicalCommand = 'ingestEval';
            }
            break;

          case 'run':
            if (subcommandArgs.length === 0) {
              logger.error({}, 'evals_run_missing_argument');
              console.error('Error: evalId is required or use "all"');
              console.error('Usage: npm run bot -- evals run <evalId|all|id1,id2,id3> [--mode vector-search|chat]');
              process.exit(1);
            }

            // Extract --mode flag if present
            let evalMode: 'vector-search' | 'chat' = 'vector-search';
            const modeIndex = subcommandArgs.indexOf('--mode');
            if (modeIndex !== -1 && modeIndex + 1 < subcommandArgs.length) {
              const modeValue = subcommandArgs[modeIndex + 1];
              if (modeValue === 'vector-search' || modeValue === 'chat') {
                evalMode = modeValue;
              } else {
                logger.error({ mode: modeValue }, 'evals_run_invalid_mode');
                console.error(`Error: Invalid mode "${modeValue}". Must be "vector-search" or "chat"`);
                process.exit(1);
              }
            }

            if (subcommandArgs[0].toLowerCase() === 'all') {
              canonicalCommand = 'runAllEvalsByMode';
              params.mode = evalMode;
            } else if (subcommandArgs[0].includes(',')) {
              // Handle comma-separated eval IDs
              const evalIds = subcommandArgs[0]
                .split(',')
                .map((id) => {
                  const parsed = parseInt(id.trim(), 10);
                  if (isNaN(parsed)) {
                    logger.error({ id: id.trim() }, 'evals_run_invalid_id_in_list');
                    console.error(`Error: Invalid eval ID "${id.trim()}". Must be a valid number.`);
                    process.exit(1);
                  }
                  return parsed;
                });

              if (evalIds.length === 0) {
                logger.error({}, 'evals_run_empty_list');
                console.error('Error: At least one eval ID is required');
                process.exit(1);
              }

              canonicalCommand = 'runSelectedEvals';
              params.evalIds = evalIds;
              params.topN = (process.env.VECTOR_TOP_N ? parseInt(process.env.VECTOR_TOP_N, 10) : 3);
            } else {
              // For single eval, determine which runner based on eval's mode in database
              canonicalCommand = 'runEval';
              params.evalId = parseInt(subcommandArgs[0], 10);
              params.evalMode = evalMode;
              if (isNaN(params.evalId as number)) {
                logger.error({}, 'evals_run_invalid_id');
                console.error('Error: evalId must be a valid number or "all"');
                process.exit(1);
              }
            }
            break;

          default:
            logger.error({ subcommand }, 'unknown_evals_subcommand');
            console.error(`Error: Unknown evals subcommand: ${subcommand}`);
            console.error('Usage: npm run bot -- evals <list|ingest|run>');
            process.exit(1);
        }
        break;

      case 'vectorsearch':
        if (commandArgs.length === 0) {
          logger.error({}, 'vectorsearch_missing_query');
          console.error('Error: Query is required');
          console.error('Usage: npm run bot -- vectorsearch "<query>" [--limit N]');
          process.exit(1);
        }

        canonicalCommand = 'vectorSearch';
        params.query = commandArgs[0];

        // Optional limit override
        const limitIndex = commandArgs.indexOf('--limit');
        if (limitIndex !== -1 && limitIndex + 1 < commandArgs.length) {
          const limitValue = parseInt(commandArgs[limitIndex + 1], 10);
          if (!isNaN(limitValue)) {
            params.limit = limitValue;
          } else {
            logger.warn({ limit_value: commandArgs[limitIndex + 1] }, 'invalid_limit_value');
          }
        }
        break;

      case 'chat':
        if (commandArgs.length === 0) {
          logger.error({}, 'chat_missing_file_argument');
          console.error('Error: Conversation file is required');
          console.error('Usage: npm run bot -- chat --file <conversation.json>');
          process.exit(1);
        }

        // Parse --file argument
        const fileIndex = commandArgs.indexOf('--file');
        if (fileIndex === -1 || fileIndex + 1 >= commandArgs.length) {
          logger.error({}, 'chat_missing_file_flag');
          console.error('Error: --file flag with path is required');
          console.error('Usage: npm run bot -- chat --file <conversation.json>');
          process.exit(1);
        }

        const conversationFile = commandArgs[fileIndex + 1];
        
        try {
          const filePath = path.resolve(conversationFile);
          
          if (!fs.existsSync(filePath)) {
            logger.error({ filePath }, 'chat_file_not_found');
            console.error(`Error: Conversation file not found: ${filePath}`);
            process.exit(1);
          }

          const fileContent = fs.readFileSync(filePath, 'utf-8');
          const conversation = JSON.parse(fileContent);

          if (!conversation.chatHistory || !Array.isArray(conversation.chatHistory) || conversation.chatHistory.length === 0) {
            logger.error({ filePath }, 'chat_file_invalid_format');
            console.error('Error: File must contain { chatHistory: [...] } with at least one user message');
            process.exit(1);
          }

          // Validate last message is user type
          const lastMessage = conversation.chatHistory[conversation.chatHistory.length - 1];
          if (lastMessage.type !== 'user') {
            logger.error({ filePath, lastMessageType: lastMessage.type }, 'chat_file_invalid_last_message');
            console.error('Error: Last message in chatHistory must be of type "user"');
            process.exit(1);
          }

          canonicalCommand = 'chat';
          params.chatHistory = conversation.chatHistory;
          params.conversationId = conversation.conversationId || 'cli-' + Date.now();
          params.prompts = conversation.prompts || undefined;
          params._conversationFilePath = filePath;
        } catch (error) {
          logger.error(
            { error: error instanceof Error ? error.message : String(error) },
            'chat_file_parse_error'
          );
          console.error('Error: Failed to parse conversation file');
          process.exit(1);
        }
        break;

      case 'chunk':
        // chunk --strategy <asis|llm> [--size N] [--overlap M] <docId>
        if (commandArgs.length === 0) {
          logger.error({}, 'chunk_missing_arguments');
          console.error('Error: chunk command requires arguments');
          console.error('Usage: npm run bot -- chunk --strategy <asis|llm> [--size N] [--overlap M] <docId>');
          process.exit(1);
        }

        // Find --strategy flag
        const strategyIndex = commandArgs.indexOf('--strategy');
        if (strategyIndex === -1 || strategyIndex + 1 >= commandArgs.length) {
          logger.error({}, 'chunk_missing_strategy_flag');
          console.error('Error: --strategy flag is required');
          console.error('Usage: npm run bot -- chunk --strategy <asis|llm> [--size N] [--overlap M] <docId>');
          process.exit(1);
        }

        const strategy = commandArgs[strategyIndex + 1];
        if (!['asis', 'llm'].includes(strategy)) {
          logger.error({ strategy }, 'chunk_invalid_strategy');
          console.error(`Error: strategy must be either "asis" or "llm", got: ${strategy}`);
          process.exit(1);
        }

        // Find docId - should be the last non-flag argument
        let docId: string | undefined;
        for (let i = commandArgs.length - 1; i >= 0; i--) {
          if (!commandArgs[i].startsWith('--')) {
            docId = commandArgs[i];
            break;
          }
        }

        if (!docId) {
          logger.error({}, 'chunk_missing_doc_id');
          console.error('Error: docId is required');
          console.error('Usage: npm run bot -- chunk --strategy <asis|llm> [--size N] [--overlap M] <docId>');
          process.exit(1);
        }

        // Parse optional --size and --overlap flags
        const sizeIndex = commandArgs.indexOf('--size');
        if (sizeIndex !== -1 && sizeIndex + 1 < commandArgs.length) {
          const sizeValue = parseInt(commandArgs[sizeIndex + 1], 10);
          if (!isNaN(sizeValue)) {
            params.chunkSize = sizeValue;
          }
        }

        const overlapIndex = commandArgs.indexOf('--overlap');
        if (overlapIndex !== -1 && overlapIndex + 1 < commandArgs.length) {
          const overlapValue = parseInt(commandArgs[overlapIndex + 1], 10);
          if (!isNaN(overlapValue)) {
            params.overlapSize = overlapValue;
          }
        }

        canonicalCommand = 'chunkDocument';
        params.docId = docId;
        params.strategy = strategy;
        break;

      case 'createchunks':
        // createchunks [--strategy <asis|llm|markdown>] [--size N] [--overlap M] [--doc-ids ID,ID,...] [--dry-run|--full]
        {
          const hasDryRun = commandArgs.includes('--dry-run');
          const hasFull = commandArgs.includes('--full');

          // Validate mutual exclusivity
          if (hasDryRun && hasFull) {
            logger.error({}, 'createchunks_conflicting_flags');
            console.error('Error: --dry-run and --full are mutually exclusive');
            console.error('Usage: npm run bot -- createchunks [--strategy <asis|llm|markdown>] [--size N] [--overlap M] [--doc-ids ID,ID,...] [--dry-run|--full]');
            process.exit(1);
          }

          const strategyIndex = commandArgs.indexOf('--strategy');
          const strategyVal = strategyIndex !== -1 && strategyIndex + 1 < commandArgs.length ? commandArgs[strategyIndex + 1] : 'asis';
          
          if (!['asis', 'llm', 'markdown'].includes(strategyVal)) {
            logger.error({ strategy: strategyVal }, 'createchunks_invalid_strategy');
            console.error(`Error: strategy must be either "asis", "llm", or "markdown", got: ${strategyVal}`);
            process.exit(1);
          }

          const sizeIndex = commandArgs.indexOf('--size');
          if (sizeIndex !== -1 && sizeIndex + 1 < commandArgs.length) {
            const sizeValue = parseInt(commandArgs[sizeIndex + 1], 10);
            if (!isNaN(sizeValue)) {
              params.chunkSize = sizeValue;
            }
          }

          const overlapIndex = commandArgs.indexOf('--overlap');
          if (overlapIndex !== -1 && overlapIndex + 1 < commandArgs.length) {
            const overlapValue = parseInt(commandArgs[overlapIndex + 1], 10);
            if (!isNaN(overlapValue)) {
              params.overlapSize = overlapValue;
            }
          }

          const docIdsIndex = commandArgs.indexOf('--doc-ids');
          if (docIdsIndex !== -1 && docIdsIndex + 1 < commandArgs.length) {
            params.docIds = commandArgs[docIdsIndex + 1].split(',').map((id: string) => parseInt(id.trim(), 10)).filter((id: number) => !isNaN(id));
          }

          if (hasDryRun) {
            params.dryRun = true;
          }

          if (hasFull) {
            params.full = true;
          }

          canonicalCommand = 'createchunks';
          params.strategy = strategyVal;
        }
        break;

      case 'generateembeddings':
        // generateembeddings [--batch-size N] [--doc-ids ID,ID,...] [--dry-run|--full]
        {
          const hasDryRun = commandArgs.includes('--dry-run');
          const hasFull = commandArgs.includes('--full');

          // Validate mutual exclusivity
          if (hasDryRun && hasFull) {
            logger.error({}, 'generateembeddings_conflicting_flags');
            console.error('Error: --dry-run and --full are mutually exclusive');
            console.error('Usage: npm run bot -- generateembeddings [--batch-size N] [--doc-ids ID,ID,...] [--dry-run|--full]');
            process.exit(1);
          }

          const batchSizeIndex = commandArgs.indexOf('--batch-size');
          if (batchSizeIndex !== -1 && batchSizeIndex + 1 < commandArgs.length) {
            const batchValue = parseInt(commandArgs[batchSizeIndex + 1], 10);
            if (!isNaN(batchValue)) {
              params.batchSize = batchValue;
            }
          }

          const docIdsIndex = commandArgs.indexOf('--doc-ids');
          if (docIdsIndex !== -1 && docIdsIndex + 1 < commandArgs.length) {
            params.docIds = commandArgs[docIdsIndex + 1].split(',').map((id: string) => parseInt(id.trim(), 10)).filter((id: number) => !isNaN(id));
          }

          if (hasDryRun) {
            params.dryRun = true;
          }

          if (hasFull) {
            params.full = true;
          }

          canonicalCommand = 'generateembeddings';
        }
        break;

      case 'sync':
        // sync [--full|--dry-run]
        // Runs the complete pipeline: outline2db -> createchunks -> generateembeddings
        {
          const hasDryRun = commandArgs.includes('--dry-run');
          const hasFull = commandArgs.includes('--full');

          // Validate mutual exclusivity
          if (hasDryRun && hasFull) {
            logger.error({}, 'sync_conflicting_flags');
            console.error('Error: --dry-run and --full are mutually exclusive');
            console.error('Usage: npm run bot -- sync [--full|--dry-run]');
            process.exit(1);
          }

          if (hasDryRun) {
            params.dryRun = true;
          }

          if (hasFull) {
            params.full = true;
          }

          canonicalCommand = 'fullSync';
        }
        break;

      case '--help':
      case '-h':
      case 'help':
        printHelp();
        break;

      default:
        logger.error({ command }, 'unknown_command');
        console.error(`Error: Unknown command: ${command}`);
        printHelp();
        process.exit(1);
    }

    if (canonicalCommand) {
      const response = await executeCommand({
        command: canonicalCommand,
        params,
      });

      // Special handling for chat command: write updated conversation back to file
      if (canonicalCommand === 'chat' && response.success) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const filePath = (params as any)._conversationFilePath;
        if (filePath && response.data) {
          try {
            const fileContent = fs.readFileSync(filePath, 'utf-8');
            const conversation = JSON.parse(fileContent);

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const chatOutput = response.data as any;
            const tokensUsed = (chatOutput.metadata?.inputTokens || 0) + (chatOutput.metadata?.outputTokens || 0);
            const docsRetrieved = chatOutput.metadata?.docsRetrieved?.length || 0;
            
            // Update conversation with new messages
            conversation.chatHistory.push(...chatOutput.newMessages);
            
            // Add metadata about the last response (including query/response generation details)
            if (!conversation.metadata) {
              conversation.metadata = {};
            }
            conversation.metadata.lastUpdate = new Date().toISOString();
            conversation.metadata.lastResponse = {
              assistantMessage: chatOutput.assistantMessage,
              tokensUsed,
              docsRetrieved,
              // Include full prompting metadata for query and response generation
              systemQueryPrompt: chatOutput.metadata?.systemQueryPrompt,
              queryGenerationInput: chatOutput.metadata?.queryGenerationInput,
              queryGenerationMessages: chatOutput.metadata?.queryGenerationMessages,
              systemResponsePrompt: chatOutput.metadata?.systemResponsePrompt,
              responseGenerationInput: chatOutput.metadata?.responseGenerationInput,
              responseGenerationMessages: chatOutput.metadata?.responseGenerationMessages
            };

            // Write updated conversation back to file
            fs.writeFileSync(filePath, JSON.stringify(conversation, null, 2));
            
            logger.info(
              { filePath, tokensUsed, docsRetrieved, messageCount: conversation.chatHistory.length },
              'chat_conversation_updated'
            );
          } catch (error) {
            logger.error(
              { error: error instanceof Error ? error.message : String(error), 
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                filePath: (params as any)._conversationFilePath },
              'chat_file_write_error'
            );
            formatCliOutput(response, command);
          }
        }
      } else {
        formatCliOutput(response, command);
      }
    }
  } catch (error) {
    logger.error(
      { error: error instanceof Error ? error.message : String(error), command },
      'command_failed'
    );
    process.exit(1);
  }
}

function printHelp() {
  console.log(`
🤖 Bot CLI Tool

Usage: npm run bot <command> [options]

Outline Commands:
  outlinelist           List all documents from Outline (JSON Lines format)
  outlineview <id>      View the text content of an Outline document
  outline2db [--full] [--dry-run] Sync Outline documents to database

Database Commands:
  dblist                List all documents from the database (JSON Lines format)
  dbview <id>           View the content of a database document by ID

Eval Commands:
  evals list                                    List all evaluations
  evals ingest <query> <docId>                  Add new evaluation with input query and expected doc ID
  evals ingest <query> <docId> --mode vector-search|chat  Add eval with specific mode (default: vector-search)
  evals ingest <query> <docId> --update <id>   Update an existing evaluation
  evals run <evalId>                            Run a specific evaluation
  evals run all                                 Run all evaluations and show summary
  evals run <id1,id2,id3>                       Run specific evaluations by comma-separated IDs
  evals run <evalId|all|id1,id2,id3> --mode vector-search|chat  Run evals for specific mode

Vector Search Commands:
  vectorsearch "<query>" [--limit N]  Search for similar documents using vector embeddings
                        N defaults to VECTOR_SIMILARITY_N env var or 10

Chat Commands:
  chat --file <conversation.json>  Process chat interaction from conversation file
                        File must contain: { chatHistory: [], userMessage: string, conversationId?: string }

Chunking Commands:
  chunk --strategy <asis|llm> [--size N] [--overlap M] <docId>
                        Break document into chunks using specified strategy
                        asis:     Character-based chunking with fixed size and overlap
                        llm:      Semantic LLM-based chunking
                        markdown: Markdown-aware chunking with structure preservation
                        N:        Chunk size in characters (default: 1000)
                        M:        Overlap size in characters (default: 100)

Pipeline Commands:
  createchunks [--strategy <asis|llm|markdown>] [--size N] [--overlap M] [--doc-ids ID,ID,...] [--dry-run] [--full]
                        Create chunks for all marked documents or specific documents
                        --strategy:  Chunking strategy (default: asis)
                        --size:      Chunk size in characters
                        --overlap:   Overlap size in characters
                        --doc-ids:   Comma-separated document IDs to chunk
                        --dry-run:   Preview without making changes
                        --full:      Delete all chunks and rebuild from scratch

  generateembeddings [--batch-size N] [--doc-ids ID,ID,...] [--dry-run] [--full]
                        Generate embeddings for all chunks without embeddings
                        --batch-size: Chunks to process per batch (default: 10)
                        --doc-ids:    Comma-separated document IDs to embed
                        --dry-run:    Preview without making changes
                        --full:       Clear all embeddings and regenerate all

  sync [--full|--dry-run]
                        Run complete pipeline: outline2db -> createchunks -> generateembeddings
                        --dry-run:    Preview changes without making them
                        --full:       Full rebuild (delete all chunks/embeddings and resync)

Other Commands:
  backfill-parent-ids [--dry-run]  Backfill missing parentDocumentId values

  help, --help, -h      Show this help message

Examples:
  npm run bot outlinelist
  npm run bot outlineview doc123
  npm run bot outline2db
  npm run bot outline2db --dry-run
  npm run bot outline2db --full
  npm run bot dblist
  npm run bot dbview 1
  npm run bot evals list
  npm run bot evals ingest "find docs about auth" "auth-doc-id"
  npm run bot evals ingest "find docs about auth" "auth-doc-id" --update 1
  npm run bot evals run 1
  npm run bot evals run all
  npm run bot vectorsearch "machine learning" --limit 5
  npm run bot chat --file conversation.json
  npm run bot chunk --strategy asis doc123
  npm run bot chunk --strategy llm --size 2000 --overlap 200 doc456
  npm run bot sync
  npm run bot sync --dry-run
  npm run bot sync --full
`);
}

main().catch((error) => {
  logger.fatal({ error: error instanceof Error ? error.message : String(error) }, 'fatal_error');
  process.exit(1);
});
