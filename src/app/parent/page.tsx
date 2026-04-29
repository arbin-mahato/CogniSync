'use client';

import React, { useState, useMemo } from 'react';
import ReactCodeSnippet from '@/components/integrator/ReactCodeSnippet';
import TestControls from '@/components/integrator/TestControls';
import StateMonitor from '@/components/integrator/StateMonitor';

export default function ParentPage() {
  const [iframeState, setIframeState] = useState<'hidden' | 'minimized' | 'maximized'>('minimized');
  const [previousIframeState, setPreviousIframeState] = useState<'hidden' | 'minimized' | 'maximized' | null>(null);
  const [iframeUrl, setIframeUrl] = useState('/b/');
  const [botUrlInput, setBotUrlInput] = useState<string>('');

  React.useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type !== 'cognisync-bot-resize') return;

      const { action } = event.data;
      console.log(`👁️ Parent received from iframe: ${action}`);

      if (action === 'maximize') {
        setIframeState('maximized');
      } else if (action === 'minimize') {
        setIframeState('minimized');
      } else if (action === 'close') {
        setIframeState('hidden');
      } else if (action === 'maximizeForDoc') {
        if (iframeState !== 'maximized') {
          setPreviousIframeState(iframeState);
          setIframeState('maximized');
          console.log(`📄 Maximizing iframe for document (saved state: ${iframeState})`);
        }
      } else if (action === 'minimizeForDoc') {
        if (previousIframeState) {
          setIframeState(previousIframeState);
          console.log(`📄 Restoring iframe to previous state: ${previousIframeState}`);
          setPreviousIframeState(null);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [iframeState, previousIframeState]);

  const iframeStyles = useMemo(() => {
    switch (iframeState) {
      case 'maximized':
        return {
          position: 'fixed' as const,
          inset: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          borderRadius: 0,
          zIndex: 50,
        };
      case 'minimized':
        return {
          position: 'fixed' as const,
          bottom: '1rem',
          right: '1rem',
          width: '24rem',
          height: '32rem',
          border: '1px solid #e5e7eb',
          borderRadius: '0.5rem',
          zIndex: 50,
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        };
      case 'hidden':
      default:
        return {
          display: 'none',
        };
    }
  }, [iframeState]);

  const handleScenarioChange = (url: string) => {
    setIframeUrl(url);
  };

  return (
    <div className="w-full min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-8 px-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">CogniSync Integration Dashboard</h1>
          <p className="text-gray-600">For React Developers</p>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel: Controls */}
          <div className="lg:col-span-1 space-y-6">
            {/* Bot URL Input */}
            <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Bot URL Configuration</h3>
                <label htmlFor="bot-url-input" className="block text-sm font-medium text-gray-700 mb-2">
                  Enter your bot URL
                </label>
                <input
                  id="bot-url-input"
                  type="text"
                  value={botUrlInput}
                  onChange={(e) => setBotUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setIframeUrl(botUrlInput);
                    }
                  }}
                  placeholder="e.g., /b/your-token-here or http://localhost:3001/b/your-token"
                  className="w-full p-3 border border-gray-300 rounded-lg font-mono text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <button
                onClick={() => setIframeUrl(botUrlInput)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
              >
                Load Bot
              </button>

              {botUrlInput && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
                  <p className="text-blue-900">
                    <span className="font-medium">Current URL:</span> {botUrlInput}
                  </p>
                </div>
              )}
            </div>

            <ReactCodeSnippet token={botUrlInput} />
            <TestControls token={botUrlInput} onScenarioChange={handleScenarioChange} />
            <StateMonitor />
          </div>

          {/* Right Panel: Live Demo */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg border border-gray-200 shadow-lg overflow-hidden">
              <div className="bg-gray-100 px-4 py-3 border-b border-gray-200">
                <h3 className="font-semibold text-gray-900">Live Preview</h3>
                <p className="text-xs text-gray-600 mt-0.5">Test your configuration in real-time</p>
              </div>
              <div className="relative bg-white" style={{ height: '600px', overflow: 'hidden' }}>
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100">
                  <div className="text-center space-y-2">
                    <p className="text-gray-500">Chat widget will appear below</p>
                    <p className="text-sm text-gray-400">Use controls on the left to configure</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chat Bubble - shown when iframe is hidden */}
      {iframeState === 'hidden' && (
        <button
          onClick={() => setIframeState('minimized')}
          className="fixed bottom-6 right-6 w-14 h-14 bg-white border-2 border-red-500 hover:bg-red-50
                     text-gray-900 rounded-full shadow-lg flex items-center justify-center z-40
                     transition-colors focus:outline-none focus:ring-2 focus:ring-red-500/50"
          aria-label="Open CogniSync chat"
        >
          <svg
            className="w-6 h-6 text-gray-900"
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
        </button>
      )}

      {/* Single iframe - always rendered, CSS-based state management */}
      <iframe
        key={iframeUrl}
        src={iframeUrl}
        title="CogniSync Chat Bot"
        style={iframeStyles}
      />
    </div>
  );
}
