'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Button, ScrollShadow, Input } from '@heroui/react';
import {
  Send, Plus, Trash2, PanelLeftClose, PanelLeft, Sparkles, Bot,
  ChevronDown, ChevronRight, MapPin, Globe, Building2, TrendingUp,
  BarChart3, Target, Zap, Search, Edit2, Check,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/lib/store';
import { generateId } from '@/lib/utils';
import AILoadingState from '@/components/ui/ai-loading-state';
import { ConnectorDropdown } from '@/components/ui/connector-dropdown';

// ---- Brand color ----
const BRAND = '#F97316'; // orange — competitive intelligence

// ---- Markdown renderer ----
const MarkdownMessage = ({ content }: { content: string }) => (
  <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    components={{
      h1: ({ children }) => <h1 className="text-xl font-bold mt-4 mb-2 text-gray-900 dark:text-white">{children}</h1>,
      h2: ({ children }) => <h2 className="text-lg font-semibold mt-4 mb-2 text-gray-900 dark:text-white">{children}</h2>,
      h3: ({ children }) => <h3 className="text-base font-semibold mt-3 mb-1.5 text-gray-800 dark:text-white">{children}</h3>,
      h4: ({ children }) => <h4 className="text-sm font-semibold mt-3 mb-1 text-gray-700 dark:text-neutral-200">{children}</h4>,
      p: ({ children }) => <p className="mb-2 leading-relaxed text-neutral-700 dark:text-neutral-200">{children}</p>,
      strong: ({ children }) => <strong className="font-semibold text-gray-900 dark:text-white">{children}</strong>,
      em: ({ children }) => <em className="italic text-neutral-500 dark:text-neutral-300">{children}</em>,
      ul: ({ children }) => <ul className="list-disc list-inside my-2 space-y-1 text-neutral-700 dark:text-neutral-200">{children}</ul>,
      ol: ({ children }) => <ol className="list-decimal list-inside my-2 space-y-1 text-neutral-700 dark:text-neutral-200">{children}</ol>,
      li: ({ children }) => <li className="ml-2 leading-relaxed">{children}</li>,
      blockquote: ({ children }) => (
        <blockquote className="border-l-2 pl-4 my-3 italic text-neutral-500 dark:text-neutral-400" style={{ borderColor: BRAND + '80' }}>{children}</blockquote>
      ),
      code: ({ className, children, ...props }) => {
        const isBlock = className?.includes('language-');
        if (isBlock) {
          return (
            <pre className="bg-black/[0.05] dark:bg-black/40 border border-black/[0.10] dark:border-white/[0.08] rounded-lg p-4 my-3 overflow-x-auto">
              <code className="text-sm font-mono whitespace-pre" style={{ color: BRAND }}>{children}</code>
            </pre>
          );
        }
        return (
          <code className="bg-black/[0.06] dark:bg-white/[0.08] px-1.5 py-0.5 rounded text-sm font-mono" style={{ color: BRAND }} {...props}>
            {children}
          </code>
        );
      },
      table: ({ children }) => (
        <div className="overflow-x-auto my-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08]">
          <table className="w-full text-sm border-collapse">{children}</table>
        </div>
      ),
      thead: ({ children }) => <thead className="bg-black/[0.03] dark:bg-white/[0.04] border-b border-black/[0.10] dark:border-white/[0.08]">{children}</thead>,
      th: ({ children }) => <th className="px-3 py-2.5 text-left font-semibold text-gray-900 dark:text-white text-xs uppercase tracking-wider">{children}</th>,
      td: ({ children }) => <td className="px-3 py-2 text-neutral-600 dark:text-neutral-300 border-b border-black/[0.05] dark:border-white/[0.04]">{children}</td>,
      tr: ({ children }) => <tr className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">{children}</tr>,
      a: ({ href, children }) => (
        <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: BRAND }} className="hover:underline">
          {children}
        </a>
      ),
      hr: () => <hr className="border-black/[0.08] dark:border-white/[0.08] my-4" />,
    }}
  >
    {content}
  </ReactMarkdown>
);

