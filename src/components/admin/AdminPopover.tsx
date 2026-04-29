'use client';

import { useEffect, useState } from 'react';
import { processMarkdown } from '@/lib/markdown-plugins';
import { fetchDocumentContentAction, fetchDbDocumentContentAction } from '@/app/admin/actions';
import { X, ChevronDown, ChevronRight, FileJson, FileText, Layout, Layers, Loader2 } from 'lucide-react';

interface AdminPopoverProps {
  data: unknown;
  onClose: () => void;
  documentType: 'outline' | 'db';
}

type Tab = 'json' | 'raw' | 'preview' | 'chunks';

export default function AdminPopover({ data, onClose, documentType }: AdminPopoverProps) {
  const [activeTab, setActiveTab] = useState<Tab>('json');
  const [markdownHtml, setMarkdownHtml] = useState<string>('');
  const [embeddedMarkdownHtml, setEmbeddedMarkdownHtml] = useState<string>('');
  const [content, setContent] = useState<string | undefined>();
  const [embeddedContent, setEmbeddedContent] = useState<string | null | undefined>();
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  const [expandedChunks, setExpandedChunks] = useState<Set<number>>(new Set());

  const hasContent = content !== undefined;
  const dataObj = data as Record<string, unknown>;
  const documentId = dataObj?.id as string | undefined;

  useEffect(() => {
    if (!hasContent && documentId && dataObj?.content === undefined) {
      setIsLoadingContent(true);
      const fetchFn = documentType === 'db' ? fetchDbDocumentContentAction : fetchDocumentContentAction;
      fetchFn(documentId)
        .then((result: unknown) => {
          if (result && typeof result === 'object' && 'success' in result && result.success) {
            const resultObj = result as Record<string, unknown>;
            const contentData = resultObj.data as Record<string, unknown>;
            setContent(contentData?.content as string);
            if (documentType === 'db') {
              setEmbeddedContent(contentData?.embeddedContent as string | null);
            }
          }
        })
        .catch((err: unknown) => console.error('Failed to fetch content:', err))
        .finally(() => setIsLoadingContent(false));
    } else if (dataObj?.content) {
      setContent(dataObj.content as string);
      if (documentType === 'db') {
        setEmbeddedContent(dataObj?.embeddedContent as string | null);
      }
    }
  }, [documentId, dataObj?.content, dataObj?.embeddedContent, hasContent, documentType]);

  useEffect(() => {
    if (activeTab === 'preview' && content) {
      processMarkdown(content).then(setMarkdownHtml);
    }
    if (activeTab === 'preview' && embeddedContent) {
      processMarkdown(embeddedContent).then(setEmbeddedMarkdownHtml);
    }
  }, [activeTab, content, embeddedContent]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  const toggleChunkExpansion = (idx: number) => {
    const newExpanded = new Set(expandedChunks);
    if (newExpanded.has(idx)) {
      newExpanded.delete(idx);
    } else {
      newExpanded.add(idx);
    }
    setExpandedChunks(newExpanded);
  };

  const jsonStr = JSON.stringify(data, null, 2);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]"
        onClick={onClose}
        style={{ animation: 'fadeIn 0.2s ease-out' }}
      />

      {/* Popover Panel */}
      <div
        className="fixed right-0 top-0 bottom-0 w-full sm:w-2/3 lg:w-1/2 bg-[#09090b] border-l border-white/10 flex flex-col shadow-2xl z-[70]"
        style={{ animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-zinc-950 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/10 flex items-center justify-center">
              <Layout className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Record Details</h3>
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest">{documentType === 'db' ? 'Vector Database' : 'Outline Wiki'}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-white transition-colors p-2 hover:bg-white/5 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        {(hasContent || isLoadingContent) && (
          <div className="flex px-6 border-b border-white/10 bg-zinc-950 flex-shrink-0 gap-4">
            {[
              { id: 'json', label: 'JSON', icon: FileJson },
              { id: 'raw', label: 'Raw', icon: FileText },
              { id: 'preview', label: 'Preview', icon: Layout },
              ...(documentType === 'db' ? [{ id: 'chunks', label: 'Chunks', icon: Layers }] : []),
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as Tab)}
                className={`flex items-center gap-2 py-4 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
                  activeTab === tab.id
                    ? 'text-indigo-400 border-indigo-500'
                    : 'text-zinc-500 border-transparent hover:text-zinc-300'
                }`}
                disabled={isLoadingContent && tab.id !== 'json'}
              >
                <tab.icon className="w-3 h-3" />
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-6 bg-[#0c0c0e]">
          {activeTab === 'json' && (
            <div className="relative group">
              <pre className="text-[11px] text-zinc-400 font-mono whitespace-pre-wrap break-words bg-white/[0.02] border border-white/5 p-4 rounded-xl">
                {jsonStr}
              </pre>
            </div>
          )}

          {activeTab === 'raw' && (
            <div className="space-y-6">
              {isLoadingContent ? (
                <div className="flex items-center gap-3 text-zinc-500 text-sm italic">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Fetching content...
                </div>
              ) : content ? (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] mb-3">Content (Markdown)</h4>
                    <pre className="text-[11px] text-zinc-300 font-mono whitespace-pre-wrap break-words bg-white/[0.02] border border-white/5 p-4 rounded-xl leading-relaxed">
                      {String(content)}
                    </pre>
                  </div>
                  {documentType === 'db' && embeddedContent && (
                    <div>
                      <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] mb-3">Post-Process Content</h4>
                      <pre className="text-[11px] text-indigo-300/80 font-mono whitespace-pre-wrap break-words bg-indigo-500/[0.02] border border-indigo-500/10 p-4 rounded-xl leading-relaxed">
                        {String(embeddedContent)}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-zinc-600 text-sm italic">No content available</div>
              )}
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="space-y-8">
              {isLoadingContent ? (
                <div className="flex items-center gap-3 text-zinc-500 text-sm italic">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing preview...
                </div>
              ) : markdownHtml ? (
                <div className="space-y-10">
                  <div 
                    className="prose max-w-none"
                    dangerouslySetInnerHTML={{ __html: markdownHtml }}
                  />
                  {documentType === 'db' && embeddedContent && (
                    <div className="border-t border-white/10 pt-8">
                      <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-6">Embedded Preview</h4>
                      <div 
                        className="prose max-w-none p-6 rounded-2xl bg-white/[0.02] border border-white/5"
                        dangerouslySetInnerHTML={{ __html: embeddedMarkdownHtml }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-zinc-600 text-sm italic">No content available</div>
              )}
            </div>
          )}

          {activeTab === 'chunks' && documentType === 'db' && (
            <div className="space-y-6">
              {(() => {
                const chunks = (dataObj?.chunks as unknown[]) || [];
                if (chunks.length === 0) {
                  return <div className="text-zinc-600 text-sm italic">No chunks available for this document.</div>;
                }
                return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Total Fragments: {chunks.length}</div>
                    </div>
                    <div className="space-y-3">
                      {chunks.map((chunk: unknown, idx: number) => {
                        const chunkObj = chunk as Record<string, unknown>;
                        const isExpanded = expandedChunks.has(idx);
                        const contentStr = String(chunkObj.content ?? '');
                        const firstLine = contentStr.split('\n')[0];
                        
                        return (
                          <div 
                            key={idx} 
                            className={`border transition-all duration-200 rounded-xl overflow-hidden ${
                              isExpanded ? 'border-indigo-500/30 bg-indigo-500/[0.02]' : 'border-white/5 bg-white/[0.01] hover:bg-white/[0.03]'
                            }`}
                          >
                            <div 
                              onClick={() => toggleChunkExpansion(idx)}
                              className="p-4 cursor-pointer flex items-center justify-between gap-4"
                            >
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-3 mb-1">
                                  <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded uppercase">
                                    Chunk {String(chunkObj.chunkIndex ?? idx)}
                                  </span>
                                  <span className="text-[10px] text-zinc-600 font-mono">
                                    {String(chunkObj.tokenCount ?? 0)} tokens
                                  </span>
                                </div>
                                {!isExpanded && (
                                  <div className="text-xs text-zinc-500 truncate font-mono">
                                    {firstLine || '(No content)'}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-4">
                                <div className={`w-2 h-2 rounded-full ${chunkObj.embedded ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]' : 'bg-amber-500'}`} title={chunkObj.embedded ? 'Vectorized' : 'Pending'} />
                                {isExpanded ? <ChevronDown className="w-4 h-4 text-zinc-600" /> : <ChevronRight className="w-4 h-4 text-zinc-600" />}
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="px-4 pb-4 animate-slide-up">
                                <div className="border-t border-white/5 pt-4 mt-1 space-y-4">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="p-3 rounded-lg bg-black/20 border border-white/5">
                                      <p className="text-[9px] text-zinc-600 uppercase font-bold mb-1">Index</p>
                                      <p className="text-xs text-zinc-300 font-mono">{String(chunkObj.chunkIndex ?? idx)}</p>
                                    </div>
                                    <div className="p-3 rounded-lg bg-black/20 border border-white/5">
                                      <p className="text-[9px] text-zinc-600 uppercase font-bold mb-1">Tokens</p>
                                      <p className="text-xs text-zinc-300 font-mono">{String(chunkObj.tokenCount ?? 0)}</p>
                                    </div>
                                  </div>
                                  <div className="bg-zinc-950 p-4 rounded-xl border border-white/5">
                                    <p className="text-[9px] text-zinc-600 uppercase font-bold mb-3">Chunk content</p>
                                    <div className="text-xs text-zinc-300 font-mono leading-relaxed whitespace-pre-wrap">
                                      {contentStr}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slide-up {
          animation: slideUp 0.2s ease-out;
        }
        @keyframes slideUp {
          from { transform: translateY(10px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </>
  );
}
