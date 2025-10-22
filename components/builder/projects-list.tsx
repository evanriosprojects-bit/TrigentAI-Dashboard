'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useBuilderStore, type BuilderProject } from '@/lib/builder-store';
import { parseForgeActions } from './forge-markdown';
import { ModelSelector } from './model-selector';
import { ForgeIcon } from './forge-icon';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Trash2,
  Clock,
  FolderOpen,
  Rocket,
  X,
  SendHorizontal,
  Zap,
  Globe,
  ShoppingCart,
  BarChart3,
  MessageSquare,
  Palette,
} from 'lucide-react';
import { format } from 'date-fns';

interface NewProjectDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NewProjectDialog({ isOpen, onClose }: NewProjectDialogProps) {
  const { createProject } = useBuilderStore();
  const [name, setName] = useState('');
  const [framework, setFramework] = useState<BuilderProject['framework']>('react');

  const frameworks = [
    { id: 'react' as const, label: 'React', desc: 'Component-based SPA', icon: '⚛' },
    { id: 'nextjs' as const, label: 'Next.js', desc: 'Full-stack framework', icon: '▲' },
    { id: 'html' as const, label: 'HTML/CSS', desc: 'Static website', icon: '◇' },
    { id: 'vue' as const, label: 'Vue', desc: 'Progressive framework', icon: '💚' },
  ];

