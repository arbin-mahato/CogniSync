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
      <div className="p-4 text-gray-500 text-sm font-mono">
        No results
      </div>
    );
  }

  // Get column headers from first row
  const headers: string[] = rows[0] && typeof rows[0] === 'object' 
    ? Object.keys(rows[0] as Record<string, unknown>)
    : [];

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs font-mono border-collapse">
        <thead>
          <tr className="sticky top-0 bg-gray-100 border-b border-gray-300">
            {headers.map((header) => (
              <th
                key={header}
                className="px-3 py-2 text-left text-gray-900 font-semibold whitespace-nowrap border-r border-gray-300 last:border-r-0"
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
              className="border-b border-gray-200 hover:bg-gray-100 cursor-pointer transition-colors"
            >
              {headers.map((header) => {
                const value = (row as Record<string, unknown>)[header];
                const displayValue = formatCellValue(value);
                return (
                  <td
                    key={`${idx}-${header}`}
                    className="px-3 py-2 text-gray-700 whitespace-nowrap border-r border-gray-300 last:border-r-0 overflow-hidden text-ellipsis"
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
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return value.toString();
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value);
}
