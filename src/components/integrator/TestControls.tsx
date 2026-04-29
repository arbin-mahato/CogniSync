'use client';

import React, { useState } from 'react';

interface TestControlsProps {
  token?: string;
  onScenarioChange?: (iframeUrl: string) => void;
}

export default function TestControls({ token, onScenarioChange }: TestControlsProps) {
  const [currentScenario, setCurrentScenario] = useState('without-token');

  const scenarios = [
    {
      id: 'without-token',
      name: 'Test Without Token',
      description: 'Test with anonymous access',
      url: '/b/',
    },
    {
      id: 'with-token',
      name: 'Test With Token',
      description: token ? 'Test with validated token' : 'Paste a token first',
      url: token ? `/b/${token}` : null,
      disabled: !token,
    },
  ];

  const handleScenario = (scenarioId: string) => {
    const scenario = scenarios.find((s) => s.id === scenarioId);
    if (scenario && scenario.url) {
      setCurrentScenario(scenarioId);
      if (onScenarioChange) {
        onScenarioChange(scenario.url);
      }
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
      <h3 className="text-lg font-semibold text-gray-900">Quick Test Scenarios</h3>

      <div className="space-y-2">
        {scenarios.map((scenario) => (
          <button
            key={scenario.id}
            onClick={() => handleScenario(scenario.id)}
            disabled={scenario.disabled}
            className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
              currentScenario === scenario.id
                ? 'border-blue-500 bg-blue-50'
                : scenario.disabled
                  ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
                  : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="font-semibold text-gray-900">{scenario.name}</div>
                <div className="text-sm text-gray-600">{scenario.description}</div>
              </div>
              {currentScenario === scenario.id && (
                <div className="text-blue-600 text-lg">✓</div>
              )}
            </div>
          </button>
        ))}
      </div>

      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
        <h4 className="text-sm font-semibold text-gray-900 mb-2">Current Configuration:</h4>
        <div className="space-y-2 text-sm">
          <div>
            <span className="text-gray-600">Scenario:</span>
            <span className="ml-2 font-mono text-gray-900">
              {scenarios.find((s) => s.id === currentScenario)?.name}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Iframe URL:</span>
            <span className="ml-2 font-mono text-gray-900 break-all">
              {scenarios.find((s) => s.id === currentScenario)?.url || 'N/A'}
            </span>
          </div>
          {token && (
            <div>
              <span className="text-gray-600">Token status:</span>
              <span className="ml-2 text-green-600 font-medium">✓ Valid</span>
            </div>
          )}
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
        <p className="text-xs text-blue-800">
          <strong>Tip:</strong> Switch between scenarios to test different configurations. The iframe will reload when you change scenarios. Watch the State Monitor to see postMessage events.
        </p>
      </div>
    </div>
  );
}
