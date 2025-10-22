'use client';

import { useState, useRef, useEffect } from 'react';
import { useBuilderStore, type ChatMode } from '@/lib/builder-store';
import { Zap, MessageCircle, Bot, ChevronDown } from 'lucide-react';

const MODES: { id: ChatMode; label: string; icon: typeof Zap; color: string; description: string }[] = [
  { id: 'build', label: 'Build', icon: Zap, color: '#9CF35B', description: 'Generate & edit code' },
  { id: 'ask', label: 'Ask', icon: MessageCircle, color: '#25C6F7', description: 'Ask questions (no code changes)' },
  { id: 'agent', label: 'Agent', icon: Bot, color: '#E93841', description: 'Multi-step autonomous tasks' },
];

export function ChatModeSelector() {
  const { chatMode, setChatMode } = useBuilderStore();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current = MODES.find((m) => m.id === chatMode) || MODES[0];

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 h-7 px-2 rounded-md border border-gray-700/50 bg-gray-800/30 hover:bg-gray-800/60 transition-all text-xs"
      >
        <current.icon className="w-3 h-3" style={{ color: current.color }} />
        <span className="text-gray-200 text-[11px]">{current.label}</span>
        <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute bottom-full mb-1 left-0 w-52 bg-[#0a0b04] rounded-xl border border-gray-800/50 shadow-2xl z-50 overflow-hidden py-1">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              onClick={() => { setChatMode(mode.id); setIsOpen(false); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-all ${
                chatMode === mode.id
                  ? 'bg-gray-800/50 text-white'
                  : 'text-gray-400 hover:bg-gray-800/30 hover:text-gray-200'
              }`}
            >
              <mode.icon className="w-4 h-4 flex-shrink-0" style={{ color: mode.color }} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium">{mode.label}</p>
                <p className="text-[10px] text-gray-500">{mode.description}</p>
              </div>
            </button>
          ))}
          <div className="px-3 py-1.5 border-t border-gray-800/30">
            <p className="text-[10px] text-gray-600">⌘+. to cycle modes</p>
          </div>
        </div>
      )}
    </div>
  );
}
