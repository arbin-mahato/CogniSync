'use client';

import { useEffect, useState } from 'react';
import { getSyncDebugStateAction } from '@/app/admin/actions';
import { SyncDebugState, DocumentWithChunkStatus } from '@/lib/actions/types';

type FilterStatus = 'all' | 'needs-chunking' | 'partial-embed' | 'fully-embed';
type FilterActive = 'all' | 'active' | 'deleted';

export default function DocumentStatusPanel() {
  const [debugState, setDebugState] = useState<SyncDebugState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterActive, setFilterActive] = useState<FilterActive>('all');
  const [searchTerm, setSearchTerm] = useState('');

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
      } else {
        setError(response.error || 'Failed to load debug state');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  const getFilteredDocuments = (): DocumentWithChunkStatus[] => {
    if (!debugState) return [];

    let docs = [...debugState.documents.list];

    // Filter by active/deleted status
    if (filterActive === 'active') {
      docs = docs.filter((d) => d.active && !d.deleted);
    } else if (filterActive === 'deleted') {
      docs = docs.filter((d) => d.deleted);
    }

    // Filter by chunking/embedding status
    if (filterStatus === 'needs-chunking') {
      docs = docs.filter((d) => d.needsChunking);
    } else if (filterStatus === 'partial-embed') {
      docs = docs.filter((d) => d.embeddingCoverage > 0 && d.embeddingCoverage < 100);
    } else if (filterStatus === 'fully-embed') {
      docs = docs.filter((d) => d.embeddingCoverage === 100);
    }

    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      docs = docs.filter((d) => 
        d.docName.toLowerCase().includes(term) || 
        d.outlineDocId.toLowerCase().includes(term)
      );
    }

    return docs;
  };

  const filteredDocs = getFilteredDocuments();
  const statusBadge = (doc: DocumentWithChunkStatus) => {
    if (doc.needsChunking) {
      return <span className="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-900 rounded">Needs Chunking</span>;
    }
    if (doc.embeddingCoverage === 100) {
      return <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-900 rounded">Fully Embedded</span>;
    }
    if (doc.embeddingCoverage > 0) {
      return <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-900 rounded">Partially Embedded</span>;
    }
    return <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-900 rounded">No Chunks</span>;
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-gray-600">Loading document status...</div>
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
        <div className="text-gray-500">No debug state available</div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Header */}
      <div className="border-b border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900">Document Status</h2>
        <p className="text-sm text-gray-500 mt-1">
          Track document progress through the sync pipeline
        </p>
      </div>

      {/* Stats */}
      <div className="border-b border-gray-200 p-6 bg-gray-50 grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Total Documents</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{debugState.documents.total}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Needs Chunking</p>
          <p className="text-2xl font-bold text-yellow-700 mt-1">{debugState.documents.needsChunking}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Partially Embedded</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{debugState.documents.partialEmbedded}</p>
        </div>
        <div className="rounded border border-gray-300 p-3">
          <p className="text-xs font-medium text-gray-700">Fully Embedded</p>
          <p className="text-2xl font-bold text-green-700 mt-1">{debugState.documents.fullEmbedded}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="border-b border-gray-200 p-4 bg-gray-50 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center">
          <input
            type="text"
            placeholder="Search by name or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded text-sm bg-white text-gray-900"
          />
          
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
            className="px-3 py-2 border border-gray-300 rounded text-sm bg-white text-gray-900"
          >
            <option value="all">All Status</option>
            <option value="needs-chunking">Needs Chunking</option>
            <option value="partial-embed">Partially Embedded</option>
            <option value="fully-embed">Fully Embedded</option>
          </select>

          <select
            value={filterActive}
            onChange={(e) => setFilterActive(e.target.value as FilterActive)}
            className="px-3 py-2 border border-gray-300 rounded text-sm bg-white text-gray-900"
          >
            <option value="all">All Documents</option>
            <option value="active">Active Only</option>
            <option value="deleted">Deleted Only</option>
          </select>

          <button
            onClick={loadDebugState}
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
              <th className="px-4 py-2 text-left text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Name</th>
              <th className="px-4 py-2 text-left text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Outline ID</th>
              <th className="px-4 py-2 text-right text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Size (KB)</th>
              <th className="px-4 py-2 text-center text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Chunks</th>
              <th className="px-4 py-2 text-center text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Embedded %</th>
              <th className="px-4 py-2 text-center text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredDocs.map((doc, idx) => (
              <tr
                key={idx}
                className="border-b border-gray-200 hover:bg-gray-50 transition-colors"
              >
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 overflow-hidden text-ellipsis max-w-xs">
                  {doc.docName}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 overflow-hidden text-ellipsis max-w-sm">
                  {doc.outlineDocId}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 text-right">
                  {(doc.contentLength / 1024).toFixed(2)}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 text-center font-medium">
                  {doc.chunkCount}
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 text-center font-medium">
                  {doc.embeddingCoverage}%
                </td>
                <td className="px-4 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300">
                  {statusBadge(doc)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredDocs.length === 0 && (
          <div className="text-center text-gray-500 py-12">
            <p className="text-sm">No documents match the current filters</p>
          </div>
        )}
      </div>
    </div>
  );
}
