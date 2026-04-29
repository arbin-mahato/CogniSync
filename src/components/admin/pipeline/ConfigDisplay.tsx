'use client';

import { SyncDebugState } from '@/lib/actions/types';
import { Settings2, Cpu, Hash, Layers } from 'lucide-react';

interface ConfigDisplayProps {
  debugState: SyncDebugState | null;
  strategy: 'asis' | 'llm' | 'markdown';
}

export default function ConfigDisplay({ debugState, strategy }: ConfigDisplayProps) {
  if (!debugState?.config) return null;

  const strategyConfig = [
    { label: 'Pipeline Strategy', value: strategy.toUpperCase(), icon: Cpu, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    { 
      label: strategy === 'llm' ? 'Min Chunk Size' : 'Chunk Size', 
      value: strategy === 'llm' ? debugState.config.llmMinChunkSize : debugState.config.asisChunkSize, 
      icon: Hash, 
      color: 'text-zinc-400' 
    },
    { 
      label: strategy === 'llm' ? 'Max Chunk Size' : 'Overlap Size', 
      value: strategy === 'llm' ? debugState.config.llmMaxChunkSize : debugState.config.asisOverlapSize, 
      icon: Layers, 
      color: 'text-zinc-400' 
    },
  ];

  return (
    <div className="rounded-3xl border border-white/5 bg-zinc-950 p-6 shadow-xl h-full">
      <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] flex items-center gap-2 mb-6">
        <Settings2 className="w-3.5 h-3.5" />
        System Configuration
      </div>
      
      <div className="space-y-4">
        {strategyConfig.map((item, idx) => (
          <div key={item.label} className={`p-4 rounded-2xl border border-white/[0.03] ${item.bg || 'bg-black/20'} flex items-center justify-between transition-all hover:border-white/10`}>
            <div className="flex items-center gap-3">
              <div className={`p-1.5 rounded-lg bg-black/40 ${item.color}`}>
                <item.icon className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{item.label}</span>
            </div>
            <span className={`text-xs font-mono font-bold ${item.color}`}>
              {item.value || 'N/A'}
            </span>
          </div>
        ))}
      </div>
      
      <p className="mt-6 text-[9px] text-zinc-700 italic text-center px-4">
        Parameters are derived from server-side environment variables.
      </p>
    </div>
  );
}
