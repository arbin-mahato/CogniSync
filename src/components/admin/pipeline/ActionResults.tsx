'use client';

interface ActionResult {
  label: string;
  success: boolean;
  duration: number;
  error?: string;
  summary?: Record<string, unknown>;
}

interface ActionResultsProps {
  results: ActionResult[];
}

export default function ActionResults({ results }: ActionResultsProps) {
  if (results.length === 0) return null;

  return (
    <div className="rounded border border-gray-200 bg-white p-4">
      <div className="mb-3 font-medium text-gray-900">Action Results</div>
      <div className="space-y-2">
        {results.map((result, idx) => (
          <div
            key={idx}
            className={`rounded border p-3 ${result.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className={`font-medium ${result.success ? 'text-green-900' : 'text-red-900'}`}>
                  {result.success ? '✓' : '✗'} {result.label}
                </div>
                {result.error && <div className="mt-1 text-sm text-red-800">{result.error}</div>}
                {result.summary && (
                  <div className="mt-1 text-sm text-gray-700">
                    {Object.entries(result.summary)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(', ')}
                  </div>
                )}
              </div>
              <div className="text-sm text-gray-600">{result.duration.toFixed(2)}s</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
