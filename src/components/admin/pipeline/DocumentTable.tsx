'use client';

import { useState } from 'react';
import { DocumentWithChunkStatus } from '@/lib/actions/types';

type FilterStatus = 'all' | 'needs-chunking' | 'partial-embed' | 'fully-embed';
type FilterActive = 'all' | 'active' | 'deleted';
type SortField = 'id' | 'docName' | 'outlineDocId' | 'contentLength' | 'tokenCount' | 'chunkCount' | 'embeddingCoverage' | 'status';
type SortOrder = 'asc' | 'desc';

interface DocumentTableProps {
  documents: DocumentWithChunkStatus[];
  filterStatus: FilterStatus;
  filterActive: FilterActive;
  searchTerm: string;
  onFilterStatusChange: (value: FilterStatus) => void;
  onFilterActiveChange: (value: FilterActive) => void;
  onSearchChange: (value: string) => void;
  onRowClick?: (doc: DocumentWithChunkStatus) => void;
}

export default function DocumentTable({
  documents,
  filterStatus,
  filterActive,
  searchTerm,
  onFilterStatusChange,
  onFilterActiveChange,
  onSearchChange,
  onRowClick,
}: DocumentTableProps) {
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      // Toggle sort order if clicking the same field
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      // Set new field and default to ascending
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const getSortIndicator = (field: SortField) => {
    if (sortField !== field) return ' ⇅';
    return sortOrder === 'asc' ? ' ↑' : ' ↓';
  };
  const getEmbeddingPercentage = (doc: DocumentWithChunkStatus): number => {
    if (!doc.chunks || doc.chunks.length === 0) return 0;
    const embedded = doc.chunks.filter((c) => c.embedded).length;
    return Math.round((embedded / doc.chunks.length) * 100);
  };

  const getStatusBadge = (doc: DocumentWithChunkStatus): string => {
    if (doc.needsChunking) return 'Needs Chunking';
    if (!doc.chunks || doc.chunks.length === 0) return 'No Chunks';
    const embedded = doc.chunks.filter((c) => c.embedded).length;
    if (embedded === 0) return 'No Embeddings';
    if (embedded === doc.chunks.length) return 'Complete';
    return 'Partial Embedding';
  };

  const getStatusColor = (doc: DocumentWithChunkStatus): string => {
    if (doc.needsChunking) return 'bg-yellow-100 text-yellow-800';
    if (!doc.chunks || doc.chunks.length === 0) return 'bg-gray-100 text-gray-800';
    const embedded = doc.chunks.filter((c) => c.embedded).length;
    if (embedded === 0) return 'bg-blue-100 text-blue-800';
    if (embedded === doc.chunks.length) return 'bg-green-100 text-green-800';
    return 'bg-blue-100 text-blue-800';
  };

  const getFilteredDocuments = (): DocumentWithChunkStatus[] => {
    const filtered = documents.filter((doc) => {
      if (searchTerm && !doc.docName.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }

      if (filterStatus !== 'all') {
        if (filterStatus === 'needs-chunking' && !doc.needsChunking) return false;
        if (filterStatus === 'partial-embed' && (doc.needsChunking || !doc.chunks || doc.chunks.length === 0)) {
          return false;
        }
        if (filterStatus === 'partial-embed') {
          const embedded = doc.chunks?.filter((c) => c.embedded).length || 0;
          if (embedded === 0 || embedded === doc.chunks?.length) return false;
        }
        if (filterStatus === 'fully-embed' && (!doc.chunks || doc.chunks.length === 0)) return false;
        if (filterStatus === 'fully-embed') {
          const embedded = doc.chunks?.filter((c) => c.embedded).length || 0;
          if (embedded !== doc.chunks?.length) return false;
        }
      }

      if (filterActive === 'active' && !doc.active) return false;
      if (filterActive === 'deleted' && doc.active) return false;

      return true;
    });

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      let aVal: string | number = '';
      let bVal: string | number = '';

      switch (sortField) {
        case 'id':
          aVal = parseInt(a.id) || 0;
          bVal = parseInt(b.id) || 0;
          break;
        case 'docName':
          aVal = a.docName.toLowerCase();
          bVal = b.docName.toLowerCase();
          break;
        case 'outlineDocId':
          aVal = a.outlineDocId.toLowerCase();
          bVal = b.outlineDocId.toLowerCase();
          break;
        case 'contentLength':
          aVal = a.contentLength || 0;
          bVal = b.contentLength || 0;
          break;
        case 'tokenCount':
          aVal = a.tokenCount || 0;
          bVal = b.tokenCount || 0;
          break;
        case 'chunkCount':
          aVal = a.chunkCount || 0;
          bVal = b.chunkCount || 0;
          break;
        case 'embeddingCoverage':
          aVal = a.embeddingCoverage || 0;
          bVal = b.embeddingCoverage || 0;
          break;
        case 'status':
          aVal = getStatusBadge(a).toLowerCase();
          bVal = getStatusBadge(b).toLowerCase();
          break;
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  };

  const filteredDocs = getFilteredDocuments();

  return (
    <div className="rounded border border-gray-200 bg-white p-4">
      <div className="mb-4 font-medium text-gray-900">Document Status</div>

      <div className="mb-4 flex gap-4">
        <input
          type="text"
          placeholder="Search documents..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="flex-1 rounded border border-gray-200 px-3 py-2 text-sm"
        />
        <select
          value={filterStatus}
          onChange={(e) => onFilterStatusChange(e.target.value as FilterStatus)}
          className="rounded border border-gray-200 px-3 py-2 text-sm"
        >
          <option value="all">All Status</option>
          <option value="needs-chunking">Needs Chunking</option>
          <option value="partial-embed">Partial Embedding</option>
          <option value="fully-embed">Fully Embedded</option>
        </select>
        <select
          value={filterActive}
          onChange={(e) => onFilterActiveChange(e.target.value as FilterActive)}
          className="rounded border border-gray-200 px-3 py-2 text-sm"
        >
          <option value="all">All Documents</option>
          <option value="active">Active Only</option>
          <option value="deleted">Deleted Only</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200">
              <th 
                className="cursor-pointer px-3 py-2 text-left font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('id')}
                title="Click to sort by Document ID"
              >
                ID{getSortIndicator('id')}
              </th>
              <th 
                className="cursor-pointer px-3 py-2 text-left font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('docName')}
                title="Click to sort by Document Name"
              >
                Document Name{getSortIndicator('docName')}
              </th>
              <th 
                className="cursor-pointer px-3 py-2 text-left font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('outlineDocId')}
                title="Click to sort by Outline ID"
              >
                Outline ID{getSortIndicator('outlineDocId')}
              </th>
              <th 
                className="cursor-pointer px-3 py-2 text-right font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('contentLength')}
                title="Click to sort by Content Length"
              >
                Content Length{getSortIndicator('contentLength')}
              </th>
              <th 
                className="cursor-pointer px-3 py-2 text-right font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('tokenCount')}
                title="Click to sort by Tokens"
              >
                Tokens{getSortIndicator('tokenCount')}
              </th>
              <th 
                className="cursor-pointer px-3 py-2 text-right font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('chunkCount')}
                title="Click to sort by Chunks"
              >
                Chunks{getSortIndicator('chunkCount')}
              </th>
              <th 
                className="cursor-pointer px-3 py-2 text-right font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('embeddingCoverage')}
                title="Click to sort by Coverage"
              >
                Coverage{getSortIndicator('embeddingCoverage')}
              </th>
              <th 
                className="cursor-pointer px-3 py-2 text-left font-medium text-gray-600 hover:bg-gray-50 select-none"
                onClick={() => handleSort('status')}
                title="Click to sort by Status"
              >
                Status{getSortIndicator('status')}
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredDocs.map((doc) => (
              <tr
                key={doc.id}
                onClick={() => onRowClick?.(doc)}
                className="cursor-pointer border-b border-gray-100 hover:bg-gray-50"
              >
                <td className="px-3 py-2 font-mono text-xs text-gray-500">{doc.id}</td>
                <td className="px-3 py-2">{doc.docName}</td>
                <td className="px-3 py-2 font-mono text-xs text-gray-500">{doc.outlineDocId}</td>
                <td className="px-3 py-2 text-right text-gray-600">{doc.contentLength ? (doc.contentLength / 1024).toFixed(1) : '0'} KB</td>
                <td className="px-3 py-2 text-right text-gray-600">{doc.tokenCount || 0}</td>
                <td className="px-3 py-2 text-right text-gray-600">{doc.chunks?.length || 0}</td>
                <td className="px-3 py-2 text-right text-gray-600">{getEmbeddingPercentage(doc)}%</td>
                <td className="px-3 py-2">
                  <span className={`rounded px-2 py-1 text-xs font-medium ${getStatusColor(doc)}`}>
                    {getStatusBadge(doc)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredDocs.length === 0 && <div className="p-4 text-center text-sm text-gray-500">No documents found</div>}
      </div>
    </div>
  );
}
