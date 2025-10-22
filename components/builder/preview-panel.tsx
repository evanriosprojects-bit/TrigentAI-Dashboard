'use client';

import { useBuilderStore } from '@/lib/builder-store';
import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  Monitor,
  Tablet,
  Smartphone,
  RefreshCw,
  Code,
  Eye,
  Columns2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { ForgeIcon } from './forge-icon';

// Dynamic imports for client-side only components
const Grainient = dynamic(() => import('./grainient').then((m) => m.Grainient), {
  ssr: false,
});
const SandpackPreviewWrapper = dynamic(() => import('./sandpack-preview'), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center bg-[#080904] text-gray-600 text-sm">
      Initializing preview engine...
    </div>
  ),
});

type DeviceMode = 'desktop' | 'tablet' | 'mobile';

const DEVICE_WIDTHS: Record<DeviceMode, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '375px',
};

export function PreviewPanel() {
  const { previewMode, setPreviewMode, selectedProjectId, projects, selectedFile, isStreaming, selectedSessionId, sessions } = useBuilderStore();
  const project = projects.find((p) => p.id === selectedProjectId);
  const session = sessions.find((s) => s.id === selectedSessionId);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  // Only pass files to Sandpack when streaming completes (prevents constant re-bundling)
  const [committedFiles, setCommittedFiles] = useState<Record<string, string>>({});
  const hasFiles = Object.keys(committedFiles).length > 0;
  const hasHtmlFile = !!committedFiles['index.html'];

  const handleRefresh = () => {
    setPreviewKey((k) => k + 1);
  };

  // Reset committed files when session changes (new chat = fresh preview)
  useEffect(() => {
    if (!selectedSessionId) return;
    // If the current session has no messages, clear the preview
    if (!session || session.messages.length === 0) {
      setCommittedFiles({});
      setPreviewKey((k) => k + 1);
    } else if (project?.files && Object.keys(project.files).length > 0 && !isStreaming) {
      // Existing session with files — load the project files
      setCommittedFiles({ ...project.files });
    }
  }, [selectedSessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update committed files when streaming ends
  useEffect(() => {
    if (!isStreaming && project?.files && Object.keys(project.files).length > 0) {
      setCommittedFiles({ ...project.files });
    }
  }, [project?.files, isStreaming]);

  const deviceIcons: Array<{ mode: DeviceMode; icon: React.ElementType }> = [
    { mode: 'desktop', icon: Monitor },
    { mode: 'tablet', icon: Tablet },
    { mode: 'mobile', icon: Smartphone },
  ];

  return (
    <div className={`h-full flex flex-col bg-[#0a0b04] ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800/50 bg-gray-900/20">
        {/* Left: View mode tabs */}
        <div className="flex items-center gap-1 bg-gray-900/50 rounded-lg p-0.5">
          <button
            onClick={() => setPreviewMode('preview')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition-all ${
              previewMode === 'preview'
                ? 'bg-gray-800 text-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <Eye className="w-3 h-3" />
            Preview
          </button>
          <button
            onClick={() => setPreviewMode('code')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition-all ${
              previewMode === 'code'
                ? 'bg-gray-800 text-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <Code className="w-3 h-3" />
            Code
          </button>
          <button
            onClick={() => setPreviewMode('split')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition-all ${
              previewMode === 'split'
                ? 'bg-gray-800 text-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            Split
          </button>
        </div>

        {/* Center: Device mode (preview only) */}
        {previewMode !== 'code' && (
          <div className="flex items-center gap-0.5">
            {deviceIcons.map(({ mode, icon: Icon }) => (
              <button
                key={mode}
                onClick={() => setDeviceMode(mode)}
                className={`p-1.5 rounded-md transition-all ${
                  deviceMode === mode
                    ? 'text-[#9CF35B] bg-[#9CF35B]/10'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        )}

        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleRefresh}
            className="p-1.5 rounded-md text-gray-500 hover:text-gray-300 hover:bg-gray-800/50 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 rounded-md text-gray-500 hover:text-gray-300 hover:bg-gray-800/50 transition-all"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="relative flex-grow overflow-hidden" style={{ minHeight: 0 }}>
        {/* Streaming overlay — shown any time AI is generating, even before files exist */}
        {isStreaming && !hasFiles && previewMode !== 'code' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#080904]">
            <div className="absolute inset-0 opacity-60">
              <Grainient
                color1="#9CF35B"
                color2="#25C6F7"
                color3="#060703"
                timeSpeed={0.3}
                warpStrength={1.2}
                warpFrequency={4}
                warpSpeed={1.5}
                warpAmplitude={40}
                blendSoftness={0.08}
                rotationAmount={400}
                noiseScale={2.5}
                grainAmount={0.08}
                grainAnimated
                contrast={1.4}
                saturation={1.2}
                zoom={0.85}
              />
            </div>
            <div className="relative z-30 flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#9CF35B]/20 to-[#9CF35B]/5 border border-[#9CF35B]/30 flex items-center justify-center">
                <ForgeIcon size={24} color="#9CF35B" className="opacity-80" />
              </div>
              <p className="text-sm text-gray-300 font-medium animate-pulse">Generating your app...</p>
            </div>
          </div>
        )}

        {previewMode === 'preview' && (
          hasFiles ? (
            hasHtmlFile ? (
              <HtmlPreview html={committedFiles['index.html']} deviceMode={deviceMode} isStreaming={isStreaming} />
            ) : (
              <SandpackPreviewSection files={committedFiles} previewKey={previewKey} deviceMode={deviceMode} isStreaming={isStreaming} />
            )
          ) : !isStreaming ? (
            <EmptyPreview />
          ) : null
        )}
        {previewMode === 'code' && (
          <div className="h-full">
            <CodeViewerInline />
          </div>
        )}
        {previewMode === 'split' && (
          <div className="flex h-full">
            <div className="flex-1 border-r border-gray-800/50">
              {hasFiles && !hasHtmlFile ? (
                <SandpackPreviewSection files={committedFiles} previewKey={previewKey} deviceMode={deviceMode} isStreaming={isStreaming} />
              ) : hasHtmlFile ? (
                <HtmlPreview html={committedFiles['index.html']} deviceMode={deviceMode} isStreaming={isStreaming} />
              ) : !isStreaming ? (
                <EmptyPreview />
              ) : null}
            </div>
            <div className="flex-1">
              <CodeViewerInline />
            </div>
          </div>
        )}
      </div>

      {/* Console */}
      <ConsoleBar />
    </div>
  );
}

