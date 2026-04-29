'use client';

import { useState, useRef, useEffect } from 'react';
import { ChatMessage, ChatOutput, ChatSystemResponseContent, ChatPrompts, ChatMetadata } from '@/lib/actions/types';
import { executeChatAction, getDefaultPromptsAction } from '@/app/admin/actions';
import { v4 as uuidv4 } from 'uuid';
import { 
  Send, 
  Trash2, 
  Copy, 
  Edit3, 
  Download, 
  Upload, 
  RefreshCcw, 
  MessageSquare, 
  Info, 
  Terminal, 
  Loader2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  ShieldCheck
} from 'lucide-react';

const messageTypeColors = {
  user: 'bg-indigo-600/10 border-indigo-500/20 text-indigo-300',
  assistant: 'bg-emerald-600/10 border-emerald-500/20 text-emerald-300',
  systemquery: 'bg-zinc-800/40 border-white/5 text-zinc-400',
  systemresponse: 'bg-amber-600/10 border-amber-500/20 text-amber-300',
};

const messageTypeLabels: Record<string, string> = {
  user: 'USR',
  assistant: 'AST',
  systemquery: 'QRY',
  systemresponse: 'DOC',
};

function formatContentPreview(content: unknown): string {
  if (typeof content === 'string') {
    return content.substring(0, 80) + (content.length > 80 ? '...' : '');
  }
  if (Array.isArray(content)) {
    return `[${content.length} context items]`;
  }
  return '[object data]';
}

