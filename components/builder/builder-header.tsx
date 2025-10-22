'use client';

import { useBuilderStore } from '@/lib/builder-store';
import { ArrowLeft, History, RefreshCw, ExternalLink } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export function BuilderHeader() {
  const { selectedProjectId, projects, sessions, selectedSessionId } = useBuilderStore();
  const { setActiveAgent } = useAppStore();
  const project = projects.find((p) => p.id === selectedProjectId);
  const session = sessions.find((s) => s.id === selectedSessionId);
  const messageCount = session?.messages.length || 0;

  return (
    <div className="h-11 flex items-center justify-between px-3 border-b border-gray-800/50 bg-[#060703]/95 backdrop-blur-sm">
      {/* Left: Back + Project name */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveAgent('dashboard')}
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-gray-800/50 transition-all text-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline text-[11px]">Back</span>
        </button>

        {project && (
          <>
            <div className="w-px h-4 bg-gray-800" />
            <div className="flex items-center gap-1.5">
              <div className="w-1 h-3.5 rounded-full bg-[#9CF35B]/50" />
              <span className="text-xs font-medium text-gray-200 truncate max-w-[180px]">
                {project.name}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Center: Session info */}
      <div className="flex items-center gap-2 text-[10px] text-gray-500">
        {session && (
          <span>{messageCount} messages</span>
        )}
      </div>

      {/* Right: Quick actions */}
      <div className="flex items-center gap-1">
        <button
          className="p-1.5 rounded-md text-gray-500 hover:text-gray-300 hover:bg-gray-800/40 transition-all"
          title="Version History"
        >
          <History className="w-3.5 h-3.5" />
        </button>
        <button
          className="p-1.5 rounded-md text-gray-500 hover:text-gray-300 hover:bg-gray-800/40 transition-all"
          title="Reload Preview"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
        <button
          className="p-1.5 rounded-md text-gray-500 hover:text-gray-300 hover:bg-gray-800/40 transition-all"
          title="Open in New Tab"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
