'use server';

import ChatbotWidget from "@/components/b/ChatbotWidget";
import ErrorBoundary from "@/components/b/ErrorBoundary";
import { validateBotToken } from "@/lib/jwt";

export default async function BotPage() {
  // No token provided at /b/
  const validation = validateBotToken('');

  return (
    <ErrorBoundary>
      <div className="h-screen w-screen overflow-hidden bg-white">
        <ChatbotWidget 
          mode="detailed" 
          isTokenValid={validation.valid}
          tokenError={validation.error}
        />
      </div>
    </ErrorBoundary>
  );
}
