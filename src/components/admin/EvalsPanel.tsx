'use client';

import { useEffect, useState, useRef } from 'react';
import { 
  listEvalsAction, 
  ingestEvalAction, 
  updateEvalAction, 
  runEvalAction, 
  runAllEvalsByModeAction, 
  runSelectedEvalsAction, 
  deleteEvalAction, 
  deleteAllEvalsAction, 
  exportEvalsAction, 
  importEvalsAction 
} from '@/app/admin/actions';
import { 
  Plus, 
  Play, 
  Trash2, 
  Download, 
  Upload, 
  Edit3, 
  Search, 
  MessageSquare, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  ChevronDown,
  ChevronRight,
  Filter,
  MoreVertical,
  Layers,
  Sparkles,
  AlertTriangle,
  X
} from 'lucide-react';

interface Eval {
  id: number;
  inputQuery: string;
  expectedOutlineDocId: string;
  evalMode?: 'vector-search' | 'chat';
  createdAt: string;
}

interface EvalResult {
  evalId: number;
  inputQuery: string;
  expectedDocId: string;
  retrievedDocIds: string[];
  retrievedPosition: number;
  topN: number;
  passed: boolean;
}

interface AllEvalsResult {
  results: EvalResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    passRate: number;
  };
}

export default function EvalsPanel() {
  const [evals, setEvals] = useState<Eval[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputQuery, setInputQuery] = useState('');
  const [expectedDocId, setExpectedDocId] = useState('');
  const [evalMode, setEvalMode] = useState<'vector-search' | 'chat'>('vector-search');
  const [isIngesting, setIsIngesting] = useState(false);
  const [selectedResult, setSelectedResult] = useState<EvalResult | null>(null);
  const [allEvalsResult, setAllEvalsResult] = useState<AllEvalsResult | null>(null);
  const [runningEvalId, setRunningEvalId] = useState<number | null>(null);
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [showRunAllDropdown, setShowRunAllDropdown] = useState(false);
  const [selectedEvalIds, setSelectedEvalIds] = useState<Set<number>>(new Set());
  const [editingEvalId, setEditingEvalId] = useState<number | null>(null);
  const [topN, setTopN] = useState(3);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [deleteAllConfirm, setDeleteAllConfirm] = useState('');
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadEvals();
  }, []);

  const loadEvals = async () => {
    setIsLoading(true);
    try {
      const result = await listEvalsAction();
      if (result.success && Array.isArray(result.data)) {
        setEvals(result.data);
      }
    } catch (error) {
      console.error('Failed to load evals:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleIngestEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputQuery.trim() || !expectedDocId.trim()) return;

    setIsIngesting(true);
    try {
      const result = await ingestEvalAction(inputQuery, expectedDocId, evalMode);
      if (result.success) {
        setInputQuery('');
        setExpectedDocId('');
        setEvalMode('vector-search');
        setEditingEvalId(null);
        await loadEvals();
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsIngesting(false);
    }
  };

  const handleUpdateEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputQuery.trim() || !expectedDocId.trim() || editingEvalId === null) return;

    setIsIngesting(true);
    try {
      const result = await updateEvalAction(editingEvalId, inputQuery, expectedDocId, evalMode);
      if (result.success) {
        setInputQuery('');
        setExpectedDocId('');
        setEvalMode('vector-search');
        setEditingEvalId(null);
        await loadEvals();
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsIngesting(false);
    }
  };

  const handleEvalRowClick = (eval_: Eval) => {
    setEditingEvalId(eval_.id);
    setInputQuery(eval_.inputQuery);
    setExpectedDocId(eval_.expectedOutlineDocId);
    setEvalMode(eval_.evalMode || 'vector-search');
  };

  const handleCancelEdit = () => {
    setEditingEvalId(null);
    setInputQuery('');
    setExpectedDocId('');
    setEvalMode('vector-search');
  };

  const handleRunEval = async (evalId: number) => {
    setRunningEvalId(evalId);
    try {
      const result = await runEvalAction(evalId, topN);
      if (result.success && result.data) {
        setSelectedResult(result.data as EvalResult);
        setAllEvalsResult(null);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setRunningEvalId(null);
    }
  };

  const handleRunAllEvals = async (mode: 'vector-search' | 'chat') => {
    setIsRunningAll(true);
    setShowRunAllDropdown(false);
    try {
      const result = await runAllEvalsByModeAction(mode, topN);
      if (result.success && result.data) {
        setAllEvalsResult(result.data as AllEvalsResult);
        setSelectedResult(null);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsRunningAll(false);
    }
  };

  const handleToggleEvalSelection = (evalId: number) => {
    const newSelection = new Set(selectedEvalIds);
    if (newSelection.has(evalId)) {
      newSelection.delete(evalId);
    } else {
      newSelection.add(evalId);
    }
    setSelectedEvalIds(newSelection);
  };

  const handleSelectAllEvals = () => {
    if (selectedEvalIds.size === evals.length) {
      setSelectedEvalIds(new Set());
    } else {
      setSelectedEvalIds(new Set(evals.map(e => e.id)));
    }
  };

  const handleRunSelectedEvals = async () => {
    if (selectedEvalIds.size === 0) return;

    setIsRunningAll(true);
    setShowRunAllDropdown(false);
    try {
      const result = await runSelectedEvalsAction(Array.from(selectedEvalIds), topN);
      if (result.success && result.data) {
        setAllEvalsResult(result.data as AllEvalsResult);
        setSelectedResult(null);
        setSelectedEvalIds(new Set());
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsRunningAll(false);
    }
  };

  const handleDeleteEval = async (evalId: number) => {
    try {
      const result = await deleteEvalAction(evalId);
      if (result.success) {
        await loadEvals();
        setDeleteConfirmId(null);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteAllEvals = async () => {
    if (deleteAllConfirm !== 'DELETE ALL') return;
    try {
      const result = await deleteAllEvalsAction();
      if (result.success) {
        await loadEvals();
        setShowDeleteAllModal(false);
        setDeleteAllConfirm('');
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleExportEvals = async () => {
    try {
      const result = await exportEvalsAction();
      if (result.success && result.data) {
        const jsonContent = (result.data as { jsonContent: string }).jsonContent;
        const blob = new Blob([jsonContent], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cognisync-evals-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleImportEvals = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const result = await importEvalsAction(content);
      if (result.success && result.data) {
        await loadEvals();
      }
    } catch (error) {
      console.error(error);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="flex-1 flex flex-col bg-[#09090b] overflow-hidden">
      {/* Header */}
      <div className="border-b border-white/10 p-8 bg-zinc-950/50">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center">
              <Layers className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">RAG Evaluation Suite</h2>
              <p className="text-xs text-zinc-500 font-medium">Quantify retrieval performance across search and chat pipelines</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExportEvals}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-white/[0.03] border border-white/10 text-zinc-400 rounded-lg hover:bg-white/[0.06] hover:text-white transition-all flex items-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-white/[0.03] border border-white/10 text-zinc-400 rounded-lg hover:bg-white/[0.06] hover:text-white transition-all flex items-center gap-2"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportEvals}
              className="hidden"
            />
            <button
              onClick={() => setShowDeleteAllModal(true)}
              disabled={evals.length === 0}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-white/[0.03] border border-white/10 text-red-400/80 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-all flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Wipe
            </button>
            <div className="relative ml-2">
              <button
                onClick={() => setShowRunAllDropdown(!showRunAllDropdown)}
                disabled={isRunningAll || evals.length === 0}
                className="px-5 py-2.5 bg-indigo-600 text-white text-[11px] font-bold uppercase tracking-widest rounded-lg hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 transition-all flex items-center gap-3 shadow-lg shadow-indigo-600/10"
              >
                {isRunningAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                Execute Suite ({evals.length})
                <ChevronDown className={`w-3 h-3 transition-transform ${showRunAllDropdown ? 'rotate-180' : ''}`} />
              </button>
              {showRunAllDropdown && !isRunningAll && (
                <div className="absolute right-0 mt-2 w-56 bg-zinc-900 border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden py-1">
                  <button
                    onClick={() => handleRunAllEvals('vector-search')}
                    className="w-full text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:bg-white/[0.03] hover:text-indigo-400 transition-all flex items-center gap-3"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Run Search Mode
                  </button>
                  <button
                    onClick={() => handleRunAllEvals('chat')}
                    className="w-full text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:bg-white/[0.03] hover:text-emerald-400 transition-all flex items-center gap-3"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Run Chat Mode
                  </button>
                  <div className="border-t border-white/5 my-1"></div>
                  <button
                    onClick={handleRunSelectedEvals}
                    disabled={selectedEvalIds.size === 0}
                    className="w-full text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:bg-white/[0.03] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent transition-all flex items-center gap-3"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Run Selected ({selectedEvalIds.size})
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-6 bg-white/[0.02] border border-white/[0.05] p-4 rounded-2xl">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Similarity Limit (Top K):</span>
            <div className="flex items-center bg-black rounded-lg border border-white/10 p-1">
              <input
                type="number"
                min="1"
                max="20"
                value={topN}
                onChange={(e) => setTopN(Math.max(1, parseInt(e.target.value) || 3))}
                className="w-12 bg-transparent text-center text-xs font-bold text-indigo-400 focus:outline-none"
              />
            </div>
          </div>
          <div className="text-[10px] text-zinc-600 italic">This parameter controls how many documents are retrieved for comparison.</div>
        </div>
      </div>

      {/* Entry Form */}
      <div className="border-b border-white/10 p-8 bg-[#0c0c0e]">
        <form onSubmit={editingEvalId !== null ? handleUpdateEval : handleIngestEval} className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
          <div className="md:col-span-1">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3">Input Query</label>
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Query to test..."
              className="w-full px-4 py-2.5 bg-white/[0.02] border border-white/10 rounded-xl text-sm text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
              disabled={isIngesting}
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3">Target Doc ID</label>
            <input
              type="text"
              value={expectedDocId}
              onChange={(e) => setExpectedDocId(e.target.value)}
              placeholder="Outline Document UUID..."
              className="w-full px-4 py-2.5 bg-white/[0.02] border border-white/10 rounded-xl font-mono text-[11px] text-zinc-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
              disabled={isIngesting}
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3">Pipeline Mode</label>
            <div className="relative">
              <select
                value={evalMode}
                onChange={(e) => setEvalMode(e.target.value as 'vector-search' | 'chat')}
                className="w-full pl-4 pr-10 py-2.5 bg-white/[0.02] border border-white/10 rounded-xl text-xs font-bold text-zinc-400 appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase tracking-widest"
                disabled={isIngesting}
              >
                <option value="vector-search">Vector Search</option>
                <option value="chat">Chat (RAG)</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 pointer-events-none" />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isIngesting || !inputQuery.trim() || !expectedDocId.trim()}
              className="flex-1 py-2.5 bg-indigo-600 text-white text-[11px] font-bold uppercase tracking-widest rounded-xl hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 transition-all flex items-center justify-center gap-2"
            >
              {isIngesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : (editingEvalId !== null ? <Edit3 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />)}
              {editingEvalId !== null ? 'Update' : 'Register'}
            </button>
            {editingEvalId !== null && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="px-4 py-2.5 bg-white/[0.05] text-zinc-400 text-[11px] font-bold uppercase tracking-widest rounded-xl hover:bg-white/[0.1] transition-all"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Main Table */}
      <div className="flex-1 overflow-auto bg-[#0c0c0e]">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-zinc-600">
            <Loader2 className="w-8 h-8 animate-spin mb-4" />
            <p className="text-sm font-medium">Syncing evaluations...</p>
          </div>
        ) : evals.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-zinc-700 opacity-50 border-2 border-dashed border-white/5 m-8 rounded-3xl">
            <Layers className="w-12 h-12 mb-4" />
            <p className="text-sm font-medium">No test cases registered in the suite</p>
          </div>
        ) : (
          <div className="p-8">
            <div className="mb-4 text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] flex items-center justify-between">
              <span>Managed Test Cases ({evals.length})</span>
            </div>
            <div className="overflow-hidden rounded-3xl border border-white/5 bg-zinc-950/50">
              <table className="w-full text-[11px] font-mono border-collapse">
                <thead>
                  <tr className="bg-zinc-950 border-b border-white/10">
                    <th className="px-6 py-4 text-left w-12">
                      <input
                        type="checkbox"
                        checked={selectedEvalIds.size === evals.length && evals.length > 0}
                        onChange={handleSelectAllEvals}
                        className="w-4 h-4 bg-transparent border-white/10 rounded focus:ring-indigo-500 cursor-pointer"
                      />
                    </th>
                    <th className="px-4 py-4 text-left text-zinc-500 font-bold uppercase tracking-widest">UID</th>
                    <th className="px-4 py-4 text-left text-zinc-500 font-bold uppercase tracking-widest">Test Query</th>
                    <th className="px-4 py-4 text-left text-zinc-500 font-bold uppercase tracking-widest">Ground Truth Doc</th>
                    <th className="px-4 py-4 text-left text-zinc-500 font-bold uppercase tracking-widest">Pipeline</th>
                    <th className="px-4 py-4 text-left text-zinc-500 font-bold uppercase tracking-widest">Timestamp</th>
                    <th className="px-4 py-4 text-right text-zinc-500 font-bold uppercase tracking-widest">Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {evals.map((eval_) => (
                    <tr 
                      key={eval_.id} 
                      className={`group hover:bg-white/[0.02] transition-colors ${
                        editingEvalId === eval_.id ? 'bg-indigo-500/[0.03]' : ''
                      }`}
                    >
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedEvalIds.has(eval_.id)}
                          onChange={() => handleToggleEvalSelection(eval_.id)}
                          className="w-4 h-4 bg-transparent border-white/10 rounded focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-4 text-zinc-600 font-bold">{eval_.id}</td>
                      <td className="px-4 py-4 text-zinc-300 font-bold group-hover:text-white transition-colors">{eval_.inputQuery}</td>
                      <td className="px-4 py-4 text-indigo-400/80 group-hover:text-indigo-400 transition-colors">{eval_.expectedOutlineDocId.substring(0, 16)}...</td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider ${
                          eval_.evalMode === 'chat'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-blue-500/10 text-blue-400'
                        }`}>
                          {eval_.evalMode === 'chat' ? 'Chat' : 'Search'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-zinc-600 text-[10px]">
                        {new Date(eval_.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={() => handleRunEval(eval_.id)}
                            disabled={runningEvalId === eval_.id}
                            className="p-2 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-lg transition-all disabled:opacity-30"
                            title="Execute Test"
                          >
                            {runningEvalId === eval_.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => handleEvalRowClick(eval_)}
                            className="p-2 bg-white/5 hover:bg-white/10 text-zinc-500 hover:text-white rounded-lg transition-all"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(eval_.id)}
                            className="p-2 bg-red-500/5 hover:bg-red-500 text-red-500 hover:text-white rounded-lg transition-all"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Result Inspector Popover */}
      {selectedResult && (
        <>
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={() => setSelectedResult(null)} style={{ animation: 'fadeIn 0.2s ease-out' }} />
          <div className="fixed right-0 top-0 bottom-0 w-full sm:w-2/3 lg:w-1/2 bg-[#09090b] border-l border-white/10 flex flex-col shadow-2xl z-[70]" style={{ animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}>
            <div className="flex items-center justify-between px-8 py-6 border-b border-white/10 bg-zinc-950 flex-shrink-0">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${selectedResult.passed ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                  {selectedResult.passed ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest">Evaluation Output #{selectedResult.evalId}</h3>
                  <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${selectedResult.passed ? 'text-emerald-500' : 'text-red-500'}`}>
                    {selectedResult.passed ? 'Validated Success' : 'Ground Truth Not Found'}
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedResult(null)} className="text-zinc-500 hover:text-white transition-colors p-2 hover:bg-white/5 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-auto p-8 space-y-8 bg-[#0c0c0e]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3">Input Query</p>
                  <p className="text-[13px] text-white leading-relaxed font-medium italic">"{selectedResult.inputQuery}"</p>
                </div>
                <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3">Expected Ground Truth</p>
                  <p className="text-xs text-indigo-400 font-mono font-bold">{selectedResult.expectedDocId}</p>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-4 flex items-center justify-between">
                  Retrieved Buffer (Top {selectedResult.topN})
                  {selectedResult.passed && <span className="text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded">Match found at rank #{selectedResult.retrievedPosition + 1}</span>}
                </p>
                <div className="space-y-3">
                  {selectedResult.retrievedDocIds.map((docId, idx) => (
                    <div key={idx} className={`p-4 rounded-xl border transition-all ${docId === selectedResult.expectedDocId ? 'bg-emerald-500/[0.03] border-emerald-500/30 ring-1 ring-emerald-500/20 shadow-lg shadow-emerald-500/5' : 'bg-black/40 border-white/5 opacity-60 hover:opacity-100'}`}>
                      <div className="flex items-center gap-4">
                        <span className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-[10px] font-bold ${docId === selectedResult.expectedDocId ? 'bg-emerald-500 text-white' : 'bg-zinc-800 text-zinc-500'}`}>
                          {idx + 1}
                        </span>
                        <span className={`flex-1 font-mono text-[11px] truncate ${docId === selectedResult.expectedDocId ? 'text-emerald-400 font-bold' : 'text-zinc-500'}`}>
                          {docId}
                        </span>
                        {docId === selectedResult.expectedDocId && <Sparkles className="w-4 h-4 text-emerald-500" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Suite Summary Popover */}
      {allEvalsResult && (
        <>
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]" onClick={() => setAllEvalsResult(null)} style={{ animation: 'fadeIn 0.2s ease-out' }} />
          <div className="fixed right-0 top-0 bottom-0 w-full sm:w-2/3 lg:w-1/2 bg-[#09090b] border-l border-white/10 flex flex-col shadow-2xl z-[70]" style={{ animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}>
            <div className="flex items-center justify-between px-8 py-6 border-b border-white/10 bg-zinc-950 flex-shrink-0">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center">
                  <Layers className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest">Suite Summary</h3>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Full pipeline performance metrics</p>
                </div>
              </div>
              <button onClick={() => setAllEvalsResult(null)} className="text-zinc-500 hover:text-white transition-colors p-2 hover:bg-white/5 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-auto p-8 space-y-8 bg-[#0c0c0e]">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Runs', value: allEvalsResult.summary.total, color: 'text-zinc-400', bg: 'bg-white/5' },
                  { label: 'Passed', value: allEvalsResult.summary.passed, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
                  { label: 'Failed', value: allEvalsResult.summary.failed, color: 'text-red-400', bg: 'bg-red-500/10' },
                  { label: 'Accuracy', value: `${allEvalsResult.summary.passRate.toFixed(1)}%`, color: 'text-indigo-400', bg: 'bg-indigo-500/10' }
                ].map(stat => (
                  <div key={stat.label} className={`p-4 rounded-2xl border border-white/5 ${stat.bg}`}>
                    <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mb-2">{stat.label}</p>
                    <p className={`text-2xl font-bold tracking-tight ${stat.color}`}>{stat.value}</p>
                  </div>
                ))}
              </div>
              <div className="overflow-hidden rounded-3xl border border-white/5 bg-zinc-950/50">
                <table className="w-full text-[10px] font-mono border-collapse">
                  <thead>
                    <tr className="bg-zinc-950 border-b border-white/10 text-zinc-500">
                      <th className="px-4 py-3 text-left">UID</th>
                      <th className="px-4 py-3 text-left">Query Fragment</th>
                      <th className="px-4 py-3 text-right">Rank</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {allEvalsResult.results.map((res) => (
                      <tr key={res.evalId} className="group hover:bg-white/[0.02] transition-colors">
                        <td className="px-4 py-3 text-zinc-600 font-bold">{res.evalId}</td>
                        <td className="px-4 py-3 text-zinc-300 font-bold max-w-xs truncate italic">"{res.inputQuery}"</td>
                        <td className="px-4 py-3 text-right text-zinc-400 font-bold">{res.passed ? `#${res.retrievedPosition + 1}` : '—'}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={`inline-flex px-1.5 py-0.5 rounded font-bold uppercase ${res.passed ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                            {res.passed ? 'Pass' : 'Fail'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Delete Confirmation Overlay */}
      {showDeleteAllModal && (
        <div className="fixed inset-0 flex items-center justify-center z-[100] p-6">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setShowDeleteAllModal(false)} />
          <div className="relative w-full max-w-md bg-zinc-950 border border-red-500/20 rounded-3xl p-8 shadow-2xl shadow-red-500/5" style={{ animation: 'slideUp 0.3s ease-out' }}>
            <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-white text-center mb-2 tracking-tight">Destructive Action</h3>
            <p className="text-sm text-zinc-500 text-center mb-8">This will permanently delete the entire evaluation suite. This action cannot be reversed.</p>
            <div className="space-y-6">
              <div>
                <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest text-center mb-3">Type "DELETE ALL" to confirm</p>
                <input
                  type="text"
                  value={deleteAllConfirm}
                  onChange={(e) => setDeleteAllConfirm(e.target.value)}
                  className="w-full px-4 py-3 bg-black border border-white/10 rounded-xl text-center font-bold text-red-400 focus:border-red-500 focus:outline-none transition-all placeholder-zinc-800"
                  placeholder="DELETE ALL"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleDeleteAllEvals}
                  disabled={deleteAllConfirm !== 'DELETE ALL'}
                  className="flex-1 py-3 bg-red-600 text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-red-500 disabled:bg-zinc-900 disabled:text-zinc-800 transition-all"
                >
                  Confirm Wipe
                </button>
                <button
                  onClick={() => setShowDeleteAllModal(false)}
                  className="flex-1 py-3 bg-white/5 text-zinc-400 text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-white/10 transition-all"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Individual Confirm Overlay */}
      {deleteConfirmId !== null && (
        <div className="fixed inset-0 flex items-center justify-center z-[100] p-6">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteConfirmId(null)} />
          <div className="relative w-full max-w-xs bg-zinc-950 border border-white/10 rounded-3xl p-6 shadow-2xl" style={{ animation: 'slideUp 0.2s ease-out' }}>
            <p className="text-sm text-zinc-300 font-bold text-center mb-6">Remove evaluation #{deleteConfirmId}?</p>
            <div className="flex gap-2">
              <button
                onClick={() => handleDeleteEval(deleteConfirmId)}
                className="flex-1 py-2.5 bg-red-600 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-red-500 transition-all"
              >
                Delete
              </button>
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 bg-white/5 text-zinc-500 text-[10px] font-bold uppercase tracking-widest rounded-xl hover:bg-white/10 transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }
        @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
      `}</style>
    </div>
  );
}
