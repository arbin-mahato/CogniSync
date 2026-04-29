'use client';

import { Play, RotateCcw, Shield, Zap, Loader2 } from 'lucide-react';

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
    <div className="rounded-3xl border border-white/5 bg-zinc-950 p-6 shadow-xl h-full">
      <div className="flex items-center justify-between mb-6">
        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] flex items-center gap-2">
          <Zap className="w-3 h-3" />
          Pipeline Execution
        </div>
        
        <label className="flex cursor-pointer items-center gap-3 group">
          <div className="relative">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(e) => onDryRunChange(e.target.checked)}
              disabled={isExecuting}
              className="sr-only"
            />
            <div className={`w-10 h-5 rounded-full transition-colors ${dryRun ? 'bg-indigo-600' : 'bg-zinc-800'}`}></div>
            <div className={`absolute top-1 left-1 w-3 h-3 rounded-full bg-white transition-transform ${dryRun ? 'translate-x-5' : 'translate-x-0'}`}></div>
          </div>
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest group-hover:text-zinc-300 transition-colors flex items-center gap-2">
            <Shield className={`w-3 h-3 ${dryRun ? 'text-indigo-400' : 'text-zinc-700'}`} />
            Dry Run
          </span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={() => onStepClick('syncToDb', 'Step 1: Sync to DB')}
          disabled={isExecuting}
          className="flex items-center justify-center gap-3 rounded-xl bg-white/[0.03] border border-white/5 px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-zinc-300 hover:bg-white/[0.06] hover:text-white transition-all disabled:opacity-50"
        >
          <div className="w-5 h-5 rounded bg-blue-500/10 flex items-center justify-center text-blue-400">1</div>
          Sync to DB
        </button>
        <button
          onClick={() => onStepClick('createchunks', 'Step 2: Create Chunks')}
          disabled={isExecuting}
          className="flex items-center justify-center gap-3 rounded-xl bg-white/[0.03] border border-white/5 px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-zinc-300 hover:bg-white/[0.06] hover:text-white transition-all disabled:opacity-50"
        >
          <div className="w-5 h-5 rounded bg-purple-500/10 flex items-center justify-center text-purple-400">2</div>
          Chunk Data
        </button>
        <button
          onClick={() => onStepClick('generateembeddings', 'Step 3: Generate Embeddings')}
          disabled={isExecuting}
          className="flex items-center justify-center gap-3 rounded-xl bg-white/[0.03] border border-white/5 px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-zinc-300 hover:bg-white/[0.06] hover:text-white transition-all disabled:opacity-50"
        >
          <div className="w-5 h-5 rounded bg-indigo-500/10 flex items-center justify-center text-indigo-400">3</div>
          Vectorize
        </button>
        <button
          onClick={onFullSyncClick}
          disabled={isExecuting}
          className="flex items-center justify-center gap-3 rounded-xl bg-indigo-600 px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-white hover:bg-indigo-500 transition-all disabled:opacity-50 shadow-lg shadow-indigo-600/10"
        >
          {isExecuting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          Run Pipeline
        </button>
      </div>
      
      <button
        onClick={onRefreshClick}
        disabled={isExecuting}
        className="w-full mt-4 flex items-center justify-center gap-2 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-600 hover:text-zinc-400 transition-colors"
      >
        <RotateCcw className="w-3 h-3" />
        Refresh State
      </button>
    </div>
  );
}
