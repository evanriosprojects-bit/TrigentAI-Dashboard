'use client';

import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, FileText, Package, Trash2, ChevronDown, ChevronRight } from 'lucide-react';

interface ForgeMarkdownProps {
  content: string;
  onFileAction?: (action: 'create' | 'update' | 'delete', path: string, content?: string) => void;
}

// Pre-process content: unwrap forge tags that the AI wrapped in markdown code fences
// The AI sometimes puts forge tags inside ```xml or ```html or ``` blocks
function preprocessContent(raw: string): string {
  // Remove code fences wrapping forge tags: ```xml\n<forge-...>...\n``` → <forge-...>...
  // Also handles ```\n, ```html\n, ```tsx\n etc.
  let result = raw.replace(
    /```(?:xml|html|tsx|jsx|typescript|javascript|text)?\s*\n([\s\S]*?)```/g,
    (_match, inner: string) => {
      // Only unwrap if the inner content contains forge tags
      if (/<forge-(write|delete|add-dependency|chat-summary)/.test(inner)) {
        return inner;
      }
      // Leave non-forge code blocks intact
      return _match;
    }
  );

  // Also handle unclosed forge-write tags during streaming (tag opened but not yet closed)
  // Don't strip these — just let them pass through; the regex below handles partial matches

  return result;
}

// Parse custom <forge-*> tags from AI response
function parseForgeActions(content: string) {
  const processed = preprocessContent(content);
  const actions: Array<{
    type: 'write' | 'delete' | 'dependency' | 'command';
    path?: string;
    content?: string;
    packages?: string;
    command?: string;
  }> = [];

  // Match <forge-write path="...">content</forge-write>
  const writeRegex = /<forge-write\s+path="([^"]+)">([\s\S]*?)<\/forge-write>/g;
  let match;
  while ((match = writeRegex.exec(processed)) !== null) {
    actions.push({ type: 'write', path: match[1], content: match[2] });
  }

  // Match <forge-delete path="..."></forge-delete>
  const deleteRegex = /<forge-delete\s+path="([^"]+)"\s*(?:\/>|><\/forge-delete>)/g;
  while ((match = deleteRegex.exec(processed)) !== null) {
    actions.push({ type: 'delete', path: match[1] });
  }

  // Match <forge-add-dependency packages="..."></forge-add-dependency>
  const depRegex = /<forge-add-dependency\s+packages="([^"]+)"\s*(?:\/>|><\/forge-add-dependency>)/g;
  while ((match = depRegex.exec(processed)) !== null) {
    actions.push({ type: 'dependency', packages: match[1] });
  }

  return actions;
}

// Strip forge tags from content for display (clean markdown only)
function stripForgeTags(content: string): string {
  // First preprocess to unwrap from code fences
  let cleaned = preprocessContent(content);
  // Then strip all forge tags
  cleaned = cleaned
    .replace(/<forge-write\s+path="[^"]+">[\s\S]*?<\/forge-write>/g, '')
    .replace(/<forge-write\s+path="[^"]+">[^]*$/g, '') // unclosed during streaming
    .replace(/<forge-delete\s+path="[^"]+"\s*\/?>/g, '')
    .replace(/<\/forge-delete>/g, '')
    .replace(/<forge-add-dependency\s+packages="[^"]+"\s*\/?>/g, '')
    .replace(/<\/forge-add-dependency>/g, '')
    .replace(/<forge-chat-summary>[\s\S]*?<\/forge-chat-summary>/g, '')
    .replace(/^\s*\n/gm, '') // remove blank lines left over
    .trim();
  return cleaned;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="p-1 rounded hover:bg-gray-700 transition-colors"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-[#9CF35B]" />
      ) : (
        <Copy className="w-3.5 h-3.5 text-gray-400" />
      )}
    </button>
  );
}

// Collapsed file action card — shows file path + applied status (files auto-apply)
function FileActionCard({
  action,
  onFileAction,
}: {
  action: ReturnType<typeof parseForgeActions>[0];
  onFileAction?: ForgeMarkdownProps['onFileAction'];
}) {
  const [expanded, setExpanded] = useState(false);

  if (action.type === 'write') {
    const lineCount = action.content ? action.content.trim().split('\n').length : 0;
    return (
      <div className="rounded-lg border border-gray-800/50 overflow-hidden bg-gray-900/30">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center gap-2 px-3 py-2 bg-gray-800/40 hover:bg-gray-800/60 transition-colors text-left"
        >
          {expanded ? (
            <ChevronDown className="w-3 h-3 text-gray-500 flex-shrink-0" />
          ) : (
            <ChevronRight className="w-3 h-3 text-gray-500 flex-shrink-0" />
          )}
          <FileText className="w-3.5 h-3.5 text-[#9CF35B] flex-shrink-0" />
          <span className="text-xs font-mono text-[#9CF35B] truncate flex-1">{action.path}</span>
          <span className="text-[10px] text-gray-600 flex-shrink-0">{lineCount} lines</span>
          <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
            <span className="text-[10px] px-2 py-0.5 rounded bg-[#9CF35B]/10 text-[#9CF35B]/70">
              Applied
            </span>
            {action.content && <CopyButton text={action.content} />}
          </div>
        </button>
        {expanded && action.content && (
          <div className="max-h-64 overflow-y-auto border-t border-gray-800/50">
            <SyntaxHighlighter
              language={getLanguageFromPath(action.path!)}
              style={oneDark}
              customStyle={{
                margin: 0,
                padding: '12px',
                background: 'transparent',
                fontSize: '12px',
                lineHeight: '1.5',
              }}
              showLineNumbers
              lineNumberStyle={{ color: '#555', minWidth: '2.5em' }}
            >
              {action.content.trim()}
            </SyntaxHighlighter>
          </div>
        )}
      </div>
    );
  }

  if (action.type === 'delete') {
    return (
      <div className="rounded-lg border border-gray-800/50 overflow-hidden bg-gray-900/30">
        <div className="flex items-center gap-2 px-3 py-2">
          <Trash2 className="w-3.5 h-3.5 text-red-400" />
          <span className="text-xs font-mono text-red-400">{action.path}</span>
          <span className="text-xs text-gray-500">— deleted</span>
        </div>
      </div>
    );
  }

  if (action.type === 'dependency') {
    return (
      <div className="rounded-lg border border-gray-800/50 overflow-hidden bg-gray-900/30">
        <div className="flex items-center gap-2 px-3 py-2">
          <Package className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-xs text-blue-400">Install: {action.packages}</span>
        </div>
      </div>
    );
  }

  return null;
}

