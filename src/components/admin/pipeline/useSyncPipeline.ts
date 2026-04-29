import { useEffect, useState } from 'react';
import { executeCommandWithParamsAction, getSyncDebugStateAction } from '@/app/admin/actions';
import { CommandResponse, SyncDebugState } from '@/lib/actions/types';

interface ActionResult {
  label: string;
  success: boolean;
  duration: number;
  error?: string;
  summary?: Record<string, unknown>;
}

export function useSyncPipeline() {
  const [debugState, setDebugState] = useState<SyncDebugState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [results, setResults] = useState<ActionResult[]>([]);
  const [strategy, setStrategy] = useState<'asis' | 'llm' | 'markdown'>('asis');
  const [chunkSize, setChunkSize] = useState<number>(1000);
  const [overlapSize, setOverlapSize] = useState<number>(100);

  useEffect(() => {
    loadDebugState();
  }, []);

  const loadDebugState = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getSyncDebugStateAction();
      if (response.success && response.data) {
        setDebugState(response.data as SyncDebugState);
        const config = (response.data as SyncDebugState).config;
        if (config) {
          setStrategy(config.strategy);
          setChunkSize(config.asisChunkSize || 1000);
          setOverlapSize(config.asisOverlapSize || 100);
        }
      } else {
        setError(response.error || 'Failed to load debug state');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  const executeStep = async (
    command: string,
    label: string,
    params: Record<string, unknown>
  ): Promise<ActionResult> => {
    const startTime = Date.now();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = (await executeCommandWithParamsAction(command as any, params)) as CommandResponse;
      const duration = (Date.now() - startTime) / 1000;

      if (result.success) {
        await loadDebugState();
        return {
          label,
          success: true,
          duration,
          summary: result.summary,
        };
      } else {
        return {
          label,
          success: false,
          duration,
          error: result.error || `${label} failed`,
        };
      }
    } catch (err) {
      const duration = (Date.now() - startTime) / 1000;
      return {
        label,
        success: false,
        duration,
        error: err instanceof Error ? err.message : 'Unknown error',
      };
    }
  };

  const handleStep = async (stepCommand: string, stepLabel: string, dryRun: boolean) => {
    setIsExecuting(true);
    setError(null);
    setResults([]);

    try {
      const params: Record<string, unknown> = { dryRun };

      if (stepCommand === 'createchunks') {
        params.strategy = strategy;
        params.chunkSize = chunkSize;
        params.overlapSize = overlapSize;
      }

      const result = await executeStep(stepCommand, stepLabel, params);
      setResults([result]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleFullSync = async (dryRun: boolean) => {
    setIsExecuting(true);
    setError(null);
    setResults([]);

    try {
      const allResults: ActionResult[] = [];

      let result = await executeStep('syncToDb', 'Step 1: Sync to DB', { dryRun });
      allResults.push(result);
      if (!result.success) {
        setResults(allResults);
        return;
      }

      result = await executeStep('createchunks', 'Step 2: Create Chunks', {
        dryRun,
        strategy,
        chunkSize,
        overlapSize,
      });
      allResults.push(result);
      if (!result.success) {
        setResults(allResults);
        return;
      }

      result = await executeStep('generateembeddings', 'Step 3: Generate Embeddings', { dryRun });
      allResults.push(result);

      setResults(allResults);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsExecuting(false);
    }
  };

  return {
    debugState,
    isLoading,
    error,
    isExecuting,
    results,
    strategy,
    chunkSize,
    overlapSize,
    setStrategy,
    setChunkSize,
    setOverlapSize,
    loadDebugState,
    handleStep,
    handleFullSync,
  };
}
