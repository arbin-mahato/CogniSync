'use client';

import { useState } from 'react';
import { executeCommandWithParamsAction } from '@/app/admin/actions';

interface StepResult {
  label: string;
  success: boolean;
  summary?: Record<string, unknown>;
  error?: string;
  timestamp: string;
  duration?: number;
}

export default function PipelineControlPanel() {
  const [dryRun, setDryRun] = useState(true);
  const [full, setFull] = useState(false);
  const [strategy, setStrategy] = useState<'asis' | 'llm'>('asis');
  const [chunkSize, setChunkSize] = useState<number>(1000);
  const [overlapSize, setOverlapSize] = useState<number>(100);
  
  const [isExecuting, setIsExecuting] = useState(false);
  const [results, setResults] = useState<StepResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const executeStep = async (stepCommand: string, stepLabel: string, params: Record<string, unknown>) => {
    const startTime = Date.now();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const response = await executeCommandWithParamsAction(stepCommand as any, params);
      
      if (!response.success) {
        return {
          label: stepLabel,
          success: false,
          error: response.error || `${stepLabel} failed`,
          timestamp: new Date().toISOString(),
          duration: Date.now() - startTime,
        };
      }

      return {
        label: stepLabel,
        success: true,
        summary: response.summary,
        timestamp: new Date().toISOString(),
        duration: Date.now() - startTime,
      };
    } catch (err) {
      return {
        label: stepLabel,
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
        timestamp: new Date().toISOString(),
        duration: Date.now() - startTime,
      };
    }
  };

  const handleStep = async (stepCommand: string, stepLabel: string) => {
    setIsExecuting(true);
    setError(null);
    setResults([]);

    try {
      const params: Record<string, unknown> = { dryRun, full };
      
      if (stepCommand === 'createchunks') {
        params.strategy = strategy;
        params.chunkSize = chunkSize;
        params.overlapSize = overlapSize;
      }

      const result = await executeStep(stepCommand, stepLabel, params);
      setResults([result]);
      
      if (!result.success) {
        setError(result.error || 'Step failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleFullSync = async () => {
    setIsExecuting(true);
    setError(null);
    setResults([]);

    try {
      const params: Record<string, unknown> = { dryRun, full };
      
      // Execute all steps sequentially
      const step1 = await executeStep('syncToDb', 'Step 1: Sync Outline → DB', params);
      setResults([step1]);
      
      if (!step1.success) {
        setError('Step 1 failed, stopping pipeline');
        return;
      }

      const step2 = await executeStep('createchunks', 'Step 2: Create Chunks', { 
        ...params, 
        strategy, 
        chunkSize, 
        overlapSize 
      });
      setResults([step1, step2]);
      
      if (!step2.success) {
        setError('Step 2 failed, stopping pipeline');
        return;
      }

      const step3 = await executeStep('generateembeddings', 'Step 3: Generate Embeddings', params);
      setResults([step1, step2, step3]);
      
      if (!step3.success) {
        setError('Step 3 failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Header */}
      <div className="border-b border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900">Sync Pipeline Control</h2>
        <p className="text-sm text-gray-500 mt-1">
          Execute individual steps or run the complete 3-step pipeline
        </p>
      </div>

      {/* Options */}
      <div className="border-b border-gray-200 p-6 bg-gray-50 space-y-4">
        {/* Global Options */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">Global Options</h3>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={dryRun}
                onChange={(e) => setDryRun(e.target.checked)}
                disabled={isExecuting}
                className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
              />
              <span className="text-sm font-medium text-gray-700">Dry Run (no changes)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={full}
                onChange={(e) => setFull(e.target.checked)}
                disabled={isExecuting}
                className="w-4 h-4 rounded border-gray-300 text-red-600 cursor-pointer"
              />
              <span className="text-sm font-medium text-gray-700">Full Reset</span>
            </label>
          </div>
        </div>

        {/* Chunking Options */}
        <div className="space-y-3 pt-3 border-t border-gray-300">
          <h3 className="text-sm font-semibold text-gray-700">Chunking Options</h3>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Strategy</label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as 'asis' | 'llm')}
                disabled={isExecuting}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded bg-white text-gray-900"
              >
                <option value="asis">Character-based (asis)</option>
                <option value="llm">LLM-based (llm)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Chunk Size</label>
              <input
                type="number"
                value={chunkSize}
                onChange={(e) => setChunkSize(parseInt(e.target.value))}
                disabled={isExecuting}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded bg-white text-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Overlap Size</label>
              <input
                type="number"
                value={overlapSize}
                onChange={(e) => setOverlapSize(parseInt(e.target.value))}
                disabled={isExecuting}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded bg-white text-gray-900"
              />
            </div>
          </div>
        </div>

        {/* Action Buttons */}
                <div className="space-y-3 pt-3 border-t border-gray-300">
          <h3 className="text-sm font-semibold text-gray-700">Execute Steps</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleStep('syncToDb', 'Step 1: Sync Outline → DB')}
              disabled={isExecuting}
              className="px-3 py-2 bg-blue-600 text-white rounded text-sm font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              Step 1: Sync Data
            </button>
            <button
              onClick={() => handleStep('createchunks', 'Step 2: Create Chunks')}
              disabled={isExecuting}
              className="px-3 py-2 bg-blue-600 text-white rounded text-sm font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              Step 2: Chunk Data
            </button>
            <button
              onClick={() => handleStep('generateembeddings', 'Step 3: Generate Embeddings')}
              disabled={isExecuting}
              className="px-3 py-2 bg-blue-600 text-white rounded text-sm font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              Step 3: Embed
            </button>
            <button
              onClick={handleFullSync}
              disabled={isExecuting}
              className="px-3 py-2 bg-green-600 text-white rounded text-sm font-medium hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              Run Full Pipeline
            </button>
          </div>
        </div>
      </div>

      {/* Results Area */}
      <div className="flex-1 overflow-auto p-6">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded p-4 mb-4">
            <p className="text-sm font-medium text-red-900">Error</p>
            <p className="text-sm text-red-700 mt-1">{error}</p>
          </div>
        )}

        {results.length > 0 && (
          <div className="space-y-4">
            {results.map((result, idx) => (
              <div
                key={idx}
                className={`rounded border-2 p-4 ${
                  result.success
                    ? 'border-green-200 bg-green-50'
                    : 'border-red-200 bg-red-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className={`text-sm font-semibold ${result.success ? 'text-green-900' : 'text-red-900'}`}>
                    {result.success ? '✓' : '✗'} {result.label}
                  </p>
                  {result.duration && (
                    <p className={`text-xs ${result.success ? 'text-green-700' : 'text-red-700'}`}>
                      {(result.duration / 1000).toFixed(2)}s
                    </p>
                  )}
                </div>
                
                {result.error && (
                  <p className="text-sm text-red-700 mt-2">{result.error}</p>
                )}

                {result.success && result.summary && (
                  <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                    {Object.entries(result.summary).map(([key, value]) => (
                      <div key={key} className={`rounded p-2 ${result.success ? 'bg-green-100' : 'bg-red-100'}`}>
                        <p className={`font-medium ${result.success ? 'text-green-900' : 'text-red-900'}`}>
                          {key}
                        </p>
                        <p className={`font-bold text-lg ${result.success ? 'text-green-700' : 'text-red-700'}`}>
                          {String(value)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!isExecuting && results.length === 0 && !error && (
          <div className="text-center text-gray-500 py-12">
            <p className="text-sm">Select a step above or run the full pipeline to begin</p>
          </div>
        )}

        {isExecuting && (
          <div className="text-center text-gray-600 py-12">
            <div className="inline-block">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
              <p className="text-sm">Executing pipeline step...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
