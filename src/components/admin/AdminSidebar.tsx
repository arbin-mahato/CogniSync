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
    <div className="flex flex-col border-r border-gray-200 w-64 overflow-y-auto bg-gray-50">
      <div className="border-b border-gray-200 p-4">
        <h1 className="text-lg font-bold">RagBot</h1>
        <p className="text-xs text-gray-500">by KalviumLabs</p>
      </div>

      <nav className="flex-1 space-y-6 p-4">
        {COMMAND_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-gray-500">{group.label}</div>
            <div className="space-y-1">
              {group.items.map((cmd) => (
                <button
                  key={cmd.id}
                  onClick={() => onSelectCommand(cmd.id)}
                  className={`w-full rounded px-3 py-2 text-left text-sm transition-colors ${
                    selectedCommand === cmd.id
                      ? 'bg-blue-100 text-blue-900'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <span className="mr-2">{cmd.icon}</span>
                  {cmd.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-gray-200 p-4 text-xs text-gray-500">
        <p>Developer Tools</p>
      </div>
    </div>
  );
}
