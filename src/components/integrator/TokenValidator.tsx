'use client';

import React, { useState, useCallback } from 'react';
import { validateBotToken, BotTokenPayload } from '@/lib/jwt';

interface TokenValidatorProps {
  onTokenValidated?: (token: string, payload?: BotTokenPayload) => void;
}

export default function TokenValidator({ onTokenValidated }: TokenValidatorProps) {
  const [token, setToken] = useState('');
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    error?: string;
    payload?: BotTokenPayload;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleValidate = useCallback(() => {
    const result = validateBotToken(token);
    setValidationResult(result);
    if (result.valid && onTokenValidated) {
      onTokenValidated(token, result.payload);
    }
  }, [token, onTokenValidated]);

  const handleCopyUrl = useCallback(() => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${baseUrl}/b/${token}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [token]);

  const getExpirationStatus = (exp?: number) => {
    if (!exp) return null;
    const now = Math.floor(Date.now() / 1000);
    const secondsLeft = exp - now;
    
    if (secondsLeft < 0) {
      return { status: 'expired', label: 'Expired', color: 'text-red-600' };
    } else if (secondsLeft < 3600) {
      return { status: 'expiring', label: 'Expiring soon', color: 'text-yellow-600' };
    } else if (secondsLeft < 86400) {
      return { status: 'expires-today', label: 'Expires today', color: 'text-yellow-600' };
    }
    return { status: 'valid', label: 'Valid', color: 'text-green-600' };
  };

  const expirationStatus = validationResult?.payload?.exp ? getExpirationStatus(validationResult.payload.exp) : null;
  const isoDate = validationResult?.payload?.exp ? new Date(validationResult.payload.exp * 1000).toISOString() : null;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-3">Token Configuration</h3>
        <label htmlFor="token-input" className="block text-sm font-medium text-gray-700 mb-2">
          Paste your JWT token
        </label>
        <textarea
          id="token-input"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.ctrlKey) {
              handleValidate();
            }
          }}
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          className="w-full h-24 p-3 border border-gray-300 rounded-lg font-mono text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
      </div>

      <button
        onClick={handleValidate}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
      >
        Validate Token
      </button>

      {validationResult && (
        <div className={`rounded-lg p-4 border ${validationResult.valid ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          {validationResult.valid ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">✓</span>
                  <span className="font-semibold text-green-900">Token is valid</span>
                </div>
                {expirationStatus && (
                  <span className={`text-sm font-medium ${expirationStatus.color}`}>
                    {expirationStatus.label}
                  </span>
                )}
              </div>

              <div className="space-y-2 border-t border-green-200 pt-3 text-sm">
                {validationResult.payload?.name && (
                  <div>
                    <span className="text-green-800 font-medium">Name:</span>
                    <span className="text-green-700 ml-2">{validationResult.payload.name}</span>
                  </div>
                )}
                {validationResult.payload?.email && (
                  <div>
                    <span className="text-green-800 font-medium">Email:</span>
                    <span className="text-green-700 ml-2">{validationResult.payload.email}</span>
                  </div>
                )}
                {validationResult.payload?.exp && (
                  <div>
                    <span className="text-green-800 font-medium">Expires:</span>
                    <span className="text-green-700 ml-2">{isoDate}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-green-200 pt-3">
                <div className="text-xs text-green-800 font-medium mb-2">Iframe URL:</div>
                <div className="bg-white p-2 rounded border border-green-300 font-mono text-xs text-green-900 break-all">
                  /b/{token.slice(0, 20)}...
                </div>
                <button
                  onClick={handleCopyUrl}
                  className="w-full bg-green-600 hover:bg-green-700 text-white text-sm py-1 px-2 rounded transition-colors"
                >
                  {copied ? '✓ Copied URL' : 'Copy Full URL'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">✕</span>
                <span className="font-semibold text-red-900">Invalid token</span>
              </div>
              <p className="text-sm text-red-800">{validationResult.error}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
