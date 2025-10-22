'use client';

import { useBuilderStore } from '@/lib/builder-store';
import { Undo2, RotateCcw, ArrowRight, Wrench, RefreshCw } from 'lucide-react';

interface SuggestionButtonsProps {
  onRetry?: () => void;
}

export function SuggestionButtons({ onRetry }: SuggestionButtonsProps) {
  const { isStreaming, sessions, selectedSessionId, addMessage } = useBuilderStore();

  if (isStreaming) return null;

  const session = sessions.find((s) => s.id === selectedSessionId);
  const lastMessage = session?.messages[session.messages.length - 1];
  if (!lastMessage || lastMessage.role !== 'assistant') return null;

  const hasFileChanges = lastMessage.files && lastMessage.files.length > 0;

  const suggestions = [
    ...(onRetry
      ? [{ id: 'retry', label: 'Retry', icon: RotateCcw, action: onRetry }]
      : []),
    {
      id: 'keep-going',
      label: 'Keep Going',
      icon: ArrowRight,
      action: () => {
        if (selectedSessionId) {
          addMessage(selectedSessionId, { role: 'user', content: 'Keep going' });
        }
      },
    },
    ...(hasFileChanges
      ? [
          {
            id: 'refactor',
            label: 'Refactor',
            icon: Wrench,
            action: () => {
              if (selectedSessionId) {
                addMessage(selectedSessionId, {
                  role: 'user',
                  content: 'Refactor the code to be cleaner and more maintainable. Reduce duplication and improve naming.',
                });
              }
            },
          },
        ]
      : []),
    {
      id: 'refresh',
      label: 'Rebuild',
      icon: RefreshCw,
      action: () => {
        if (selectedSessionId) {
          addMessage(selectedSessionId, {
            role: 'user',
            content: 'Rebuild the application from scratch with the same requirements, making it more robust and well-structured.',
          });
        }
      },
    },
  ];

  return (
    <div className="flex items-center gap-2 px-4 py-2 flex-wrap">
      {suggestions.map((s) => (
        <button
          key={s.id}
          onClick={s.action}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-700/50 bg-gray-800/20 text-gray-400 hover:text-gray-200 hover:bg-gray-800/50 hover:border-gray-600/50 transition-all text-xs"
        >
          <s.icon className="w-3 h-3" />
          {s.label}
        </button>
      ))}
    </div>
  );
}
