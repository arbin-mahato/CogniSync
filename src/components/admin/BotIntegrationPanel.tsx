'use client';

import React, { useState } from 'react';
import { generateBotTokenAction } from '@/app/admin/actions';
import { Link, Mail, User, Clock, CheckCircle2, AlertCircle, ExternalLink, Loader2 } from 'lucide-react';

export default function BotIntegrationPanel() {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [expirationDays, setExpirationDays] = useState(7);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatedUrl, setGeneratedUrl] = useState('');

  const handleGenerate = async () => {
    setError('');
    setGeneratedUrl('');
    
    if (!email.trim()) {
      setError('Email address is required');
      return;
    }
    if (!name.trim()) {
      setError('User name is required');
      return;
    }

    setIsLoading(true);
    try {
      const result = await generateBotTokenAction(email, name, expirationDays);
      setGeneratedUrl(result.url);
      setEmail('');
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate token');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#09090b] p-8 overflow-y-auto">
      <div className="max-w-3xl mx-auto w-full">
        <div className="mb-10">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center">
              <Link className="w-5 h-5 text-indigo-400" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Bot Integration Portal</h1>
          </div>
          <p className="text-sm text-zinc-500 font-medium">Generate secure, time-limited access tokens for end-user chat interfaces.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Generation Form */}
          <div className="lg:col-span-3 space-y-6">
            <div className="bg-zinc-950 border border-white/5 rounded-3xl p-8 shadow-xl">
              <h2 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] mb-8">Access Configuration</h2>

              <div className="space-y-6">
                <div>
                  <label htmlFor="email" className="block text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Mail className="w-3 h-3" />
                    Target Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@example.com"
                    disabled={isLoading}
                    className="w-full px-4 py-3 bg-white/[0.02] border border-white/10 rounded-xl text-white placeholder-zinc-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="name" className="block text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <User className="w-3 h-3" />
                    Full Name
                  </label>
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Doe"
                    disabled={isLoading}
                    className="w-full px-4 py-3 bg-white/[0.02] border border-white/10 rounded-xl text-white placeholder-zinc-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="expiration" className="block text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Clock className="w-3 h-3" />
                    Validity Period
                  </label>
                  <select
                    id="expiration"
                    value={expirationDays}
                    onChange={(e) => setExpirationDays(parseInt(e.target.value))}
                    disabled={isLoading}
                    className="w-full px-4 py-3 bg-white/[0.02] border border-white/10 rounded-xl text-zinc-400 appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value={1}>24 Hours</option>
                    <option value={7}>7 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={90}>90 Days</option>
                    <option value={365}>1 Year</option>
                  </select>
                </div>

                {error && (
                  <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-3">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                  </div>
                )}

                <button
                  onClick={handleGenerate}
                  disabled={isLoading || !email || !name}
                  className="w-full py-4 bg-indigo-600 text-white text-[11px] font-bold uppercase tracking-widest rounded-xl hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/10"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link className="w-4 h-4" />}
                  {isLoading ? 'Encrypting...' : 'Generate Access Token'}
                </button>
              </div>
            </div>
          </div>

          {/* Result Card */}
          <div className="lg:col-span-2">
            {generatedUrl ? (
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-3xl p-8 animate-fade-in shadow-xl h-full flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-6">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Token Activated</h3>
                <p className="text-xs text-zinc-500 mb-8 max-w-[200px] leading-relaxed">Secure access link has been generated successfully.</p>
                
                <a
                  href={generatedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 bg-emerald-600 text-white text-[11px] font-bold uppercase tracking-widest rounded-xl hover:bg-emerald-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/10"
                >
                  Launch Client
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(generatedUrl);
                    alert('Copied to clipboard');
                  }}
                  className="mt-4 text-[10px] font-bold text-zinc-600 hover:text-zinc-400 uppercase tracking-widest transition-colors"
                >
                  Copy URL to clipboard
                </button>
              </div>
            ) : (
              <div className="border border-white/5 bg-white/[0.01] rounded-3xl p-8 h-full flex flex-col items-center justify-center text-center opacity-30">
                <Link className="w-12 h-12 text-zinc-800 mb-4" />
                <p className="text-sm font-medium text-zinc-700">Waiting for generation</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.4s ease-out; }
      `}</style>
    </div>
  );
}
