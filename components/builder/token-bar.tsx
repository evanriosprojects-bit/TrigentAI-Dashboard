'use client';

import { useBuilderStore } from '@/lib/builder-store';
import { BarChart3, MessageSquare, Code2, Brain, Keyboard } from 'lucide-react';

// Estimate tokens: ~4 chars per token (matches Dyad's heuristic)
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function TokenBar() {
  const { tokenCount, showTokenBar, selectedModel } = useBuilderStore();

  if (!showTokenBar) return null;

  const contextWindowLabel = tokenCount.contextWindow >= 1000000
    ? `${(tokenCount.contextWindow / 1000000).toFixed(0)}M`
    : `${(tokenCount.contextWindow / 1000).toFixed(0)}K`;

  const totalFormatted = tokenCount.totalTokens.toLocaleString();
  const percentage = Math.min(tokenCount.percentage, 100);

  // Segment widths as percentages of the bar
  const segmentData = [
    { tokens: tokenCount.messageHistoryTokens, color: '#3b82f6', label: 'Messages', icon: MessageSquare },
    { tokens: tokenCount.codebaseTokens, color: '#22c55e', label: 'Codebase', icon: Code2 },
    { tokens: tokenCount.systemPromptTokens, color: '#a855f7', label: 'System Prompt', icon: Brain },
    { tokens: tokenCount.inputTokens, color: '#eab308', label: 'Current Input', icon: Keyboard },
  ];

  const totalTokensForSegments = segmentData.reduce((sum, s) => sum + s.tokens, 0) || 1;

  return (
    <div className="px-4 py-1.5 border-t border-gray-800/30 bg-gray-900/20">
      {/* Token summary text */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <BarChart3 className="w-3 h-3 text-gray-500" />
          <span className="text-[10px] text-gray-400">
            Tokens: <span className="text-gray-300 font-medium">{totalFormatted}</span>
          </span>
        </div>
        <span className="text-[10px] text-gray-500">
          {percentage.toFixed(0)}% of {contextWindowLabel}
        </span>
      </div>

      {/* Segmented progress bar */}
      <div className="h-[3px] w-full bg-gray-800 rounded-full overflow-hidden flex">
        {segmentData.map((segment, i) => {
          const width = (segment.tokens / tokenCount.contextWindow) * 100;
          if (width < 0.1) return null;
          return (
            <div
              key={i}
              className="h-full transition-all duration-300"
              style={{
                width: `${Math.min(width, 100)}%`,
                backgroundColor: segment.color,
              }}
            />
          );
        })}
      </div>

      {/* Legend on hover */}
      <div className="flex items-center gap-3 mt-1">
        {segmentData.map((segment, i) => {
          if (segment.tokens === 0) return null;
          return (
            <div key={i} className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: segment.color }} />
              <span className="text-[9px] text-gray-500">
                {segment.label} ({segment.tokens.toLocaleString()})
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
