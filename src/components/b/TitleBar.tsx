"use client";

import React from "react";

interface TitleBarProps {
  onMinimize: () => void;
  isFloating: boolean;
  onToggleFloat: () => void;
  showControls?: boolean;
  userEmail?: string;
  userName?: string;
}

export default function TitleBar({ onMinimize, isFloating, onToggleFloat, showControls = true, userEmail, userName }: TitleBarProps) {
  return (
    <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {/* CogniSync Logo */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 border-2 border-red-500 bg-white rounded-lg flex items-center justify-center">
              <span className="text-red-600 font-bold text-sm">C</span>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-black">
                CogniSync
              </h1>
              <p className="text-xs text-gray-500">
                {userEmail ? `${userName || 'User'} (${userEmail})` : 'AI Assistant'}
              </p>
            </div>
          </div>
        </div>
        {showControls && (
          <div className="flex items-center gap-2">
            {/* Toggle Floating Mode Button */}
            <button
              onClick={onToggleFloat}
              className="p-2 hover:bg-gray-50 rounded-md transition-all duration-200 group active:scale-95"
              aria-label={isFloating ? "Expand to full screen" : "Float bottom right"}
              title={isFloating ? "Expand to full screen" : "Float bottom right"}
            >
              {isFloating ? (
                <svg
                  className="w-5 h-5 text-gray-600 group-hover:text-red-600 transition-colors duration-200"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                  />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5 text-gray-600 group-hover:text-red-600 transition-colors duration-200"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M20 12H4"
                  />
                </svg>
              )}
            </button>

            {/* Minimize/Close Button */}
            <button
              onClick={onMinimize}
              className="p-2 hover:bg-gray-50 rounded-md transition-all duration-200 group active:scale-95"
              aria-label="Minimize chat"
              title="Minimize"
            >
              <svg
                className="w-5 h-5 text-gray-600 group-hover:text-red-600 transition-colors duration-200"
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
        )}
      </div>
    </div>
  );
}
