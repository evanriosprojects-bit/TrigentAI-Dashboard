'use client';

import { useRef, useEffect, useCallback } from 'react';
import { useBuilderStore, type ChatMessage } from '@/lib/builder-store';
import { ForgeMarkdown } from './forge-markdown';
import { StreamingAnimation } from './streaming-animation';
import { User, Bot, Sparkles, Copy, Check, Wand2, ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { useState } from 'react';

export function MessagesList() {
  const { sessions, selectedSessionId, selectedProjectId, updateProjectFiles, projects } = useBuilderStore();
  const session = sessions.find((s) => s.id === selectedSessionId);
  const messages = session?.messages || [];
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.content]);

  const handleFileAction = useCallback(
    (action: 'create' | 'update' | 'delete', path: string, content?: string) => {
      if (!selectedProjectId) return;
      const project = projects.find((p) => p.id === selectedProjectId);
      if (!project) return;

      if (action === 'delete') {
        const files = { ...project.files };
        delete files[path];
        updateProjectFiles(selectedProjectId, files);
      } else if (content) {
        updateProjectFiles(selectedProjectId, { [path]: content });
      }
    },
    [selectedProjectId, projects, updateProjectFiles]
  );

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#9CF35B]/20 to-[#25C6F7]/10 border border-[#9CF35B]/20 flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-[#9CF35B]" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-200">What do you want to build?</h3>
            <p className="text-sm text-gray-500 mt-1">
              Describe your app and Forge will generate the code for you in real-time.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 text-left">
            {[
              'Build a todo app with dark mode',
              'Create a landing page for a SaaS product',
              'Make a dashboard with charts and analytics',
            ].map((prompt) => (
              <button
                key={prompt}
                onClick={() => useBuilderStore.getState().setInputValue(prompt)}
                className="px-4 py-2.5 rounded-lg border border-gray-800/50 text-sm text-gray-400 hover:text-gray-200 hover:bg-gray-800/30 hover:border-[#9CF35B]/20 transition-all text-left"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} onFileAction={handleFileAction} />
      ))}
      <div ref={messagesEndRef} />
    </div>
  );
}

function MessageBubble({
  message,
  onFileAction,
}: {
  message: ChatMessage;
  onFileAction: (action: 'create' | 'update' | 'delete', path: string, content?: string) => void;
}) {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const isEnhanced = isUser && !!message.originalContent;

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`group flex gap-3 max-w-3xl mx-auto ${isUser ? 'justify-end' : ''}`}>
      {!isUser && (
        <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-gradient-to-br from-[#9CF35B]/20 to-[#9CF35B]/5 border border-[#9CF35B]/20 flex items-center justify-center mt-1">
          <Bot className="w-3.5 h-3.5 text-[#9CF35B]" />
        </div>
      )}

      <div className={`flex-1 min-w-0 ${isUser ? 'max-w-[85%]' : ''}`}>
        {/* Header */}
        <div className={`flex items-center gap-2 mb-1 ${isUser ? 'justify-end' : ''}`}>
          <span className="text-xs text-gray-500">
            {isUser ? 'You' : 'Forge'}
          </span>
          {message.model && !isUser && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800/50 text-gray-500">
              {message.model}
            </span>
          )}
          <span className="text-[10px] text-gray-600">
            {format(new Date(message.timestamp), 'h:mm a')}
          </span>
          {/* Copy button (on hover for assistant messages) */}
          {!isUser && !message.isStreaming && (
            <button
              onClick={handleCopy}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded text-gray-500 hover:text-gray-300"
              title="Copy message"
            >
              {copied ? <Check className="w-3 h-3 text-[#9CF35B]" /> : <Copy className="w-3 h-3" />}
            </button>
          )}
        </div>

        {/* Content */}
        <div
          className={`rounded-xl px-4 py-3 ${
            isUser
              ? 'bg-[#9CF35B]/10 border border-[#9CF35B]/20 text-gray-200'
              : 'bg-gray-900/30 border border-gray-800/30'
          }`}
        >
          {isUser ? (
            <div>
              {isEnhanced && (
                <button
                  onClick={() => setShowOriginal(!showOriginal)}
                  className="flex items-center gap-1 text-[10px] text-[#9CF35B]/60 mb-1.5 hover:text-[#9CF35B]/80 transition-colors"
                >
                  <Wand2 className="w-2.5 h-2.5" />
                  <span>Enhanced</span>
                  <ChevronDown className={`w-2.5 h-2.5 transition-transform ${showOriginal ? 'rotate-180' : ''}`} />
                </button>
              )}
              {isEnhanced && showOriginal && (
                <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-gray-800/30 border border-gray-700/30">
                  <p className="text-[11px] text-gray-500 leading-relaxed">
                    <span className="text-gray-600 font-medium">Original: </span>
                    {message.originalContent}
                  </p>
                </div>
              )}
              <p className="text-sm whitespace-pre-wrap">{message.content}</p>
            </div>
          ) : (
            <div>
              {message.isStreaming && !message.content ? (
                <StreamingAnimation variant="initial" />
              ) : (
                <>
                  <ForgeMarkdown content={message.content} onFileAction={onFileAction} />
                  {message.isStreaming && (
                    <div className="mt-2">
                      <StreamingAnimation variant="streaming" />
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* File changes indicator */}
        {message.files && message.files.length > 0 && (
          <div className="flex items-center gap-1.5 mt-1.5 px-1">
            <span className="text-[10px] text-[#9CF35B]/60">
              {message.files.length} file{message.files.length > 1 ? 's' : ''} changed
            </span>
          </div>
        )}
      </div>

      {isUser && (
        <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-gray-800/50 border border-gray-800/50 flex items-center justify-center mt-1">
          <User className="w-3.5 h-3.5 text-gray-400" />
        </div>
      )}
    </div>
  );
}
