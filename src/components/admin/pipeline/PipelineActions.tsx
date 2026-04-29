'use client';

interface PipelineActionsProps {
  isExecuting: boolean;
  dryRun: boolean;
  onDryRunChange: (value: boolean) => void;
  onStepClick: (stepCommand: string, stepLabel: string) => void;
  onFullSyncClick: () => void;
  onRefreshClick: () => void;
}

export default function PipelineActions({
  isExecuting,
  dryRun,
  onDryRunChange,
  onStepClick,
  onFullSyncClick,
  onRefreshClick,
}: PipelineActionsProps) {
  return (
    <div className="rounded border border-gray-200 bg-white p-4">
      <div className="mb-4 font-medium text-gray-900">Pipeline Actions</div>

      <div className="mb-4 flex items-center gap-4">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={dryRun}
            onChange={(e) => onDryRunChange(e.target.checked)}
            disabled={isExecuting}
            className="rounded"
          />
          <span className="text-sm text-gray-700">Dry Run Mode</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onStepClick('syncToDb', 'Step 1: Sync to DB')}
          disabled={isExecuting}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Step 1: Sync to DB
        </button>
        <button
          onClick={() => onStepClick('createchunks', 'Step 2: Create Chunks')}
          disabled={isExecuting}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Step 2: Create Chunks
        </button>
        <button
          onClick={() => onStepClick('generateembeddings', 'Step 3: Generate Embeddings')}
          disabled={isExecuting}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Step 3: Generate Embeddings
        </button>
        <button
          onClick={onFullSyncClick}
          disabled={isExecuting}
          className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700 disabled:opacity-50"
        >
          Run Full Pipeline
        </button>
        <button
          onClick={onRefreshClick}
          disabled={isExecuting}
          className="rounded bg-gray-600 px-4 py-2 text-white hover:bg-gray-700 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>
    </div>
  );
}
