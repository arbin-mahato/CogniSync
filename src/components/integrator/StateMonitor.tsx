'use client';

import React, { useState, useEffect, useRef } from 'react';

interface MessageLog {
  id: string;
  timestamp: string;
  action: string;
  type: 'sent' | 'received';
}

export default function StateMonitor() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<MessageLog[]>([]);
  const [iframeState, setIframeState] = useState<'hidden' | 'minimized' | 'maximized'>('minimized');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type !== 'cognisync-bot-resize') return;

      const action = event.data.action;
      const newLog: MessageLog = {
        id: `msg-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(),
        action,
        type: 'received',
      };

      setMessages((prev) => [...prev.slice(-19), newLog]); // Keep last 20 messages

      // Update state display
      if (action === 'maximize') {
        setIframeState('maximized');
      } else if (action === 'minimize') {
        setIframeState('minimized');
      } else if (action === 'close') {
        setIframeState('hidden');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    if (messagesEndRef.current && isExpanded) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isExpanded]);

  const getStateColor = (state: string) => {
    switch (state) {
      case 'maximized':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'minimized':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'hidden':
        return 'bg-gray-100 text-gray-800 border-gray-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'maximize':
      case 'maximizeForDoc':
        return 'bg-blue-100 text-blue-700';
      case 'minimize':
      case 'minimizeForDoc':
        return 'bg-green-100 text-green-700';
      case 'close':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between hover:bg-gray-50 p-2 rounded transition-colors"
      >
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold text-gray-900">State Monitor</h3>
          <span className={`text-sm font-medium px-3 py-1 rounded-full border ${getStateColor(iframeState)}`}>
            {iframeState}
          </span>
        </div>
        <svg
          className={`w-5 h-5 text-gray-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
        </svg>
      </button>

      {isExpanded && (
        <div className="mt-4 space-y-3 border-t border-gray-200 pt-4">
          <p className="text-sm text-gray-600">
            postMessage events from the chatbot iframe:
          </p>

          {messages.length === 0 ? (
            <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-lg">
              <p className="text-sm">No messages received yet</p>
              <p className="text-xs mt-1">Interact with the chat widget to see events</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {messages.map((msg) => (
                <div key={msg.id} className="flex items-start gap-3 text-sm bg-gray-50 p-2 rounded">
                  <div className="flex-shrink-0 pt-0.5">
                    <span className="text-xs font-mono text-gray-400">{msg.timestamp}</span>
                  </div>
                  <div className="flex-grow">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${getActionBadgeColor(msg.action)}`}>
                      {msg.action}
                    </span>
                  </div>
                  <div className="flex-shrink-0">
                    <span className="text-xs text-gray-500">received</span>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800 space-y-1">
            <p className="font-semibold">Available Actions:</p>
            <ul className="list-disc list-inside space-y-0.5">
              <li><code className="bg-blue-100 px-1 rounded">maximize</code> - User expanded the widget</li>
              <li><code className="bg-blue-100 px-1 rounded">minimize</code> - User minimized the widget</li>
              <li><code className="bg-blue-100 px-1 rounded">close</code> - User closed the widget</li>
              <li><code className="bg-blue-100 px-1 rounded">maximizeForDoc</code> - Document viewer opened</li>
              <li><code className="bg-blue-100 px-1 rounded">minimizeForDoc</code> - Document viewer closed</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