function renderContentFull(content: unknown): React.ReactNode {
  if (typeof content === 'string') {
    return <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{content}</div>;
  }

  if (Array.isArray(content)) {
    return (
      <div className="space-y-3">
        {content.map((item, idx) => (
          <div key={idx} className="bg-black/20 border border-white/5 rounded-lg p-3 text-xs font-mono">
            {typeof item === 'object' && item !== null ? (
              <div className="space-y-1">
                {Object.entries(item).map(([key, value]) => (
                  <div key={key}>
                    <span className="font-bold text-indigo-400">{key}:</span>{' '}
                    <span className="text-zinc-300">
                      {typeof value === 'object'
                        ? JSON.stringify(value)
                        : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-zinc-300">{String(item)}</div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (typeof content === 'object' && content !== null) {
    return (
      <div className="bg-black/20 border border-white/5 rounded-lg p-3 text-xs font-mono space-y-1">
        {Object.entries(content).map(([key, value]) => (
          <div key={key}>
            <span className="font-bold text-indigo-400">{key}:</span>{' '}
            <span className="text-zinc-300">
              {typeof value === 'object'
                ? JSON.stringify(value, null, 2)
                : String(value)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return <div className="text-zinc-300">{String(content)}</div>;
}

export default function ChatPanel() {
  const [conversationId, setConversationId] = useState(`conv-${Date.now()}`);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [newUserMessage, setNewUserMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [selectedMessageIndex, setSelectedMessageIndex] = useState<number | null>(null);
  const [isEditingIndex, setIsEditingIndex] = useState<number | null>(null);
  const [editingContent, setEditingContent] = useState<string>('');
  const [lastMetadata, setLastMetadata] = useState<ChatMetadata | null>(null);
  const [customPrompts, setCustomPrompts] = useState<ChatPrompts | null>(null);
  const [editingPromptType, setEditingPromptType] = useState<'query' | 'response' | null>(null);
  const [editingPromptContent, setEditingPromptContent] = useState<string>('');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, lastMetadata, selectedMessageIndex]);

  useEffect(() => {
    const loadDefaultPrompts = async () => {
      try {
        const defaults = await getDefaultPromptsAction();
        setCustomPrompts({
          systemQueryPrompt: defaults.systemQueryPrompt,
          systemResponsePrompt: defaults.systemResponsePrompt,
        });
      } catch (err) {
        console.error('Failed to load default prompts:', err);
      }
    };
    
    loadDefaultPrompts();
  }, []);

  const handleLoadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (!data.chatHistory || !Array.isArray(data.chatHistory)) {
        setLastError('Invalid file format: must contain chatHistory array');
        return;
      }

      setChatHistory(data.chatHistory);
      setConversationId(data.conversationId || `conv-${Date.now()}`);
      setCustomPrompts(data.prompts || null);
      setLastMetadata(data.metadata || null);
      setLastError(null);
      setSelectedMessageIndex(null);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Failed to parse file');
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async () => {
    if (!newUserMessage.trim()) {
      setLastError('Message cannot be empty');
      return;
    }

    const userMessage: ChatMessage = {
      id: uuidv4(),
      type: 'user',
      content: newUserMessage,
      timestamp: new Date().toISOString(),
    };

    const updatedHistory = [...chatHistory, userMessage];
    setChatHistory(updatedHistory);
    setNewUserMessage('');
    setIsProcessing(true);
    setLastError(null);
    setSelectedMessageIndex(null);

    try {
      const promptsRecord: Record<string, string> | undefined = customPrompts ? {
        ...(customPrompts.systemQueryPrompt && { systemQueryPrompt: customPrompts.systemQueryPrompt }),
        ...(customPrompts.systemResponsePrompt && { systemResponsePrompt: customPrompts.systemResponsePrompt }),
      } : undefined;
      
      const response = await executeChatAction(updatedHistory, conversationId, promptsRecord);

      if (!response.success) {
        setLastError(response.error || 'Chat failed');
        return;
      }

      const chatOutput = response.data as ChatOutput;
      setChatHistory([...updatedHistory, ...chatOutput.newMessages]);
      setLastMetadata(chatOutput.metadata || null);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteMessage = (index: number) => {
    if (confirm('Delete this message?')) {
      const newHistory = chatHistory.filter((_, i) => i !== index);
      setChatHistory(newHistory);
      setSelectedMessageIndex(null);
    }
  };

  const handleStartEdit = (index: number) => {
    const msg = chatHistory[index];
    const content = Array.isArray(msg.content)
      ? JSON.stringify(msg.content, null, 2)
      : msg.content;
    setIsEditingIndex(index);
    setEditingContent(content as string);
  };

  const handleSaveEdit = () => {
    if (isEditingIndex === null) return;

    try {
      const msg = chatHistory[isEditingIndex];
      let newContent: string | ChatSystemResponseContent[] = editingContent;

      if (Array.isArray(msg.content) || (typeof msg.content === 'object' && msg.content !== null)) {
        try {
          newContent = JSON.parse(editingContent) as string | ChatSystemResponseContent[];
        } catch {
          newContent = editingContent;
        }
      }

      const updated = [...chatHistory];
      updated[isEditingIndex] = { ...updated[isEditingIndex], content: newContent };
      setChatHistory(updated);
      setIsEditingIndex(null);
      setEditingContent('');
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Failed to save edit');
    }
  };

  const handleCancelEdit = () => {
    setIsEditingIndex(null);
    setEditingContent('');
  };

  const handleStartEditPrompt = (type: 'query' | 'response') => {
    const promptContent = type === 'query' 
      ? (customPrompts?.systemQueryPrompt || '')
      : (customPrompts?.systemResponsePrompt || '');
    setEditingPromptType(type);
    setEditingPromptContent(promptContent);
  };

  const handleSavePrompt = () => {
    if (editingPromptType === null) return;

    const updated = { ...(customPrompts || {}) };
    if (editingPromptType === 'query') {
      updated.systemQueryPrompt = editingPromptContent;
    } else {
      updated.systemResponsePrompt = editingPromptContent;
    }
    setCustomPrompts(updated as ChatPrompts);
    setEditingPromptType(null);
    setEditingPromptContent('');
  };

  const handleCancelPromptEdit = () => {
    setEditingPromptType(null);
    setEditingPromptContent('');
  };

  const handleClearPrompts = () => {
    if (confirm('Clear all custom prompts and use defaults?')) {
      setCustomPrompts(null);
    }
  };

  const handleExportJson = () => {
    const data: Record<string, unknown> = {
      conversationId,
      chatHistory,
      exportedAt: new Date().toISOString(),
    };
    
    if (customPrompts && (customPrompts.systemQueryPrompt || customPrompts.systemResponsePrompt)) {
      data.prompts = customPrompts;
    }

    if (lastMetadata) {
      data.metadata = lastMetadata;
    }

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `conversation-${conversationId}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearAll = () => {
    if (confirm('Clear all messages? This cannot be undone.')) {
      setChatHistory([]);
      setSelectedMessageIndex(null);
      setLastMetadata(null);
      setConversationId(`conv-${Date.now()}`);
    }
  };

  const toggleExpandSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  return (
    <div className="flex-1 flex flex-col bg-[#09090b] overflow-hidden">
      {/* Header */}
      <div className="border-b border-white/10 p-6 bg-zinc-950/50">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Chat Pipeline Tester</h2>
              <p className="text-xs text-zinc-500 font-medium">Verify RAG interactions and prompt effectiveness</p>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleLoadFile}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-white/[0.03] border border-white/10 text-zinc-400 rounded-lg hover:bg-white/[0.06] hover:text-white transition-all flex items-center gap-2"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
            <button
              onClick={handleExportJson}
              disabled={chatHistory.length === 0}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 transition-all flex items-center gap-2 shadow-lg shadow-indigo-600/10"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
            <button
              onClick={handleClearAll}
              disabled={chatHistory.length === 0}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-white/[0.03] border border-white/10 text-red-400/80 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-all flex items-center gap-2"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Info Bar */}
        <div className="flex items-center gap-6 text-[10px] font-bold text-zinc-600 uppercase tracking-widest bg-white/[0.02] border border-white/[0.05] p-3 rounded-xl">
          <div className="flex items-center gap-2">
            <span className="text-zinc-500">CONV:</span>
            <span className="text-indigo-400/70">{conversationId}</span>
          </div>
          <div className="flex items-center gap-2 border-l border-white/10 pl-6">
            <span className="text-zinc-500">MESSAGES:</span>
            <span className="text-zinc-300">{chatHistory.length}</span>
          </div>
          {lastMetadata?.durationMs && (
            <div className="flex items-center gap-2 border-l border-white/10 pl-6">
              <span className="text-zinc-500">LATENCY:</span>
              <span className="text-emerald-400/80">{(lastMetadata.durationMs / 1000).toFixed(2)}s</span>
            </div>
          )}
          {customPrompts && (customPrompts.systemQueryPrompt || customPrompts.systemResponsePrompt) && (
            <div className="flex items-center gap-2 border-l border-white/10 pl-6">
              <span className="text-indigo-400 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                CUSTOM PROMPTS ACTIVE
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Container */}
      <div className="flex-1 flex gap-6 overflow-hidden p-6 bg-[#0c0c0e]">
        {/* Left: Messages Scroll */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] flex items-center gap-2">
              <Terminal className="w-3 h-3" />
              Execution History
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-2 pr-3 custom-scrollbar">
            {chatHistory.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-700 opacity-50 border-2 border-dashed border-white/5 rounded-3xl">
                <MessageSquare className="w-12 h-12 mb-4" />
                <p className="text-sm font-medium">No messages in buffer</p>
              </div>
            ) : (
              chatHistory.map((msg, idx) => (
                <div key={idx} className="animate-fade-in">
                  <button
                    onClick={() =>
                      setSelectedMessageIndex(selectedMessageIndex === idx ? null : idx)
                    }
                    className={`w-full p-4 border text-left transition-all rounded-2xl group relative ${
                      messageTypeColors[msg.type as keyof typeof messageTypeColors]
                    } ${selectedMessageIndex === idx ? 'ring-1 ring-indigo-500 shadow-lg shadow-indigo-500/10' : ''}`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 font-bold text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded-md border border-current opacity-40">
                        {messageTypeLabels[msg.type] || 'MSG'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium leading-relaxed truncate">
                          {formatContentPreview(msg.content)}
                        </div>
                      </div>
                      <div className={`transition-transform duration-200 ${selectedMessageIndex === idx ? 'rotate-180' : ''}`}>
                        <ChevronDown className="w-4 h-4 opacity-40" />
                      </div>
                    </div>
                  </button>

                  {/* Expanded Inspector */}
                  {selectedMessageIndex === idx && (
                    <div className="mt-2 p-6 bg-zinc-950 border border-white/5 rounded-3xl shadow-2xl space-y-6">
                      {isEditingIndex === idx ? (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Edit Fragment</h4>
                          </div>
                          <textarea
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            className="w-full p-4 border border-white/10 rounded-2xl bg-black text-zinc-300 font-mono text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none min-h-[200px]"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={handleSaveEdit}
                              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-500 transition-all"
                            >
                              Save Changes
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="px-4 py-2 bg-white/5 text-zinc-400 rounded-lg text-xs font-bold hover:bg-white/10 transition-all"
                            >
                              Discard
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold text-white uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded">
                                {msg.type}
                              </span>
                              <span className="text-[10px] text-zinc-600 font-mono">
                                {new Date(msg.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <div className="flex gap-1">
                              <button
                                onClick={() => {
                                  const content = Array.isArray(msg.content)
                                    ? JSON.stringify(msg.content, null, 2)
                                    : String(msg.content);
                                  navigator.clipboard.writeText(content);
                                }}
                                className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                                title="Copy"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleStartEdit(idx)}
                                className="p-2 text-zinc-500 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                                title="Edit"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteMessage(idx)}
                                className="p-2 text-red-400/60 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <div className="p-5 bg-black/40 rounded-2xl border border-white/5 overflow-auto max-h-[400px] custom-scrollbar">
                            {renderContentFull(msg.content)}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Right: Pipeline Inspection */}
        <div className="w-96 flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar">
          <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] mb-1">Configuration</div>
          
          {/* Prompt Editor */}
          <div className="bg-zinc-950 border border-white/5 rounded-3xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" />
                Prompt Presets
              </div>
              {customPrompts && (customPrompts.systemQueryPrompt || customPrompts.systemResponsePrompt) && (
                <button
                  onClick={handleClearPrompts}
                  className="text-[9px] font-bold text-zinc-500 hover:text-zinc-300 uppercase underline"
                >
                  Restore Defaults
                </button>
              )}
            </div>
            
            <div className="space-y-3">
              {/* Query Prompt Card */}
              <div className={`p-4 rounded-2xl border transition-all ${editingPromptType === 'query' ? 'border-indigo-500/50 bg-indigo-500/[0.03]' : 'border-white/5 bg-white/[0.01]'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">System Query</span>
                  <button onClick={() => handleStartEditPrompt('query')} className="text-zinc-600 hover:text-white transition-colors">
                    <Edit3 className="w-3 h-3" />
                  </button>
                </div>
                {editingPromptType === 'query' ? (
                  <div className="space-y-3">
                    <textarea
                      value={editingPromptContent}
                      onChange={(e) => setEditingPromptContent(e.target.value)}
                      className="w-full p-3 bg-black border border-indigo-500/20 rounded-xl text-[11px] font-mono text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[120px]"
                    />
                    <div className="flex gap-2">
                      <button onClick={handleSavePrompt} className="flex-1 py-1.5 bg-indigo-600 text-white text-[10px] font-bold rounded-lg uppercase">Update</button>
                      <button onClick={handleCancelPromptEdit} className="flex-1 py-1.5 bg-white/5 text-zinc-500 text-[10px] font-bold rounded-lg uppercase">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-zinc-400 italic line-clamp-2 leading-relaxed">
                    {customPrompts?.systemQueryPrompt || 'Using standard retrieval logic...'}
                  </div>
                )}
              </div>

              {/* Response Prompt Card */}
              <div className={`p-4 rounded-2xl border transition-all ${editingPromptType === 'response' ? 'border-indigo-500/50 bg-indigo-500/[0.03]' : 'border-white/5 bg-white/[0.01]'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Generation Engine</span>
                  <button onClick={() => handleStartEditPrompt('response')} className="text-zinc-600 hover:text-white transition-colors">
                    <Edit3 className="w-3 h-3" />
                  </button>
                </div>
                {editingPromptType === 'response' ? (
                  <div className="space-y-3">
                    <textarea
                      value={editingPromptContent}
                      onChange={(e) => setEditingPromptContent(e.target.value)}
                      className="w-full p-3 bg-black border border-indigo-500/20 rounded-xl text-[11px] font-mono text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[120px]"
                    />
                    <div className="flex gap-2">
                      <button onClick={handleSavePrompt} className="flex-1 py-1.5 bg-indigo-600 text-white text-[10px] font-bold rounded-lg uppercase">Update</button>
                      <button onClick={handleCancelPromptEdit} className="flex-1 py-1.5 bg-white/5 text-zinc-500 text-[10px] font-bold rounded-lg uppercase">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-zinc-400 italic line-clamp-2 leading-relaxed">
                    {customPrompts?.systemResponsePrompt || 'Using standard grounding logic...'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Metrics Card */}
          {lastMetadata && (
            <div className="bg-indigo-600/5 border border-indigo-500/10 rounded-3xl p-5 space-y-4">
              <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <Info className="w-3.5 h-3.5" />
                Pipeline Metrics
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-black/20 rounded-xl border border-white/5">
                  <p className="text-[8px] text-zinc-600 uppercase font-bold mb-1 tracking-tighter">In Tokens</p>
                  <p className="text-sm font-bold text-zinc-300">{lastMetadata.inputTokens || 0}</p>
                </div>
                <div className="p-3 bg-black/20 rounded-xl border border-white/5">
                  <p className="text-[8px] text-zinc-600 uppercase font-bold mb-1 tracking-tighter">Out Tokens</p>
                  <p className="text-sm font-bold text-zinc-300">{lastMetadata.outputTokens || 0}</p>
                </div>
              </div>

              {/* Collapsible Details */}
              <div className="space-y-2">
                {[
                  { id: 'queryPrompt', label: 'Runtime Query Prompt', content: lastMetadata.systemQueryPrompt },
                  { id: 'responsePrompt', label: 'Runtime Response Prompt', content: lastMetadata.systemResponsePrompt },
                ].map(section => section.content && (
                  <div key={section.id} className="border-t border-white/5 pt-2">
                    <button
                      onClick={() => toggleExpandSection(section.id)}
                      className="w-full flex items-center justify-between text-[10px] font-bold text-zinc-500 uppercase py-2"
                    >
                      {section.label}
                      {expandedSections[section.id] ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    </button>
                    {expandedSections[section.id] && (
                      <div className="mt-2 p-3 bg-black/40 rounded-xl font-mono text-[10px] text-zinc-400 max-h-40 overflow-auto leading-relaxed border border-white/5">
                        {section.content}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {lastError && (
            <div className="bg-red-500/5 border border-red-500/20 rounded-3xl p-5 text-red-400">
              <div className="text-[10px] font-bold uppercase tracking-widest mb-2 flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-red-500" />
                Pipeline Error
              </div>
              <p className="text-xs font-mono break-words leading-relaxed">{lastError}</p>
            </div>
          )}
        </div>
      </div>

      {/* Input Terminal */}
      <div className="border-t border-white/10 p-6 bg-zinc-950">
        <div className="max-w-5xl mx-auto flex gap-4 items-end">
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between px-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Message Input</label>
              <span className="text-[10px] text-zinc-600 font-mono">Ctrl+Enter to fire</span>
            </div>
            <textarea
              value={newUserMessage}
              onChange={(e) => setNewUserMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.ctrlKey && !isProcessing) {
                  handleSendMessage();
                }
              }}
              placeholder="Query the sync pipeline..."
              disabled={isProcessing}
              className="w-full px-5 py-4 bg-white/[0.02] border border-white/10 rounded-2xl text-white placeholder-zinc-700 focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:outline-none transition-all disabled:opacity-50 min-h-[80px] max-h-[200px]"
            />
          </div>
          <button
            onClick={handleSendMessage}
            disabled={isProcessing || !newUserMessage.trim()}
            className="h-[80px] w-[80px] bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl flex items-center justify-center transition-all disabled:bg-zinc-800 disabled:text-zinc-600 shadow-xl shadow-indigo-600/20 flex-shrink-0 group"
          >
            {isProcessing ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <Send className="w-6 h-6 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}