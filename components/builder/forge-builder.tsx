'use client';

import { useEffect } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { useBuilderStore } from '@/lib/builder-store';
import { useAppStore } from '@/lib/store';
import { BuilderSidebar } from './builder-sidebar';
import { BuilderHeader } from './builder-header';
import { ChatPanel } from './chat-panel';
import { PreviewPanel } from './preview-panel';
import { ProjectsList } from './projects-list';
import { ForgeIcon } from './forge-icon';
import { ArrowLeft } from 'lucide-react';
export function ForgeBuilder() {
  const { selectedProjectId } =
    useBuilderStore();

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+/ toggle sidebar
      if (e.key === '/' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        useBuilderStore.getState().setSidebarCollapsed(!useBuilderStore.getState().isSidebarCollapsed);
      }
      // Cmd+Shift+P toggle preview
      if (e.key === 'p' && (e.metaKey || e.ctrlKey) && e.shiftKey) {
        e.preventDefault();
        useBuilderStore.getState().setPreviewOpen(!useBuilderStore.getState().isPreviewOpen);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // No project selected - show project list
  if (!selectedProjectId) {
    return (
      <div className="h-full flex flex-col bg-[#060703]">
        {/* Top bar with back button */}
        <div className="h-11 flex items-center px-3 border-b border-gray-800/50 bg-[#060703]/95 backdrop-blur-sm">
          <button
            onClick={() => useAppStore.getState().setActiveAgent('dashboard')}
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-gray-800/50 transition-all text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="text-[11px]">Dashboard</span>
          </button>
          <div className="w-px h-4 bg-gray-800 mx-2" />
          <div className="flex items-center gap-1.5">
            <ForgeIcon size={14} color="#9CF35B" />
            <span className="text-xs font-medium text-gray-300">Forge Studio</span>
          </div>
        </div>
        <div className="flex-1 flex overflow-hidden">
          <BuilderSidebar />
          <div className="flex-1">
            <ProjectsList />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[#060703]">
      <BuilderHeader />
      <div className="flex-1 flex overflow-hidden">
        <BuilderSidebar />
        
        <div className="flex-1 overflow-hidden" style={{ minHeight: 0 }}>
          <Group orientation="horizontal" id="forge-layout" className="h-full">
            {/* Chat Panel */}
            <Panel
              id="forge-chat"
              minSize={25}
              defaultSize={40}
            >
              <ChatPanel />
            </Panel>

            <Separator
              className="w-1 bg-gray-800/50 hover:bg-[#9CF35B]/30 transition-colors cursor-col-resize"
            />

            {/* Preview/Code Panel */}
            <Panel
              id="forge-preview"
              minSize={20}
              defaultSize={60}
              style={{ overflow: 'hidden' }}
            >
              <PreviewPanel />
            </Panel>
          </Group>
        </div>
      </div>
    </div>
  );
}
