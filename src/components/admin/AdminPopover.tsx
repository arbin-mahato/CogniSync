'use client';

import { useEffect, useState } from 'react';
import { processMarkdown } from '@/lib/markdown-plugins';
import { fetchDocumentContentAction, fetchDbDocumentContentAction } from '@/app/admin/actions';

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

  // Check if data has content field
  const hasContent = content !== undefined;
  const dataObj = data as Record<string, unknown>;
  const documentId = dataObj?.id as string | undefined;

  // Fetch content on mount if not already present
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

  // Process markdown when tab changes to preview
  useEffect(() => {
    if (activeTab === 'preview' && content) {
      processMarkdown(content).then(setMarkdownHtml);
    }
    if (activeTab === 'preview' && embeddedContent) {
      processMarkdown(embeddedContent).then(setEmbeddedMarkdownHtml);
    }
  }, [activeTab, content, embeddedContent]);

  // Close on escape key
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
        className="fixed inset-0 bg-black bg-opacity-50 animate-fade-in"
        onClick={onClose}
        style={{
          animation: 'fadeIn 0.3s ease-in-out',
        }}
      />

      {/* Popover Panel - slides in from right */}
      <div
        className="fixed right-0 top-0 bottom-0 w-3/4 bg-white border-l border-gray-300 flex flex-col shadow-2xl"
        style={{
          animation: 'slideIn 0.3s ease-in-out',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-300 flex-shrink-0">
          <h3 className="text-sm font-semibold text-gray-900">Details</h3>
          <button
            onClick={onClose}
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

        {/* Tabs */}
        {(hasContent || isLoadingContent) && (
          <div className="flex border-b border-gray-300 bg-gray-50 flex-shrink-0">
            <button
              onClick={() => setActiveTab('json')}
              className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
                activeTab === 'json'
                  ? 'text-blue-600 border-blue-600'
                  : 'text-gray-600 border-transparent hover:text-gray-900'
              }`}
            >
              JSON
            </button>
            <button
              onClick={() => setActiveTab('raw')}
              className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
                activeTab === 'raw'
                  ? 'text-blue-600 border-blue-600'
                  : 'text-gray-600 border-transparent hover:text-gray-900'
              }`}
              disabled={isLoadingContent}
            >
              Raw
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
                activeTab === 'preview'
                  ? 'text-blue-600 border-blue-600'
                  : 'text-gray-600 border-transparent hover:text-gray-900'
              }`}
              disabled={isLoadingContent}
            >
              Preview
            </button>
            {documentType === 'db' && (
              <button
                onClick={() => setActiveTab('chunks')}
                className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === 'chunks'
                    ? 'text-blue-600 border-blue-600'
                    : 'text-gray-600 border-transparent hover:text-gray-900'
                }`}
              >
                Chunks
              </button>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {activeTab === 'json' && (
            <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap break-words">
              {jsonStr}
            </pre>
          )}

          {activeTab === 'raw' && (
            <>
              {isLoadingContent ? (
                <div className="text-gray-600 text-sm">Loading content...</div>
              ) : content ? (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-gray-900 mb-2">Content:</h4>
                    <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap break-words bg-gray-50 p-3 rounded">
                      {String(content)}
                    </pre>
                  </div>
                  {documentType === 'db' && (
                    <div>
                      <h4 className="text-xs font-semibold text-gray-900 mb-2">Embedded Content:</h4>
                      {embeddedContent ? (
                        <pre className="text-xs text-gray-700 font-mono whitespace-pre-wrap break-words bg-gray-50 p-3 rounded">
                          {String(embeddedContent)}
                        </pre>
                      ) : (
                        <p className="text-xs text-gray-500 italic">No embedded content</p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-gray-500 text-sm">No content available</div>
              )}
            </>
          )}

          {activeTab === 'preview' && (
            <>
              {isLoadingContent ? (
                <div className="text-gray-600 text-sm">Loading content...</div>
              ) : markdownHtml ? (
                <div className="space-y-6">
                  <div 
                    className="prose max-w-none text-sm"
                    dangerouslySetInnerHTML={{ __html: markdownHtml }}
                  />
                  {documentType === 'db' && embeddedContent && (
                    <div className="border-t border-gray-200 pt-4">
                      <h4 className="text-xs font-semibold text-gray-900 mb-2">Embedded Content</h4>
                      <div 
                        className="prose max-w-none text-sm"
                        dangerouslySetInnerHTML={{ __html: embeddedMarkdownHtml }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-gray-500 text-sm">No content available</div>
              )}
            </>
          )}

          {activeTab === 'chunks' && documentType === 'db' && (
            <div className="space-y-4">
              {(() => {
                const chunks = (dataObj?.chunks as unknown[]) || [];
                if (chunks.length === 0) {
                  return <div className="text-gray-500 text-sm">No chunks available</div>;
                }
                return (
                  <div className="space-y-3">
                    <div className="text-sm font-semibold text-gray-900">Total Chunks: {chunks.length}</div>
                    <div className="space-y-2">
                      {chunks.map((chunk: unknown, idx: number) => {
                        const chunkObj = chunk as Record<string, unknown>;
                        const isExpanded = expandedChunks.has(idx);
                        const contentStr = String(chunkObj.content ?? '');
                        const firstLine = contentStr.split('\n')[0];
                        
                        return (
                          <div 
                            key={idx} 
                            className="border border-gray-200 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                          >
                            {/* Clickable Header */}
                            <div 
                              onClick={() => toggleChunkExpansion(idx)}
                              className="p-3 cursor-pointer flex items-start justify-between gap-2"
                            >
                              <div className="flex-1">
                                <div className="font-medium text-xs text-gray-900">
                                  Chunk {String(chunkObj.chunkIndex ?? idx)}
                                </div>
                                {!isExpanded && (
                                  <div className="text-xs text-gray-600 mt-1 truncate">
                                    {firstLine || '(empty)'}
                                  </div>
                                )}
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <span className={`text-xs px-2 py-1 rounded ${
                                  chunkObj.embedded ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                                }`}>
                                  {chunkObj.embedded ? '✓' : '○'}
                                </span>
                                <span className="text-xs text-gray-500 w-5 text-center">
                                  {isExpanded ? '▼' : '▶'}
                                </span>
                              </div>
                            </div>

                            {/* Expanded Content */}
                            {isExpanded && (
                              <div className="border-t border-gray-200 p-3 space-y-3">
                                <div className="text-xs text-gray-600 space-y-1">
                                  {chunkObj.tokenCount ? (
                                    <div>Tokens: {String(chunkObj.tokenCount as number | string)}</div>
                                  ) : null}
                                  {chunkObj.charLength ? (
                                    <div>Chars: {String(chunkObj.charLength as number | string)}</div>
                                  ) : null}
                                  {chunkObj.embeddedAt ? (
                                    <div>Embedded: {new Date(String(chunkObj.embeddedAt as string)).toLocaleString()}</div>
                                  ) : null}
                                  {chunkObj.createdAt ? (
                                    <div>Created: {new Date(String(chunkObj.createdAt as string)).toLocaleString()}</div>
                                  ) : null}
                                </div>
                                <div className="border-t border-gray-200 pt-2">
                                  <div className="text-xs text-gray-700 bg-white p-2 rounded font-mono whitespace-pre-wrap break-words">
                                    {contentStr}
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
      `}</style>
    </>
  );
}
