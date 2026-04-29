'use client';

import { CommandResponse } from '@/lib/actions';

interface AdminTableProps {
  data: CommandResponse;
  onRowClick: (row: unknown) => void;
}

export default function AdminTable({ data, onRowClick }: AdminTableProps) {
  const rows = Array.isArray(data.data) ? data.data : [];

  if (!rows.length) {
    return (
      <div className="p-8 text-zinc-500 text-sm font-mono text-center">
        No records found in this view.
      </div>
    );
  }

  // Get column headers from first row
  const headers: string[] = rows[0] && typeof rows[0] === 'object' 
    ? Object.keys(rows[0] as Record<string, unknown>)
    : [];

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[11px] font-mono border-collapse border-white/[0.04]">
        <thead>
          <tr className="sticky top-0 bg-zinc-900 border-b border-white/10 z-10 shadow-sm">
            {headers.map((header) => (
              <th
                key={header}
                className="px-3 py-2.5 text-left text-zinc-400 font-bold uppercase tracking-wider whitespace-nowrap border-r border-white/5 last:border-r-0"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr
              key={idx}
              onClick={() => onRowClick(row)}
              className="border-b border-white/[0.04] hover:bg-white/[0.02] cursor-pointer transition-colors group"
            >
              {headers.map((header) => {
                const value = (row as Record<string, unknown>)[header];
                const displayValue = formatCellValue(value);
                return (
                  <td
                    key={`${idx}-${header}`}
                    className="px-3 py-2 text-zinc-400 group-hover:text-zinc-200 whitespace-nowrap border-r border-white/[0.04] last:border-r-0 overflow-hidden text-ellipsis"
                    title={String(displayValue)}
                  >
                    {displayValue}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? '✅' : '❌';
  if (typeof value === 'number') return value.toString();
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value);
}