// ---- Types ----
interface Analysis {
  id: string;
  title: string;
  company: string;
  location?: string;
  industry?: string;
  scope: Scope;
  createdAt: string;
  updatedAt: string;
  messages: AnalysisMessage[];
}

interface AnalysisMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  metadata?: { scope?: string; latency_ms?: number; model?: string };
}

type Scope = 'local' | 'regional' | 'national' | 'global';

// ---- Constants ----
const SCOPES: Record<Scope, { name: string; icon: typeof MapPin; color: string; description: string }> = {
  local: {
    name: 'Local',
    icon: MapPin,
    color: '#22C55E',
    description: 'City / neighborhood',
  },
  regional: {
    name: 'Regional',
    icon: BarChart3,
    color: '#3B82F6',
    description: 'State / province',
  },
  national: {
    name: 'National',
    icon: Building2,
    color: BRAND,
    description: 'Country-wide',
  },
  global: {
    name: 'Global',
    icon: Globe,
    color: '#A855F7',
    description: 'Worldwide',
  },
};

const QUICK_PROMPTS = [
  {
    icon: Target,
    label: 'Full competitive landscape',
    prompt: 'Give me a complete competitive landscape analysis — who are my top 5-7 competitors, how do they compare to my brand, and what are the biggest gaps I can exploit?',
  },
  {
    icon: MapPin,
    label: 'Local competitor map',
    prompt: 'Map all my local competitors with their locations, ratings, and strengths. Which areas have the most competition density and where are the geographic gaps?',
  },
  {
    icon: BarChart3,
    label: 'Brand comparison table',
    prompt: 'Build a detailed brand comparison table comparing my brand vs. the top 5 competitors across pricing, quality, service, digital presence, and market share.',
  },
  {
    icon: TrendingUp,
    label: 'Strategic opportunities',
    prompt: 'Identify the top 5 strategic gaps in my competitive landscape — where are competitors weak, what customer needs are unmet, and what positioning can differentiate my brand?',
  },
  {
    icon: Globe,
    label: 'Global players in my space',
    prompt: 'Who are the major global players in my industry? How are they positioned in my local market and what threat do they pose to my brand?',
  },
  {
    icon: Zap,
    label: 'Attack plan vs. #1 competitor',
    prompt: "Who is my strongest competitor and what is their biggest vulnerability? Build me an attack plan to take market share from them in the next 6 months.",
  },
];

const STORAGE_KEY = 'trigentai-competitive-analyses';

