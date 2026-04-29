'use client';

import { SyncDebugState } from '@/lib/actions/types';

interface ConfigDisplayProps {
  debugState: SyncDebugState | null;
  strategy: 'asis' | 'llm' | 'markdown';
}

export default function ConfigDisplay({ debugState, strategy }: ConfigDisplayProps) {
  if (!debugState?.config) return null;

  return (
    <div className="rounded border border-gray-200 bg-gray-50 p-4">
      <div className="mb-3 font-medium text-gray-900">Configuration (Read-Only)</div>
      <div className="grid grid-cols-3 gap-4 text-sm">
        <div>
          <div className="font-medium text-gray-600">Strategy</div>
          <div className={`mt-1 rounded px-2 py-1 ${strategy === 'asis' ? 'bg-blue-100 text-blue-900' : strategy === 'llm' ? 'bg-purple-100 text-purple-900' : 'bg-green-100 text-green-900'}`}>
            {strategy.toUpperCase()}
          </div>
        </div>
        {strategy === 'asis' && (
          <>
            <div>
              <div className="font-medium text-gray-600">Chunk Size</div>
              <div className="mt-1 text-gray-900">{debugState.config.asisChunkSize || 'N/A'}</div>
            </div>
            <div>
              <div className="font-medium text-gray-600">Overlap Size</div>
              <div className="mt-1 text-gray-900">{debugState.config.asisOverlapSize || 'N/A'}</div>
            </div>
          </>
        )}
        {strategy === 'markdown' && (
          <>
            <div>
              <div className="font-medium text-gray-600">Chunk Size</div>
              <div className="mt-1 text-gray-900">{debugState.config.asisChunkSize || 'N/A'}</div>
            </div>
            <div>
              <div className="font-medium text-gray-600">Overlap Size</div>
              <div className="mt-1 text-gray-900">{debugState.config.asisOverlapSize || 'N/A'}</div>
            </div>
          </>
        )}
        {strategy === 'llm' && (
          <>
            <div>
              <div className="font-medium text-gray-600">Min Chunk Size</div>
              <div className="mt-1 text-gray-900">{debugState.config.llmMinChunkSize || 'N/A'}</div>
            </div>
            <div>
              <div className="font-medium text-gray-600">Max Chunk Size</div>
              <div className="mt-1 text-gray-900">{debugState.config.llmMaxChunkSize || 'N/A'}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
