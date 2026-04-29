'use client';

import React, { useState, useCallback } from 'react';

interface ReactCodeSnippetProps {
  token?: string;
}

export default function ReactCodeSnippet({ token }: ReactCodeSnippetProps) {
  const [copied, setCopied] = useState(false);

  const codeSnippet = `import { useEffect, useState } from 'react';

export default function ChatbotPage() {
  const [botUrl, setBotUrl] = useState('${token || '/b/YOUR_BOT_URL'}');
  
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type !== 'cognisync-bot-resize') return;
      
      const { action } = event.data;
      console.log('Chatbot action:', action);
      
      // Handle resize actions: maximize, minimize, close, etc.
      switch(action) {
        case 'maximize':
          // Handle maximize
          break;
        case 'minimize':
          // Handle minimize
          break;
        case 'close':
          // Handle close
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  return (
    <div className="w-full h-screen">
      <iframe
        src={botUrl}
        title="CogniSync Chatbot"
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          borderRadius: '8px',
        }}
      />
    </div>
  );
}`;

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(codeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [codeSnippet]);

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
      <h3 className="text-lg font-semibold text-gray-900">React Integration Code</h3>

      <div className="space-y-2">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-700">Copy this code to your React app:</label>
          <button
            onClick={handleCopy}
            className="text-sm bg-blue-600 hover:bg-blue-700 text-white py-1 px-3 rounded transition-colors"
          >
            {copied ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        
        <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-auto max-h-96 text-xs leading-relaxed font-mono">
          <code>{codeSnippet}</code>
        </pre>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 space-y-2">
        <h4 className="text-sm font-semibold text-blue-900">Setup Steps:</h4>
        <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
          <li>Replace <code className="bg-blue-100 px-1 rounded font-mono">YOUR_BOT_URL</code> with your actual bot URL (e.g., <code className="bg-blue-100 px-1 rounded font-mono">/b/your-token</code>)</li>
          <li>The bot URL can be relative or absolute</li>
          <li>The chatbot handles its own state management</li>
          <li>Listen to <code className="bg-blue-100 px-1 rounded font-mono">cognisync-bot-resize</code> messages for UI coordination</li>
        </ol>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
        <p className="text-sm text-amber-900">
          <strong>Note:</strong> Make sure to update the iframe <code className="bg-amber-100 px-1 rounded font-mono">src</code> attribute with your actual CogniSync domain if self-hosting.
        </p>
      </div>
    </div>
  );
}
