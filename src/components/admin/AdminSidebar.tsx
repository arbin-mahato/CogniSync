'use client';

import { WebCommandName } from '@/lib/actions';

interface CommandGroup {
  label: string;
  items: { id: WebCommandName | 'botIntegration'; label: string; icon: string }[];
}

const COMMAND_GROUPS: CommandGroup[] = [
  {
    label: 'SYNC PIPELINE',
    items: [{ id: 'pipeline', label: 'Pipeline', icon: '⚙️' }],
  },
  {
    label: 'TESTING',
    items: [
      { id: 'listOutline', label: 'List Outline', icon: '📋' },
      { id: 'listDb', label: 'List DB', icon: '🗄️' },
      { id: 'vectorSearch', label: 'Vector Search', icon: '🔍' },
      { id: 'listEvals', label: 'Evals', icon: '🧪' },
    ],
  },
  {
    label: 'CHAT',
    items: [
      { id: 'chat', label: 'Chat Tester', icon: '💬' },
      { id: 'botIntegration', label: 'Bot Integration', icon: '🔗' },
    ],
  },
];

interface AdminSidebarProps {
  selectedCommand: WebCommandName | 'botIntegration' | null;
  onSelectCommand: (command: WebCommandName | 'botIntegration') => void;
}

export default function AdminSidebar({ selectedCommand, onSelectCommand }: AdminSidebarProps) {
  return (
    <div className="flex flex-col border-r border-white/10 w-64 overflow-y-auto bg-zinc-950">
      <div className="border-b border-white/10 p-6">
        <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-blue-400 bg-clip-text text-transparent">CogniSync</h1>
        <p className="text-xs text-zinc-500 font-medium tracking-wide">Enterprise RAG Assistant</p>
      </div>

      <nav className="flex-1 space-y-6 p-4">
        {COMMAND_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">{group.label}</div>
            <div className="space-y-1">
              {group.items.map((cmd) => (
                <button
                  key={cmd.id}
                  onClick={() => onSelectCommand(cmd.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-all duration-200 ${
                    selectedCommand === cmd.id
                      ? 'bg-indigo-600/10 text-indigo-400 ring-1 ring-indigo-500/20'
                      : 'text-zinc-400 hover:bg-white/[0.03] hover:text-white'
                  }`}
                >
                  <span className="mr-3 inline-block opacity-80">{cmd.icon}</span>
                  {cmd.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4 text-[10px] text-zinc-600 font-medium uppercase tracking-widest text-center">
        <p>Developer Console v2.6</p>
      </div>
    </div>
  );
}
