'use client';

import { useEffect, useState } from 'react';
import { getSyncDebugStateAction } from '@/app/admin/actions';
import { SyncDebugState } from '@/lib/actions/types';

type ChunkInfo = {
  id: number;
  documentId: number;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  charLength: number;
  embedded: boolean;
  embeddedAt?: string;
  createdAt: string;
  docName: string;
};

type EmbeddingFilter = 'all' | 'embedded' | 'skipped' | 'pending';

export default function ChunkStatusPanel() {
  const [debugState, setDebugState] = useState<SyncDebugState | null>(null);
  const [chunks, setChunks] = useState<ChunkInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterEmbedding, setFilterEmbedding] = useState<EmbeddingFilter>('all');
  const [filterDocName, setFilterDocName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadChunkStatus();
  }, []);

  const loadChunkStatus = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getSyncDebugStateAction();
      if (response.success && response.data) {
        const state = response.data as SyncDebugState;
        setDebugState(state);
        
        // Extract chunks from documents
        const allChunks: ChunkInfo[] = [];
        state.documents.list.forEach((doc) => {
          doc.chunks.forEach((chunk) => {
            allChunks.push({
              id: chunk.id,
              documentId: parseInt(doc.id),
              chunkIndex: chunk.chunkIndex,
              content: chunk.content,
              tokenCount: chunk.tokenCount || 0,
              charLength: chunk.charLength || 0,
              embedded: chunk.embedded,
              embeddedAt: chunk.embeddedAt,
              createdAt: chunk.createdAt,
              docName: doc.docName,
            });
          });
        });
        setChunks(allChunks);
      } else {
        setError(response.error || 'Failed to load chunk status');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  const getFilteredChunks = (): ChunkInfo[] => {
    let filtered = [...chunks];

    // Filter by embedding status
    if (filterEmbedding === 'embedded') {
      filtered = filtered.filter((c) => c.embedded);
    } else if (filterEmbedding === 'skipped') {
      filtered = filtered.filter((c) => !c.embedded);
    }

    // Filter by document name
    if (filterDocName) {
      filtered = filtered.filter((c) => c.docName.toLowerCase().includes(filterDocName.toLowerCase()));
    }

    // Filter by content search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((c) => c.content.toLowerCase().includes(term));
    }

    return filtered;
  };

  const getChunkPreview = (content: string, maxChars: number = 50): string => {
    return content.length > maxChars ? content.substring(0, maxChars) + '...' : content;
  };

  const getEmbeddingStatus = (chunk: ChunkInfo) => {
    if (chunk.embedded) {
      return <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-900 rounded">✓ Embedded</span>;
    }
    return <span className="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-900 rounded">✗ Skipped</span>;
  };

  const filteredChunks = getFilteredChunks();

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-gray-600">Loading chunk status...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-red-600 font-mono text-sm">Error: {error}</div>
      </div>
    );
  }

  if (!debugState) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-gray-500">No chunk status available</div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Header */}
      <div className="border-b border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900">Chunk Status</h2>
        <p className="text-sm text-gray-500 mt-1">
          Monitor chunk creation and embedding status
        </p>
      </div>

      {/* Stats */}
      <div className="border-b border-gray-200 p-6 bg-gray-50 grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Total Chunks</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{debugState.chunks.total}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Embedded</p>
          <p className="text-2xl font-bold text-green-700 mt-1">{debugState.chunks.embedded}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Skipped</p>
          <p className="text-2xl font-bold text-yellow-700 mt-1">{debugState.chunks.skipped}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Avg Tokens</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{debugState.chunks.avgTokensPerChunk}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Coverage %</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{debugState.chunks.embeddingCoverage}%</p>
        </div>
      </div>

      {/* Filters */}
      <div className="border-b border-gray-200 p-4 bg-gray-50 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center">
          <input
            type="text"
            placeholder="Search content..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded text-sm bg-white text-gray-900"
          />
          
          <input
            type="text"
            placeholder="Filter by document name..."
            value={filterDocName}
            onChange={(e) => setFilterDocName(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded text-sm bg-white text-gray-900"
          />

          <select
            value={filterEmbedding}
            onChange={(e) => setFilterEmbedding(e.target.value as EmbeddingFilter)}
            className="px-3 py-2 border border-gray-300 rounded text-sm bg-white text-gray-900"
          >
            <option value="all">All Chunks</option>
            <option value="embedded">Embedded Only</option>
            <option value="skipped">Skipped Only</option>
          </select>

          <button
            onClick={loadChunkStatus}
            className="ml-auto px-3 py-2 bg-blue-600 text-white rounded text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-xs font-mono border-collapse">
          <thead>
            <tr className="sticky top-0 bg-gray-100 border-b border-gray-300">
              <th className="px-4 py-2 text-left text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Document</th>
              <th className="px-4 py-2 text-center text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Index</th>
              <th className="px-4 py-2 text-left text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Content Preview</th>
              <th className="px-4 py-2 text-right text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Tokens</th>
              <th className="px-4 py-2 text-right text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Chars</th>
              <th className="px-4 py-2 text-center text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Status</th>
              <th className="px-4 py-2 text-left text-gray-900 font-semibold whitespace-nowrap">Embedded At</th>
            </tr>
          </thead>
          <tbody>
            {filteredChunks.map((chunk, idx) => (
              <tr
                key={idx}
                className="border-b border-gray-200 hover:bg-gray-50 transition-colors"
              >
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 overflow-hidden text-ellipsis max-w-xs">
                  {chunk.docName}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 text-center font-medium">
                  {chunk.chunkIndex}
                </td>
                <td className="px-4 py-2 text-gray-700 border-r border-gray-300 overflow-hidden text-ellipsis max-w-md" title={chunk.content}>
                  {getChunkPreview(chunk.content)}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 text-right font-medium">
                  {chunk.tokenCount}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 text-right font-medium">
                  {chunk.charLength}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300">
                  {getEmbeddingStatus(chunk)}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap">
                  {chunk.embeddedAt ? new Date(chunk.embeddedAt).toLocaleString() : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredChunks.length === 0 && (
          <div className="text-center text-gray-500 py-12">
            <p className="text-sm">No chunks match the current filters</p>
          </div>
        )}
      </div>
    </div>
  );
}
