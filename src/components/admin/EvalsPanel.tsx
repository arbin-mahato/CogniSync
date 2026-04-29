'use client';

import { useEffect, useState, useRef } from 'react';
import { listEvalsAction, ingestEvalAction, updateEvalAction, runEvalAction, runAllEvalsByModeAction, runSelectedEvalsAction, deleteEvalAction, deleteAllEvalsAction, exportEvalsAction, importEvalsAction } from '@/app/admin/actions';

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

  // Load evals on mount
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
    if (!inputQuery.trim() || !expectedDocId.trim()) {
      alert('Please fill in all fields');
      return;
    }

    setIsIngesting(true);
    try {
      const result = await ingestEvalAction(inputQuery, expectedDocId, evalMode);
      if (result.success) {
        setInputQuery('');
        setExpectedDocId('');
        setEvalMode('vector-search');
        setEditingEvalId(null);
        await loadEvals();
      } else {
        alert(`Failed to ingest eval: ${result.error}`);
      }
    } catch (error) {
      alert(`Error ingesting eval: ${error}`);
    } finally {
      setIsIngesting(false);
    }
  };

  const handleUpdateEval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputQuery.trim() || !expectedDocId.trim() || editingEvalId === null) {
      alert('Please fill in all fields');
      return;
    }

    setIsIngesting(true);
    try {
      const result = await updateEvalAction(editingEvalId, inputQuery, expectedDocId, evalMode);
      if (result.success) {
        setInputQuery('');
        setExpectedDocId('');
        setEvalMode('vector-search');
        setEditingEvalId(null);
        await loadEvals();
      } else {
        alert(`Failed to update eval: ${result.error}`);
      }
    } catch (error) {
      alert(`Error updating eval: ${error}`);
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
      } else {
        alert(`Failed to run eval: ${result.error}`);
      }
    } catch (error) {
      alert(`Error running eval: ${error}`);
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
      } else {
        alert(`Failed to run all evals: ${result.error}`);
      }
    } catch (error) {
      alert(`Error running all evals: ${error}`);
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
      // Deselect all
      setSelectedEvalIds(new Set());
    } else {
      // Select all
      setSelectedEvalIds(new Set(evals.map(e => e.id)));
    }
  };

  const handleRunSelectedEvals = async () => {
    if (selectedEvalIds.size === 0) {
      alert('Please select at least one evaluation');
      return;
    }

    setIsRunningAll(true);
    setShowRunAllDropdown(false);
    try {
      const result = await runSelectedEvalsAction(Array.from(selectedEvalIds), topN);
      if (result.success && result.data) {
        setAllEvalsResult(result.data as AllEvalsResult);
        setSelectedResult(null);
        setSelectedEvalIds(new Set());
      } else {
        alert(`Failed to run selected evals: ${result.error}`);
      }
    } catch (error) {
      alert(`Error running selected evals: ${error}`);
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
      } else {
        alert(`Failed to delete eval: ${result.error}`);
      }
    } catch (error) {
      alert(`Error deleting eval: ${error}`);
    }
  };

  const handleDeleteAllEvals = async () => {
    if (deleteAllConfirm !== 'DELETE ALL') {
      alert('Please type "DELETE ALL" to confirm');
      return;
    }

    try {
      const result = await deleteAllEvalsAction();
      if (result.success) {
        await loadEvals();
        setShowDeleteAllModal(false);
        setDeleteAllConfirm('');
      } else {
        alert(`Failed to delete all evals: ${result.error}`);
      }
    } catch (error) {
      alert(`Error deleting all evals: ${error}`);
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
        a.download = `evals-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        alert(`Failed to export evals: ${result.error}`);
      }
    } catch (error) {
      alert(`Error exporting evals: ${error}`);
    }
  };

  const handleImportEvals = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const result = await importEvalsAction(content);
      if (result.success && result.data) {
        const data = result.data as { importedCount: number; errors: string[] };
        alert(`Imported ${data.importedCount} evals${data.errors.length > 0 ? ` with ${data.errors.length} errors` : ''}`);
        if (data.errors.length > 0) {
          console.error('Import errors:', data.errors);
        }
        await loadEvals();
      } else {
        alert(`Failed to import evals: ${result.error}`);
      }
    } catch (error) {
      alert(`Error importing evals: ${error}`);
    }
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Header */}
      <div className="border-b border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Evaluations</h2>
            <p className="text-sm text-gray-500 mt-1">
              Test document retrieval with evaluation queries
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExportEvals}
              className="px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700 transition-colors whitespace-nowrap"
              title="Download evals as JSON"
            >
              ⬇️ Export
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700 transition-colors whitespace-nowrap"
              title="Upload evals from JSON"
            >
              ⬆️ Import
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
              className="px-3 py-2 bg-red-600 text-white text-sm font-medium rounded hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              title="Delete all evals"
            >
              🗑️ Delete All
            </button>
            <div className="relative">
              <button
                onClick={() => setShowRunAllDropdown(!showRunAllDropdown)}
                disabled={isRunningAll || evals.length === 0}
                className="px-4 py-2 bg-green-600 text-white font-medium rounded hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap flex items-center gap-2"
              >
                {isRunningAll ? 'Running All...' : `Run All (${evals.length})`}
                <span className={`text-xs transition-transform ${showRunAllDropdown ? 'rotate-180' : ''}`}>▼</span>
              </button>
              {showRunAllDropdown && !isRunningAll && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-300 rounded shadow-lg z-10">
                  <button
                    onClick={() => handleRunAllEvals('vector-search')}
                    className="w-full text-left px-4 py-2 text-sm text-gray-800 hover:bg-blue-50 transition-colors first:rounded-t border-b"
                  >
                    🔍 Run All Search
                  </button>
                  <button
                    onClick={() => handleRunAllEvals('chat')}
                    className="w-full text-left px-4 py-2 text-sm text-gray-800 hover:bg-blue-50 transition-colors border-b"
                  >
                    💬 Run All Chat
                  </button>
                  <button
                    onClick={handleRunSelectedEvals}
                    disabled={selectedEvalIds.size === 0}
                    className="w-full text-left px-4 py-2 text-sm text-gray-800 hover:bg-blue-50 disabled:text-gray-400 disabled:hover:bg-white transition-colors last:rounded-b"
                  >
                    ✓ Run Selected ({selectedEvalIds.size})
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {/* Top N Control */}
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Top N Results:</label>
          <input
            type="number"
            min="1"
            max="20"
            value={topN}
            onChange={(e) => setTopN(Math.max(1, parseInt(e.target.value) || 3))}
            className="w-16 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-xs text-gray-500">(used when running evals)</span>
        </div>
      </div>

      {/* Add Eval Form - Single Line */}
      <div className="border-b border-gray-200 p-6 bg-gray-50">
        <form onSubmit={editingEvalId !== null ? handleUpdateEval : handleIngestEval} className="flex items-end gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Input Query
            </label>
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="e.g., find docs about authentication"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isIngesting}
            />
          </div>
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Expected Document ID
            </label>
            <input
              type="text"
              value={expectedDocId}
              onChange={(e) => setExpectedDocId(e.target.value)}
              placeholder="e.g., doc-id-123"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isIngesting}
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Eval Mode
            </label>
            <select
              value={evalMode}
              onChange={(e) => setEvalMode(e.target.value as 'vector-search' | 'chat')}
              className="px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isIngesting}
            >
              <option value="vector-search">Vector Search</option>
              <option value="chat">Chat (RAG)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={isIngesting}
            className="px-4 py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {isIngesting ? (editingEvalId !== null ? 'Updating...' : 'Adding...') : (editingEvalId !== null ? 'Update Eval' : 'Add Eval')}
          </button>
          {editingEvalId !== null && (
            <button
              type="button"
              onClick={handleCancelEdit}
              disabled={isIngesting}
              className="px-4 py-2 bg-gray-400 text-white rounded font-medium hover:bg-gray-500 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      {/* Evals Table */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="p-6 text-sm text-gray-500">Loading evals...</div>
        ) : evals.length === 0 ? (
          <div className="p-6 text-sm text-gray-500">No evaluations yet</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="sticky top-0 bg-gray-100 border-b border-gray-200">
                  <th className="px-3 py-3 text-left text-gray-900 font-semibold w-8">
                    <input
                      type="checkbox"
                      checked={selectedEvalIds.size === evals.length && evals.length > 0}
                      onChange={handleSelectAllEvals}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                      title="Select all evals"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-gray-900 font-semibold">ID</th>
                  <th className="px-4 py-3 text-left text-gray-900 font-semibold">Input Query</th>
                  <th className="px-4 py-3 text-left text-gray-900 font-semibold">Expected Doc ID</th>
                  <th className="px-4 py-3 text-left text-gray-900 font-semibold">Mode</th>
                  <th className="px-4 py-3 text-left text-gray-900 font-semibold">Created</th>
                  <th className="px-4 py-3 text-left text-gray-900 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {evals.map((eval_) => (
                  <tr 
                    key={eval_.id} 
                    className={`border-b border-gray-200 hover:bg-gray-50 transition-colors ${
                      editingEvalId === eval_.id ? 'bg-blue-100' : ''
                    }`}
                  >
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedEvalIds.has(eval_.id)}
                        onChange={() => handleToggleEvalSelection(eval_.id)}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 text-gray-900">{eval_.id}</td>
                    <td className="px-4 py-3 text-gray-700 max-w-xs truncate">{eval_.inputQuery}</td>
                    <td className="px-4 py-3 text-gray-700">{eval_.expectedOutlineDocId}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        eval_.evalMode === 'chat'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {eval_.evalMode === 'chat' ? 'Chat' : 'Search'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                      {new Date(eval_.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 flex gap-2">
                      <button
                        onClick={() => handleRunEval(eval_.id)}
                        disabled={runningEvalId === eval_.id}
                        className="px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors disabled:bg-gray-400"
                      >
                        {runningEvalId === eval_.id ? 'Running...' : 'Run'}
                      </button>
                      <button
                        onClick={() => handleEvalRowClick(eval_)}
                        className="px-2 py-1 text-xs font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
                        title="Edit this evaluation"
                      >
                        ✏️
                      </button>
                      {deleteConfirmId === eval_.id ? (
                        <>
                          <button
                            onClick={() => handleDeleteEval(eval_.id)}
                            className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded transition-colors"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-1 text-xs font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirmId(eval_.id)}
                          className="px-2 py-1 text-xs font-medium text-red-600 hover:text-red-900 hover:bg-red-100 rounded transition-colors"
                          title="Delete this evaluation"
                        >
                          🗑️
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Result Popover */}
      {selectedResult && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black bg-opacity-50 animate-fade-in"
            onClick={() => setSelectedResult(null)}
            style={{
              animation: 'fadeIn 0.3s ease-in-out',
            }}
          />

          {/* Popover Panel */}
          <div
            className="fixed right-0 top-0 bottom-0 w-3/4 bg-white border-l border-gray-300 flex flex-col shadow-2xl"
            style={{
              animation: 'slideIn 0.3s ease-in-out',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-300 flex-shrink-0">
              <h3 className="text-sm font-semibold text-gray-900">
                Evaluation Result #{selectedResult.evalId}
              </h3>
              <button
                onClick={() => setSelectedResult(null)}
                className="text-gray-600 hover:text-gray-900 transition-colors p-1"
                title="Close (Esc)"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Input Query</label>
                <div className="p-2 bg-gray-50 rounded text-sm text-gray-900 font-mono break-words">
                  {selectedResult.inputQuery}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Expected Document ID</label>
                <div className="p-2 bg-gray-50 rounded text-sm text-gray-900 font-mono">
                  {selectedResult.expectedDocId}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Top {selectedResult.topN} Retrieved Documents</label>
                <div className="space-y-2">
                  {selectedResult.retrievedDocIds.map((docId, idx) => (
                    <div key={idx} className={`p-2 rounded text-sm font-mono ${
                      docId === selectedResult.expectedDocId
                        ? 'bg-green-50 border border-green-200 text-green-900'
                        : 'bg-gray-50 border border-gray-200 text-gray-900'
                    }`}>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs">#{idx + 1}</span>
                        <span className="flex-1 truncate">{docId}</span>
                        {docId === selectedResult.expectedDocId && (
                          <span className="text-green-700 font-bold">✓</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Result</label>
                <div className={`px-3 py-2 rounded text-xs font-semibold text-center ${
                  selectedResult.passed
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}>
                  {selectedResult.passed 
                    ? `✓ PASSED (found at position ${selectedResult.retrievedPosition + 1})` 
                    : '✗ FAILED (not in top results)'}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* All Evals Results Popover */}
      {allEvalsResult && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black bg-opacity-50 animate-fade-in"
            onClick={() => setAllEvalsResult(null)}
            style={{
              animation: 'fadeIn 0.3s ease-in-out',
            }}
          />

          {/* Popover Panel */}
          <div
            className="fixed right-0 top-0 bottom-0 w-3/4 bg-white border-l border-gray-300 flex flex-col shadow-2xl"
            style={{
              animation: 'slideIn 0.3s ease-in-out',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-300 flex-shrink-0">
              <h3 className="text-sm font-semibold text-gray-900">
                All Evaluations Results
              </h3>
              <button
                onClick={() => setAllEvalsResult(null)}
                className="text-gray-600 hover:text-gray-900 transition-colors p-1"
                title="Close (Esc)"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-4 space-y-4">
              {/* Summary Stats */}
              <div className="grid grid-cols-4 gap-3">
                <div className="bg-blue-50 rounded p-3">
                  <div className="text-xs text-blue-700 font-semibold">Total</div>
                  <div className="text-2xl font-bold text-blue-900">
                    {allEvalsResult.summary.total}
                  </div>
                </div>
                <div className="bg-green-50 rounded p-3">
                  <div className="text-xs text-green-700 font-semibold">Passed</div>
                  <div className="text-2xl font-bold text-green-900">
                    {allEvalsResult.summary.passed}
                  </div>
                </div>
                <div className="bg-red-50 rounded p-3">
                  <div className="text-xs text-red-700 font-semibold">Failed</div>
                  <div className="text-2xl font-bold text-red-900">
                    {allEvalsResult.summary.failed}
                  </div>
                </div>
                <div className={`rounded p-3 ${
                  allEvalsResult.summary.passRate >= 75 ? 'bg-green-50' : 
                  allEvalsResult.summary.passRate >= 50 ? 'bg-yellow-50' :
                  'bg-red-50'
                }`}>
                  <div className={`text-xs font-semibold ${
                    allEvalsResult.summary.passRate >= 75 ? 'text-green-700' :
                    allEvalsResult.summary.passRate >= 50 ? 'text-yellow-700' :
                    'text-red-700'
                  }`}>
                    Pass Rate
                  </div>
                  <div className={`text-2xl font-bold ${
                    allEvalsResult.summary.passRate >= 75 ? 'text-green-900' :
                    allEvalsResult.summary.passRate >= 50 ? 'text-yellow-900' :
                    'text-red-900'
                  }`}>
                    {allEvalsResult.summary.passRate.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Results Table */}
              <div className="mt-4">
                <label className="block text-xs font-semibold text-gray-700 mb-2">Individual Results</label>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-200">
                        <th className="px-3 py-2 text-left font-semibold text-gray-700">ID</th>
                        <th className="px-3 py-2 text-left font-semibold text-gray-700">Query</th>
                        <th className="px-3 py-2 text-left font-semibold text-gray-700">Expected</th>
                        <th className="px-3 py-2 text-left font-semibold text-gray-700">Top Retrieved</th>
                        <th className="px-3 py-2 text-left font-semibold text-gray-700">Position</th>
                        <th className="px-3 py-2 text-left font-semibold text-gray-700">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allEvalsResult.results.map((result) => (
                        <tr key={result.evalId} className="border-b border-gray-200 hover:bg-gray-50">
                          <td className="px-3 py-2 font-mono text-gray-900">{result.evalId}</td>
                          <td className="px-3 py-2 text-gray-700 max-w-xs truncate font-mono">{result.inputQuery}</td>
                          <td className="px-3 py-2 text-gray-700 font-mono truncate">
                            {result.expectedDocId.substring(0, 8)}...
                          </td>
                          <td className="px-3 py-2 text-gray-700 font-mono truncate">
                            {result.retrievedDocIds[0]?.substring(0, 8) || 'none'}...
                          </td>
                          <td className="px-3 py-2 text-gray-700">
                            {result.passed ? `#${result.retrievedPosition + 1}` : '-'}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${
                              result.passed
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {result.passed ? '✓ Pass' : '✗ Fail'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Delete All Confirmation Modal */}
      {showDeleteAllModal && (
        <>
          <div
            className="fixed inset-0 bg-black bg-opacity-50 animate-fade-in z-40"
            onClick={() => setShowDeleteAllModal(false)}
            style={{ animation: 'fadeIn 0.3s ease-in-out' }}
          />
          <div
            className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-xl p-6 z-50 max-w-sm w-full mx-4"
            style={{ animation: 'slideIn 0.3s ease-in-out' }}
          >
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Delete All Evaluations?</h3>
            <p className="text-sm text-gray-600 mb-4">
              This will permanently delete all {evals.length} evaluations. This cannot be undone.
            </p>
            <p className="text-sm text-gray-600 mb-4">
              Type <span className="font-mono font-bold">DELETE ALL</span> in the field below to confirm:
            </p>
            <input
              type="text"
              value={deleteAllConfirm}
              onChange={(e) => setDeleteAllConfirm(e.target.value)}
              placeholder="Type DELETE ALL"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-red-500 mb-4"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowDeleteAllModal(false);
                  setDeleteAllConfirm('');
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAllEvals}
                disabled={deleteAllConfirm !== 'DELETE ALL'}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                Delete All
              </button>
            </div>
          </div>
        </>
      )}

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes slideIn {
          from {
            transform: translateX(100%);
          }
          to {
            transform: translateX(0);
          }
        }
      `}</style>
    </div>
  );
}

