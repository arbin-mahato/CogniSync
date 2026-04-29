'use client';

import { SyncDebugState } from '@/lib/actions/types';

interface StatusCardsProps {
  debugState: SyncDebugState | null;
}

export default function StatusCards({ debugState }: StatusCardsProps) {
  return (
    <div className="grid grid-cols-5 gap-4">
      <div className="rounded border border-gray-200 bg-blue-50 p-4">
        <div className="text-sm font-medium text-gray-600">Total Documents</div>
        <div className="text-2xl font-bold text-blue-900">{debugState?.documents?.total || 0}</div>
      </div>
      <div className="rounded border border-gray-200 bg-yellow-50 p-4">
        <div className="text-sm font-medium text-gray-600">Needs Chunking</div>
        <div className="text-2xl font-bold text-yellow-900">{debugState?.documents?.needsChunking || 0}</div>
      </div>
      <div className="rounded border border-gray-200 bg-purple-50 p-4">
        <div className="text-sm font-medium text-gray-600">Total Chunks</div>
        <div className="text-2xl font-bold text-purple-900">{debugState?.chunks?.total || 0}</div>
      </div>
      <div className="rounded border border-gray-200 bg-green-50 p-4">
        <div className="text-sm font-medium text-gray-600">Embedding Coverage</div>
        <div className="text-2xl font-bold text-green-900">{debugState?.chunks?.embeddingCoverage || 0}%</div>
      </div>
      <div className="rounded border border-gray-200 bg-red-50 p-4">
        <div className="text-sm font-medium text-gray-600">Deleted Documents</div>
        <div className="text-2xl font-bold text-red-900">{debugState?.documents?.deleted || 0}</div>
      </div>
    </div>
  );
}
