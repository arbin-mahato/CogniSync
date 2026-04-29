'use client';

import { useState } from 'react';
import { DocumentWithChunkStatus } from '@/lib/actions/types';
import { Search, ChevronUp, ChevronDown, ChevronsUpDown, Filter } from 'lucide-react';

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
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronsUpDown className="w-3 h-3 opacity-30" />;
    return sortOrder === 'asc' ? <ChevronUp className="w-3 h-3 text-indigo-400" /> : <ChevronDown className="w-3 h-3 text-indigo-400" />;
  };

  const getEmbeddingPercentage = (doc: DocumentWithChunkStatus): number => {
    if (!doc.chunks || doc.chunks.length === 0) return 0;
    const embedded = doc.chunks.filter((c) => c.embedded).length;
    return Math.round((embedded / doc.chunks.length) * 100);
  };

  const getStatusBadge = (doc: DocumentWithChunkStatus): { label: string; color: string; bg: string } => {
    if (doc.needsChunking) return { label: 'Stale', color: 'text-amber-400', bg: 'bg-amber-500/10' };
    if (!doc.chunks || doc.chunks.length === 0) return { label: 'Empty', color: 'text-zinc-500', bg: 'bg-zinc-500/10' };
    const embedded = doc.chunks.filter((c) => c.embedded).length;
    if (embedded === 0) return { label: 'Pending', color: 'text-blue-400', bg: 'bg-blue-500/10' };
    if (embedded === doc.chunks.length) return { label: 'Synced', color: 'text-emerald-400', bg: 'bg-emerald-500/10' };
    return { label: 'Partial', color: 'text-indigo-400', bg: 'bg-indigo-500/10' };
  };

  const getFilteredDocuments = (): DocumentWithChunkStatus[] => {
    const filtered = documents.filter((doc) => {
      if (searchTerm && !doc.docName.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }

      if (filterStatus !== 'all') {
        if (filterStatus === 'needs-chunking' && !doc.needsChunking) return false;
        if (filterStatus === 'partial-embed' && (doc.needsChunking || !doc.chunks || doc.chunks.length === 0)) return false;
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

    return [...filtered].sort((a, b) => {
      let aVal: string | number = '';
      let bVal: string | number = '';

      switch (sortField) {
        case 'id': aVal = parseInt(a.id) || 0; bVal = parseInt(b.id) || 0; break;
        case 'docName': aVal = a.docName.toLowerCase(); bVal = b.docName.toLowerCase(); break;
        case 'outlineDocId': aVal = a.outlineDocId.toLowerCase(); bVal = b.outlineDocId.toLowerCase(); break;
        case 'contentLength': aVal = a.contentLength || 0; bVal = b.contentLength || 0; break;
        case 'tokenCount': aVal = a.tokenCount || 0; bVal = b.tokenCount || 0; break;
        case 'chunkCount': aVal = a.chunkCount || 0; bVal = b.chunkCount || 0; break;
        case 'embeddingCoverage': aVal = a.embeddingCoverage || 0; bVal = b.embeddingCoverage || 0; break;
        case 'status': aVal = getStatusBadge(a).label.toLowerCase(); bVal = getStatusBadge(b).label.toLowerCase(); break;
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  };

  const filteredDocs = getFilteredDocuments();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 group">
          <input
            type="text"
            placeholder="Search documents by name..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white/[0.02] border border-white/10 rounded-xl text-sm text-white placeholder-zinc-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
          />
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-700 group-focus-within:text-indigo-400 transition-colors" />
        </div>
        
        <div className="flex gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-48">
            <select
              value={filterStatus}
              onChange={(e) => onFilterStatusChange(e.target.value as FilterStatus)}
              className="w-full pl-3 pr-8 py-2.5 bg-white/[0.02] border border-white/10 rounded-xl text-sm text-zinc-400 appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="all">All Sync Status</option>
              <option value="needs-chunking">Stale Documents</option>
              <option value="partial-embed">Partial Sync</option>
              <option value="fully-embed">Fully Synced</option>
            </select>
            <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-600 pointer-events-none" />
          </div>
          
          <div className="relative flex-1 md:w-40">
            <select
              value={filterActive}
              onChange={(e) => onFilterActiveChange(e.target.value as FilterActive)}
              className="w-full pl-3 pr-8 py-2.5 bg-white/[0.02] border border-white/10 rounded-xl text-sm text-zinc-400 appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="all">Lifecycle: All</option>
              <option value="active">Active Only</option>
              <option value="deleted">Deleted Only</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-zinc-600 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-white/5 bg-zinc-950/50">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-zinc-950">
                {[
                  { id: 'id', label: 'ID', align: 'left', width: 'w-16' },
                  { id: 'docName', label: 'Document Name', align: 'left' },
                  { id: 'outlineDocId', label: 'Outline ID', align: 'left', font: 'font-mono' },
                  { id: 'contentLength', label: 'Size', align: 'right' },
                  { id: 'tokenCount', label: 'Tokens', align: 'right' },
                  { id: 'chunkCount', label: 'Chunks', align: 'right' },
                  { id: 'embeddingCoverage', label: 'Coverage', align: 'right' },
                  { id: 'status', label: 'Status', align: 'left' },
                ].map((col) => (
                  <th 
                    key={col.id}
                    onClick={() => handleSort(col.id as SortField)}
                    className={`px-4 py-4 text-${col.align} font-bold text-zinc-500 uppercase tracking-widest cursor-pointer hover:bg-white/[0.02] transition-colors select-none ${col.width || ''}`}
                  >
                    <div className={`flex items-center gap-2 ${col.align === 'right' ? 'justify-end' : 'justify-start'}`}>
                      {col.label}
                      <SortIcon field={col.id as SortField} />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredDocs.map((doc) => {
                const badge = getStatusBadge(doc);
                return (
                  <tr
                    key={doc.id}
                    onClick={() => onRowClick?.(doc)}
                    className="cursor-pointer hover:bg-white/[0.02] transition-colors group"
                  >
                    <td className="px-4 py-3.5 font-mono text-[10px] text-zinc-600">{doc.id}</td>
                    <td className="px-4 py-3.5 font-bold text-zinc-300 group-hover:text-indigo-400 transition-colors">{doc.docName}</td>
                    <td className="px-4 py-3.5 font-mono text-[10px] text-zinc-600 opacity-60">{doc.outlineDocId.substring(0, 8)}...</td>
                    <td className="px-4 py-3.5 text-right text-zinc-500 font-mono">{doc.contentLength ? (doc.contentLength / 1024).toFixed(1) : '0'} KB</td>
                    <td className="px-4 py-3.5 text-right text-zinc-500 font-mono">{doc.tokenCount || 0}</td>
                    <td className="px-4 py-3.5 text-right text-zinc-500 font-mono">{doc.chunks?.length || 0}</td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-12 h-1.5 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500" style={{ width: `${getEmbeddingPercentage(doc)}%` }} />
                        </div>
                        <span className="text-zinc-500 font-mono min-w-[3ch]">{getEmbeddingPercentage(doc)}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${badge.bg} ${badge.color}`}>
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredDocs.length === 0 && (
            <div className="py-20 text-center">
              <Search className="w-8 h-8 text-zinc-800 mx-auto mb-3" />
              <p className="text-zinc-600 font-medium">No matching documents found in pipeline</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
