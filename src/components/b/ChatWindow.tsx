"use client";

import React, { useEffect, useRef } from "react";
import Message from "./Message";

interface MessageType {
  role: 'user' | 'assistant';
  content: string;
  answer?: string;
  doc?: {
    id: string;
    name: string;
    content?: string;
  } | null;
}

interface ChatWindowProps {
  messages: MessageType[];
}

export default function ChatWindow({ messages }: ChatWindowProps) {
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  return (
    <div className="h-full overflow-y-auto px-6 py-8 space-y-6 bg-white">
      {messages.length === 0 ? (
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
              Welcome to <span className="text-[#FF0000]">CogniSync</span>
            </h3>
            <p className="text-gray-600">Ask me anything about your campus documents</p>
          </div>
        </div>
      ) : (
        <>
          {messages.map((msg, idx) => (
            <Message key={idx} message={msg} />
          ))}
          <div ref={messagesEndRef} />
        </>
      )}
    </div>
  );
}
