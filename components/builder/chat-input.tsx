'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useBuilderStore } from '@/lib/builder-store';
import { parseForgeActions } from './forge-markdown';
import { ModelSelector } from './model-selector';
import { ChatModeSelector } from './chat-mode-selector';
import { TokenBar, estimateTokens } from './token-bar';
import { SuggestionButtons } from './suggestion-buttons';
import {
  SendHorizontal,
  StopCircle,
  Paperclip,
  Info,
  AlertTriangle,
  X,
} from 'lucide-react';

export function ChatInput() {
  const {
    inputValue,
    setInputValue,
    isStreaming,
    setIsStreaming,
    selectedSessionId,
    selectedProjectId,
    addMessage,
    setStreamingMessage,
    finalizeStreamingMessage,
    chatMode,
    setChatMode,
    selectedModel,
    projects,
    sessions,
    updateProjectFiles,
    showTokenBar,
    setTokenCount,
    autoEnhance,
    setAutoEnhance,
  } = useBuilderStore();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [inputValue]);

  // Focus on mount and session change
  useEffect(() => {
    textareaRef.current?.focus();
  }, [selectedSessionId]);

  // Update token count on input change
  useEffect(() => {
    const session = sessions.find((s) => s.id === selectedSessionId);
    const project = projects.find((p) => p.id === selectedProjectId);
    const contextWindow = selectedModel?.contextWindow || 128000;

    const inputTokens = estimateTokens(inputValue);
    const messageHistoryTokens = (session?.messages || []).reduce(
      (sum, m) => sum + estimateTokens(m.content), 0
    );
    const codebaseTokens = project
      ? Object.values(project.files).reduce((sum, c) => sum + estimateTokens(c), 0)
      : 0;
    const systemPromptTokens = estimateTokens('system prompt placeholder').valueOf() + 500; // ~500 for system prompt
    const totalTokens = inputTokens + messageHistoryTokens + codebaseTokens + systemPromptTokens;

    setTokenCount({
      inputTokens,
      messageHistoryTokens,
      codebaseTokens,
      systemPromptTokens,
      contextWindow,
      totalTokens,
      percentage: (totalTokens / contextWindow) * 100,
    });
  }, [inputValue, selectedSessionId, selectedProjectId, selectedModel, sessions, projects, setTokenCount]);

  // Keyboard shortcut: Cmd+. to cycle modes
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '.' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        const modes: Array<'build' | 'ask' | 'agent'> = ['build', 'ask', 'agent'];
        const currentIndex = modes.indexOf(chatMode);
        setChatMode(modes[(currentIndex + 1) % modes.length]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [chatMode, setChatMode]);

  const [isEnhancing, setIsEnhancing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showEnhanceTooltip, setShowEnhanceTooltip] = useState(false);

  const handleSend = useCallback(async () => {
    if (!inputValue.trim() || !selectedSessionId || !selectedModel || isStreaming) return;

    // Clear any previous error
    setErrorMessage(null);

    const userMessage = inputValue.trim();
    setInputValue('');

    // Auto-enhance the prompt if enabled and in build mode
    let messageToSend = userMessage;
    let originalContent: string | undefined;

    if (autoEnhance && chatMode === 'build' && userMessage.length > 10) {
      setIsEnhancing(true);
      try {
        const enhanceRes = await fetch('/api/builder/enhance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: userMessage }),
        });
        if (enhanceRes.ok) {
          const { enhanced } = await enhanceRes.json();
          if (enhanced && enhanced !== userMessage) {
            originalContent = userMessage;
            messageToSend = enhanced;
          }
        } else {
          // Enhancement failed, show non-blocking warning but continue with original
          console.warn('Auto-enhance failed, using original prompt');
        }
      } catch (err) {
        // Enhancement failed, use original — non-blocking
        console.warn('Auto-enhance error:', err);
      }
      setIsEnhancing(false);
    }

    // Add user message (with original if enhanced)
    addMessage(selectedSessionId, {
      role: 'user',
      content: messageToSend,
      ...(originalContent ? { originalContent } : {}),
    });

    // Get project context
    const project = projects.find((p) => p.id === selectedProjectId);
    const fileContext = project
      ? Object.entries(project.files)
          .map(([path, content]) => `<file path="${path}">\n${content}\n</file>`)
          .join('\n\n')
      : '';

    // Start streaming
    setIsStreaming(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/builder/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageToSend,
          model: selectedModel.apiName,
          provider: selectedModel.provider,
          mode: chatMode,
          projectFiles: fileContext,
          projectName: project?.name || 'Untitled',
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text();
        let friendlyError = 'Something went wrong. Please try again.';
        if (response.status === 429) {
          friendlyError = 'Rate limit exceeded. Please wait a moment and try again.';
        } else if (response.status === 401 || response.status === 403) {
          friendlyError = 'Authentication failed. Please check your API key in settings.';
        } else if (response.status === 500) {
          friendlyError = 'Server error. The AI service may be temporarily unavailable.';
        } else if (response.status === 503) {
          friendlyError = 'Service unavailable. Please try again in a few moments.';
        }
        throw new Error(friendlyError);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response received from the server.');

      const decoder = new TextDecoder();
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') break;
            try {
              const parsed = JSON.parse(data);
              if (parsed.text) {
                accumulated += parsed.text;
                setStreamingMessage(selectedSessionId, accumulated, selectedModel.displayName);
              }
            } catch {
              // Skip unparseable
            }
          }
        }
      }

      // Parse and auto-apply file changes
      const actions = parseForgeActions(accumulated);
      const fileChanges = actions
        .filter((a) => a.type === 'write' && a.path && a.content)
        .map((a) => ({ path: a.path!, content: a.content!, action: 'create' as const }));

      if (selectedProjectId && fileChanges.length > 0) {
        const newFiles: Record<string, string> = {};
        fileChanges.forEach((change) => {
          newFiles[change.path] = change.content;
        });
        updateProjectFiles(selectedProjectId, newFiles);
      }

      const deletions = actions.filter((a) => a.type === 'delete' && a.path);
      if (selectedProjectId && deletions.length > 0) {
        const currentProject = projects.find((p) => p.id === selectedProjectId);
        if (currentProject) {
          const files = { ...currentProject.files };
          deletions.forEach((d) => delete files[d.path!]);
          updateProjectFiles(selectedProjectId, files);
        }
      }

      finalizeStreamingMessage(selectedSessionId, fileChanges.length > 0 ? fileChanges : undefined);
    } catch (err: any) {
      if (err.name === 'AbortError') {
        finalizeStreamingMessage(selectedSessionId);
      } else {
        console.error('Chat error:', err);
        const errMsg = err.message || 'An unexpected error occurred. Please try again.';
        setErrorMessage(errMsg);
        setStreamingMessage(selectedSessionId, `Error: ${errMsg}`, 'error');
        finalizeStreamingMessage(selectedSessionId);
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  }, [
    inputValue, selectedSessionId, selectedModel, isStreaming, chatMode, autoEnhance,
    selectedProjectId, projects, setInputValue, addMessage, setIsStreaming,
    setStreamingMessage, finalizeStreamingMessage, updateProjectFiles,
  ]);

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  }, [setIsStreaming]);

  const handleRetry = useCallback(() => {
    const session = sessions.find((s) => s.id === selectedSessionId);
    if (!session) return;
    // Find last user message and re-send
    const lastUserMsg = [...session.messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      setInputValue(lastUserMsg.content);
      // Trigger send on next tick
      setTimeout(() => handleSend(), 50);
    }
  }, [sessions, selectedSessionId, setInputValue, handleSend]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-gray-800/50 bg-[#060703]">
      {/* Suggestion buttons (after AI response) */}
      <SuggestionButtons onRetry={handleRetry} />

      {/* Token bar (toggleable) */}
      <TokenBar />

      {/* Error banner */}
      {errorMessage && (
        <div className="mx-3 mt-2 flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20">
          <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-red-300 flex-1">{errorMessage}</p>
          <button
            onClick={() => setErrorMessage(null)}
            className="p-0.5 rounded hover:bg-red-500/20 text-red-400 transition-colors flex-shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Input container */}
      <div className="px-3 pb-3 pt-2">
        {/* Auto-enhance toggle */}
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-2">
            {/* Toggle switch */}
            <button
              onClick={() => setAutoEnhance(!autoEnhance)}
              className="relative flex items-center"
              aria-label="Toggle auto-enhance"
            >
              <div
                className={`w-8 h-[18px] rounded-full transition-colors duration-200 ${
                  autoEnhance ? 'bg-[#9CF35B]/30' : 'bg-gray-700/50'
                }`}
              >
                <div
                  className={`absolute top-[2px] w-[14px] h-[14px] rounded-full transition-all duration-200 ${
                    autoEnhance
                      ? 'left-[16px] bg-[#9CF35B]'
                      : 'left-[2px] bg-gray-500'
                  }`}
                />
              </div>
            </button>
            <span className={`text-[11px] transition-colors ${autoEnhance ? 'text-[#9CF35B]' : 'text-gray-500'}`}>
              Auto-Enhance
            </span>
            {/* Info icon with tooltip */}
            <div className="relative">
              <button
                onMouseEnter={() => setShowEnhanceTooltip(true)}
                onMouseLeave={() => setShowEnhanceTooltip(false)}
                className="p-0.5 rounded text-gray-600 hover:text-gray-400 transition-colors"
              >
                <Info className="w-3 h-3" />
              </button>
              {showEnhanceTooltip && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700/50 shadow-xl z-50 w-56 pointer-events-none">
                  <p className="text-[11px] text-gray-300 leading-relaxed">
                    Automatically enhances your prompt with specific technical details, UI patterns, and design best practices before sending to the AI for better results.
                  </p>
                  <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-800 border-r border-b border-gray-700/50 rotate-45 -mt-1" />
                </div>
              )}
            </div>
          </div>
          {isEnhancing && (
            <span className="text-[10px] text-[#9CF35B]/70 animate-pulse">Enhancing prompt...</span>
          )}
        </div>

        <div className="relative bg-gray-900/40 rounded-xl border border-gray-800/50 focus-within:border-[#9CF35B]/30 transition-colors">
          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              !selectedModel
                ? 'Select a model below to start...'
                : chatMode === 'ask'
                  ? 'Ask a question about your app...'
                  : 'Describe what you want to build...'
            }
            disabled={isStreaming}
            rows={1}
            className="w-full bg-transparent text-sm text-gray-200 placeholder-gray-600 px-4 pt-3 pb-2 resize-none outline-none custom-scrollbar max-h-[200px] min-h-[44px]"
          />

          {/* Controls row — below textarea, inside the container but not clipped */}
          <div className="flex items-center justify-between px-2 pb-2">
            {/* Left: Mode + Model + Attach */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <ChatModeSelector />
              <ModelSelector />

              {/* Attach File button */}
              <button
                className="flex items-center gap-1 h-7 px-2 rounded-md border border-gray-700/50 bg-gray-800/30 hover:bg-gray-800/60 transition-all text-xs text-gray-500 hover:text-gray-300"
                title="Attach file (coming soon)"
              >
                <Paperclip className="w-3 h-3" />
              </button>
            </div>

            {/* Right: Send / Stop */}
            <div className="flex items-center gap-1">
              {isStreaming ? (
                <button
                  onClick={handleStop}
                  className="flex items-center justify-center w-8 h-8 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                >
                  <StopCircle className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleSend}
                  disabled={!inputValue.trim() || !selectedModel}
                  className={`flex items-center justify-center w-8 h-8 rounded-lg transition-all ${
                    inputValue.trim() && selectedModel
                      ? 'bg-[#9CF35B]/10 text-[#9CF35B] hover:bg-[#9CF35B]/20'
                      : 'text-gray-600 cursor-not-allowed'
                  }`}
                >
                  <SendHorizontal className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Help text */}
        <div className="flex items-center justify-between mt-1 px-1">
          <span className="text-[10px] text-gray-600">
            {selectedModel
              ? `${selectedModel.displayName} · ${selectedModel.contextWindow >= 1000000 ? `${(selectedModel.contextWindow / 1000000).toFixed(0)}M` : `${(selectedModel.contextWindow / 1000).toFixed(0)}K`} context`
              : 'No model selected'}
          </span>
          <span className="text-[10px] text-gray-600">
            ⇧Enter new line · ⌘. mode
          </span>
        </div>
      </div>
    </div>
  );
}
