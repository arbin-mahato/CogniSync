'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Database,
  Github,
  KeyRound,
  Layers,
  MessageSquare,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Terminal,
  Code,
  CheckCircle2,
  Box,
  Cpu,
  Copy,
} from 'lucide-react';
import { cn } from '@/lib/utils';

function CogniSyncLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="40" height="40" rx="10" fill="url(#nav-bg)" />
      <rect x="1" y="1" width="38" height="38" rx="9" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="1" />
      <path d="M20 8C14.48 8 10 12.48 10 18c0 3.18 1.49 6.01 3.81 7.84L13 30h3l1.25-3.75c.88.3 1.81.47 2.75.47s1.87-.17 2.75-.47L24 30h3l-.81-4.16C28.51 24.01 30 21.18 30 18c0-5.52-4.48-10-10-10z" stroke="url(#nav-glow)" strokeWidth="1.5" fill="none" />
      <circle cx="16" cy="17" r="2" fill="url(#nav-glow)" opacity="0.9" />
      <circle cx="24" cy="17" r="2" fill="url(#nav-glow)" opacity="0.9" />
      <path d="M15 22c1.5 2 3.5 2.5 5 2.5s3.5-.5 5-2.5" stroke="url(#nav-glow)" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d="M30 12l2.5-2.5 2.5 2.5" stroke="#c7d2fe" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M35 9.5c1.2 3.5 0 6-2.5 7" stroke="#c7d2fe" strokeWidth="1" strokeLinecap="round" fill="none" />
      <path d="M10 12L7.5 9.5 5 12" stroke="#bfdbfe" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M5 9.5c-1.2 3.5 0 6 2.5 7" stroke="#bfdbfe" strokeWidth="1" strokeLinecap="round" fill="none" />
      <defs>
        <linearGradient id="nav-bg" x1="0" y1="0" x2="40" y2="40">
          <stop stopColor="#6366f1" />
          <stop offset="0.5" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id="nav-glow" x1="10" y1="10" x2="30" y2="30">
          <stop stopColor="#c7d2fe" />
          <stop offset="1" stopColor="#bfdbfe" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default function HomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const integrationCode = `import { useEffect, useState } from 'react';

export default function ChatbotPage() {
  const [botUrl, setBotUrl] = useState('/b/YOUR_BOT_URL');
  
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data.type !== 'cognisync-bot-resize') return;
      
      const { action } = event.data;
      console.log('Chatbot action:', action);
      
      // Handle resize actions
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

  const handleCopyCode = () => {
    navigator.clipboard.writeText(integrationCode);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#09090b] text-white">
      {/* ───────── NAVIGATION ───────── */}
      <nav className="fixed top-0 w-full z-50 backdrop-blur-md border-b bg-[#09090b]/80 border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <CogniSyncLogo />
              <span className="text-lg font-semibold tracking-tight text-white">CogniSync</span>
            </div>
            <div className="hidden md:flex items-center gap-1">
              <a href="#features" className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors rounded-lg hover:bg-white/[0.04]">Features</a>
              <a href="#how-it-works" className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors rounded-lg hover:bg-white/[0.04]">How it Works</a>
              <a href="#integration" className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors rounded-lg hover:bg-white/[0.04]">Integration</a>
              <a href="#developer" className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors rounded-lg hover:bg-white/[0.04]">Developers</a>
              <div className="w-px h-5 mx-2 bg-white/10" />
              <Link href="/admin" className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-all">
                Admin Console
              </Link>
            </div>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden p-2 text-zinc-400 hover:text-white">
              <Layers className="w-5 h-5" />
            </button>
          </div>
          {mobileMenuOpen && (
            <div className="md:hidden pb-4 space-y-1 border-t border-white/10">
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors">Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors">How it Works</a>
              <a href="#integration" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors">Integration</a>
              <a href="#developer" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors">Developers</a>
              <Link href="/admin" className="block px-4 py-2 text-sm font-medium text-indigo-500 hover:text-indigo-600 transition-colors">Admin Console</Link>
            </div>
          )}
        </div>
      </nav>

      <main>
        {/* ───────── HERO ───────── */}
        <section className="relative pt-32 pb-20 px-4 overflow-hidden">
          {/* Animated gradient blobs */}
          <div className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full blur-[128px] animate-pulse opacity-20 bg-indigo-600" />
          <div className="absolute top-1/4 right-1/4 w-[400px] h-[400px] rounded-full blur-[128px] animate-pulse opacity-15 bg-blue-500" />

          <div className="relative max-w-7xl mx-auto text-center">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full backdrop-blur-md border text-xs font-medium mb-8 bg-white/[0.04] border-white/10 text-indigo-300">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500" />
              </span>
              RAG-Powered Knowledge Assistant
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.1] mb-6 text-white">
              Synchronize Knowledge.
              <br />
              <span className="bg-gradient-to-r from-indigo-400 via-blue-400 to-cyan-400 bg-clip-text text-transparent">
                Empower Conversations.
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed text-zinc-400">
              Connect your Outline wiki to a high-performance RAG pipeline.
              Deploy intelligent chatbots that answer questions with precision and speed.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
              <Link href="/admin" className="group w-full sm:w-auto px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl transition-all shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2">
                Get Started
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/parent" className="w-full sm:w-auto px-8 py-3.5 backdrop-blur-md border font-medium rounded-xl transition-all flex items-center justify-center gap-2 bg-white/[0.04] border-white/10 text-zinc-300 hover:text-white">
                <Terminal className="w-4 h-4" />
                Test Integration
              </Link>
            </div>

            {/* Chat Preview */}
            <div className="relative max-w-3xl mx-auto">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border bg-zinc-900/50 border-white/10 shadow-black/40">
                {/* Window chrome */}
                <div className="h-11 border-b flex items-center px-4 gap-2 border-white/[0.06]">
                  <div className="w-3 h-3 rounded-full bg-red-500/60" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/60" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/60" />
                  <div className="ml-4 h-5 w-44 rounded-full bg-white/[0.04]" />
                </div>
                {/* Chat messages */}
                <div className="p-5 sm:p-6 flex flex-col gap-4 min-h-[220px]">
                  {/* User message */}
                  <div className="flex gap-3 max-w-[85%] text-left">
                    <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center bg-zinc-700 text-zinc-400">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="p-3 rounded-2xl rounded-tl-sm text-sm bg-white/[0.04] text-zinc-300">
                      How do I set up my new employee account?
                    </div>
                  </div>
                  {/* Bot response */}
                  <div className="flex gap-3 max-w-[90%] self-end flex-row-reverse text-left">
                    <div className="w-8 h-8 rounded-full bg-indigo-600 shrink-0 flex items-center justify-center">
                      <Brain className="w-4 h-4 text-indigo-200" />
                    </div>
                    <div className="p-4 bg-indigo-600/20 border border-indigo-500/20 rounded-2xl rounded-tr-sm text-sm">
                      <span className="text-indigo-200">Based on the <strong className="text-indigo-100">Onboarding Guide</strong> in your Outline wiki:</span>
                      <ul className="mt-2 space-y-1 text-indigo-200/80 list-disc ml-4">
                        <li>Log in to the internal portal using SSO credentials</li>
                        <li>Complete the mandatory security training module</li>
                        <li>Set up payroll information in the HR system</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── FEATURES ───────── */}
        <section id="features" className="py-24 px-4 relative">
          <div className="relative max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full backdrop-blur-md border text-xs font-medium mb-4 bg-white/[0.04] border-white/10 text-zinc-400">
                <Sparkles className="w-3 h-3 text-indigo-400" />
                Core Capabilities
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 text-white">
                Everything you need for
                <span className="bg-gradient-to-r from-indigo-400 to-blue-400 bg-clip-text text-transparent"> production RAG</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                { title: 'Wiki Sync', desc: 'Auto-sync from Outline with incremental updates.', icon: RefreshCw, color: 'text-blue-400' },
                { title: 'Vector Search', desc: 'Semantic retrieval with pgvector.', icon: Search, color: 'text-indigo-400' },
                { title: 'JWT Security', desc: 'Secure iframe embedding with signed tokens.', icon: Shield, color: 'text-emerald-400' },
                { title: 'Smart Chunking', desc: 'Markdown-aware context preservation.', icon: Layers, color: 'text-violet-400' },
                { title: 'Source Citations', desc: 'Traceable responses with wiki links.', icon: BookOpen, color: 'text-amber-400' },
                { title: 'Admin Dashboard', desc: 'Full pipeline monitoring and testing.', icon: Database, color: 'text-cyan-400' },
              ].map((feature, i) => (
                <div key={i} className="p-6 rounded-2xl border transition-all duration-300 bg-white/[0.02] border-white/10 hover:bg-white/[0.04]">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4 bg-indigo-500/10">
                    <feature.icon className={cn('w-5 h-5', feature.color)} />
                  </div>
                  <h3 className="text-lg font-semibold mb-2 text-white">{feature.title}</h3>
                  <p className="text-sm leading-relaxed text-zinc-400">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ───────── HOW IT WORKS ───────── */}
        <section id="how-it-works" className="py-24 px-4 relative">
          <div className="relative max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 text-white">How it Works</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              {[
                { step: '01', title: 'Connect', desc: 'Link your Outline wiki.', icon: BookOpen },
                { step: '02', title: 'Process', desc: 'Chunk and embed content.', icon: Layers },
                { step: '03', title: 'Retrieve', desc: 'Semantic search on query.', icon: Search },
                { step: '04', title: 'Respond', desc: 'Grounded LLM generation.', icon: MessageSquare },
              ].map((item, i) => (
                <div key={i} className="flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-full bg-indigo-600 flex items-center justify-center mb-4 shadow-lg shadow-indigo-600/20">
                    <item.icon className="w-8 h-8 text-white" />
                  </div>
                  <h4 className="font-semibold mb-2 text-white">{item.title}</h4>
                  <p className="text-sm text-zinc-500">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ───────── INTEGRATION ───────── */}
        <section id="integration" className="py-24 px-4 relative bg-zinc-950/50 border-y border-white/[0.06]">
          <div className="relative max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full backdrop-blur-md border text-xs font-medium mb-4 bg-emerald-500/10 border-emerald-500/20 text-emerald-400">
                <Code className="w-3 h-3" />
                Seamless Integration
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 text-white">
                Embed anywhere in <span className="text-emerald-400">minutes</span>
              </h2>
              <p className="text-base sm:text-lg max-w-2xl mx-auto text-zinc-400">
                Secure, iframe-based integration with JWT authentication. No complex SDKs or heavy dependencies required.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className="order-2 lg:order-1">
                <div className="rounded-2xl border border-white/10 bg-[#0c0c0e] overflow-hidden shadow-2xl">
                  <div className="flex items-center px-4 py-3 border-b border-white/10 bg-white/[0.02]">
                    <div className="flex gap-2">
                      <div className="w-3 h-3 rounded-full bg-red-500/80" />
                      <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                      <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                    </div>
                    <div className="flex-1 flex justify-center">
                      <span className="text-xs font-mono text-zinc-500">React Integration</span>
                    </div>
                    <button
                      onClick={handleCopyCode}
                      className="text-zinc-500 hover:text-white transition-colors"
                      title="Copy code"
                    >
                      {isCopied ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="p-6 overflow-x-auto overflow-y-auto max-h-[400px] scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                    <pre className="text-sm font-mono text-zinc-300">
                      <code className="language-jsx">
<span className="text-pink-400">import</span> {'{'} useEffect, useState {'}'} <span className="text-pink-400">from</span> <span className="text-green-300">'react'</span>;{'\n\n'}
<span className="text-pink-400">export default function</span> <span className="text-blue-300">ChatbotPage</span>() {'{\n'}
{'  '}<span className="text-pink-400">const</span> [botUrl, setBotUrl] = <span className="text-blue-300">useState</span>(<span className="text-green-300">'/b/YOUR_BOT_URL'</span>);{'\n\n'}
{'  '}<span className="text-blue-300">useEffect</span>(() <span className="text-pink-400">=&gt;</span> {'{\n'}
{'    '}<span className="text-pink-400">const</span> handleMessage = (event: MessageEvent) <span className="text-pink-400">=&gt;</span> {'{\n'}
{'      '}<span className="text-pink-400">if</span> (event.data.type !== <span className="text-green-300">'cognisync-bot-resize'</span>) <span className="text-pink-400">return</span>;{'\n\n'}
{'      '}<span className="text-pink-400">const</span> {'{'} action {'}'} = event.data;{'\n'}
{'      '}<span className="text-blue-300">console</span>.<span className="text-blue-300">log</span>(<span className="text-green-300">'Chatbot action:'</span>, action);{'\n\n'}
{'      '}<span className="text-zinc-500">{`// Handle resize actions`}</span>{'\n'}
{'      '}<span className="text-pink-400">switch</span>(action) {'{\n'}
{'        '}<span className="text-pink-400">case</span> <span className="text-green-300">'maximize'</span>:{'\n'}
{'          '}<span className="text-zinc-500">{`// Handle maximize`}</span>{'\n'}
{'          '}<span className="text-pink-400">break</span>;{'\n'}
{'        '}<span className="text-pink-400">case</span> <span className="text-green-300">'minimize'</span>:{'\n'}
{'          '}<span className="text-zinc-500">{`// Handle minimize`}</span>{'\n'}
{'          '}<span className="text-pink-400">break</span>;{'\n'}
{'        '}<span className="text-pink-400">case</span> <span className="text-green-300">'close'</span>:{'\n'}
{'          '}<span className="text-zinc-500">{`// Handle close`}</span>{'\n'}
{'          '}<span className="text-pink-400">break</span>;{'\n'}
{'      }'}{'\n'}
{'    }'};{'\n\n'}
{'    '}window.<span className="text-blue-300">addEventListener</span>(<span className="text-green-300">'message'</span>, handleMessage);{'\n'}
{'    '}<span className="text-pink-400">return</span> () <span className="text-pink-400">=&gt;</span> window.<span className="text-blue-300">removeEventListener</span>(<span className="text-green-300">'message'</span>, handleMessage);{'\n'}
{'  }'}, []);{'\n\n'}
{'  '}<span className="text-pink-400">return</span> ({'\n'}
{'    '}&lt;<span className="text-blue-300">div</span> <span className="text-indigo-300">className</span>=<span className="text-green-300">"w-full h-screen"</span>&gt;{'\n'}
{'      '}&lt;<span className="text-blue-300">iframe</span>{'\n'}
{'        '}<span className="text-indigo-300">src</span>={'{'}botUrl{'}'}{'\n'}
{'        '}<span className="text-indigo-300">title</span>=<span className="text-green-300">"CogniSync Chatbot"</span>{'\n'}
{'        '}<span className="text-indigo-300">style</span>={'{'}{'{'}{'\n'}
{'          '}width: <span className="text-green-300">'100%'</span>,{'\n'}
{'          '}height: <span className="text-green-300">'100%'</span>,{'\n'}
{'          '}border: <span className="text-green-300">'none'</span>,{'\n'}
{'          '}borderRadius: <span className="text-green-300">'8px'</span>,{'\n'}
{'        '}{'}'}{'}'}{'\n'}
{'      '}/&gt;{'\n'}
{'    '}&lt;/<span className="text-blue-300">div</span>&gt;{'\n'}
{'  '});{'\n'}
{'}'}
                      </code>
                    </pre>
                  </div>
                </div>
              </div>
              
              <div className="order-1 lg:order-2 space-y-8">
                {[
                  { title: 'Backend Authentication', desc: 'Generate a secure JWT token on your server to authorize the user.', icon: KeyRound },
                  { title: 'Drop-in Iframe', desc: 'Load the chatbot via a lightweight iframe. No impact on your app bundle size.', icon: Box },
                  { title: 'Isolated Context', desc: 'The bot operates securely within its own context, communicating safely via postMessage.', icon: Shield },
                ].map((item, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                      <item.icon className="w-6 h-6 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white mb-2">{item.title}</h3>
                      <p className="text-zinc-400 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ───────── DEVELOPERS ───────── */}
        <section id="developer" className="py-24 px-4 relative">
          <div className="relative max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full backdrop-blur-md border text-xs font-medium mb-4 bg-purple-500/10 border-purple-500/20 text-purple-400">
                <Terminal className="w-3 h-3" />
                For Developers
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4 text-white">
                Modern <span className="text-purple-400">Architecture</span>
              </h2>
              <p className="text-base sm:text-lg max-w-2xl mx-auto text-zinc-400">
                Built on a robust, scalable stack designed for enterprise RAG applications.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { title: 'Next.js 14 Framework', desc: 'Server Actions, App Router, and React Server Components for optimal performance.', icon: Box, tech: ['React', 'TypeScript', 'Tailwind'] },
                { title: 'Vector Database', desc: 'PostgreSQL with pgvector extension for high-performance semantic search.', icon: Database, tech: ['Prisma ORM', 'pgvector', 'PostgreSQL'] },
                { title: 'AI Integration', desc: 'Flexible LLM pipelines supporting Google Gemini and OpenAI models.', icon: Cpu, tech: ['Gemini Pro', 'Embeddings', 'LangChain'] },
              ].map((item, i) => (
                <div key={i} className="p-8 rounded-3xl border bg-white/[0.02] border-white/10 hover:border-purple-500/30 transition-colors group">
                  <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <item.icon className="w-6 h-6 text-purple-400" />
                  </div>
                  <h3 className="text-xl font-bold mb-3 text-white">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-zinc-400 mb-6">{item.desc}</p>
                  <div className="flex flex-wrap gap-2">
                    {item.tech.map((t, j) => (
                      <span key={j} className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest rounded-md bg-white/5 text-zinc-300 border border-white/10">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-12 p-8 rounded-3xl border border-white/10 bg-zinc-950 flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <h3 className="text-xl font-bold text-white mb-2">Open Source & Deployable</h3>
                <p className="text-zinc-400 text-sm">Deploy via Docker, Vercel, or any standard Node.js environment.</p>
              </div>
              <div className="flex gap-4">
                <a href="https://github.com/arbin-mahato/CogniSync" target="_blank" rel="noopener noreferrer" className="px-6 py-3 bg-white text-black font-bold text-sm rounded-xl hover:bg-zinc-200 transition-colors flex items-center gap-2">
                  <Github className="w-4 h-4" />
                  View Repository
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── CTA ───────── */}
        <section className="py-24 px-4 relative">
          <div className="relative max-w-4xl mx-auto">
            <div className="rounded-3xl p-8 sm:p-16 text-center border bg-indigo-950/20 border-white/10">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-6 text-white">Ready to empower your users?</h2>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/admin" className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl transition-all shadow-lg shadow-indigo-600/20">
                  Go to Admin Dashboard
                </Link>
                <Link href="/parent" className="px-8 py-4 border font-semibold rounded-xl transition-all border-white/10 text-white hover:bg-white/5">
                  Integration Tester
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-10 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-3">
            <CogniSyncLogo className="w-6 h-6" />
            <span className="text-sm font-semibold text-zinc-400">CogniSync</span>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <a href="https://github.com/arbin-mahato/CogniSync" className="transition-colors flex items-center gap-1.5 text-zinc-500 hover:text-zinc-300">
              <Github className="w-4 h-4" />
              GitHub
            </a>
          </div>
          <p className="text-sm text-zinc-600">&copy; 2025 CogniSync Team. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
