'use client';

import { useState, useMemo } from 'react';
import { useBuilderStore } from '@/lib/builder-store';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, FileText, X } from 'lucide-react';

function getLanguageFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'tsx', js: 'javascript', jsx: 'jsx',
    css: 'css', html: 'html', json: 'json', md: 'markdown',
    py: 'python', sql: 'sql', sh: 'bash', yml: 'yaml', yaml: 'yaml',
  };
  return map[ext || ''] || 'text';
}

export function CodeViewer() {
  const { selectedFile, setSelectedFile, selectedProjectId, projects, setPreviewMode } = useBuilderStore();
  const project = projects.find((p) => p.id === selectedProjectId);
  const [copied, setCopied] = useState(false);

  const content = selectedFile && project ? project.files[selectedFile] || '' : '';
  const fileList = project ? Object.keys(project.files).sort() : [];

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!selectedFile) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-[#0a0b04] text-gray-500">
        <FileText className="w-12 h-12 mb-3 opacity-20" />
        <p className="text-sm">Select a file to view code</p>
        <p className="text-xs text-gray-600 mt-1">Use the Files panel or click on a file in chat</p>
        
        {/* Quick file list */}
        {fileList.length > 0 && (
          <div className="mt-6 space-y-1 max-w-xs w-full px-4">
            <p className="text-xs text-gray-600 mb-2">Project files:</p>
            {fileList.map((file) => (
              <button
                key={file}
                onClick={() => setSelectedFile(file)}
                className="w-full text-left px-3 py-1.5 rounded-md text-xs text-gray-400 hover:text-gray-200 hover:bg-gray-800/40 transition-colors truncate"
              >
                {file}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[#0a0b04]">
      {/* File header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800/50 bg-gray-900/20">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-3.5 h-3.5 text-[#9CF35B] flex-shrink-0" />
          <span className="text-xs font-mono text-gray-300 truncate">{selectedFile}</span>
          <span className="text-[10px] text-gray-600 uppercase">{getLanguageFromPath(selectedFile)}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleCopy}
            className="p-1.5 rounded-md hover:bg-gray-800/50 transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#9CF35B]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-gray-400" />
            )}
          </button>
          <button
            onClick={() => {
              setSelectedFile(null);
              setPreviewMode('preview');
            }}
            className="p-1.5 rounded-md hover:bg-gray-800/50 transition-colors"
          >
            <X className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>
      </div>

      {/* Code content */}
      <div className="flex-1 overflow-auto custom-scrollbar">
        <SyntaxHighlighter
          language={getLanguageFromPath(selectedFile)}
          style={oneDark}
          customStyle={{
            margin: 0,
            padding: '16px',
            background: 'transparent',
            fontSize: '12px',
            lineHeight: '1.6',
            minHeight: '100%',
          }}
          showLineNumbers
          lineNumberStyle={{
            color: '#333',
            minWidth: '3em',
            paddingRight: '16px',
          }}
        >
          {content}
        </SyntaxHighlighter>
      </div>

      {/* File tabs (bottom) */}
      {fileList.length > 1 && (
        <div className="flex items-center gap-0.5 px-2 py-1.5 border-t border-gray-800/50 overflow-x-auto custom-scrollbar">
          {fileList.map((file) => {
            const fileName = file.split('/').pop();
            return (
              <button
                key={file}
                onClick={() => setSelectedFile(file)}
                className={`flex-shrink-0 px-2.5 py-1 rounded-md text-[11px] transition-all ${
                  file === selectedFile
                    ? 'bg-[#9CF35B]/10 text-[#9CF35B] border border-[#9CF35B]/20'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/30 border border-transparent'
                }`}
              >
                {fileName}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