// ============ Sub-components ============

// Sandpack-powered preview with device frame and streaming overlay
function SandpackPreviewSection({
  files,
  previewKey,
  deviceMode,
  isStreaming,
}: {
  files: Record<string, string>;
  previewKey: number;
  deviceMode: DeviceMode;
  isStreaming: boolean;
}) {
  return (
    <div className={`h-full w-full bg-[#080904] overflow-hidden relative ${deviceMode !== 'desktop' ? 'flex items-center justify-center' : ''}`}>
      <div
        className="overflow-hidden relative"
        style={{
          width: DEVICE_WIDTHS[deviceMode],
          maxWidth: '100%',
          height: deviceMode === 'desktop' ? '100%' : '85%',
        }}
      >
        <SandpackPreviewWrapper files={files} refreshKey={previewKey} />

        {/* Grainient overlay when streaming */}
        {isStreaming && (
          <div className="absolute inset-0 z-10 pointer-events-none">
            <div className="absolute inset-0 opacity-70">
              <Grainient
                color1="#9CF35B"
                color2="#25C6F7"
                color3="#060703"
                timeSpeed={0.3}
                warpStrength={1.2}
                warpFrequency={4}
                warpSpeed={1.5}
                warpAmplitude={40}
                blendSoftness={0.08}
                rotationAmount={400}
                noiseScale={2.5}
                grainAmount={0.08}
                grainAnimated
                contrast={1.4}
                saturation={1.2}
                zoom={0.85}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Raw HTML preview (for plain index.html projects)
function HtmlPreview({
  html,
  deviceMode,
  isStreaming,
}: {
  html: string;
  deviceMode: DeviceMode;
  isStreaming: boolean;
}) {
  return (
    <div className={`h-full w-full bg-[#080904] overflow-hidden relative ${deviceMode !== 'desktop' ? 'flex items-center justify-center' : ''}`}>
      <div
        className="overflow-hidden relative"
        style={{
          width: DEVICE_WIDTHS[deviceMode],
          maxWidth: '100%',
          height: deviceMode === 'desktop' ? '100%' : '85%',
        }}
      >
        <iframe
          srcDoc={html}
          className="w-full h-full border-0"
          sandbox="allow-scripts allow-same-origin allow-popups"
          title="Preview"
        />
        {isStreaming && (
          <div className="absolute inset-0 z-10 pointer-events-none">
            <div className="absolute inset-0 opacity-70">
              <Grainient
                color1="#9CF35B"
                color2="#25C6F7"
                color3="#060703"
                timeSpeed={0.3}
                warpStrength={1.2}
                warpFrequency={4}
                warpSpeed={1.5}
                warpAmplitude={40}
                blendSoftness={0.08}
                rotationAmount={400}
                noiseScale={2.5}
                grainAmount={0.08}
                grainAnimated
                contrast={1.4}
                saturation={1.2}
                zoom={0.85}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyPreview() {
  return (
    <div className="h-full flex flex-col items-center justify-center bg-[#080904] gap-3">
      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#9CF35B]/15 to-[#9CF35B]/5 border border-[#9CF35B]/20 flex items-center justify-center">
        <ForgeIcon size={24} color="#9CF35B" className="opacity-60" />
      </div>
      <div className="text-center">
        <p className="text-sm text-gray-500">Preview will appear here</p>
        <p className="text-xs text-gray-600 mt-1">Start building to see your app</p>
      </div>
    </div>
  );
}

function CodeViewerInline() {
  const { CodeViewer } = require('./code-viewer');
  return <CodeViewer />;
}

function ConsoleBar() {
  const { consoleEntries, clearConsole } = useBuilderStore();
  const [isOpen, setIsOpen] = useState(false);
  const latest = consoleEntries[consoleEntries.length - 1];

  return (
    <>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 border-t border-gray-800/50 cursor-pointer hover:bg-gray-900/30 transition-colors"
      >
        <span className="text-xs text-gray-500">Console</span>
        {latest && !isOpen && (
          <span className="text-[10px] text-gray-600 truncate max-w-[300px]">{latest.message}</span>
        )}
        <div className="flex-1" />
        {consoleEntries.length > 0 && (
          <span className="text-[10px] px-1 rounded bg-gray-800 text-gray-500">{consoleEntries.length}</span>
        )}
      </div>

      {isOpen && (
        <div className="h-32 overflow-y-auto custom-scrollbar border-t border-gray-800/30 bg-gray-950/50 p-2">
          {consoleEntries.length === 0 ? (
            <p className="text-xs text-gray-600 text-center py-4">No console output</p>
          ) : (
            consoleEntries.map((entry, i) => (
              <div
                key={i}
                className={`text-[11px] font-mono py-0.5 ${
                  entry.type === 'error' ? 'text-red-400' : entry.type === 'warn' ? 'text-yellow-400' : 'text-gray-400'
                }`}
              >
                {entry.message}
              </div>
            ))
          )}
        </div>
      )}
    </>
  );
}


