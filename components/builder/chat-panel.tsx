'use client';

import { useBuilderStore } from '@/lib/builder-store';
import { MessagesList } from './messages-list';
import { ChatInput } from './chat-input';
import { Plus, MessageSquare } from 'lucide-react';

export function ChatPanel() {
  const { selectedProjectId, newChat, isStreaming, sessions, selectedSessionId } = useBuilderStore();
  const session = sessions.find((s) => s.id === selectedSessionId);
  const projectSessions = sessions.filter((s) => s.projectId === selectedProjectId);

  const handleNewChat = () => {
    if (!selectedProjectId || isStreaming) return;
    newChat(selectedProjectId);
  };

  return (
    <div className="flex flex-col h-full bg-[#060703]">
      {/* Chat header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800/50 bg-gray-900/20">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-3.5 h-3.5 text-gray-500" />
          <span className="text-xs text-gray-400 truncate max-w-[150px]">
            {session?.title || 'Chat'}
          </span>
          {projectSessions.length > 1 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800/50 text-gray-500">
              {projectSessions.length}
            </span>
          )}
        </div>
        <button
          onClick={handleNewChat}
          disabled={isStreaming}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-gray-400 hover:text-[#9CF35B] hover:bg-[#9CF35B]/10 border border-gray-800/50 hover:border-[#9CF35B]/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          title="New Chat (start fresh)"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </button>
      </div>
      <MessagesList />
      <ChatInput />
    </div>
  );
}
