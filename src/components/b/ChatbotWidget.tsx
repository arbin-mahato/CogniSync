"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import TitleBar from './TitleBar';
import ChatWindow from './ChatWindow';
import BotChatWindow from './BotChatWindow';
import MessageInput from './MessageInput';
import { getSessionCookie, setSessionCookie, generateSessionId } from '@/lib/cookies';
import { executeChatAction } from '@/app/admin/actions';
import { getChatHistoryLimitAction } from '@/app/b/actions';
import { logChatFeedbackAction } from '@/components/b/actions';
import { ChatMessage, ChatOutput } from '@/lib/actions/types';
import { sendIframeMessage, isInIframe } from '@/lib/iframeMessaging';

interface ChatbotWidgetProps {
  initialSessionId?: string;
  mode?: 'simple' | 'detailed';
  isTokenValid?: boolean;
  tokenError?: string;
  userEmail?: string;
  userName?: string;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  answer?: string;
  doc?: {
    id: string;
    name: string;
    content?: string;
  } | null;
}

export default function ChatbotWidget({ initialSessionId, mode = 'simple', isTokenValid = true, tokenError, userEmail, userName }: ChatbotWidgetProps) {
  const [simpleMessages, setSimpleMessages] = useState<Message[]>([]);
  const [detailedMessages, setDetailedMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [iframeButtonIsFloating, setIframeButtonIsFloating] = useState(true); // Button state - tracks if minimized or maximized
  const [historyLimit, setHistoryLimit] = useState<number>(20); // Default to 20, will be overridden from config
  const abortControllerRef = useRef<AbortController | null>(null);

  const isDetailedMode = mode === 'detailed';
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const messages = isDetailedMode ? detailedMessages : simpleMessages;
  const inIframe = useMemo(() => isInIframe(), []);

  // Initialize session and fetch history limit
  useEffect(() => {
    let sid = initialSessionId || getSessionCookie();
    if (!sid) {
      sid = generateSessionId();
      setSessionCookie(sid);
    }
    setSessionId(sid);

    // Fetch the history limit from server config
    const fetchHistoryLimit = async () => {
      try {
        const limit = await getChatHistoryLimitAction();
        setHistoryLimit(limit);
      } catch (error) {
        console.error('Failed to fetch history limit:', error);
        // Keep default of 20
      }
    };
    
    fetchHistoryLimit();

    // Cleanup function to abort any pending requests
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [initialSessionId]);

  /**
   * Cull messages to keep only the last N messages total
   */
  const cullMessages = (messages: ChatMessage[], maxMessages: number): ChatMessage[] => {
    if (messages.length <= maxMessages) {
      return messages;
    }
    return messages.slice(-maxMessages);
  };

  /**
   * Strip content from systemresponse messages to reduce payload size
   * Keep only docId and docName, remove the content field
   */
  const stripSystemResponseContent = (messages: ChatMessage[]): ChatMessage[] => {
    return messages.map(msg => {
      if (msg.type === 'systemresponse' && Array.isArray(msg.content)) {
        return {
          ...msg,
          content: msg.content.map(item => ({
            docId: item.docId,
            docName: item.docName,
          })) as typeof msg.content,
        };
      }
      return msg;
    });
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || isLoading || !sessionId) return;

    setIsLoading(true);

    try {
      if (isDetailedMode) {
        // Detailed mode: use server action with all message types
        const userMessage: ChatMessage = {
          id: `user-${Date.now()}`,
          type: 'user',
          content: text,
          timestamp: new Date().toISOString(),
        };

        const updatedHistory = [...detailedMessages, userMessage];
        setDetailedMessages(updatedHistory);

        // Strip content from systemresponse messages to reduce payload size
        const historyForServer = stripSystemResponseContent(updatedHistory);
        const response = await executeChatAction(historyForServer, sessionId);

        if (!response.success) {
          throw new Error(response.error || 'Chat failed');
        }

        const chatOutput = response.data as ChatOutput;
        const allMessages = [...updatedHistory, ...chatOutput.newMessages];
        
        // Cull messages to keep only the last N user messages
        const culledMessages = cullMessages(allMessages, historyLimit);
        setDetailedMessages(culledMessages);
      } else {
        // Simple mode: not implemented for now
        // TODO: Implement simple mode with server action or API
        throw new Error('Simple mode not yet implemented without JWT');
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        // Request was cancelled
      } else {
        console.error('Chat error:', error);
        if (isDetailedMode) {
          const errorMessage: ChatMessage = {
            id: `error-${Date.now()}`,
            type: 'assistant',
            content: error instanceof Error ? error.message : 'Sorry, something went wrong. Please try again.',
            timestamp: new Date().toISOString(),
          };
          setDetailedMessages((prev) => [...prev, errorMessage]);
        } else {
          const errorMessage: Message = {
            role: 'assistant',
            content: error instanceof Error ? error.message : 'Sorry, something went wrong. Please try again.',
          };
          setSimpleMessages((prev) => [...prev, errorMessage]);
        }
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const handleFeedback = async (feedback: 'thumbs_up' | 'thumbs_down') => {
    if (!sessionId) return;

    try {
      // Log the feedback on the server
      const result = await logChatFeedbackAction(sessionId, feedback, userEmail);
      
      if (result.success) {
        // Clear the conversation after feedback
        if (isDetailedMode) {
          setDetailedMessages([]);
        } else {
          setSimpleMessages([]);
        }
      } else {
        console.error('Failed to log feedback:', result.error);
      }
    } catch (error) {
      console.error('Error submitting feedback:', error);
    }
  };
  const handleMinimize = () => {
    if (inIframe) {
      sendIframeMessage('close');
    }
  };

  const handleToggleFloat = () => {
    // Toggle the button state and send the appropriate message
    // Parent (or no one if not in iframe) handles resizing
    const newFloatingState = !iframeButtonIsFloating;
    setIframeButtonIsFloating(newFloatingState);
    sendIframeMessage(newFloatingState ? 'minimize' : 'maximize');
  };

  return (
    <>
      {/* Always render at full size - let parent handle resizing via messages */}
      <div className="w-full h-screen bg-white flex flex-col">
        <TitleBar 
          onMinimize={handleMinimize} 
          isFloating={iframeButtonIsFloating}
          onToggleFloat={handleToggleFloat}
          showControls={true}
          userEmail={userEmail}
          userName={userName}
        />
        {!isTokenValid ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="max-w-md text-center">
              <div className="mb-4 text-4xl">🔐</div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Authentication Error</h2>
              <p className="text-lg text-red-600 font-semibold mb-4">{tokenError || 'Invalid token'}</p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <p className="text-sm text-gray-600">
                  The chatbot requires a valid authentication token to access. Please contact your administrator for a valid integration URL.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-hidden">
              {isDetailedMode ? (
                <BotChatWindow 
                  messages={detailedMessages} 
                  isProcessing={isLoading}
                  userName={userName}
                  userEmail={userEmail}
                  onFeedback={handleFeedback}
                />
              ) : (
                <ChatWindow messages={simpleMessages} />
              )}
            </div>
            <div className="flex-shrink-0">
              <MessageInput onSend={handleSend} onStop={handleStop} isLoading={isLoading} />
            </div>
          </>
        )}
      </div>
    </>
  );
}
