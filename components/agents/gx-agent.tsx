'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Button, ScrollShadow } from '@heroui/react';
import {
  Send, Plus, Trash2, PanelLeftClose, PanelLeft, Bot, Sparkles,
  ChevronDown, ChevronRight, TrendingUp, Target, Globe, BarChart2, Zap,
  Edit2, Check,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/lib/store';
import { generateId } from '@/lib/utils';
import AILoadingState from '@/components/ui/ai-loading-state';
import { ConnectorDropdown } from '@/components/ui/connector-dropdown';

// ---- Markdown renderer ----
const MarkdownMessage = ({ content }: { content: string }) => (
  <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    components={{
      h1: ({ children }) => <h1 className="text-xl font-bold mt-4 mb-2 text-white">{children}</h1>,
      h2: ({ children }) => <h2 className="text-lg font-semibold mt-4 mb-2 text-white">{children}</h2>,
      h3: ({ children }) => <h3 className="text-base font-semibold mt-3 mb-1.5 text-white">{children}</h3>,
      h4: ({ children }) => <h4 className="text-sm font-semibold mt-3 mb-1 text-neutral-700 dark:text-neutral-200">{children}</h4>,
      p: ({ children }) => <p className="mb-2 leading-relaxed text-neutral-700 dark:text-neutral-200">{children}</p>,
      strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
      em: ({ children }) => <em className="italic text-neutral-400 dark:text-neutral-300">{children}</em>,
      ul: ({ children }) => <ul className="list-disc list-inside my-2 space-y-1 text-neutral-700 dark:text-neutral-200">{children}</ul>,
      ol: ({ children }) => <ol className="list-decimal list-inside my-2 space-y-1 text-neutral-700 dark:text-neutral-200">{children}</ol>,
      li: ({ children }) => <li className="ml-2 leading-relaxed">{children}</li>,
      blockquote: ({ children }) => (
        <blockquote className="border-l-2 border-[#22C55E]/60 pl-4 my-3 text-neutral-400 dark:text-neutral-400 italic">{children}</blockquote>
      ),
      code: ({ className, children, ...props }) => {
        const isBlock = className?.includes('language-');
        if (isBlock) {
          return (
            <pre className="bg-[#0a0b0f] border border-black/[0.10] dark:border-white/[0.08] rounded-lg p-4 my-3 overflow-x-auto">
              <code className="text-sm text-[#22C55E] font-mono whitespace-pre">{children}</code>
            </pre>
          );
        }
        return (
          <code className="bg-black/[0.08] dark:bg-white/[0.08] px-1.5 py-0.5 rounded text-[#22C55E] text-sm font-mono" {...props}>
            {children}
          </code>
        );
      },
      table: ({ children }) => (
        <div className="overflow-x-auto my-3">
          <table className="w-full text-sm border-collapse">{children}</table>
        </div>
      ),
      thead: ({ children }) => <thead className="border-b border-black/[0.12] dark:border-white/[0.1]">{children}</thead>,
      th: ({ children }) => <th className="px-3 py-2 text-left font-semibold text-white text-xs uppercase tracking-wider">{children}</th>,
      td: ({ children }) => <td className="px-3 py-2 text-neutral-400 dark:text-neutral-300 border-b border-white/[0.04]">{children}</td>,
      tr: ({ children }) => <tr className="hover:bg-black/[0.02] dark:bg-white/[0.02] transition-colors">{children}</tr>,
      a: ({ href, children }) => (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#22C55E] hover:underline">
          {children}
        </a>
      ),
      hr: () => <hr className="border-black/[0.10] dark:border-white/[0.08] my-4" />,
    }}
  >
    {content}
  </ReactMarkdown>
);

// ---- Types ----
interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  mode: 'research' | 'strategy' | 'acquisition';
  messages: ChatMessage[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  metadata?: { mode?: string; latency_ms?: number; source?: string };
}

// ---- Constants ----
const MODES = {
  research: {
    name: 'Market Research',
    icon: Globe,
    color: '#22C55E',
    description: 'Market sizing, competitive analysis, trend research',
  },
  strategy: {
    name: 'Growth Strategy',
    icon: TrendingUp,
    color: '#F59E0B',
    description: 'AARRR frameworks, growth roadmaps, OKR alignment',
  },
  acquisition: {
    name: 'Customer Acquisition',
    icon: Target,
    color: '#10B981',
    description: 'Channels, funnels, retention playbooks',
  },
} as const;

const QUICK_ACTIONS: Record<string, { label: string; prompt: string }[]> = {
  research: [
    { label: 'Size my market', prompt: 'Help me do a TAM/SAM/SOM analysis for my business.' },
    { label: 'Competitive landscape', prompt: 'Map out my top competitors and their positioning.' },
    { label: 'Industry trends', prompt: 'What are the biggest emerging trends in my industry?' },
    { label: "SWOT analysis", prompt: 'Run a SWOT analysis for my company.' },
  ],
  strategy: [
    { label: 'Growth roadmap', prompt: 'Build me a 90-day growth roadmap.' },
    { label: 'AARRR audit', prompt: 'Audit my AARRR metrics and identify the biggest bottleneck.' },
    { label: 'Growth loops', prompt: 'Design a viral growth loop for my product.' },
    { label: 'North Star metric', prompt: 'Help me define my North Star metric.' },
  ],
  acquisition: [
    { label: 'Best channels', prompt: 'Which acquisition channels should I focus on for my stage?' },
    { label: 'Reduce churn', prompt: 'Build a churn reduction playbook for my business.' },
    { label: 'Referral program', prompt: 'Design a referral program that actually works.' },
    { label: 'Optimize LTV:CAC', prompt: 'How can I improve my LTV:CAC ratio?' },
  ],
};

const STORAGE_KEY = 'trigentai-gx-sessions';

function loadSessions(): ChatSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveSessions(sessions: ChatSession[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
}

// ---- Main Component ----
export function GXAgent() {
  const { user } = useAuthStore();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [activeMode, setActiveMode] = useState<'research' | 'strategy' | 'acquisition'>('research');
  const [deleteConfirmSessionId, setDeleteConfirmSessionId] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [expandedGroups, setExpandedGroups] = useState({
    research: true,
    strategy: true,
    acquisition: true,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load sessions on mount
  useEffect(() => {
    const loaded = loadSessions();
    setSessions(loaded);
  }, []);

  // Auto-scroll — instant when loading history, smooth for new messages
  const prevMessagesLengthRef = useRef(0);
  useEffect(() => {
    const behavior = messages.length > prevMessagesLengthRef.current + 1 ? 'instant' : 'smooth';
    prevMessagesLengthRef.current = messages.length;
    messagesEndRef.current?.scrollIntoView({ behavior: behavior as ScrollBehavior });
  }, [messages, isProcessing]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [inputValue]);

  const createSession = useCallback(async () => {
    if (!user) return;

    try {
      const res = await fetch('/api/agent/gx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_session', userId: user.id }),
      });
      const data = await res.json();
      const dbSession = data.session;

      const newSession: ChatSession = {
        id: dbSession?.id || `local-${Date.now()}`,
        title: `GX Session ${new Date().toLocaleDateString()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        mode: activeMode,
        messages: [],
      };

      const updated = [newSession, ...sessions];
      setSessions(updated);
      saveSessions(updated);
      setActiveSession(newSession);
      setMessages([]);
      setActiveMode(newSession.mode);
    } catch {
      const newSession: ChatSession = {
        id: `local-${Date.now()}`,
        title: `GX Session ${new Date().toLocaleDateString()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        mode: activeMode,
        messages: [],
      };
      const updated = [newSession, ...sessions];
      setSessions(updated);
      saveSessions(updated);
      setActiveSession(newSession);
      setMessages([]);
    }
  }, [user, sessions, activeMode]);

  const selectSession = useCallback((session: ChatSession) => {
    setActiveSession(session);
    setMessages(session.messages || []);
    setActiveMode(session.mode);
    setDeleteConfirmSessionId(null);
    // Close sidebar on mobile after selecting a session
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, []);

  const deleteSession = useCallback(
    (sessionId: string) => {
      const updated = sessions.filter((s) => s.id !== sessionId);
      setSessions(updated);
      saveSessions(updated);
      if (activeSession?.id === sessionId) {
        setActiveSession(null);
        setMessages([]);
      }
      setDeleteConfirmSessionId(null);
    },
    [sessions, activeSession],
  );

  const saveSessionTitle = useCallback(() => {
    if (!editingSessionId || !editingTitle.trim()) {
      setEditingSessionId(null);
      return;
    }
    const updated = sessions.map(s =>
      s.id === editingSessionId ? { ...s, title: editingTitle.trim() } : s
    );
    setSessions(updated);
    saveSessions(updated);
    if (activeSession?.id === editingSessionId) {
      setActiveSession(prev => prev ? { ...prev, title: editingTitle.trim() } : null);
    }
    setEditingSessionId(null);
    setEditingTitle('');
  }, [editingSessionId, editingTitle, sessions, activeSession]);

  const sendMessage = useCallback(async () => {
    const content = inputValue.trim();
    if (!content || isProcessing || !user) return;

    let session = activeSession;
    if (!session) {
      // Auto-create session
      const newSession: ChatSession = {
        id: `local-${Date.now()}`,
        title: content.slice(0, 50),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        mode: activeMode,
        messages: [],
      };
      const updated = [newSession, ...sessions];
      setSessions(updated);
      saveSessions(updated);
      setActiveSession(newSession);
      session = newSession;
    }

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInputValue('');
    setIsProcessing(true);

    // Update session title from first message
    if (session.messages.length === 0) {
      const updatedSession = { ...session, title: content.slice(0, 50), messages: updatedMessages };
      setSessions((prev) => {
        const next = prev.map((s) => (s.id === session!.id ? updatedSession : s));
        saveSessions(next);
        return next;
      });
      setActiveSession(updatedSession);
      session = updatedSession;
    }

    try {
      const res = await fetch('/api/agent/gx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          userId: user.id,
          sessionId: session.id,
          message: content,
          mode: activeMode,
        }),
      });

      const responseText = await res.text();
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(`Server returned non-JSON: ${responseText.slice(0, 200)}`);
      }

      if (!res.ok) {
        throw new Error((data.error as string) || 'Request failed');
      }

      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: (data.response as string) || 'No response generated.',
        timestamp: new Date().toISOString(),
        metadata: data.metadata as ChatMessage['metadata'],
      };

      const finalMessages = [...updatedMessages, assistantMessage];
      setMessages(finalMessages);

      const updatedSession: ChatSession = {
        ...session,
        messages: finalMessages,
        updatedAt: new Date().toISOString(),
      };
      setSessions((prev) => {
        const next = prev.map((s) => (s.id === session!.id ? updatedSession : s));
        saveSessions(next);
        return next;
      });
      setActiveSession(updatedSession);
    } catch (err) {
      const errMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: `Sorry, I encountered an error: ${err instanceof Error ? err.message : 'Unknown error'}. Please try again.`,
        timestamp: new Date().toISOString(),
      };
      const finalMessages = [...updatedMessages, errMessage];
      setMessages(finalMessages);
    } finally {
      setIsProcessing(false);
    }
  }, [inputValue, isProcessing, user, activeSession, sessions, messages, activeMode]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // ---- Render welcome screen ----
  const renderWelcome = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl space-y-8"
      >
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#22C55E] to-[#16a34a] flex items-center justify-center mx-auto shadow-lg shadow-[#22C55E]/20">
            <BarChart2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-white">Growth Experience Agent</h1>
          <p className="text-neutral-400 dark:text-neutral-400 text-sm max-w-md mx-auto">
            Your AI-powered growth advisor. Research markets, build strategies, and acquire customers faster.
          </p>
        </div>

        {/* Mode selector */}
        <div className="grid grid-cols-3 gap-3">
          {(Object.keys(MODES) as Array<keyof typeof MODES>).map((modeKey) => {
            const mode = MODES[modeKey];
            const Icon = mode.icon;
            const isActive = activeMode === modeKey;
            return (
              <button
                key={modeKey}
                onClick={() => setActiveMode(modeKey)}
                className={`flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all text-center ${
                  isActive
                    ? 'border-white/20 bg-black/[0.05] dark:bg-white/[0.05]'
                    : 'border-transparent bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:bg-white/[0.04]'
                }`}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: isActive ? mode.color : '#374151' }}
                >
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className={`text-xs font-medium ${isActive ? 'text-white' : 'text-neutral-400 dark:text-neutral-400'}`}>
                    {mode.name}
                  </p>
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-600 mt-0.5 hidden lg:block">{mode.description}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-2 gap-3">
          {QUICK_ACTIONS[activeMode].map((action, i) => (
            <button
              key={i}
              onClick={() => setInputValue(action.prompt)}
              className="flex items-center gap-3 p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:bg-white/[0.04] transition-all text-left"
            >
              <Sparkles className="w-4 h-4 text-[#22C55E] flex-shrink-0" />
              <span className="text-sm text-neutral-400 dark:text-neutral-300">{action.label}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );

  // ---- Render messages ----
  const renderMessages = () => (
    <div className="flex-1 overflow-y-auto">
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-5 max-w-4xl mx-auto w-full">
      {messages.map((message, index) => (
        <motion.div
          key={message.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.03 }}
          className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div className={message.role === 'user' ? 'max-w-[85%] sm:max-w-[70%]' : 'max-w-[95%] sm:max-w-[85%] w-full'}>
            {message.role === 'assistant' && (
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#22C55E] to-[#16a34a] flex items-center justify-center flex-shrink-0">
                  <Bot className="w-3 h-3 text-white" />
                </div>
                <span className="text-xs font-medium text-neutral-400 dark:text-neutral-400">GX Agent</span>
                {message.metadata?.mode && MODES[message.metadata.mode as keyof typeof MODES] && (
                  <span
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: `${MODES[message.metadata.mode as keyof typeof MODES].color}20`,
                      color: MODES[message.metadata.mode as keyof typeof MODES].color,
                    }}
                  >
                    {MODES[message.metadata.mode as keyof typeof MODES].name}
                  </span>
                )}
              </div>
            )}

            <div className={`rounded-2xl ${
              message.role === 'user'
                ? 'bg-[#22C55E]/10 border border-[#22C55E]/20 text-gray-900 dark:text-white px-4 py-3'
                : ''
            }`}>
              {message.role === 'assistant' ? (
                <MarkdownMessage content={message.content} />
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
              )}
            </div>

            <span className="text-xs text-neutral-400 dark:text-neutral-500 mt-1 block px-1">
              {new Date(message.timestamp).toLocaleTimeString()}
            </span>
          </div>
        </motion.div>
      ))}

      {isProcessing && (
        <div className="flex justify-start">
          <div className="bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] backdrop-blur-sm rounded-2xl p-4 min-w-[320px]">
            <AILoadingState
              customSequences={[
                {
                  status: 'Analyzing your request',
                  lines: [
                    'Searching for market data...',
                    'Running competitive analysis...',
                    'Applying growth frameworks...',
                    'Building strategic recommendations...',
                    'Synthesizing insights...',
                  ],
                },
              ]}
            />
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
    </div>
  );

  // ---- Session group in sidebar ----
  const renderSessionGroup = (
    label: string,
    modeKey: 'research' | 'strategy' | 'acquisition',
    modeSessions: ChatSession[],
  ) => {
    const mode = MODES[modeKey];
    const Icon = mode.icon;
    const expanded = expandedGroups[modeKey];

    return (
      <div className="mb-2" key={modeKey}>
        <button
          onClick={() => setExpandedGroups((prev) => ({ ...prev, [modeKey]: !prev[modeKey] }))}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-black/[0.03] dark:bg-white/[0.03] transition-all text-left"
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
          )}
          <Icon className="w-3.5 h-3.5" style={{ color: mode.color }} />
          <span className="text-xs font-medium text-neutral-400 dark:text-neutral-300 flex-1">{label}</span>
          <span className="text-[10px] text-neutral-400 dark:text-neutral-500 bg-black/[0.05] dark:bg-white/[0.05] px-1.5 py-0.5 rounded-full">
            {modeSessions.length}
          </span>
        </button>

        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="overflow-hidden"
            >
              <div className="space-y-0.5 pl-2">
                {modeSessions.length === 0 ? (
                  <p className="text-xs text-neutral-400 dark:text-neutral-600 px-3 py-2">No conversations</p>
                ) : (
                  modeSessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => selectSession(session)}
                      className={`w-full text-left p-2.5 rounded-lg transition-all group cursor-pointer ${
                        activeSession?.id === session.id
                          ? 'bg-black/[0.06] dark:bg-white/[0.06] border border-black/[0.12] dark:border-white/[0.1]'
                          : 'hover:bg-black/[0.03] dark:bg-white/[0.03] border border-transparent'
                      }`}
                    >
                      {editingSessionId === session.id ? (
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && saveSessionTitle()}
                            className="flex-1 bg-black/[0.06] dark:bg-white/[0.06] rounded px-2 py-1 text-xs text-gray-900 dark:text-white focus:outline-none"
                            autoFocus
                          />
                          <button onClick={(e) => { e.stopPropagation(); saveSessionTitle(); }} className="p-1 hover:bg-black/[0.06] dark:hover:bg-white/[0.06] rounded">
                            <Check className="w-3 h-3 text-green-400" />
                          </button>
                        </div>
                      ) : deleteConfirmSessionId === session.id ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <span className="text-[10px] text-neutral-400 flex-1">Delete this chat?</span>
                          <button onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }} className="text-[10px] px-2 py-0.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded">Yes</button>
                          <button onClick={(e) => { e.stopPropagation(); setDeleteConfirmSessionId(null); }} className="text-[10px] px-2 py-0.5 bg-black/[0.06] dark:bg-white/[0.06] text-neutral-400 rounded">No</button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-gray-900 dark:text-white truncate">{session.title}</p>
                              <p className="text-[10px] text-neutral-400 dark:text-neutral-500">{session.messages?.length || 0} msgs</p>
                            </div>
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                              <button
                                onClick={(e) => { e.stopPropagation(); setEditingSessionId(session.id); setEditingTitle(session.title); }}
                                className="p-1 hover:bg-black/[0.06] dark:hover:bg-white/[0.06] rounded"
                              >
                                <Edit2 className="w-3 h-3 text-neutral-400" />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); setDeleteConfirmSessionId(session.id); }}
                                className="p-1 hover:bg-red-500/20 rounded"
                              >
                                <Trash2 className="w-3 h-3 text-red-400" />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  // ---- Main render ----
  const researchSessions = sessions.filter((s) => s.mode === 'research');
  const strategySessions = sessions.filter((s) => s.mode === 'strategy');
  const acquisitionSessions = sessions.filter((s) => s.mode === 'acquisition');

  return (
    <div className="h-full flex bg-gray-50 dark:bg-[#111214] relative">
      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full border-r border-black/[0.08] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] flex flex-col overflow-hidden md:relative fixed inset-y-0 left-0 z-40"
          >
            {/* Sidebar Header */}
            <div className="p-3 border-b border-black/[0.08] dark:border-white/[0.06]">
              <Button
                className="w-full bg-gradient-to-r from-[#22C55E] to-[#16a34a] text-white font-medium text-sm"
                size="sm"
                startContent={<Plus className="w-4 h-4" />}
                onPress={createSession}
              >
                New Session
              </Button>
            </div>

            {/* Sessions list */}
            <ScrollShadow className="flex-1 overflow-y-auto p-2">
              {renderSessionGroup('Market Research', 'research', researchSessions)}
              {renderSessionGroup('Growth Strategy', 'strategy', strategySessions)}
              {renderSessionGroup('Customer Acquisition', 'acquisition', acquisitionSessions)}
            </ScrollShadow>

          </motion.div>
        )}
      </AnimatePresence>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-black/[0.08] dark:border-white/[0.06]">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-black/[0.06] dark:bg-white/[0.06] transition-colors text-neutral-400 dark:text-neutral-400"
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeft className="w-4 h-4" />
            )}
          </button>

          {activeSession ? (
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: MODES[activeSession.mode].color }}
              />
              <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{activeSession.title}</span>
              <span
                className="text-xs px-2 py-0.5 rounded-full flex-shrink-0"
                style={{
                  backgroundColor: `${MODES[activeSession.mode].color}20`,
                  color: MODES[activeSession.mode].color,
                }}
              >
                {MODES[activeSession.mode].name}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-1">
              <BarChart2 className="w-4 h-4 text-[#22C55E]" />
              <span className="text-sm font-medium text-gray-900 dark:text-white">Growth Experience Agent</span>
            </div>
          )}

          {/* Mode tabs in header when chat is active */}
          {activeSession && (
            <div className="flex items-center gap-1 bg-black/[0.03] dark:bg-white/[0.03] rounded-lg p-1">
              {(Object.keys(MODES) as Array<keyof typeof MODES>).map((modeKey) => {
                const mode = MODES[modeKey];
                const Icon = mode.icon;
                const isActive = activeMode === modeKey;
                return (
                  <button
                    key={modeKey}
                    onClick={() => setActiveMode(modeKey)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                      isActive ? 'bg-black/[0.08] dark:bg-white/[0.08] text-white' : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-400 dark:text-neutral-300'
                    }`}
                  >
                    <Icon className="w-3 h-3" style={{ color: isActive ? mode.color : undefined }} />
                    <span className="hidden lg:inline">{mode.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          <ConnectorDropdown />
        </div>

        {/* Messages or welcome */}
        {!activeSession || messages.length === 0 ? renderWelcome() : renderMessages()}

        {/* Input */}
        <div className="flex-shrink-0 px-4 pb-4 pt-3">
          <div className="max-w-4xl mx-auto">
            <div className="relative flex flex-col rounded-2xl bg-white dark:bg-[#111214] border border-black/[0.10] dark:border-white/[0.08] focus-within:border-[#22C55E]/40 focus-within:shadow-[0_0_0_1px_rgba(34,197,94,0.15)] transition-all duration-200">
              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  activeSession
                    ? `Ask about ${MODES[activeMode].name.toLowerCase()}...`
                    : 'Ask me about market research, growth strategy, or customer acquisition...'
                }
                rows={1}
                className="w-full px-4 py-3.5 bg-transparent text-gray-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 resize-none focus:outline-none min-h-[52px] max-h-[200px] text-[15px] leading-relaxed"
                disabled={isProcessing}
              />
              <div className="flex items-center justify-between px-3 pb-2.5">
                <span className="text-xs text-neutral-400 dark:text-neutral-600 hidden sm:inline">
                  Enter to send · Shift+Enter for new line
                </span>
                <button
                  onClick={sendMessage}
                  disabled={!inputValue.trim() || isProcessing}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-medium transition-all disabled:opacity-40 ${
                    inputValue.trim() && !isProcessing
                      ? 'bg-[#22C55E] hover:bg-[#16a34a] text-white'
                      : 'bg-black/[0.06] dark:bg-white/[0.06] text-neutral-400'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
