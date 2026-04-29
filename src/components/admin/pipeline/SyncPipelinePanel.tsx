'use client';

import { useState } from 'react';
import { useSyncPipeline } from './useSyncPipeline';
import StatusCards from './StatusCards';
import ConfigDisplay from './ConfigDisplay';
import PipelineActions from './PipelineActions';
import ActionResults from './ActionResults';
import DocumentTable from './DocumentTable';
import { Loader2, Database } from 'lucide-react';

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
      <div className="flex-1 flex flex-col items-center justify-center bg-[#09090b] min-h-[400px]">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-4" />
        <div className="text-zinc-500 font-medium">Initializing sync state...</div>
      </div>
    );
  }

  const documents = debugState?.documents?.list || [];

  return (
    <div className="flex-1 flex flex-col bg-[#09090b] p-8 space-y-10 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center">
          <Database className="w-5 h-5 text-indigo-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Sync Pipeline</h2>
          <p className="text-xs text-zinc-500 font-medium">Orchestrate data flow from Outline Wiki to Vector Database</p>
        </div>
      </div>

      <div className="space-y-10">
        <StatusCards debugState={debugState} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <ConfigDisplay debugState={debugState} strategy={strategy} />
          </div>
          <div className="lg:col-span-2">
            <PipelineActions
              isExecuting={isExecuting}
              dryRun={dryRun}
              onDryRunChange={setDryRun}
              onStepClick={(cmd, label) => handleStep(cmd, label, dryRun)}
              onFullSyncClick={() => handleFullSync(dryRun)}
              onRefreshClick={loadDebugState}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-xs font-mono text-red-400 flex items-start gap-3">
            <span className="font-bold uppercase tracking-widest">[Error]</span>
            <div>{error}</div>
          </div>
        )}

        <ActionResults results={results} />

        <div className="pt-4 border-t border-white/5">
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
      </div>
    </div>
  );
}