export function ForgeMarkdown({ content, onFileAction }: ForgeMarkdownProps) {
  const preprocessed = useMemo(() => preprocessContent(content), [content]);
  const actions = useMemo(() => parseForgeActions(content), [content]);
  const cleanContent = useMemo(() => stripForgeTags(content), [content]);

  return (
    <div className="forge-markdown space-y-3">
      {/* Show file actions as cards */}
      {actions.map((action, i) => (
        <FileActionCard key={i} action={action} onFileAction={onFileAction} />
      ))}

      {/* Render regular markdown */}
      {cleanContent && (
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            code({ node, className, children, ...props }) {
              const match = /language-(\w+)/.exec(className || '');
              const codeStr = String(children).replace(/\n$/, '');
              
              if (match) {
                return (
                  <div className="rounded-lg border border-gray-800/50 overflow-hidden my-2">
                    <div className="flex items-center justify-between px-3 py-1.5 bg-gray-800/40 border-b border-gray-800/50">
                      <span className="text-[10px] text-gray-500 font-mono uppercase">{match[1]}</span>
                      <CopyButton text={codeStr} />
                    </div>
                    <SyntaxHighlighter
                      language={match[1]}
                      style={oneDark}
                      customStyle={{
                        margin: 0,
                        padding: '12px',
                        background: 'transparent',
                        fontSize: '12px',
                      }}
                    >
                      {codeStr}
                    </SyntaxHighlighter>
                  </div>
                );
              }

              return (
                <code className="px-1.5 py-0.5 rounded bg-gray-800 text-[#9CF35B] text-xs font-mono" {...props}>
                  {children}
                </code>
              );
            },
            p({ children }) {
              return <p className="text-sm text-gray-300 leading-relaxed">{children}</p>;
            },
            h1({ children }) {
              return <h1 className="text-lg font-bold text-gray-100 mt-4 mb-2">{children}</h1>;
            },
            h2({ children }) {
              return <h2 className="text-base font-semibold text-gray-100 mt-3 mb-1.5">{children}</h2>;
            },
            h3({ children }) {
              return <h3 className="text-sm font-semibold text-gray-200 mt-2 mb-1">{children}</h3>;
            },
            ul({ children }) {
              return <ul className="list-disc list-inside space-y-1 text-sm text-gray-300 ml-2">{children}</ul>;
            },
            ol({ children }) {
              return <ol className="list-decimal list-inside space-y-1 text-sm text-gray-300 ml-2">{children}</ol>;
            },
            li({ children }) {
              return <li className="text-sm text-gray-300">{children}</li>;
            },
            a({ children, href }) {
              return (
                <a href={href} className="text-[#25C6F7] hover:underline" target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            },
            blockquote({ children }) {
              return (
                <blockquote className="border-l-2 border-[#9CF35B]/30 pl-3 text-sm text-gray-400 italic">
                  {children}
                </blockquote>
              );
            },
            table({ children }) {
              return (
                <div className="overflow-x-auto rounded-lg border border-gray-800/50 my-2">
                  <table className="w-full text-xs">{children}</table>
                </div>
              );
            },
            th({ children }) {
              return <th className="px-3 py-2 text-left bg-gray-800/40 text-gray-300 font-medium border-b border-gray-800/50">{children}</th>;
            },
            td({ children }) {
              return <td className="px-3 py-2 text-gray-400 border-b border-gray-800/30">{children}</td>;
            },
          }}
        >
          {cleanContent}
        </ReactMarkdown>
      )}
    </div>
  );
}

function getLanguageFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'tsx',
    js: 'javascript',
    jsx: 'jsx',
    css: 'css',
    html: 'html',
    json: 'json',
    md: 'markdown',
    py: 'python',
    sql: 'sql',
    sh: 'bash',
    yml: 'yaml',
    yaml: 'yaml',
    toml: 'toml',
    env: 'bash',
  };
  return map[ext || ''] || 'text';
}

export { parseForgeActions, stripForgeTags };
