'use client';

import { useState, useTransition } from 'react';
import AdminPopover from './AdminPopover';
import { executeVectorSearchAction, ingestEvalAction } from '@/app/admin/actions';
import { CommandResponse } from '@/lib/actions';
import { Search, List, Database, ExternalLink, Plus, Loader2, Info } from 'lucide-react';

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
    setTimeout(() => setSelectedSearchResult(null), 300);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isPending) {
      handleSearch();
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#09090b]">
      {/* Search Header */}
      <div className="p-8 border-b border-white/10 bg-zinc-950/50 space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center">
            <Search className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Semantic Vector Search</h2>
            <p className="text-xs text-zinc-500 font-medium">Query the pgvector index directly to test retrieval accuracy</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Search Query</label>
            <div className="relative group">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Describe what you're looking for..."
                className="w-full pl-4 pr-12 py-3 bg-white/[0.02] border border-white/10 rounded-xl text-white placeholder-zinc-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                disabled={isPending}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-700 group-focus-within:text-indigo-500 transition-colors">
                <Search className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Top K Results</label>
            <div className="flex gap-3">
              <input
                type="number"
                value={limit}
                onChange={(e) => setLimit(Math.max(1, Math.min(100, parseInt(e.target.value) || 10)))}
                min="1"
                max="100"
                className="w-full px-4 py-3 bg-white/[0.02] border border-white/10 rounded-xl text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all font-mono text-sm"
                disabled={isPending}
              />
              <button
                onClick={handleSearch}
                disabled={isPending || !query.trim()}
                className="px-6 py-3 bg-indigo-600 text-white font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 transition-all flex items-center gap-2 shadow-lg shadow-indigo-600/10"
              >
                {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
              </button>
            </div>
          </div>
        </div>

        {(error || evalError) && (
          <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl text-red-400 text-xs font-medium flex items-center gap-3">
            <Info className="w-4 h-4" />
            {error || evalError}
          </div>
        )}
      </div>

      {/* Results View */}
      <div className="flex-1 overflow-auto bg-[#0c0c0e]">
        {result && result.success && result.data && (
          <div className="animate-fade-in">
            {result.data.results.length === 0 ? (
              <div className="p-12 text-center text-zinc-700">
                <Database className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p className="text-sm font-medium">No semantically similar documents found.</p>
              </div>
            ) : (
              <div className="p-6">
                <div className="mb-4 text-[10px] font-bold text-zinc-600 uppercase tracking-widest flex items-center justify-between">
                  <span>Found {result.data.results.length} matches</span>
                  <span>Latency: {(result.data.queryLength / 1000).toFixed(2)}ms (virtual)</span>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {result.data.results.map((r, idx) => (
                    <div key={`search-result-${idx}`} className="group p-4 bg-white/[0.02] border border-white/5 rounded-2xl hover:border-indigo-500/30 hover:bg-indigo-500/[0.02] transition-all flex items-center justify-between gap-6">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-white/5 flex items-center justify-center text-[10px] font-bold text-zinc-500">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <button
                            onClick={() => handleViewDocument(r)}
                            className="text-sm font-bold text-white hover:text-indigo-400 transition-colors flex items-center gap-2 truncate"
                          >
                            {r.docName || 'Untitled Document'}
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </button>
                          <div className="text-[10px] text-zinc-600 font-mono mt-1">
                            UUID: {r.outlineDocId.substring(0, 16)}...
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest mb-1">Similarity</p>
                          <div className="px-2 py-1 rounded bg-indigo-500/10 text-indigo-400 font-mono text-[11px] font-bold border border-indigo-500/20">
                            {(r.similarity * 100).toFixed(2)}%
                          </div>
                        </div>
                        
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAddAsEval(r.outlineDocId, 'vector-search')}
                            disabled={addingEvalId === r.outlineDocId || isPending}
                            className="p-2 bg-white/5 hover:bg-white/10 text-zinc-400 rounded-lg transition-all"
                            title="Add as Search Eval"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleAddAsEval(r.outlineDocId, 'chat')}
                            disabled={addingEvalId === r.outlineDocId || isPending}
                            className="p-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-lg transition-all"
                            title="Add as Chat Eval"
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {!result && !isPending && (
          <div className="h-full flex flex-col items-center justify-center text-zinc-700 opacity-50 border-2 border-dashed border-white/5 m-8 rounded-3xl">
            <List className="w-12 h-12 mb-4" />
            <p className="text-sm font-medium">Ready for semantic inspection</p>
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
