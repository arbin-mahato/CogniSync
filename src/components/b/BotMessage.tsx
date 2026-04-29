"use client";

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import type { ReactNode } from "react";
import {
  preprocessMarkdown,
  remarkTransformUrls,
  remarkNormalizeLists,
  remarkCleanupEscapes,
} from "@/lib/markdown-plugins";
import DocumentModal from "./DocumentModal";

interface BotMessageProps {
  content: string;
  docId?: string;
  docName?: string;
  scroll?: string; // Optional scroll anchor phrase
  isUser?: boolean;
}

// Custom renderer for links - removes links
const linkRenderer = ({ children }: { children?: ReactNode }): ReactNode => {
  return <></>;
};

export default function BotMessage({
  content,
  docId,
  docName,
  scroll,
  isUser = false,
}: BotMessageProps) {
  const [showModal, setShowModal] = useState(false);
  const hasDoc = docId && docName;
  
  // Check if document name contains "nomenclature" (case-insensitive)
  const isNomenclature = docName?.toLowerCase().includes('nomenclature') ?? false;
  const buttonText = isNomenclature ? 'View Features & Descriptions' : 'View Full Document';
  const buttonClasses = isNomenclature
    ? 'text-xs bg-white hover:bg-red-50 text-[#FF0000] border border-[#FF0000] px-3 py-1.5 rounded-md transition-colors inline-flex items-center gap-1.5 font-medium shadow-sm'
    : 'text-xs bg-[#FF0000] hover:bg-red-600 text-white px-3 py-1.5 rounded-md transition-colors inline-flex items-center gap-1.5 font-medium shadow-sm';

  const handleViewFullDoc = () => {
    if (docId) {
      setShowModal(true);
    }
  };

  return (
    <>
      <div
        className={`flex ${isUser ? "justify-end" : "justify-start"} w-full fade-in`}
      >
        <div
          className={`max-w-3xl px-4 py-3 rounded-lg break-words transition-all duration-200 ${
            isUser
              ? "bg-[#FF0000] text-white"
              : "bg-gray-50 text-gray-900 border border-gray-100"
          }`}
        >
          {isUser ? (
            <p className="text-sm whitespace-pre-wrap leading-relaxed font-medium">
              {content}
            </p>
          ) : (
            <div className="space-y-3">
              <div className="prose prose-sm max-w-none prose-headings:text-black prose-p:text-gray-700 prose-a:text-[#FF0000] prose-strong:text-black prose-code:text-[#FF0000] prose-code:bg-white">
                <ReactMarkdown
                  remarkPlugins={[
                    remarkGfm,
                    remarkCleanupEscapes,
                    remarkNormalizeLists,
                    remarkTransformUrls,
                  ]}
                  rehypePlugins={[rehypeRaw]}
                  components={{
                    a: linkRenderer,
                  }}
                >
                  {preprocessMarkdown(content)}
                </ReactMarkdown>
              </div>

              {hasDoc && (
                <div className="mt-4 pt-3 border-t border-gray-200">
                  <div className="flex items-start gap-2">
                    <svg
                      className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-gray-500 mb-2">
                        Source:{" "}
                        <span className="font-medium text-gray-700">
                          {docName}
                        </span>
                      </p>
                      <button
                        onClick={handleViewFullDoc}
                        className={buttonClasses}
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                        {buttonText}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Document Modal */}
      {showModal && docId && (
        <DocumentModal
          documentId={docId}
          scrollToPhrase={scroll}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
}
