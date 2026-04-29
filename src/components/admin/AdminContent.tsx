'use client';

import { CommandResponse, WebCommandName } from '@/lib/actions';
import AdminTable from './AdminTable';
import SyncPipelinePanel from './pipeline/SyncPipelinePanel';
import EvalsPanel from './EvalsPanel';
import VectorSearchPanel from './VectorSearchPanel';
import ChatPanel from './ChatPanel';
import BotIntegrationPanel from './BotIntegrationPanel';
import { useEffect, useState, useTransition } from 'react';
import { executeCommandAction } from '@/app/admin/actions';

interface AdminContentProps {
  selectedCommand: string | null;
  initialData?: CommandResponse;
  initialError?: string;
  onRowClick: (row: unknown) => void;
}

/**
 * Map of command names to their panel components
 * Centralized component routing for cleaner, more maintainable code
 */
const panelMap: Record<string, React.ComponentType<{ onRowClick?: (row: unknown) => void }>> = {
  pipeline: SyncPipelinePanel,
  pipelineControl: SyncPipelinePanel,
  documentStatus: SyncPipelinePanel,
  chunkStatus: SyncPipelinePanel,
  syncToDb: SyncPipelinePanel,
  listEvals: EvalsPanel,
  vectorSearch: VectorSearchPanel,
  chat: ChatPanel,
  botIntegration: BotIntegrationPanel,
};

/**
 * Commands that don't auto-execute (have dedicated panels instead)
 */
const panelOnlyCommands = new Set(Object.keys(panelMap));

export default function AdminContent({
  selectedCommand,
  initialData,
  initialError,
  onRowClick,
}: AdminContentProps) {
  const [data, setData] = useState<CommandResponse | undefined>(initialData);
  const [error, setError] = useState<string | undefined>(initialError);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    // Skip auto-execution for special panel-only commands
    if (!selectedCommand || panelOnlyCommands.has(selectedCommand)) {
      return;
    }

    startTransition(async () => {
      try {
        const result = await executeCommandAction(selectedCommand as WebCommandName);
        setData(result);
        setError(undefined);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setData(undefined);
      }
    });
  }, [selectedCommand]);

  if (!selectedCommand) {
    return (
      <div className="flex-1 flex items-center justify-center border-r border-gray-200">
        <div className="text-center text-gray-500">
          <p className="text-lg">Select a command from the left sidebar</p>
        </div>
      </div>
    );
  }

  // Render dedicated panel component if one exists for this command
  const PanelComponent = panelMap[selectedCommand];
  if (PanelComponent) {
    return <PanelComponent onRowClick={onRowClick} />;
  }

  if (isPending) {
    return (
      <div className="flex-1 flex items-center justify-center border-r border-gray-200">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center border-r border-gray-200">
        <div className="text-red-600 font-mono text-sm">Error: {error}</div>
      </div>
    );
  }

  if (!data?.success || !data.data) {
    return (
      <div className="flex-1 flex items-center justify-center border-r border-gray-200">
        <div className="text-gray-500 font-mono text-sm">
          {data?.error || 'No data available'}
        </div>
      </div>
    );
  }

  return (
          <div className="flex-1 border-r border-gray-200 overflow-auto">
        <AdminTable 
          data={data}
          onRowClick={onRowClick}
        />
      </div>
  );
}
