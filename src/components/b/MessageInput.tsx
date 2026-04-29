"use client";

import React, { useState, KeyboardEvent } from "react";

interface MessageInputProps {
  onSend: (text: string) => void;
  isLoading?: boolean;
  onStop?: () => void;
}

export default function MessageInput({ onSend, isLoading = false, onStop }: MessageInputProps) {
  const [text, setText] = useState("");

  const handleSubmit = () => {
    if (text.trim() && !isLoading) {
      onSend(text.trim());
      setText("");
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleStopClick = () => {
    if (onStop) {
      onStop();
    }
  };

  return (
    <div className="sticky bottom-0 bg-white px-6 py-4 border-t border-gray-100">
      <div className="flex items-end gap-3 max-w-4xl mx-auto">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask me anything..."
          disabled={isLoading}
          className="flex-1 bg-gray-50 text-gray-900 placeholder-gray-500 rounded-lg px-4 py-3 resize-none focus:outline-none focus:ring-1 focus:ring-[#FF0000] focus:bg-white disabled:opacity-50 disabled:cursor-not-allowed border-0 transition-all duration-200"
          rows={1}
          style={{
            maxHeight: "120px",
            minHeight: "44px",
          }}
        />
        
        {isLoading ? (
          <button
            onClick={handleStopClick}
            className="bg-[#FF0000] hover:bg-red-600 text-white p-3 rounded-lg transition-colors flex items-center justify-center"
            aria-label="Stop generation"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <rect x="6" y="6" width="12" height="12" strokeWidth={2.5} />
            </svg>
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={!text.trim()}
            className="bg-[#FF0000] hover:bg-red-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white p-3 rounded-lg transition-colors flex items-center justify-center"
            aria-label="Send message"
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
                strokeWidth={2.5}
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          </button>
        )}
      </div>
      <p className="text-xs text-gray-400 mt-2 text-center">
        Press <kbd className="px-1 py-0.5 bg-gray-100 rounded text-gray-600 text-xs">Enter</kbd> to send, <kbd className="px-1 py-0.5 bg-gray-100 rounded text-gray-600 text-xs">Shift+Enter</kbd> for new line
      </p>
    </div>
  );
}
