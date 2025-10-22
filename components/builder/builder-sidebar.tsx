'use client';

import { useState } from 'react';
import { useBuilderStore, type BuilderView } from '@/lib/builder-store';
import { ForgeIcon } from './forge-icon';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  FolderTree,
  Clock,
  Settings,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Pencil,
} from 'lucide-react';
import { format } from 'date-fns';

const NAV_ITEMS: Array<{ id: BuilderView; icon: React.ElementType; label: string }> = [
  { id: 'chat', icon: MessageSquare, label: 'Chat' },
  { id: 'sessions', icon: Clock, label: 'Sessions' },
  { id: 'files', icon: FolderTree, label: 'Files' },
  { id: 'settings', icon: Settings, label: 'Settings' },
];

export function BuilderSidebar() {
  const {
    sidebarView,
    setSidebarView,
    isSidebarCollapsed,
    setSidebarCollapsed,
    sessions,
    selectedSessionId,
    selectSession,
    createSession,
    deleteSession,
    selectedProjectId,
    projects,
    selectedFile,
    setSelectedFile,
    previewMode,
    setPreviewMode,
  } = useBuilderStore();

  const project = projects.find((p) => p.id === selectedProjectId);
  const projectSessions = sessions.filter((s) => s.projectId === selectedProjectId);

  return (
    <div className="flex h-full">
      {/* Icon rail */}
      <div className="w-14 flex flex-col items-center py-4 gap-2 bg-[#0a0b04] border-r border-gray-800/50">
        <div className="mb-4">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#9CF35B]/20 to-[#9CF35B]/5 border border-[#9CF35B]/30 flex items-center justify-center">
            <ForgeIcon size={16} color="#9CF35B" />
          </div>
        </div>

        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setSidebarView(item.id);
              if (isSidebarCollapsed) setSidebarCollapsed(false);
            }}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 group relative ${
              sidebarView === item.id && !isSidebarCollapsed
                ? 'bg-[#9CF35B]/10 text-[#9CF35B]'
                : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/50'
            }`}
          >
            <item.icon className="w-[18px] h-[18px]" />
            {isSidebarCollapsed && (
              <div className="absolute left-full ml-2 px-2 py-1 rounded bg-gray-800 text-xs text-gray-200 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                {item.label}
              </div>
            )}
          </button>
        ))}

        <div className="flex-1" />

        <button
          onClick={() => setSidebarCollapsed(!isSidebarCollapsed)}
          className="w-10 h-10 rounded-xl flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-gray-800/50 transition-all"
        >
          {isSidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Expandable panel */}
      <AnimatePresence>
        {!isSidebarCollapsed && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            className="overflow-hidden bg-[#0a0b04]/80 border-r border-gray-800/50"
          >
            <div className="w-[280px] h-full flex flex-col">
              {/* Panel header */}
              <div className="px-4 py-3 border-b border-gray-800/50">
                <h2 className="text-sm font-semibold text-gray-200 capitalize">
                  {sidebarView === 'chat' ? 'Chat' : sidebarView}
                </h2>
                {project && (
                  <p className="text-xs text-gray-500 mt-0.5 truncate">{project.name}</p>
                )}
              </div>

              {/* Panel content */}
              <div className="flex-1 overflow-y-auto custom-scrollbar">
                {sidebarView === 'chat' && (
                  <ChatPanel />
                )}
                {sidebarView === 'sessions' && (
                  <SessionsPanel
                    sessions={projectSessions}
                    selectedSessionId={selectedSessionId}
                    onSelectSession={selectSession}
                    onNewSession={() => selectedProjectId && useBuilderStore.getState().newChat(selectedProjectId)}
                    onDeleteSession={deleteSession}
                  />
                )}
                {sidebarView === 'files' && (
                  <FilesPanel
                    files={project?.files || {}}
                    selectedFile={selectedFile}
                    onSelectFile={(file) => {
                      setSelectedFile(file);
                      setPreviewMode('code');
                    }}
                  />
                )}
                {sidebarView === 'settings' && (
                  <BuilderSettingsPanel />
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============ Sub-panels ============

function ChatPanel() {
  const { sessions, selectedSessionId, selectedProjectId, newChat, isStreaming } = useBuilderStore();
  const session = sessions.find((s) => s.id === selectedSessionId);
  const messageCount = session?.messages.length || 0;
  const projectSessions = sessions.filter((s) => s.projectId === selectedProjectId);

  return (
    <div className="p-4 space-y-3">
      {/* New Chat button */}
      <button
        onClick={() => selectedProjectId && !isStreaming && newChat(selectedProjectId)}
        disabled={!selectedProjectId || isStreaming}
        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-[#9CF35B] hover:bg-[#9CF35B]/10 border border-[#9CF35B]/20 hover:border-[#9CF35B]/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <Plus className="w-4 h-4" />
        New Chat
      </button>

      <div className="flex items-center gap-2 text-gray-400">
        <MessageSquare className="w-4 h-4" />
        <span className="text-xs">{messageCount} messages in current chat</span>
      </div>
      
      {session && (
        <div className="space-y-2">
          <div className="px-3 py-2 rounded-lg bg-gray-800/30 border border-gray-800/50">
            <p className="text-xs text-gray-400">Session</p>
            <p className="text-sm text-gray-200 truncate">{session.title}</p>
            <p className="text-xs text-gray-500 mt-1">
              {format(new Date(session.updatedAt), 'MMM d, h:mm a')}
            </p>
          </div>
        </div>
      )}

      {/* Previous chats */}
      {projectSessions.length > 1 && (
        <div className="pt-2 border-t border-gray-800/30">
          <p className="text-xs text-gray-500 mb-2">Recent Chats</p>
          <div className="space-y-1">
            {[...projectSessions].reverse().filter(s => s.id !== selectedSessionId).slice(0, 5).map((s) => (
              <button
                key={s.id}
                onClick={() => useBuilderStore.getState().selectSession(s.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left hover:bg-gray-800/40 transition-colors"
              >
                <MessageSquare className="w-3 h-3 text-gray-600 flex-shrink-0" />
                <span className="text-xs text-gray-400 truncate">{s.title}</span>
                <span className="text-[10px] text-gray-600 flex-shrink-0">{s.messages.length} msgs</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-gray-800/30">
        <p className="text-xs text-gray-500 mb-2">Quick Tips</p>
        <div className="space-y-1.5">
          {['Describe what you want to build', 'Ask to modify specific files', 'Request new features or fixes'].map((tip) => (
            <div key={tip} className="flex items-start gap-2 text-xs text-gray-400">
              <div className="w-1 h-1 rounded-full bg-[#9CF35B]/50 mt-1.5 flex-shrink-0" />
              <span>{tip}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SessionsPanel({
  sessions,
  selectedSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
}: {
  sessions: Array<{ id: string; title: string; updatedAt: string; messages: Array<any> }>;
  selectedSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
}) {
  return (
    <div className="p-2">
      <button
        onClick={onNewSession}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[#9CF35B] hover:bg-[#9CF35B]/10 transition-colors mb-2"
      >
        <Plus className="w-4 h-4" />
        New Chat Session
      </button>

      <div className="space-y-1">
        {sessions.length === 0 && (
          <p className="text-xs text-gray-500 px-3 py-6 text-center">No sessions yet</p>
        )}
        {[...sessions].reverse().map((session) => (
          <div
            key={session.id}
            onClick={() => onSelectSession(session.id)}
            className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-all ${
              session.id === selectedSessionId
                ? 'bg-[#9CF35B]/10 border border-[#9CF35B]/20'
                : 'hover:bg-gray-800/40 border border-transparent'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-gray-200 truncate">{session.title}</p>
              <p className="text-xs text-gray-500">
                {session.messages.length} msgs · {format(new Date(session.updatedAt), 'MMM d')}
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteSession(session.id);
              }}
              className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-all"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function FilesPanel({
  files,
  selectedFile,
  onSelectFile,
}: {
  files: Record<string, string>;
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
}) {
  const fileEntries = Object.keys(files).sort();

  // Group files by directory
  const grouped: Record<string, string[]> = {};
  fileEntries.forEach((path) => {
    const parts = path.split('/');
    const dir = parts.length > 1 ? parts.slice(0, -1).join('/') : '.';
    if (!grouped[dir]) grouped[dir] = [];
    grouped[dir].push(path);
  });

  const getFileIcon = (path: string) => {
    if (path.endsWith('.tsx') || path.endsWith('.ts')) return '⚛';
    if (path.endsWith('.css')) return '🎨';
    if (path.endsWith('.json')) return '{}';
    if (path.endsWith('.html')) return '◇';
    if (path.endsWith('.md')) return '📝';
    return '📄';
  };

  return (
    <div className="p-2">
      {Object.entries(grouped).map(([dir, paths]) => (
        <div key={dir} className="mb-2">
          {dir !== '.' && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-500 font-medium">
              <FolderTree className="w-3 h-3" />
              {dir}
            </div>
          )}
          {paths.map((path) => {
            const fileName = path.split('/').pop();
            return (
              <button
                key={path}
                onClick={() => onSelectFile(path)}
                className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-left transition-all text-sm ${
                  selectedFile === path
                    ? 'bg-[#9CF35B]/10 text-[#9CF35B]'
                    : 'text-gray-300 hover:bg-gray-800/40'
                }`}
              >
                <span className="text-xs">{getFileIcon(path)}</span>
                <span className="truncate">{fileName}</span>
              </button>
            );
          })}
        </div>
      ))}

      {fileEntries.length === 0 && (
        <p className="text-xs text-gray-500 px-3 py-6 text-center">
          No files yet. Start chatting to generate code!
        </p>
      )}
    </div>
  );
}

function BuilderSettingsPanel() {
  return (
    <div className="p-4 space-y-4">
      <div>
        <p className="text-xs font-medium text-gray-400 mb-2">About Forge</p>
        <p className="text-xs text-gray-500 leading-relaxed">
          Forge is TrigentAI&apos;s AI-powered app builder. Describe what you want to build
          and watch it come to life in real-time.
        </p>
      </div>

      <div>
        <p className="text-xs font-medium text-gray-400 mb-2">Keyboard Shortcuts</p>
        <div className="space-y-1.5">
          {[
            { key: '⌘ Enter', action: 'Send message' },
            { key: '⌘ ⇧ P', action: 'Toggle preview' },
            { key: '⌘ /', action: 'Toggle sidebar' },
          ].map(({ key, action }) => (
            <div key={key} className="flex items-center justify-between text-xs">
              <span className="text-gray-400">{action}</span>
              <kbd className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono text-[10px]">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
