'use client';

import { useState } from 'react';
import { useSyncPipeline } from './useSyncPipeline';
import StatusCards from './StatusCards';
import ConfigDisplay from './ConfigDisplay';
import PipelineActions from './PipelineActions';
import ActionResults from './ActionResults';
import DocumentTable from './DocumentTable';

type FilterStatus = 'all' | 'needs-chunking' | 'partial-embed' | 'fully-embed';
type FilterActive = 'all' | 'active' | 'deleted';

interface SyncPipelinePanelProps {
  onRowClick?: (row: unknown) => void;
}

export default function SyncPipelinePanel({ onRowClick }: SyncPipelinePanelProps) {
  const {
    debugState,
    isLoading,
    error,
    isExecuting,
    results,
    strategy,
    loadDebugState,
    handleStep,
    handleFullSync,
  } = useSyncPipeline();

  const [dryRun, setDryRun] = useState(false);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterActive, setFilterActive] = useState<FilterActive>('all');
  const [searchTerm, setSearchTerm] = useState('');

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="text-center text-gray-500">Loading sync state...</div>
      </div>
    );
  }

  const documents = debugState?.documents?.list || [];

  return (
    <div className="space-y-6 p-4">
      <StatusCards debugState={debugState} />

      <ConfigDisplay debugState={debugState} strategy={strategy} />

      <PipelineActions
        isExecuting={isExecuting}
        dryRun={dryRun}
        onDryRunChange={setDryRun}
        onStepClick={(cmd, label) => handleStep(cmd, label, dryRun)}
        onFullSyncClick={() => handleFullSync(dryRun)}
        onRefreshClick={loadDebugState}
      />

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <div className="font-medium">Error</div>
          <div>{error}</div>
        </div>
      )}

      <ActionResults results={results} />

      <DocumentTable
        documents={documents}
        filterStatus={filterStatus}
        filterActive={filterActive}
        searchTerm={searchTerm}
        onFilterStatusChange={setFilterStatus}
        onFilterActiveChange={setFilterActive}
        onSearchChange={setSearchTerm}
        onRowClick={onRowClick}
      />
    </div>
  );
}
