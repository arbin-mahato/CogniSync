'use client';

import { useState } from 'react';
import { executeSyncAction } from '@/app/admin/actions';

interface SyncResult {
  created: number;
  updated: number;
  deleted: number;
  errors: number;
  timestamp: string;
  duration?: number;
}

export default function SyncPanel() {
  const [dryRun, setDryRun] = useState(true);
  const [full, setFull] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSync = async () => {
    setIsExecuting(true);
    setError(null);
    setResult(null);

    try {
      const response = await executeSyncAction(dryRun, full);
      
      if (!response.success) {
        setError(response.error || 'Sync failed');
      } else {
        const summary = (response.summary || {}) as unknown as SyncResult;
        setResult(summary);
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
        <h2 className="text-xl font-semibold text-gray-900">Sync Outline to Database</h2>
        <p className="text-sm text-gray-500 mt-1">
          Synchronize documents from Outline to the local database
        </p>
      </div>

      {/* Controls */}
      <div className="border-b border-gray-200 p-6 bg-gray-50">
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
            <span className="text-sm font-medium text-gray-700">Full Reset (delete all, then sync)</span>
          </label>

          <button
            onClick={handleSync}
            disabled={isExecuting}
            className="ml-auto px-4 py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isExecuting ? 'Syncing...' : full ? 'Full Sync' : 'Sync'}
          </button>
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

        {result && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded p-4">
              <p className="text-sm font-medium text-blue-900">
                Sync {dryRun ? '(Dry Run)' : 'Completed Successfully'}
              </p>
              {result.duration && (
                <p className="text-xs text-blue-700 mt-1">
                  Duration: {(result.duration / 1000).toFixed(2)}s
                </p>
              )}
            </div>

            {/* Summary Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-green-50 border border-green-200 rounded p-4">
                <p className="text-xs font-medium text-green-900 uppercase tracking-wide">Created</p>
                <p className="text-2xl font-bold text-green-700 mt-2">{result.created}</p>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded p-4">
                <p className="text-xs font-medium text-blue-900 uppercase tracking-wide">Updated</p>
                <p className="text-2xl font-bold text-blue-700 mt-2">{result.updated}</p>
              </div>

              <div className="bg-red-50 border border-red-200 rounded p-4">
                <p className="text-xs font-medium text-red-900 uppercase tracking-wide">Deleted</p>
                <p className="text-2xl font-bold text-red-700 mt-2">{result.deleted}</p>
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded p-4">
                <p className="text-xs font-medium text-yellow-900 uppercase tracking-wide">Errors</p>
                <p className="text-2xl font-bold text-yellow-700 mt-2">{result.errors}</p>
              </div>
            </div>

            {/* Timestamp */}
            <div className="text-xs text-gray-500 text-right">
              Synced at: {new Date(result.timestamp).toLocaleString()}
            </div>
          </div>
        )}

        {!result && !error && !isExecuting && (
          <div className="text-center text-gray-500 py-12">
            <p className="text-sm">Configure options above and click &quot;Sync&quot; to begin</p>
          </div>
        )}

        {isExecuting && (
          <div className="text-center text-gray-600 py-12">
            <div className="inline-block">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
              <p className="text-sm">Syncing documents...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
