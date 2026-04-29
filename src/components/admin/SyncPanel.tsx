'use client';

import { useState } from 'react';
import { executeSyncAction } from '@/app/admin/actions';
import { Database, AlertTriangle, Play, RefreshCw, Loader2, CheckCircle2 } from 'lucide-react';

interface SyncResult {
  created: number;
  updated: number;
  deleted: number;
  errors: number;
  timestamp: string;
  duration?: number;
}

export default function SyncPanel() {
  const [dryRun, setDryRun] = useState(true);
  const [full, setFull] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSync = async () => {
    setIsExecuting(true);
    setError(null);
    setResult(null);

    try {
      const response = await executeSyncAction(dryRun, full);
      
      if (!response.success) {
        setError(response.error || 'Sync failed');
      } else {
        const summary = (response.summary || {}) as unknown as SyncResult;
        setResult(summary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#09090b] p-8 overflow-y-auto">
      <div className="max-w-4xl mx-auto w-full">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center">
              <Database className="w-5 h-5 text-indigo-400" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Outline Sync Engine</h1>
          </div>
          <p className="text-sm text-zinc-500 font-medium">Manually trigger the ingestion pipeline to synchronize with your Outline workspace.</p>
        </div>

        {/* Controls */}
        <div className="bg-zinc-950 border border-white/5 rounded-3xl p-8 mb-8 shadow-xl">
          <h2 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] mb-8 flex items-center gap-2">
            <RefreshCw className="w-3 h-3" />
            Sync Configuration
          </h2>

          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="flex flex-col gap-4 flex-1">
              <label className="flex items-center gap-4 group cursor-pointer">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={dryRun}
                    onChange={(e) => setDryRun(e.target.checked)}
                    disabled={isExecuting}
                    className="sr-only"
                  />
                  <div className={`w-10 h-5 rounded-full transition-colors ${dryRun ? 'bg-indigo-600' : 'bg-zinc-800'}`}></div>
                  <div className={`absolute top-1 left-1 w-3 h-3 rounded-full bg-white transition-transform ${dryRun ? 'translate-x-5' : 'translate-x-0'}`}></div>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-widest block">Dry Run Mode</span>
                  <span className="text-[10px] text-zinc-600">Simulate changes without modifying the database</span>
                </div>
              </label>

              <label className="flex items-center gap-4 group cursor-pointer">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={full}
                    onChange={(e) => setFull(e.target.checked)}
                    disabled={isExecuting}
                    className="sr-only"
                  />
                  <div className={`w-10 h-5 rounded-full transition-colors ${full ? 'bg-red-600' : 'bg-zinc-800'}`}></div>
                  <div className={`absolute top-1 left-1 w-3 h-3 rounded-full bg-white transition-transform ${full ? 'translate-x-5' : 'translate-x-0'}`}></div>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-widest block">Destructive Re-sync</span>
                  <span className="text-[10px] text-zinc-600">Wipe local data and perform a fresh import</span>
                </div>
              </label>
            </div>

            <button
              onClick={handleSync}
              disabled={isExecuting}
              className={`px-8 py-4 rounded-2xl font-bold text-[11px] uppercase tracking-[0.2em] transition-all flex items-center gap-3 shadow-lg ${
                full 
                  ? 'bg-red-600 hover:bg-red-500 shadow-red-600/10 text-white' 
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/10 text-white'
              } disabled:opacity-30 disabled:shadow-none`}
            >
              {isExecuting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {isExecuting ? 'Processing...' : full ? 'Initialize Re-sync' : 'Execute Sync'}
            </button>
          </div>
        </div>

        {/* Results Area */}
        <div className="space-y-6">
          {error && (
            <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-6 flex items-start gap-4">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
              <div>
                <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest mb-1">Pipeline Failure</p>
                <p className="text-sm text-red-400/80 font-mono leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          {result && (
            <div className="animate-fade-in">
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-6 mb-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <div>
                    <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">
                      {dryRun ? 'Simulation Successful' : 'Database Synchronized'}
                    </p>
                    <p className="text-[10px] text-zinc-600 font-mono mt-1">
                      Finalized in {result.duration ? (result.duration / 1000).toFixed(2) : '0.00'}s • {new Date(result.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Created', value: result.created, color: 'text-emerald-400', bg: 'bg-emerald-500/5', border: 'border-emerald-500/10' },
                  { label: 'Updated', value: result.updated, color: 'text-blue-400', bg: 'bg-blue-500/5', border: 'border-blue-500/10' },
                  { label: 'Deleted', value: result.deleted, color: 'text-red-400', bg: 'bg-red-500/5', border: 'border-red-500/10' },
                  { label: 'Errors', value: result.errors, color: 'text-amber-400', bg: 'bg-amber-500/5', border: 'border-amber-500/10' }
                ].map(stat => (
                  <div key={stat.label} className={`p-6 rounded-3xl border ${stat.border} ${stat.bg} transition-all hover:scale-[1.02]`}>
                    <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-2">{stat.label}</p>
                    <p className={`text-2xl font-bold tracking-tight ${stat.color}`}>{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!result && !error && !isExecuting && (
            <div className="py-20 text-center opacity-30">
              <RefreshCw className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
              <p className="text-sm font-medium text-zinc-700">Awaiting execution command</p>
            </div>
          )}

          {isExecuting && (
            <div className="py-20 text-center">
              <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mx-auto mb-4" />
              <p className="text-sm font-medium text-zinc-500">Communicating with Outline API...</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.4s ease-out; }
      `}</style>
    </div>
  );
}
