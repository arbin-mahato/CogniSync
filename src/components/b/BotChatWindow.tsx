"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { ChatMessage, ChatSystemResponseContent } from "@/lib/actions/types";
import BotMessage from "./BotMessage";
import ThinkingAnimation from "./ThinkingAnimation";
import RetrievedDocuments from "./RetrievedDocuments";
import { parseAssistantResponse } from "@/lib/responseParser";
import DocumentModal from "./DocumentModal";

// Configuration constants
const FEEDBACK_BUBBLE_THRESHOLD = 2;
const LONG_CONTEXT_TIP_THRESHOLD = 20;

interface BotChatWindowProps {
  messages: ChatMessage[];
  isProcessing?: boolean;
  onViewDocument?: (docId: string, docName: string) => void;
  onFeedback?: (feedback: 'thumbs_up' | 'thumbs_down') => void;
  userName?: string;
  userEmail?: string;
}

interface MessageCycle {
  user?: ChatMessage;
  systemquery?: ChatMessage;
  systemresponse?: ChatMessage;
  responseDocuments?: ChatSystemResponseContent[];
  assistant?: ChatMessage;
  assistantResponses?: Array<{ content: string; docId?: string; scroll?: string }>;
}

export default function BotChatWindow({
  messages,
  isProcessing = false,
  onViewDocument,
  onFeedback,
  userName,
  userEmail,
}: BotChatWindowProps) {
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [visibleResponseIndices, setVisibleResponseIndices] = useState<
    Record<string, number>
  >({});
  const [selectedDoc, setSelectedDoc] = useState<{
    docId: string;
    docName: string;
  } | null>(null);

  // Memoize the onClose handler to prevent unnecessary re-renders of DocumentModal
  const handleCloseModal = useCallback(() => {
    setSelectedDoc(null);
  }, []);

  // Memoize the document view handler
  const handleViewDocument = useCallback((docId: string, docName: string) => {
    setSelectedDoc({ docId, docName });
    onViewDocument?.(docId, docName);
  }, [onViewDocument]);

  // Memoize message cycles to prevent infinite loops
  const messageCycles = useMemo(() => {
    const cycles: MessageCycle[] = [];
    let currentCycle: MessageCycle = {};

    for (const msg of messages) {
      if (msg.type === "user") {
        if (Object.keys(currentCycle).length > 0) {
          cycles.push(currentCycle);
          currentCycle = {};
        }
        currentCycle.user = msg;
      } else if (msg.type === "systemquery") {
        currentCycle.systemquery = msg;
      } else if (msg.type === "systemresponse") {
        currentCycle.systemresponse = msg;
        // Extract documents from systemresponse content
        if (Array.isArray(msg.content)) {
          currentCycle.responseDocuments = msg.content as ChatSystemResponseContent[];
        }
      } else if (msg.type === "assistant") {
        currentCycle.assistant = msg;
        // Parse assistant response into individual responses
        if (typeof msg.content === "string") {
          const parsed = parseAssistantResponse(msg.content);
          currentCycle.assistantResponses = parsed.responses;
        }
      }
    }

    if (Object.keys(currentCycle).length > 0) {
      cycles.push(currentCycle);
    }

    return cycles;
  }, [messages]);

  // Handle staggered rendering of assistant responses
  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];

    messageCycles.forEach((cycle, cycleIdx) => {
      if (cycle.assistantResponses && cycle.assistantResponses.length > 0) {
        const cycleKey = `cycle-${cycleIdx}`;

        // Initialize with 0 visible responses
        if (!(cycleKey in visibleResponseIndices)) {
          setVisibleResponseIndices((prev) => ({ ...prev, [cycleKey]: 0 }));
        }

        // Stagger rendering each response by 500ms
        cycle.assistantResponses.forEach((_, responseIdx) => {
          const timer = setTimeout(() => {
            setVisibleResponseIndices((prev) => {
              const current = prev[cycleKey] || 0;
              return {
                ...prev,
                [cycleKey]: Math.min(current + 1, cycle.assistantResponses!.length),
              };
            });
          }, responseIdx * 500);

          timers.push(timer);
        });
      }
    });

    // Scroll to bottom when responses are rendered
    const scrollTimer = setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
    timers.push(scrollTimer);

    return () => timers.forEach((timer) => clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageCycles]); // visibleResponseIndices is not needed in deps as we use updater function

  // Scroll to bottom when processing changes
  useEffect(() => {
    if (isProcessing) {
      const timer = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isProcessing]);

  return (
    <div className="h-full overflow-y-auto px-6 py-8 space-y-6 bg-white">
      {messages.length === 0 && !isProcessing ? (
        <div className="flex items-center justify-center min-h-full">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 mx-auto mb-6 bg-[#FF0000] rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-black mb-2">
              {userName ? `Welcome, ${userName}` : 'Welcome to CogniSync'}
            </h3>
            <p className="text-gray-600">How can I help you with using CogniSync?</p>
          </div>
        </div>
      ) : (
        <>
          {messageCycles.map((cycle, cycleIdx) => {
            const cycleKey = `cycle-${cycleIdx}`;
            const visibleCount = visibleResponseIndices[cycleKey] || 0;

            return (
              <div key={cycleIdx} className="space-y-4">
                {/* User Message */}
                {cycle.user && (
                  <BotMessage
                    content={typeof cycle.user.content === 'string' ? cycle.user.content : ''}
                    isUser={true}
                  />
                )}

                {/* Thinking Indicator */}
                {isProcessing && cycleIdx === messageCycles.length - 1 && (
                  <div className="flex justify-start">
                    <div className="bg-gray-50 rounded-lg px-4 py-3 border border-gray-100">
                      <ThinkingAnimation />
                    </div>
                  </div>
                )}

                {/* Retrieved Documents */}
                {cycle.responseDocuments && cycle.responseDocuments.length > 0 && (
                  <div className="flex justify-start">
                    <div className="w-full">
                      <RetrievedDocuments
                        documents={cycle.responseDocuments}
                        onViewDocument={handleViewDocument}
                      />
                    </div>
                  </div>
                )}

                {/* Assistant Responses - Staggered */}
                {cycle.assistantResponses && (
                  <>
                    {cycle.assistantResponses.slice(0, visibleCount).map((response, idx) => (
                      <BotMessage
                        key={`${cycleIdx}-response-${idx}`}
                        content={response.content}
                        docId={response.docId}
                        scroll={response.scroll}
                        docName={cycle.responseDocuments?.find(
                          (doc) => doc.docId === response.docId
                        )?.docName}
                        isUser={false}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}

          {/* Feedback Bubble - shown at the end if there are messages and not processing */}
          {messages.length > FEEDBACK_BUBBLE_THRESHOLD && !isProcessing && onFeedback && (
            <div className="flex justify-start w-full fade-in mt-4">
              <div className="px-3 py-2 rounded-lg bg-gray-100 text-gray-600 border border-gray-200 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span>{messages.length > LONG_CONTEXT_TIP_THRESHOLD ? 'Tip: Clearing long contexts helps the bot be faster. Archive with feedback:' : 'Archive this chat by giving feedback:'}</span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => onFeedback('thumbs_up')}
                      className="flex items-center justify-center w-6 h-6 rounded hover:bg-gray-200 transition-colors"
                      title="Thumbs up"
                      aria-label="Thumbs up"
                    >
                      <span className="text-sm">👍</span>
                    </button>
                    <button
                      onClick={() => onFeedback('thumbs_down')}
                      className="flex items-center justify-center w-6 h-6 rounded hover:bg-gray-200 transition-colors"
                      title="Thumbs down"
                      aria-label="Thumbs down"
                    >
                      <span className="text-sm">👎</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </>
      )}

      {/* Document Modal for retrieved documents */}
      {selectedDoc && (
        <DocumentModal
          documentId={selectedDoc.docId}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}