function loadAnalyses(): Analysis[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAnalyses(analyses: Analysis[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(analyses));
}

// ---- Main Component ----
export function CompetitiveAnalysis() {
  const { user } = useAuthStore();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<Analysis | null>(null);
  const [messages, setMessages] = useState<AnalysisMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [activeScope, setActiveScope] = useState<Scope>('local');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [editingAnalysisId, setEditingAnalysisId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [expandedScopes, setExpandedScopes] = useState<Record<Scope, boolean>>({
    local: true,
    regional: true,
    national: true,
    global: true,
  });

  // New analysis form
  const [companyInput, setCompanyInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [industryInput, setIndustryInput] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const loaded = loadAnalyses();
    setAnalyses(loaded);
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

  const createAnalysis = useCallback(
    async (company?: string, location?: string, industry?: string, scope?: Scope) => {
      if (!user) return;

      const resolvedCompany = company || companyInput || 'My Brand';
      const resolvedLocation = location || locationInput;
      const resolvedIndustry = industry || industryInput;
      const resolvedScope = scope || activeScope;

      try {
        const res = await fetch('/api/agent/competitive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_session',
            userId: user.id,
            company: resolvedCompany,
            location: resolvedLocation,
            industry: resolvedIndustry,
          }),
        });
        const data = await res.json();
        const dbSession = data.session;

        const newAnalysis: Analysis = {
          id: dbSession?.id || `local-${Date.now()}`,
          title: resolvedCompany ? `${resolvedCompany} Analysis` : `Analysis ${new Date().toLocaleDateString()}`,
          company: resolvedCompany,
          location: resolvedLocation || undefined,
          industry: resolvedIndustry || undefined,
          scope: resolvedScope,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [],
        };

        const updated = [newAnalysis, ...analyses];
        setAnalyses(updated);
        saveAnalyses(updated);
        setActiveAnalysis(newAnalysis);
        setMessages([]);
        setActiveScope(resolvedScope);
        setShowNewForm(false);
        setCompanyInput('');
        setLocationInput('');
        setIndustryInput('');
        return newAnalysis;
      } catch {
        const newAnalysis: Analysis = {
          id: `local-${Date.now()}`,
          title: resolvedCompany ? `${resolvedCompany} Analysis` : 'New Analysis',
          company: resolvedCompany,
          location: resolvedLocation || undefined,
          industry: resolvedIndustry || undefined,
          scope: resolvedScope,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [],
        };
        const updated = [newAnalysis, ...analyses];
        setAnalyses(updated);
        saveAnalyses(updated);
        setActiveAnalysis(newAnalysis);
        setMessages([]);
        setShowNewForm(false);
        setCompanyInput('');
        setLocationInput('');
        setIndustryInput('');
        return newAnalysis;
      }
    },
    [user, analyses, activeScope, companyInput, locationInput, industryInput],
  );

  const selectAnalysis = useCallback((analysis: Analysis) => {
    setActiveAnalysis(analysis);
    setMessages(analysis.messages || []);
    setActiveScope(analysis.scope);
    setDeleteConfirmId(null);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, []);

  const deleteAnalysis = useCallback(
    (id: string) => {
      const updated = analyses.filter((a) => a.id !== id);
      setAnalyses(updated);
      saveAnalyses(updated);
      if (activeAnalysis?.id === id) {
        setActiveAnalysis(null);
        setMessages([]);
      }
      setDeleteConfirmId(null);
    },
    [analyses, activeAnalysis],
  );

  const saveAnalysisTitle = useCallback(() => {
    if (!editingAnalysisId || !editingTitle.trim()) {
      setEditingAnalysisId(null);
      return;
    }
    const updated = analyses.map(a =>
      a.id === editingAnalysisId ? { ...a, title: editingTitle.trim() } : a
    );
    setAnalyses(updated);
    saveAnalyses(updated);
    if (activeAnalysis?.id === editingAnalysisId) {
      setActiveAnalysis(prev => prev ? { ...prev, title: editingTitle.trim() } : null);
    }
    setEditingAnalysisId(null);
    setEditingTitle('');
  }, [editingAnalysisId, editingTitle, analyses, activeAnalysis]);

  const sendMessage = useCallback(
    async (overrideMessage?: string) => {
      const content = (overrideMessage || inputValue).trim();
      if (!content || isProcessing || !user) return;

      let analysis: Analysis | null = activeAnalysis;
      if (!analysis) {
        analysis = (await createAnalysis()) ?? null;
        if (!analysis) return;
      }

      const userMessage: AnalysisMessage = {
        id: generateId(),
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
      };

      const updatedMessages = [...messages, userMessage];
      setMessages(updatedMessages);
      setInputValue('');
      setIsProcessing(true);

      // Update title from first message
      if (analysis.messages.length === 0) {
        const updatedAnalysis = {
          ...analysis,
          title: analysis.company !== 'My Brand'
            ? `${analysis.company} Analysis`
            : content.slice(0, 50),
          messages: updatedMessages,
        };
        setAnalyses((prev) => {
          const next = prev.map((a) => (a.id === analysis!.id ? updatedAnalysis : a));
          saveAnalyses(next);
          return next;
        });
        setActiveAnalysis(updatedAnalysis);
        analysis = updatedAnalysis;
      }

      try {
        const res = await fetch('/api/agent/competitive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'analyze',
            userId: user.id,
            sessionId: analysis.id,
            message: content,
            scope: activeScope,
            company: analysis.company,
            location: analysis.location,
            industry: analysis.industry,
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

        const assistantMessage: AnalysisMessage = {
          id: generateId(),
          role: 'assistant',
          content: (data.response as string) || 'No analysis generated.',
          timestamp: new Date().toISOString(),
          metadata: data.metadata as AnalysisMessage['metadata'],
        };

        const finalMessages = [...updatedMessages, assistantMessage];
        setMessages(finalMessages);

        const updatedAnalysis: Analysis = {
          ...analysis,
          messages: finalMessages,
          updatedAt: new Date().toISOString(),
        };
        setAnalyses((prev) => {
          const next = prev.map((a) => (a.id === analysis!.id ? updatedAnalysis : a));
          saveAnalyses(next);
          return next;
        });
        setActiveAnalysis(updatedAnalysis);
      } catch (err) {
        const errMessage: AnalysisMessage = {
          id: generateId(),
          role: 'assistant',
          content: `Sorry, I encountered an error: ${err instanceof Error ? err.message : 'Unknown error'}. Please try again.`,
          timestamp: new Date().toISOString(),
        };
        setMessages([...updatedMessages, errMessage]);
      } finally {
        setIsProcessing(false);
      }
    },
    [inputValue, isProcessing, user, activeAnalysis, messages, activeScope, createAnalysis],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleQuickPrompt = async (prompt: string) => {
    if (!activeAnalysis) {
      if (!companyInput && !showNewForm) {
        setShowNewForm(true);
        setInputValue(prompt);
        return;
      }
    }
    setInputValue('');
    await sendMessage(prompt);
  };

  // ---- Welcome screen ----
  const renderWelcome = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl space-y-6"
      >
        {/* Header */}
        <div className="text-center space-y-3">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto shadow-lg"
            style={{ background: `linear-gradient(135deg, ${BRAND}, #ea580c)`, boxShadow: `0 8px 24px ${BRAND}30` }}
          >
            <Search className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Competitive Intelligence
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm max-w-md mx-auto">
            Map your competitive landscape with precision — local competitors, brand comparisons,
            geographic gaps, and strategic opportunities.
          </p>
        </div>

        {/* New Analysis Form */}
        <AnimatePresence>
          {showNewForm ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.08] rounded-2xl p-5 space-y-3"
            >
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                Start a New Analysis
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  size="sm"
                  label="Company / Brand *"
                  placeholder="e.g. Starbucks"
                  value={companyInput}
                  onValueChange={setCompanyInput}
                  classNames={{
                    input: 'bg-transparent text-gray-900 dark:text-white',
                    inputWrapper: 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]',
                  }}
                />
                <Input
                  size="sm"
                  label="Industry *"
                  placeholder="e.g. Coffee Shop, SaaS"
                  value={industryInput}
                  onValueChange={setIndustryInput}
                  classNames={{
                    input: 'bg-transparent text-gray-900 dark:text-white',
                    inputWrapper: 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]',
                  }}
                />
                <Input
                  size="sm"
                  label="Location"
                  placeholder="e.g. Austin, TX"
                  value={locationInput}
                  onValueChange={setLocationInput}
                  classNames={{
                    input: 'bg-transparent text-gray-900 dark:text-white',
                    inputWrapper: 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08]',
                  }}
                />
                {/* Scope picker */}
                <div className="space-y-1.5">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 px-0.5">Scope</p>
                  <div className="flex gap-1.5">
                    {(Object.keys(SCOPES) as Scope[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => setActiveScope(s)}
                        className={`flex-1 py-1 rounded-lg text-[10px] font-medium transition-all border ${
                          activeScope === s
                            ? 'border-transparent text-white'
                            : 'border-black/[0.08] dark:border-white/[0.08] text-neutral-500 dark:text-neutral-400 bg-transparent hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
                        }`}
                        style={activeScope === s ? { backgroundColor: SCOPES[s].color } : {}}
                      >
                        {SCOPES[s].name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  className="flex-1 text-white font-medium"
                  style={{ background: `linear-gradient(135deg, ${BRAND}, #ea580c)` }}
                  isDisabled={!companyInput || !industryInput}
                  onPress={() => createAnalysis()}
                >
                  Start Analysis
                </Button>
                <Button
                  size="sm"
                  variant="flat"
                  className="text-neutral-500"
                  onPress={() => setShowNewForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => setShowNewForm(true)}
              className="w-full flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-black/[0.10] dark:border-white/[0.10] hover:border-[#F97316]/50 transition-all text-neutral-400 hover:text-[#F97316] group"
            >
              <Plus className="w-4 h-4" />
              <span className="text-sm font-medium">New Analysis — enter company + location</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Quick prompts */}
        <div>
          <p className="text-xs font-medium text-neutral-400 dark:text-neutral-500 mb-3 uppercase tracking-wider">
            Quick Analysis
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {QUICK_PROMPTS.map((prompt, i) => {
              const Icon = prompt.icon;
              return (
                <button
                  key={i}
                  onClick={() => handleQuickPrompt(prompt.prompt)}
                  className="flex items-center gap-3 p-3.5 rounded-xl border border-black/[0.08] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-all text-left group"
                >
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 opacity-80 group-hover:opacity-100 transition-opacity"
                    style={{ backgroundColor: BRAND + '20' }}
                  >
                    <Icon className="w-3.5 h-3.5" style={{ color: BRAND }} />
                  </div>
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors leading-snug">
                    {prompt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );

  // ---- Messages ----
  const renderMessages = () => (
    <div className="flex-1 overflow-y-auto">
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-5 max-w-4xl mx-auto w-full">
      {messages.map((message, index) => (
        <motion.div
          key={message.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.02 }}
          className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div className={message.role === 'user' ? 'max-w-[70%]' : 'max-w-[85%] w-full'}>
            {message.role === 'assistant' && (
              <div className="flex items-center gap-2 mb-2">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: `linear-gradient(135deg, ${BRAND}, #ea580c)` }}
                >
                  <Bot className="w-3 h-3 text-white" />
                </div>
                <span className="text-xs font-medium text-neutral-400 dark:text-neutral-400">
                  Competitive Intel
                </span>
                {message.metadata?.scope && (
                  <span
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: (SCOPES[message.metadata.scope as Scope]?.color ?? BRAND) + '20',
                      color: SCOPES[message.metadata.scope as Scope]?.color ?? BRAND,
                    }}
                  >
                    {SCOPES[message.metadata.scope as Scope]?.name ?? message.metadata.scope}
                  </span>
                )}
              </div>
            )}

            <div className={`rounded-2xl ${
              message.role === 'user'
                ? 'bg-black/[0.08] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.06] text-gray-900 dark:text-white px-4 py-3'
                : ''
            }`}>
              {message.role === 'assistant' ? (
                <MarkdownMessage content={message.content} />
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
              )}
            </div>

            <span className="text-xs text-neutral-400 dark:text-neutral-600 mt-1 block px-1">
              {new Date(message.timestamp).toLocaleTimeString()}
            </span>
          </div>
        </motion.div>
      ))}

      {isProcessing && (
        <div className="flex justify-start">
          <div className="bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] backdrop-blur-sm rounded-2xl p-4 min-w-[320px]">
            <AILoadingState
              customSequences={[
                {
                  status: 'Running competitive analysis',
                  lines: [
                    'Searching Google Places for local competitors...',
                    'Profiling competitor brands and ratings...',
                    'Building comparison matrix...',
                    'Mapping geographic distribution...',
                    'Identifying strategic gaps...',
                    'Synthesizing recommendations...',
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

  // ---- Sidebar session group ----
  const renderScopeGroup = (scope: Scope) => {
    const scopeAnalyses = analyses.filter((a) => a.scope === scope);
    const scopeInfo = SCOPES[scope];
    const Icon = scopeInfo.icon;
    const expanded = expandedScopes[scope];

    if (scopeAnalyses.length === 0) return null;

    return (
      <div className="mb-2" key={scope}>
        <button
          onClick={() => setExpandedScopes((prev) => ({ ...prev, [scope]: !prev[scope] }))}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-all text-left"
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
          )}
          <Icon className="w-3.5 h-3.5" style={{ color: scopeInfo.color }} />
          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-300 flex-1">
            {scopeInfo.name}
          </span>
          <span className="text-[10px] text-neutral-400 dark:text-neutral-500 bg-black/[0.05] dark:bg-white/[0.05] px-1.5 py-0.5 rounded-full">
            {scopeAnalyses.length}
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
                {scopeAnalyses.map((analysis) => (
                  <div
                    key={analysis.id}
                    onClick={() => selectAnalysis(analysis)}
                    className={`w-full text-left p-2.5 rounded-lg transition-all group cursor-pointer ${
                      activeAnalysis?.id === analysis.id
                        ? 'bg-black/[0.06] dark:bg-white/[0.06] border border-black/[0.12] dark:border-white/[0.10]'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.03] border border-transparent'
                    }`}
                  >
                    {editingAnalysisId === analysis.id ? (
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && saveAnalysisTitle()}
                          className="flex-1 bg-black/[0.06] dark:bg-white/[0.06] rounded px-2 py-1 text-xs text-gray-900 dark:text-white focus:outline-none"
                          autoFocus
                        />
                        <button onClick={(e) => { e.stopPropagation(); saveAnalysisTitle(); }} className="p-1 hover:bg-black/[0.06] dark:hover:bg-white/[0.06] rounded">
                          <Check className="w-3 h-3 text-green-400" />
                        </button>
                      </div>
                    ) : deleteConfirmId === analysis.id ? (
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[10px] text-neutral-400 flex-1">Delete?</span>
                        <button onClick={(e) => { e.stopPropagation(); deleteAnalysis(analysis.id); }} className="text-[10px] px-2 py-0.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded">Yes</button>
                        <button onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(null); }} className="text-[10px] px-2 py-0.5 bg-black/[0.06] dark:bg-white/[0.06] text-neutral-400 rounded">No</button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-gray-900 dark:text-white truncate">{analysis.title}</p>
                            <p className="text-[10px] text-neutral-400 dark:text-neutral-500">
                              {analysis.location || analysis.industry || `${analysis.messages?.length || 0} msgs`}
                            </p>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                            <button
                              onClick={(e) => { e.stopPropagation(); setEditingAnalysisId(analysis.id); setEditingTitle(analysis.title); }}
                              className="p-1 hover:bg-black/[0.06] dark:hover:bg-white/[0.06] rounded"
                            >
                              <Edit2 className="w-3 h-3 text-neutral-400" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(analysis.id); }}
                              className="p-1 hover:bg-red-500/20 rounded"
                            >
                              <Trash2 className="w-3 h-3 text-red-400" />
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  const hasAnyAnalyses = analyses.length > 0;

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
            className="h-full border-r border-black/[0.08] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] flex flex-col overflow-hidden md:relative fixed inset-y-0 left-0 z-40 bg-white dark:bg-[#111214]"
          >
            {/* Sidebar Header */}
            <div className="p-3 border-b border-black/[0.08] dark:border-white/[0.06]">
              <Button
                className="w-full text-white font-medium text-sm"
                size="sm"
                startContent={<Plus className="w-4 h-4" />}
                style={{ background: `linear-gradient(135deg, ${BRAND}, #ea580c)` }}
                onPress={() => {
                  setActiveAnalysis(null);
                  setMessages([]);
                  setShowNewForm(true);
                }}
              >
                New Analysis
              </Button>
            </div>

            {/* Sessions list */}
            <ScrollShadow className="flex-1 overflow-y-auto p-2">
              {hasAnyAnalyses ? (
                (Object.keys(SCOPES) as Scope[]).map((scope) => renderScopeGroup(scope))
              ) : (
                <div className="px-3 py-6 text-center">
                  <Search className="w-6 h-6 text-neutral-300 dark:text-neutral-600 mx-auto mb-2" />
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">
                    No analyses yet
                  </p>
                  <p className="text-[10px] text-neutral-300 dark:text-neutral-600 mt-1">
                    Click &ldquo;New Analysis&rdquo; to start
                  </p>
                </div>
              )}
            </ScrollShadow>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-black/[0.08] dark:border-white/[0.06]">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-black/[0.06] dark:hover:bg-white/[0.06] transition-colors text-neutral-400"
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeft className="w-4 h-4" />
            )}
          </button>

          {activeAnalysis ? (
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: SCOPES[activeAnalysis.scope].color }} />
              <span className="text-sm font-medium text-gray-900 dark:text-white truncate">
                {activeAnalysis.title}
              </span>
              {activeAnalysis.location && (
                <span className="text-xs text-neutral-400 dark:text-neutral-500 flex items-center gap-1 flex-shrink-0">
                  <MapPin className="w-3 h-3" />
                  {activeAnalysis.location}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-1">
              <Search className="w-4 h-4" style={{ color: BRAND }} />
              <span className="text-sm font-medium text-gray-900 dark:text-white">
                Competitive Intelligence
              </span>
            </div>
          )}

          {/* Scope tabs (when analysis active) */}
          {activeAnalysis && (
            <div className="flex items-center gap-1 bg-black/[0.03] dark:bg-white/[0.03] rounded-lg p-1">
              {(Object.keys(SCOPES) as Scope[]).map((s) => {
                const info = SCOPES[s];
                const Icon = info.icon;
                const isActive = activeScope === s;
                return (
                  <button
                    key={s}
                    onClick={() => setActiveScope(s)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-black/[0.08] dark:bg-white/[0.08] text-gray-900 dark:text-white'
                        : 'text-neutral-400 dark:text-neutral-500 hover:text-gray-900 dark:hover:text-neutral-300'
                    }`}
                  >
                    <Icon className="w-3 h-3" style={{ color: isActive ? info.color : undefined }} />
                    <span className="hidden lg:inline">{info.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          <ConnectorDropdown />
        </div>

        {/* Content */}
        {!activeAnalysis || messages.length === 0 ? renderWelcome() : renderMessages()}

        {/* Input */}
        <div className="flex-shrink-0 px-4 pb-4 pt-3">
          <div className="max-w-4xl mx-auto">
            <div className="relative flex flex-col rounded-2xl bg-white dark:bg-[#111214] border border-black/[0.10] dark:border-white/[0.08] focus-within:border-[#F97316]/40 focus-within:shadow-[0_0_0_1px_rgba(249,115,22,0.15)] transition-all duration-200">
              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  activeAnalysis
                    ? `Ask about ${activeAnalysis.company || 'your brand'} competitors...`
                    : 'Enter your company name and ask about competitors, market position, or strategic gaps...'
                }
                rows={1}
                className="w-full px-4 py-3.5 bg-transparent text-gray-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 resize-none focus:outline-none min-h-[52px] max-h-[200px] text-[15px] leading-relaxed"
                disabled={isProcessing}
              />
              <div className="flex items-center justify-between px-3 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-400 dark:text-neutral-600 hidden sm:inline">
                    Enter to send · Shift+Enter for new line
                  </span>
                </div>
                <button
                  onClick={() => sendMessage()}
                  disabled={!inputValue.trim() || isProcessing}
                  className="flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-medium transition-all disabled:opacity-40"
                  style={
                    inputValue.trim() && !isProcessing
                      ? { backgroundColor: BRAND, color: 'white' }
                      : { backgroundColor: 'rgba(0,0,0,0.06)', color: '#9ca3af' }
                  }
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Analyze</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
