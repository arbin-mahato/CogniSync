'use client';

import { useState, useRef, useEffect } from 'react';
import { ChatMessage, ChatOutput, ChatSystemResponseContent, ChatPrompts, ChatMetadata } from '@/lib/actions/types';
import { executeChatAction, getDefaultPromptsAction } from '@/app/admin/actions';
import { v4 as uuidv4 } from 'uuid';

const messageTypeColors = {
  user: 'bg-blue-50 border-blue-200 text-blue-900',
  assistant: 'bg-green-50 border-green-200 text-green-900',
  systemquery: 'bg-gray-50 border-gray-200 text-gray-700',
  systemresponse: 'bg-orange-50 border-orange-200 text-orange-900',
};

const messageTypeLabels: Record<string, string> = {
  user: 'U',
  assistant: 'A',
  systemquery: 'Q',
  systemresponse: 'D',
};

function formatContentPreview(content: unknown): string {
  if (typeof content === 'string') {
    return content.substring(0, 60) + (content.length > 60 ? '...' : '');
  }
  if (Array.isArray(content)) {
    return `[${content.length} items]`;
  }
  return '[object]';
}

function renderContentFull(content: unknown): React.ReactNode {
  if (typeof content === 'string') {
    return <div className="whitespace-pre-wrap break-words text-sm">{content}</div>;
  }

  if (Array.isArray(content)) {
    return (
      <div className="space-y-3">
        {content.map((item, idx) => (
          <div key={idx} className="bg-gray-100 rounded p-2 text-xs font-mono">
            {typeof item === 'object' && item !== null ? (
              <div className="space-y-1">
                {Object.entries(item).map(([key, value]) => (
                  <div key={key}>
                    <span className="font-semibold text-blue-700">{key}:</span>{' '}
                    <span className="text-gray-800">
                      {typeof value === 'object'
                        ? JSON.stringify(value)
                        : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div>{String(item)}</div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (typeof content === 'object' && content !== null) {
    return (
      <div className="bg-gray-100 rounded p-2 text-xs font-mono space-y-1">
        {Object.entries(content).map(([key, value]) => (
          <div key={key}>
            <span className="font-semibold text-blue-700">{key}:</span>{' '}
            <span className="text-gray-800">
              {typeof value === 'object'
                ? JSON.stringify(value, null, 2)
                : String(value)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return <div>{String(content)}</div>;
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
    // Load default prompts on component mount
    const loadDefaultPrompts = async () => {
      try {
        const defaults = await getDefaultPromptsAction();
        setCustomPrompts({
          systemQueryPrompt: defaults.systemQueryPrompt,
          systemResponsePrompt: defaults.systemResponsePrompt,
        });
      } catch (err) {
        console.error('Failed to load default prompts:', err);
        // Silently fail - will use empty prompts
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
      // Restore metadata (query/response generation details) if available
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
      // Convert ChatPrompts to Record<string, string> for the server action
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

    const updated = customPrompts || {};
    if (editingPromptType === 'query') {
      updated.systemQueryPrompt = editingPromptContent;
    } else {
      updated.systemResponsePrompt = editingPromptContent;
    }
    setCustomPrompts(updated);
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

    // Include the most recent metadata with query/response generation details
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
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      {/* Header */}
      <div className="border-b border-gray-200 p-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Chat Tester</h2>
            <p className="text-sm text-gray-500 mt-1">Test RAG chat interactions with custom prompts</p>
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
              className="px-3 py-2 text-sm bg-gray-100 border border-gray-300 text-gray-700 rounded hover:bg-gray-200 transition-colors"
            >
              Load JSON
            </button>
            <button
              onClick={handleExportJson}
              disabled={chatHistory.length === 0}
              className="px-3 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
            >
              Export JSON
            </button>
            <button
              onClick={handleClearAll}
              disabled={chatHistory.length === 0}
              className="px-3 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-gray-400 transition-colors"
            >
              Clear All
            </button>
          </div>
        </div>

        {/* Conversation Info */}
        <div className="flex items-center gap-4 text-xs text-gray-600">
          <span>
            <strong>Conv ID:</strong> {conversationId}
          </span>
          <span>
            <strong>Messages:</strong> {chatHistory.length}
          </span>
          {customPrompts && (customPrompts.systemQueryPrompt || customPrompts.systemResponsePrompt) && (
            <span className="text-blue-600">
              <strong>Custom Prompts:</strong> Active
            </span>
          )}
          {lastMetadata?.durationMs && (
            <span>
              <strong>Last Duration:</strong> {(lastMetadata.durationMs / 1000).toFixed(2)}s
            </span>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex gap-6 overflow-hidden p-6">
        {/* Left: Messages */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="text-xs font-semibold text-gray-500 uppercase mb-3">Conversation</div>
          <div className="flex-1 overflow-y-auto space-y-1 pr-2">
            {chatHistory.length === 0 ? (
              <div className="text-center text-gray-400 text-sm py-8">
                No messages yet. Load a file or start a new conversation.
              </div>
            ) : (
              chatHistory.map((msg, idx) => (
                <div key={idx}>
                  <button
                    onClick={() =>
                      setSelectedMessageIndex(selectedMessageIndex === idx ? null : idx)
                    }
                    className={`w-full px-2 py-1 border text-left transition-all text-xs rounded font-mono ${
                      messageTypeColors[msg.type as keyof typeof messageTypeColors]
                    } ${selectedMessageIndex === idx ? 'ring-2 ring-blue-400' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs min-w-fit">[{messageTypeLabels[msg.type]}]</span>
                      <span className="truncate">{formatContentPreview(msg.content)}</span>
                    </div>
                  </button>

                  {/* Expanded View */}
                  {selectedMessageIndex === idx && (
                    <div className="mt-1 p-3 bg-gray-50 border border-gray-200 rounded text-xs space-y-2">
                      {isEditingIndex === idx ? (
                        <>
                          <div className="font-semibold text-gray-700 mb-2">Edit Message</div>
                          <textarea
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded bg-white text-black font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                            rows={6}
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={handleSaveEdit}
                              className="px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700"
                            >
                              Save
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="px-2 py-1 bg-gray-400 text-white rounded text-xs hover:bg-gray-500"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="font-semibold text-gray-700">
                            {msg.type.toUpperCase()}
                          </div>
                          <div className="bg-white border border-gray-300 rounded p-2 max-h-64 overflow-y-auto">
                            {renderContentFull(msg.content)}
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                const content = Array.isArray(msg.content)
                                  ? JSON.stringify(msg.content, null, 2)
                                  : String(msg.content);
                                navigator.clipboard.writeText(content);
                              }}
                              className="px-2 py-1 bg-gray-200 text-gray-700 rounded text-xs hover:bg-gray-300"
                            >
                              Copy
                            </button>
                            <button
                              onClick={() => handleStartEdit(idx)}
                              className="px-2 py-1 bg-blue-200 text-blue-700 rounded text-xs hover:bg-blue-300"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteMessage(idx)}
                              className="px-2 py-1 bg-red-200 text-red-700 rounded text-xs hover:bg-red-300"
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Right: Metadata & Prompts */}
        <div className="w-96 flex flex-col gap-3 overflow-y-auto">
          {/* Prompt Configuration */}
          <div className="bg-purple-50 rounded-lg border border-purple-200 p-3">
            <div className="text-xs font-semibold text-purple-900 uppercase mb-2 flex justify-between items-center">
              <span>Prompts</span>
              {customPrompts && (customPrompts.systemQueryPrompt || customPrompts.systemResponsePrompt) && (
                <button
                  onClick={handleClearPrompts}
                  className="text-xs px-2 py-1 bg-purple-200 text-purple-700 rounded hover:bg-purple-300"
                >
                  Clear
                </button>
              )}
            </div>
            
            <div className="space-y-2">
              {editingPromptType === 'query' ? (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-purple-900">Query Prompt</label>
                  <textarea
                    value={editingPromptContent}
                    onChange={(e) => setEditingPromptContent(e.target.value)}
                    className="w-full p-2 border border-purple-300 rounded bg-white text-black font-mono text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                    rows={4}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleSavePrompt}
                      className="flex-1 px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700"
                    >
                      Save
                    </button>
                    <button
                      onClick={handleCancelPromptEdit}
                      className="flex-1 px-2 py-1 bg-gray-400 text-white rounded text-xs hover:bg-gray-500"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs bg-white border border-purple-300 rounded p-2">
                  <div className="font-semibold text-purple-700 mb-1">Query:</div>
                  <div className="text-purple-900 truncate">
                    {customPrompts?.systemQueryPrompt ? (
                      <div className="flex justify-between items-start">
                        <span>{customPrompts.systemQueryPrompt.substring(0, 40)}...</span>
                        <button
                          onClick={() => handleStartEditPrompt('query')}
                          className="text-purple-700 hover:text-purple-900 ml-2 flex-shrink-0"
                        >
                          ✎
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleStartEditPrompt('query')}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        [Add custom prompt] ✎
                      </button>
                    )}
                  </div>
                </div>
              )}

              {editingPromptType === 'response' ? (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-purple-900">Response Prompt</label>
                  <textarea
                    value={editingPromptContent}
                    onChange={(e) => setEditingPromptContent(e.target.value)}
                    className="w-full p-2 border border-purple-300 rounded bg-white text-black font-mono text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                    rows={4}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleSavePrompt}
                      className="flex-1 px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700"
                    >
                      Save
                    </button>
                    <button
                      onClick={handleCancelPromptEdit}
                      className="flex-1 px-2 py-1 bg-gray-400 text-white rounded text-xs hover:bg-gray-500"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs bg-white border border-purple-300 rounded p-2">
                  <div className="font-semibold text-purple-700 mb-1">Response:</div>
                  <div className="text-purple-900 truncate">
                    {customPrompts?.systemResponsePrompt ? (
                      <div className="flex justify-between items-start">
                        <span>{customPrompts.systemResponsePrompt.substring(0, 40)}...</span>
                        <button
                          onClick={() => handleStartEditPrompt('response')}
                          className="text-purple-700 hover:text-purple-900 ml-2 flex-shrink-0"
                        >
                          ✎
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleStartEditPrompt('response')}
                        className="text-gray-500 hover:text-gray-700"
                      >
                        [Add custom prompt] ✎
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Last Chat Metadata */}
          {lastMetadata && (
            <div className="bg-blue-50 rounded-lg border border-blue-200 p-3">
              <div className="text-xs font-semibold text-blue-900 uppercase mb-2">Chat Metrics</div>
              <div className="space-y-1 text-xs text-blue-800">
                {lastMetadata.durationMs && (
                  <div>
                    <span className="font-semibold">Duration:</span> {(lastMetadata.durationMs / 1000).toFixed(2)}s
                  </div>
                )}
                {lastMetadata.inputTokens && (
                  <div>
                    <span className="font-semibold">Input:</span> {lastMetadata.inputTokens}
                  </div>
                )}
                {lastMetadata.outputTokens && (
                  <div>
                    <span className="font-semibold">Output:</span> {lastMetadata.outputTokens}
                  </div>
                )}
                {lastMetadata.docsRetrieved && (
                  <div>
                    <span className="font-semibold">Docs:</span> {lastMetadata.docsRetrieved.length}
                  </div>
                )}
              </div>

              {/* Query Prompt Used */}
              {lastMetadata.systemQueryPrompt && (
                <div className="mt-3 pt-3 border-t border-blue-200">
                  <button
                    onClick={() => toggleExpandSection('queryPrompt')}
                    className="text-xs font-semibold text-blue-900 w-full text-left hover:text-blue-700"
                  >
                    {expandedSections['queryPrompt'] ? '▼' : '▶'} Query Prompt Used
                  </button>
                  {expandedSections['queryPrompt'] && (
                    <div className="mt-2 font-mono text-xs bg-white border border-blue-300 rounded p-2 max-h-32 overflow-y-auto">
                      {lastMetadata.systemQueryPrompt}
                    </div>
                  )}
                </div>
              )}

              {/* Query Generation Input */}
              {lastMetadata.queryGenerationInput && (
                <div className="mt-3 pt-3 border-t border-blue-200">
                  <button
                    onClick={() => toggleExpandSection('queryInput')}
                    className="text-xs font-semibold text-blue-900 w-full text-left hover:text-blue-700"
                  >
                    {expandedSections['queryInput'] ? '▼' : '▶'} Query Input
                  </button>
                  {expandedSections['queryInput'] && (
                    <div className="mt-2 space-y-2 font-mono text-xs">
                      {lastMetadata.queryGenerationInput.userMessage && (
                        <div className="bg-white border border-blue-300 rounded p-2">
                          <div className="font-semibold text-blue-700 mb-1">User Message:</div>
                          <div className="text-gray-800 break-words">{lastMetadata.queryGenerationInput.userMessage.substring(0, 150)}...</div>
                        </div>
                      )}
                      {lastMetadata.queryGenerationInput.conversationContext && (
                        <div className="bg-white border border-blue-300 rounded p-2">
                          <div className="font-semibold text-blue-700 mb-1">Context:</div>
                          <div className="text-gray-800 break-words">{lastMetadata.queryGenerationInput.conversationContext.substring(0, 150)}...</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Response Prompt Used */}
              {lastMetadata.systemResponsePrompt && (
                <div className="mt-3 pt-3 border-t border-blue-200">
                  <button
                    onClick={() => toggleExpandSection('responsePrompt')}
                    className="text-xs font-semibold text-blue-900 w-full text-left hover:text-blue-700"
                  >
                    {expandedSections['responsePrompt'] ? '▼' : '▶'} Response Prompt Used
                  </button>
                  {expandedSections['responsePrompt'] && (
                    <div className="mt-2 font-mono text-xs bg-white border border-blue-300 rounded p-2 max-h-32 overflow-y-auto">
                      {lastMetadata.systemResponsePrompt}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Error Display */}
          {lastError && (
            <div className="bg-red-50 rounded-lg border border-red-200 p-3">
              <div className="text-xs font-semibold text-red-900 uppercase mb-2">Error</div>
              <div className="text-xs text-red-800 font-mono break-words">{lastError}</div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Input */}
      <div className="border-t border-gray-200 p-6 bg-gray-50">
        <div className="mb-3">
          <label className="block text-xs font-semibold text-gray-700 mb-2">Your Message</label>
          <textarea
            value={newUserMessage}
            onChange={(e) => setNewUserMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.ctrlKey && !isProcessing) {
                handleSendMessage();
              }
            }}
            placeholder="Type your message... (Ctrl+Enter to send)"
            disabled={isProcessing}
            className="w-full px-3 py-2 border border-gray-300 rounded bg-white text-black placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-200"
            rows={3}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="text-xs text-gray-600">
            {isProcessing ? (
              <span className="text-blue-600 font-semibold">Processing...</span>
            ) : (
              <span>Ready</span>
            )}
          </div>
          <button
            onClick={handleSendMessage}
            disabled={isProcessing || !newUserMessage.trim()}
            className="px-4 py-2 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isProcessing ? 'Sending...' : 'Send to Chat'}
          </button>
        </div>
      </div>
    </div>
  );
}