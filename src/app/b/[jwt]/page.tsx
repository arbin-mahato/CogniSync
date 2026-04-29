'use server';

import ChatbotWidget from "@/components/b/ChatbotWidget";
import ErrorBoundary from "@/components/b/ErrorBoundary";
import { validateBotToken } from "@/lib/jwt";

interface BotPageProps {
  params: Promise<{
    jwt: string;
  }>;
}

export default async function BotPage({ params }: BotPageProps) {
  const resolvedParams = await params;
  const token = resolvedParams.jwt;

  // Validate token
  const validation = validateBotToken(token || '');

  return (
    <ErrorBoundary>
      <div className="h-screen w-screen overflow-hidden bg-white">
        <ChatbotWidget 
          mode="detailed" 
          isTokenValid={validation.valid}
          tokenError={validation.error}
          userEmail={validation.payload?.email}
          userName={validation.payload?.name}
        />
      </div>
    </ErrorBoundary>
  );
}
