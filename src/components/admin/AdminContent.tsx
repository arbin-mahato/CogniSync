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
import { Loader2 } from 'lucide-react';

interface AdminContentProps {
  selectedCommand: string | null;
  initialData?: CommandResponse;
  initialError?: string;
  onRowClick: (row: unknown) => void;
}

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
      <div className="flex-1 flex flex-col items-center justify-center bg-[#09090b]">
        <div className="text-center p-8 rounded-2xl bg-white/[0.02] border border-white/5">
          <p className="text-zinc-500 font-medium">Select a command from the sidebar</p>
        </div>
      </div>
    );
  }

  const PanelComponent = panelMap[selectedCommand];
  if (PanelComponent) {
    return (
      <div className="flex-1 overflow-auto bg-[#09090b]">
        <PanelComponent onRowClick={onRowClick} />
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#09090b]">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-4" />
        <div className="text-zinc-500 font-medium">Fetching data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#09090b]">
        <div className="p-6 rounded-2xl bg-red-500/5 border border-red-500/20 text-red-400 font-mono text-sm max-w-md text-center">
          <p className="font-bold mb-2">Command Failed</p>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!data?.success || !data.data) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#09090b]">
        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 text-zinc-500 font-mono text-sm">
          {data?.error || 'No records found'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto bg-[#09090b]">
      <AdminTable 
        data={data}
        onRowClick={onRowClick}
      />
    </div>
  );
}