  const handleCreate = () => {
    if (!name.trim()) return;
    createProject(name.trim(), framework);
    setName('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg bg-[#0a0b04] rounded-2xl border border-gray-800/50 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800/50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#9CF35B]/20 to-[#9CF35B]/5 border border-[#9CF35B]/20 flex items-center justify-center">
                <Rocket className="w-4 h-4 text-[#9CF35B]" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-gray-100">Create New App</h2>
                <p className="text-xs text-gray-500">Tell Forge what to build</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-800/50 text-gray-500 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="px-6 py-5 space-y-5">
            {/* Project name */}
            <div>
              <label className="text-xs text-gray-400 mb-1.5 block">Project Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Awesome App"
                className="w-full px-3 py-2.5 rounded-lg bg-transparent border border-gray-800 text-sm text-gray-200 placeholder-gray-600 outline-none focus:border-[#9CF35B]/50 transition-colors"
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
            </div>

            {/* Framework selection */}
            <div>
              <label className="text-xs text-gray-400 mb-1.5 block">Framework</label>
              <div className="grid grid-cols-2 gap-2">
                {frameworks.map((fw) => (
                  <button
                    key={fw.id}
                    onClick={() => setFramework(fw.id)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-all ${
                      framework === fw.id
                        ? 'bg-[#9CF35B]/5 border-[#9CF35B]/30 text-gray-200'
                        : 'border-gray-800/50 text-gray-400 hover:bg-gray-800/20 hover:border-gray-700'
                    }`}
                  >
                    <span className="text-lg">{fw.icon}</span>
                    <div>
                      <p className="text-sm font-medium">{fw.label}</p>
                      <p className="text-[10px] text-gray-500">{fw.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-800/50 bg-gray-900/10">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-gray-400 hover:text-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={!name.trim()}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                name.trim()
                  ? 'bg-[#9CF35B] text-black hover:bg-[#8DE34A]'
                  : 'bg-gray-800 text-gray-500 cursor-not-allowed'
              }`}
            >
              <Rocket className="w-3.5 h-3.5" />
              Create App
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export function ProjectsList() {
  const {
    projects,
    selectedProjectId,
    deleteProject,
    createProject,
    selectedModel,
    isStreaming,
    setIsStreaming,
    setStreamingMessage,
    finalizeStreamingMessage,
    updateProjectFiles,
    addMessage,
  } = useBuilderStore();
  const [showNewProject, setShowNewProject] = useState(false);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [isQuickStarting, setIsQuickStarting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { setActiveAgent } = require('@/lib/store').useAppStore();

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
    }
  }, [quickPrompt]);

  // Starter templates
  const starters = [
    { icon: Globe, label: 'Landing Page', prompt: 'Build a modern dark-themed landing page with hero section, features grid, testimonials, and a call-to-action. Use smooth animations.' },
    { icon: ShoppingCart, label: 'E-commerce', prompt: 'Build a product catalog page with a search bar, grid of product cards with images, prices, and add-to-cart buttons. Include a floating cart.' },
    { icon: BarChart3, label: 'Dashboard', prompt: 'Build an analytics dashboard with a sidebar nav, stat cards at the top, a line chart, a bar chart, and a recent activity table.' },
    { icon: MessageSquare, label: 'Chat App', prompt: 'Build a chat application UI with a contacts sidebar, message thread area with bubbles, and a message input box with send button.' },
    { icon: Palette, label: 'Portfolio', prompt: 'Build a creative portfolio site with a hero intro section, project gallery with hover effects, about section, and contact form.' },
    { icon: Zap, label: 'SaaS Pricing', prompt: 'Build a SaaS pricing page with 3 tiers (Free, Pro, Enterprise), feature comparison table, toggle for monthly/yearly, and FAQ accordion.' },
  ];

  // Quick start: auto-create project from prompt and start building
  const handleQuickStart = useCallback(async (prompt?: string) => {
    const message = (prompt || quickPrompt).trim();
    if (!message || !selectedModel || isQuickStarting) return;

    setIsQuickStarting(true);
    setQuickPrompt('');

    // Derive project name from the prompt (first ~30 chars or first sentence)
    const projectName = message.length > 40
      ? message.slice(0, 40).replace(/\s+\S*$/, '') + '...'
      : message;

    // Create project + session
    const project = createProject(projectName, 'react');
    const sessionId = useBuilderStore.getState().selectedSessionId;
    if (!sessionId) { setIsQuickStarting(false); return; }

    // Add user message
    addMessage(sessionId, { role: 'user', content: message });

    // Build file context
    const fileContext = Object.entries(project.files)
      .map(([path, content]) => `<file path="${path}">\n${content}\n</file>`)
      .join('\n\n');

    // Start streaming
    setIsStreaming(true);
    const controller = new AbortController();

    try {
      const response = await fetch('/api/builder/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          model: selectedModel.apiName,
          provider: selectedModel.provider,
          mode: 'build',
          projectFiles: fileContext,
          projectName: project.name,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API error ${response.status}: ${errText}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');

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
                setStreamingMessage(sessionId, accumulated, selectedModel.displayName);
              }
            } catch {}
          }
        }
      }

      // Parse and auto-apply file changes
      const actions = parseForgeActions(accumulated);
      const fileChanges = actions
        .filter((a) => a.type === 'write' && a.path && a.content)
        .map((a) => ({ path: a.path!, content: a.content!, action: 'create' as const }));

      if (fileChanges.length > 0) {
        const newFiles: Record<string, string> = {};
        fileChanges.forEach((change) => { newFiles[change.path] = change.content; });
        updateProjectFiles(project.id, newFiles);
      }

      finalizeStreamingMessage(sessionId, fileChanges.length > 0 ? fileChanges : undefined);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Quick start error:', err);
        setStreamingMessage(
          sessionId,
          `Error: ${err.message || 'Failed to get response'}. Check your API key and try again.`,
          'error'
        );
      }
      finalizeStreamingMessage(sessionId);
    } finally {
      setIsStreaming(false);
      setIsQuickStarting(false);
    }
  }, [quickPrompt, selectedModel, isQuickStarting, createProject, addMessage, setIsStreaming, setStreamingMessage, finalizeStreamingMessage, updateProjectFiles]);

  return (
    <>
      <div className="h-full flex flex-col bg-[#060703]">
        {/* Header */}
        <div className="px-6 pt-10 pb-2 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#9CF35B]/20 to-[#25C6F7]/10 border border-[#9CF35B]/20 flex items-center justify-center mb-4">
            <ForgeIcon size={32} color="#9CF35B" />
          </div>
          <h1 className="text-2xl font-bold text-gray-100 mb-1">What do you want to build?</h1>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            Describe your app and Forge will create it for you instantly.
          </p>
        </div>

        {/* Quick Start Input */}
        <div className="px-6 py-4 max-w-2xl mx-auto w-full">
          <div className="relative bg-gray-900/40 rounded-xl border border-gray-800/50 focus-within:border-[#9CF35B]/30 transition-colors">
            <textarea
              ref={textareaRef}
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleQuickStart();
                }
              }}
              placeholder="Build a modern portfolio website with..."
              disabled={isQuickStarting || !selectedModel}
              rows={2}
              className="w-full bg-transparent text-sm text-gray-200 placeholder-gray-600 px-4 pt-3 pb-2 resize-none outline-none custom-scrollbar max-h-[160px] min-h-[56px]"
            />
            <div className="flex items-center justify-between px-3 pb-2">
              <div className="flex items-center gap-1.5">
                <ModelSelector dropDirection="down" />
              </div>
              <button
                onClick={() => handleQuickStart()}
                disabled={!quickPrompt.trim() || !selectedModel || isQuickStarting}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  quickPrompt.trim() && selectedModel && !isQuickStarting
                    ? 'bg-[#9CF35B] text-black hover:bg-[#8DE34A]'
                    : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                }`}
              >
                {isQuickStarting ? (
                  <>
                    <div className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                    Building...
                  </>
                ) : (
                  <>
                    <SendHorizontal className="w-3 h-3" />
                    Build
                  </>
                )}
              </button>
            </div>
          </div>

          {!selectedModel && (
            <p className="text-[11px] text-amber-500/70 mt-2 text-center">
              Select a model above to get started. Google Gemini is available with your API key.
            </p>
          )}
        </div>

        {/* Starter Templates */}
        <div className="px-6 max-w-2xl mx-auto w-full">
          <p className="text-[11px] text-gray-600 mb-2 uppercase tracking-wide">Quick Start Templates</p>
          <div className="grid grid-cols-3 gap-2">
            {starters.map((s) => (
              <button
                key={s.label}
                onClick={() => {
                  setQuickPrompt(s.prompt);
                  textareaRef.current?.focus();
                }}
                disabled={isQuickStarting}
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-gray-800/30 bg-gray-900/20 text-left hover:bg-gray-800/30 hover:border-gray-700/50 transition-all group"
              >
                <s.icon className="w-4 h-4 text-gray-500 group-hover:text-[#9CF35B] transition-colors shrink-0" />
                <span className="text-xs text-gray-400 group-hover:text-gray-200 transition-colors">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Divider */}
        {projects.length > 0 && (
          <div className="px-6 max-w-2xl mx-auto w-full mt-6">
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-800/50" />
              <span className="text-[11px] text-gray-600 uppercase tracking-wide">Previous Projects</span>
              <div className="flex-1 h-px bg-gray-800/50" />
            </div>
          </div>
        )}

        {/* Projects list */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-4 max-w-2xl mx-auto w-full space-y-2">
          {[...projects].reverse().map((project) => (
            <div
              key={project.id}
              onClick={() => {
                useBuilderStore.getState().selectedProjectId !== project.id &&
                  useBuilderStore.setState({ selectedProjectId: project.id });
                const sessions = useBuilderStore.getState().sessions.filter((s) => s.projectId === project.id);
                if (sessions.length > 0) {
                  useBuilderStore.setState({ selectedSessionId: sessions[sessions.length - 1].id });
                }
              }}
              className={`group flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                project.id === selectedProjectId
                  ? 'bg-[#9CF35B]/5 border-[#9CF35B]/20'
                  : 'border-gray-800/30 hover:bg-gray-800/20 hover:border-gray-700/50'
              }`}
            >
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-gray-800 to-gray-900 border border-gray-700/50 flex items-center justify-center text-sm">
                {project.framework === 'react' ? '⚛' : project.framework === 'nextjs' ? '▲' : project.framework === 'vue' ? '💚' : '◇'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-200 truncate">{project.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <Clock className="w-3 h-3 text-gray-600" />
                  <span className="text-[11px] text-gray-500">
                    {format(new Date(project.updatedAt), 'MMM d, h:mm a')}
                  </span>
                  <span className="text-[11px] text-gray-600">
                    · {Object.keys(project.files).length} files
                  </span>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteProject(project.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/10 text-gray-600 hover:text-red-400 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <NewProjectDialog isOpen={showNewProject} onClose={() => setShowNewProject(false)} />
    </>
  );
}
