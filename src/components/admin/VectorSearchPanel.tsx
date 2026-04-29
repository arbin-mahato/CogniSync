'use client';

import { useState, useTransition } from 'react';
import AdminPopover from './AdminPopover';
import { executeVectorSearchAction, ingestEvalAction } from '@/app/admin/actions';
import { CommandResponse } from '@/lib/actions';

interface SearchResult {
  id: string;
  outlineDocId: string;
  similarity: number;
  docName: string;
}

interface SearchResponse extends CommandResponse {
  data?: {
    results: SearchResult[];
    limit: number;
    queryLength: number;
  };
}

export default function VectorSearchPanel() {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(10);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [addingEvalId, setAddingEvalId] = useState<string | null>(null);
  const [addingEvalMode, setAddingEvalMode] = useState<'vector-search' | 'chat' | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [selectedSearchResult, setSelectedSearchResult] = useState<SearchResult | null>(null);
  const [showSearchResultPopover, setShowSearchResultPopover] = useState(false);

  const handleSearch = () => {
    if (!query.trim()) {
      setError('Query cannot be empty');
      return;
    }

    startTransition(async () => {
      try {
        const response = (await executeVectorSearchAction(query, limit)) as SearchResponse;
        setResult(response);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search failed');
        setResult(null);
      }
    });
  };

  const handleAddAsEval = async (outlineDocId: string, mode: 'vector-search' | 'chat') => {
    if (!query.trim()) {
      setEvalError('Query cannot be empty');
      return;
    }

    setAddingEvalId(outlineDocId);
    setAddingEvalMode(mode);
    try {
      await ingestEvalAction(query, outlineDocId, mode);
      setEvalError(null);
      // Could show a success message here
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Failed to add eval');
    } finally {
      setAddingEvalId(null);
      setAddingEvalMode(null);
    }
  };

  const handleViewDocument = (result: SearchResult) => {
    setSelectedSearchResult(result);
    setShowSearchResultPopover(true);
  };

  const handleCloseSearchResultPopover = () => {
    setShowSearchResultPopover(false);
    setTimeout(() => setSelectedSearchResult(null), 300); // Wait for animation
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isPending) {
      handleSearch();
    }
  };

  return (
    <div className="flex-1 flex flex-col border-r border-gray-200">
      {/* Search Controls */}
      <div className="p-6 border-b border-gray-200 space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2 text-gray-700">Search Query</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Enter search query..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded bg-white text-black"
              disabled={isPending}
            />
            <button
              onClick={handleSearch}
              disabled={isPending}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isPending ? 'Searching...' : 'Search'}
            </button>
          </div>
        </div>

        <div className="flex items-end gap-4">
          <div>
            <label className="block text-sm font-medium mb-1 text-gray-700">Limit</label>
            <input
              type="number"
              value={limit}
              onChange={(e) => setLimit(Math.max(1, Math.min(100, parseInt(e.target.value) || 10)))}
              min="1"
              max="100"
              className="w-24 px-3 py-2 border border-gray-300 rounded bg-white text-black"
              disabled={isPending}
            />
          </div>
          <p className="text-xs text-gray-500">
            (or set VECTOR_SIMILARITY_N env var)
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
            {error}
          </div>
        )}

        {evalError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
            {evalError}
          </div>
        )}
      </div>

      {/* Results Table */}
      <div className="flex-1 overflow-auto">
        {result && !result.success && (
          <div className="p-6 text-red-700 text-sm">
            Error: {result.error}
          </div>
        )}

        {result && result.success && result.data && (
          <div>
            {result.data.results.length === 0 ? (
              <div className="p-6 text-gray-500 text-sm">No results found</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">#</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Document Name</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Document ID</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Similarity</th>
                    <th className="px-6 py-3 text-left font-semibold text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.results.map((r, idx) => (
                    <tr key={`search-result-${idx}`} className="border-b border-gray-200 hover:bg-gray-50">
                      <td className="px-6 py-3 text-gray-600">{idx + 1}</td>
                      <td className="px-6 py-3 text-gray-800 font-medium">
                        <button
                          onClick={() => handleViewDocument(r)}
                          className="text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {r.docName || 'Untitled'}
                        </button>
                      </td>
                      <td className="px-6 py-3 font-mono text-xs text-gray-600">
                        {r.outlineDocId.substring(0, 8)}...
                      </td>
                      <td className="px-6 py-3">
                        <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded font-semibold">
                          {(r.similarity * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAddAsEval(r.outlineDocId, 'vector-search')}
                            disabled={addingEvalId === r.outlineDocId || isPending}
                            className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {addingEvalId === r.outlineDocId && addingEvalMode === 'vector-search' ? 'Adding...' : 'Add Search Eval'}
                          </button>
                          <button
                            onClick={() => handleAddAsEval(r.outlineDocId, 'chat')}
                            disabled={addingEvalId === r.outlineDocId || isPending}
                            className="px-3 py-1 bg-purple-600 text-white text-xs rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {addingEvalId === r.outlineDocId && addingEvalMode === 'chat' ? 'Adding...' : 'Add Chat Eval'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {result.data.results.length > 0 && (
              <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-600">
                Showing {result.data.results.length} of {result.data.limit} results
              </div>
            )}
          </div>
        )}

        {!result && (
          <div className="p-6 text-gray-500 text-sm">
            Enter a search query and click Search to view results
          </div>
        )}
      </div>

      {/* Document Preview Popover */}
      {showSearchResultPopover && selectedSearchResult ? (
        <AdminPopover 
          data={selectedSearchResult}
          onClose={handleCloseSearchResultPopover}
          documentType="db"
        />
      ) : null}
    </div>
  );
}
