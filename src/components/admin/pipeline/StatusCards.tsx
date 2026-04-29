'use client';

import { SyncDebugState } from '@/lib/actions/types';
import { FileText, FileWarning, Layers, ShieldCheck, Trash2 } from 'lucide-react';

interface StatusCardsProps {
  debugState: SyncDebugState | null;
}

export default function StatusCards({ debugState }: StatusCardsProps) {
  const cards = [
    {
      label: 'Total Documents',
      value: debugState?.documents?.total || 0,
      icon: FileText,
      color: 'text-blue-400',
      bg: 'bg-blue-500/5',
      border: 'border-blue-500/20'
    },
    {
      label: 'Stale (Needs Chunking)',
      value: debugState?.documents?.needsChunking || 0,
      icon: FileWarning,
      color: 'text-amber-400',
      bg: 'bg-amber-500/5',
      border: 'border-amber-500/20'
    },
    {
      label: 'Vector Fragments',
      value: debugState?.chunks?.total || 0,
      icon: Layers,
      color: 'text-indigo-400',
      bg: 'bg-indigo-500/5',
      border: 'border-indigo-500/20'
    },
    {
      label: 'Vector Coverage',
      value: `${debugState?.chunks?.embeddingCoverage || 0}%`,
      icon: ShieldCheck,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/5',
      border: 'border-emerald-500/20'
    },
    {
      label: 'Deleted (Sync Pending)',
      value: debugState?.documents?.deleted || 0,
      icon: Trash2,
      color: 'text-red-400',
      bg: 'bg-red-500/5',
      border: 'border-red-500/20'
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card) => (
        <div key={card.label} className={`rounded-2xl border ${card.border} ${card.bg} p-6 transition-all hover:scale-[1.02]`}>
          <div className="flex items-center justify-between mb-4">
            <div className={`p-2 rounded-lg bg-black/20 ${card.color}`}>
              <card.icon className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{card.label}</div>
            <div className={`text-2xl font-bold tracking-tight ${card.color}`}>{card.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
