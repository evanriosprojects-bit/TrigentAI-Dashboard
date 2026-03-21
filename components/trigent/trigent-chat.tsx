'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Button, ScrollShadow } from '@heroui/react';
import { 
  Send, Plus, MessageSquare, Trash2, PanelLeftClose, PanelLeft, 
  AlertCircle, X, Zap, BarChart3, Brain, Rocket, Bot, Sparkles 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/lib/store';
import { generateId } from '@/lib/utils';
import AILoadingState from '@/components/ui/ai-loading-state';
import { TrigentLogo } from '@/components/ui/trigent-logo';
import { OpenUIRenderer } from '@/components/ui/openui-renderer';

// Markdown rendering helper
const renderMarkdown = (text: string) => {
  if (!text) return '';
  
  let html = text
    .replace(/```([\s\S]*?)```/g, '<pre class="bg-gray-900 p-3 rounded-lg my-2 overflow-x-auto"><code>$1</code></pre>')
    .replace(/`([^`]+)`/g, '<code class="bg-gray-700 px-1.5 py-0.5 rounded text-[#9CF35B]">$1</code>')
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2 text-white">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-semibold mt-4 mb-2 text-white">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-2 text-white">$1</h1>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
    .replace(/^[\s]*[-*] (.+)$/gm, '<li class="ml-4 mb-1">$1</li>')
    .replace(/^[\s]*\d+\. (.+)$/gm, '<li class="ml-4 mb-1">$1</li>')
    .replace(/(<li[^>]*>.*?<\/li>\n?)+/g, '<ul class="list-disc list-inside my-2 space-y-1">$&</ul>')
    .replace(/\n(?![\s]*<)/g, '<br/>')
    .replace(/<br\/><br\/>/g, '</p><p class="mb-2">')
    .replace(/<br\/><\/li>/g, '</li>')
    .replace(/<br\/><ul/g, '<ul');
  
  return html;
};

// Agent definitions
const AGENTS = {
  bi: {
    id: 'bi',
    name: 'BI Agent',
    description: 'Business Intelligence & Data Analysis',
    icon: BarChart3,
    color: '#9CF35B',
    apiEndpoint: '/api/agent/bi',
    systemPrompt: `You are TrigentAI's Business Intelligence Agent. Help users analyze business data, create reports, and provide strategic insights.`,
  },
  ai: {
    id: 'ai',
    name: 'AI Agent',
    description: 'Creative Content & Workflow Automation',
    icon: Brain,
    color: '#25C6F7',
    apiEndpoint: '/api/agent/ai',
    systemPrompt: `You are TrigentAI's AI Creative Agent. Help users create workflows, generate content, and automate creative tasks.`,
  },
  gx: {
    id: 'gx',
    name: 'GX Agent',
    description: 'Growth Strategy & Market Analysis',
    icon: Rocket,
    color: '#92DE6D',
    apiEndpoint: '/api/agent/ai', // Uses AI endpoint with GX system prompt
    systemPrompt: `You are TrigentAI's Growth Expert Agent. Help users develop growth strategies, analyze market opportunities, and optimize business performance.

Key capabilities:
- Market analysis and opportunity identification
- Growth strategy development
- Customer acquisition and retention strategies
- Revenue optimization recommendations
- Competitive positioning insights
- KPI tracking and performance metrics`,
  },
};

type AgentId = keyof typeof AGENTS;

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  agentId?: AgentId;
  metadata?: {
    enhancedPrompt?: string;
    visualizations?: Array<{
      type: 'chart' | 'table' | 'metric' | 'card';
      data: any;
      config?: any;
    }>;
    structuredData?: any;
    responseType?: 'analysis' | 'report' | 'insights' | 'recommendations';
  };
}

interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

// Quick suggestions
const QUICK_SUGGESTIONS = [
  { label: 'Analyze my revenue trends', agent: 'bi' as AgentId, prompt: 'Analyze my revenue trends and provide key insights' },
  { label: 'Create a marketing workflow', agent: 'ai' as AgentId, prompt: 'Create an automated email marketing workflow' },
  { label: 'Growth strategy for Q1', agent: 'gx' as AgentId, prompt: 'Develop a comprehensive growth strategy for next quarter' },
  { label: 'Competitive analysis', agent: 'bi' as AgentId, prompt: 'Perform a competitive analysis of my industry' },
  { label: 'Social media content plan', agent: 'ai' as AgentId, prompt: 'Create a 7-day social media content calendar' },
  { label: 'Customer acquisition plan', agent: 'gx' as AgentId, prompt: 'Build a customer acquisition strategy to scale from 1000 to 5000 users' },
];

export function TrigentChat() {
  const { user } = useAuthStore();
  
  // State
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // UI state
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [inputValue, setInputValue] = useState('');
  const [autoEnhancePrompt, setAutoEnhancePrompt] = useState(true);
  const [showAgentMenu, setShowAgentMenu] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<AgentId | null>(null);
  const [agentFilterText, setAgentFilterText] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const agentMenuRef = useRef<HTMLDivElement>(null);

  // Filter agents based on search text after /
  const filteredAgents = useMemo(() => {
    const agents = Object.values(AGENTS);
    if (!agentFilterText) return agents;
    return agents.filter(a => 
      a.name.toLowerCase().includes(agentFilterText.toLowerCase()) ||
      a.description.toLowerCase().includes(agentFilterText.toLowerCase())
    );
  }, [agentFilterText]);
  
  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, [user]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Close agent menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (agentMenuRef.current && !agentMenuRef.current.contains(e.target as Node)) {
        setShowAgentMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadSessions = async () => {
    if (!user) return;
    const stored = localStorage.getItem(`trigent_sessions_${user.id}`);
    if (stored) {
      const loadedSessions = JSON.parse(stored);
      setSessions(loadedSessions);
      if (loadedSessions.length > 0 && !activeSession) {
        setActiveSession(loadedSessions[0]);
        setMessages(loadedSessions[0].messages || []);
      }
    }
  };

  const saveSessions = useCallback((updatedSessions: ChatSession[]) => {
    if (!user) return;
    try {
      const limitedSessions = updatedSessions.slice(0, 20);
      localStorage.setItem(`trigent_sessions_${user.id}`, JSON.stringify(limitedSessions));
      setSessions(updatedSessions);
    } catch (error) {
      console.warn('Failed to save sessions:', error);
      setSessions(updatedSessions);
    }
  }, [user]);

  const createSession = useCallback(() => {
    const newSession: ChatSession = {
      id: generateId(),
      title: `Trigent Chat - ${new Date().toLocaleDateString()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    const updatedSessions = [newSession, ...sessions];
    saveSessions(updatedSessions);
    setActiveSession(newSession);
    setMessages([]);
    setError(null);
    return newSession;
  }, [sessions, saveSessions]);

  const selectSession = useCallback((session: ChatSession) => {
    setActiveSession(session);
    setMessages(session.messages || []);
    setError(null);
  }, []);

  const deleteSession = useCallback((sessionId: string) => {
    const updatedSessions = sessions.filter(s => s.id !== sessionId);
    saveSessions(updatedSessions);
    if (activeSession?.id === sessionId) {
      if (updatedSessions.length > 0) {
        setActiveSession(updatedSessions[0]);
        setMessages(updatedSessions[0].messages || []);
      } else {
        setActiveSession(null);
        setMessages([]);
      }
    }
  }, [sessions, activeSession, saveSessions]);

  const sendMessage = useCallback(async (content: string, agentId?: AgentId) => {
    if (!content.trim() || isProcessing) return;
    
    const targetAgent = agentId || selectedAgent || 'ai';
    const agent = AGENTS[targetAgent];
    
    let session = activeSession;
    if (!session) {
      session = createSession();
    }
    
    setIsProcessing(true);
    setError(null);
    setSelectedAgent(null);
    
    // Add user message
    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      agentId: targetAgent,
    };
    
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInputValue('');
    
    try {
      let finalPrompt = content;
      let enhancedPrompt: string | undefined;
      
      // Auto-enhance prompt if enabled
      if (autoEnhancePrompt) {
        try {
          const enhanceResponse = await fetch('/api/agent/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'chat',
              userId: user?.id,
              sessionId: session.id,
              message: `Enhance this prompt to be more detailed and specific for ${agent.name}: "${content}". Return ONLY the enhanced prompt, nothing else.`,
              mode: 'workflow',
              systemPrompt: 'You are a prompt enhancement specialist. Take the user\'s simple prompt and make it more detailed, specific, and actionable. Return ONLY the enhanced prompt text.',
            }),
          });
          const enhanceData = await enhanceResponse.json();
          if (enhanceResponse.ok && enhanceData.response) {
            enhancedPrompt = enhanceData.response.trim();
            finalPrompt = enhancedPrompt || content;
          }
        } catch {
          // Fallback to original prompt
        }
      }
      
      // Send to the selected agent's API
      const response = await fetch(agent.apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          userId: user?.id,
          sessionId: session.id,
          message: finalPrompt,
          mode: 'workflow',
          systemPrompt: agent.systemPrompt,
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to get response');
      }
      
      // Add assistant message
      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: data.response,
        timestamp: new Date().toISOString(),
        agentId: targetAgent,
        metadata: { enhancedPrompt },
      };
      
      const finalMessages = [...updatedMessages, assistantMessage];
      setMessages(finalMessages);
      
      // Update session title from first message
      const sessionTitle = session.messages.length === 0 
        ? content.slice(0, 50) + (content.length > 50 ? '...' : '')
        : session.title;
      
      const updatedSession = {
        ...session,
        title: sessionTitle,
        messages: finalMessages,
        updatedAt: new Date().toISOString(),
      };
      
      const updatedSessions = sessions.map(s => 
        s.id === session!.id ? updatedSession : s
      );
      if (!sessions.find(s => s.id === session!.id)) {
        updatedSessions.unshift(updatedSession);
      }
      
      saveSessions(updatedSessions);
      setActiveSession(updatedSession);
      
    } catch (err) {
      console.error('Chat error:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setIsProcessing(false);
    }
  }, [activeSession, messages, user, sessions, createSession, saveSessions, isProcessing, autoEnhancePrompt, selectedAgent]);

  // Handle input changes for slash commands
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInputValue(value);
    
    // Detect / at the start or after whitespace
    const lastSlashIndex = value.lastIndexOf('/');
    if (lastSlashIndex >= 0 && (lastSlashIndex === 0 || value[lastSlashIndex - 1] === ' ')) {
      const textAfterSlash = value.slice(lastSlashIndex + 1);
      // Only show menu if it's at the start or right after typing /
      if (!textAfterSlash.includes(' ')) {
        setShowAgentMenu(true);
        setAgentFilterText(textAfterSlash);
        setHighlightedIndex(0);
        return;
      }
    }
    
    setShowAgentMenu(false);
    setAgentFilterText('');
  };

  // Select agent from menu
  const handleAgentSelect = (agentId: AgentId) => {
    const agent = AGENTS[agentId];
    setSelectedAgent(agentId);
    setShowAgentMenu(false);
    
    // Remove the /text from input
    const lastSlashIndex = inputValue.lastIndexOf('/');
    if (lastSlashIndex >= 0) {
      setInputValue(inputValue.slice(0, lastSlashIndex));
    }
    
    // Focus back to input
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (showAgentMenu) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex(prev => Math.min(prev + 1, filteredAgents.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex(prev => Math.max(prev - 1, 0));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (filteredAgents[highlightedIndex]) {
          handleAgentSelect(filteredAgents[highlightedIndex].id as AgentId);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowAgentMenu(false);
        return;
      }
    }
    
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue, selectedAgent || undefined);
    }
  };

  const clearError = () => setError(null);

  // Get agent color for a message
  const getAgentInfo = (agentId?: AgentId) => {
    if (!agentId) return AGENTS.ai;
    return AGENTS[agentId] || AGENTS.ai;
  };

  // Render empty state
  const renderEmptyState = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-2xl"
      >
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl overflow-hidden">
          <TrigentLogo size="xl" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-3">Trigent AI</h2>
        <p className="text-gray-400 mb-2">
          Your unified AI assistant combining all agents in one place.
        </p>
        <p className="text-gray-500 text-sm mb-8">
          Type <kbd className="px-1.5 py-0.5 bg-gray-800 rounded text-[#9CF35B] text-xs font-mono">/</kbd> to select an agent, then type your message.
        </p>
        
        {/* Agent cards */}
        <div className="flex gap-3 mb-8 justify-center">
          {Object.values(AGENTS).map((agent) => {
            const Icon = agent.icon;
            return (
              <div
                key={agent.id}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border border-white/[0.06] bg-gray-900/50 w-36"
              >
                <div 
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${agent.color}20` }}
                >
                  <Icon className="w-5 h-5" style={{ color: agent.color }} />
                </div>
                <span className="text-sm font-medium text-white">{agent.name}</span>
                <span className="text-xs text-gray-500 text-center leading-tight">{agent.description}</span>
              </div>
            );
          })}
        </div>
        
        {/* Quick suggestions */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {QUICK_SUGGESTIONS.map((suggestion, index) => {
            const agent = AGENTS[suggestion.agent];
            const Icon = agent.icon;
            return (
              <button
                key={index}
                onClick={() => {
                  setSelectedAgent(suggestion.agent);
                  sendMessage(suggestion.prompt, suggestion.agent);
                }}
                className="flex items-center gap-3 p-3 rounded-xl border border-white/[0.06] bg-gray-900/50 hover:bg-gray-800 transition-all text-left group"
              >
                <div 
                  className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${agent.color}15` }}
                >
                  <Icon className="w-3.5 h-3.5" style={{ color: agent.color }} />
                </div>
                <span className="text-xs text-gray-400 group-hover:text-gray-200 transition-colors line-clamp-2">{suggestion.label}</span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );

  // Render chat messages
  const renderMessages = () => (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-4xl mx-auto w-full">
      <AnimatePresence>
        {messages.map((message) => {
          const agentInfo = getAgentInfo(message.agentId);
          const AgentIcon = agentInfo.icon;

          return (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`${message.role === 'user' ? 'max-w-[85%] sm:max-w-[80%]' : 'max-w-[95%] sm:max-w-[80%]'} ${message.role === 'user' ? 'order-2' : 'order-1'}`}>
                {message.role === 'assistant' && (
                  <div className="flex items-center gap-2 mb-2">
                    <div 
                      className="w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ background: `linear-gradient(135deg, ${agentInfo.color}, ${agentInfo.color}80)` }}
                    >
                      <AgentIcon className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-xs text-gray-400">{agentInfo.name}</span>
                    <span 
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: `${agentInfo.color}20`, color: agentInfo.color }}
                    >
                      {agentInfo.description.split(' ')[0]}
                    </span>
                  </div>
                )}
                
                {message.role === 'user' && message.agentId && (
                  <div className="flex items-center gap-1.5 mb-1.5 justify-end">
                    <span className="text-xs text-gray-500">via</span>
                    <span 
                      className="text-xs px-1.5 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: `${agentInfo.color}15`, color: agentInfo.color }}
                    >
                      {agentInfo.name}
                    </span>
                  </div>
                )}
                
                <div className={`${
                  message.role === 'user'
                    ? 'rounded-2xl p-4 bg-[#9CF35B] text-gray-900'
                    : ''
                }`}>
                  {message.role === 'assistant' ? (
                    <>
                      {message.metadata?.enhancedPrompt && (
                        <div className="mb-3 p-2 bg-[#9CF35B]/10 border border-[#9CF35B]/30 rounded-lg rounded-2xl">
                          <span className="text-xs text-[#9CF35B] font-medium">✨ Enhanced Prompt</span>
                        </div>
                      )}
                      {/* Use OpenUI Renderer for dynamic, interactive UI generation */}
                      <OpenUIRenderer 
                        content={message.content} 
                        metadata={message.metadata}
                      />
                    </>
                  ) : (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  )}
                </div>
                <span className="text-xs text-gray-500 mt-1 block">
                  {new Date(message.timestamp).toLocaleTimeString()}
                </span>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
      
      {isProcessing && (
        <div className="flex justify-start">
          <div className="bg-gray-800/80 rounded-2xl p-4 min-w-[320px]">
            <AILoadingState customSequences={[
              {
                status: 'Processing with Trigent AI',
                lines: [
                  'Routing to the right agent...',
                  'Analyzing your request...',
                  'Generating insights...',
                  'Crafting response...',
                  'Finalizing output...',
                ],
              },
            ]} />
          </div>
        </div>
      )}
      
      <div ref={messagesEndRef} />
    </div>
  );

  return (
    <div className="h-full flex bg-[#0a0b08] relative">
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
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full border-r border-white/[0.06] bg-[#060703] flex flex-col overflow-hidden md:relative fixed inset-y-0 left-0 z-40"
          >
            {/* Sidebar Header */}
            <div className="p-4 border-b border-white/[0.06]">
              <Button
                className="w-full bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-gray-900 font-medium"
                startContent={<Plus className="w-4 h-4" />}
                onPress={createSession}
              >
                New Chat
              </Button>
            </div>
            
            {/* Sessions List */}
            <ScrollShadow className="flex-1 p-2">
              {sessions.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="w-8 h-8 mx-auto text-gray-600 mb-2" />
                  <p className="text-sm text-gray-500">No conversations yet</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => selectSession(session)}
                      className={`w-full text-left p-3 rounded-xl transition-all group cursor-pointer ${
                        activeSession?.id === session.id
                          ? 'bg-[#9CF35B]/10 border border-[#9CF35B]/30'
                          : 'hover:bg-gray-800/50 border border-transparent'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                          <TrigentLogo size="sm" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white truncate">
                            {session.title}
                          </p>
                          <p className="text-xs text-gray-500">
                            {session.messages?.length || 0} messages
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSession(session.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 rounded transition-all"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollShadow>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="h-14 border-b border-white/[0.06] flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button
              isIconOnly
              variant="light"
              className="text-gray-400"
              onPress={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeft className="w-5 h-5" />}
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded overflow-hidden">
                <TrigentLogo size="sm" className="!w-6 !h-6" />
              </div>
              <h1 className="text-lg font-semibold text-white">Trigent AI</h1>
            </div>
            
            {error && (
              <div className="flex items-center gap-2 px-3 py-1 bg-red-500/10 border border-red-500/30 rounded-lg">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span className="text-sm text-red-400">{error}</span>
                <button onClick={clearError} className="ml-2 text-red-400 hover:text-red-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          
          {selectedAgent && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Routing to:</span>
              <span 
                className="text-sm font-medium px-2 py-0.5 rounded-full"
                style={{ backgroundColor: `${AGENTS[selectedAgent].color}20`, color: AGENTS[selectedAgent].color }}
              >
                {AGENTS[selectedAgent].name}
              </span>
              <button 
                onClick={() => setSelectedAgent(null)}
                className="text-gray-500 hover:text-gray-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
        
        {/* Chat Area */}
        {messages.length === 0 && !isProcessing ? renderEmptyState() : renderMessages()}
        
        {/* Input Area */}
        <div className="flex-shrink-0 p-4 border-t border-white/[0.06]">
          <div className="max-w-4xl mx-auto relative">
            {/* Agent Selection Menu (slash command) */}
            <AnimatePresence>
              {showAgentMenu && (
                <motion.div
                  ref={agentMenuRef}
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute bottom-full mb-2 left-0 w-72 bg-gray-900 border border-gray-700 rounded-xl overflow-hidden shadow-xl z-50"
                >
                  <div className="p-2 border-b border-white/[0.06]">
                    <p className="text-xs text-gray-500 px-2">Select an agent</p>
                  </div>
                  <div className="p-1">
                    {filteredAgents.map((agent, index) => {
                      const Icon = agent.icon;
                      return (
                        <button
                          key={agent.id}
                          onClick={() => handleAgentSelect(agent.id as AgentId)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                            index === highlightedIndex
                              ? 'bg-gray-800'
                              : 'hover:bg-gray-800/50'
                          }`}
                        >
                          <div 
                            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: `${agent.color}20` }}
                          >
                            <Icon className="w-4 h-4" style={{ color: agent.color }} />
                          </div>
                          <div className="text-left">
                            <p className="text-sm font-medium text-white">{agent.name}</p>
                            <p className="text-xs text-gray-500">{agent.description}</p>
                          </div>
                        </button>
                      );
                    })}
                    {filteredAgents.length === 0 && (
                      <p className="text-sm text-gray-500 px-3 py-2">No agents match your search</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            
            <div className="relative flex flex-col rounded-xl bg-gray-800/50 border border-gray-700 focus-within:border-[#9CF35B]/50 transition-colors">
              {/* Input Header with Agent tag & Auto-Enhance Toggle */}
              <div className="flex items-center justify-between px-4 py-2 border-b border-gray-700/50">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">Trigent AI</span>
                  {selectedAgent && (
                    <span 
                      className="text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1"
                      style={{ backgroundColor: `${AGENTS[selectedAgent].color}20`, color: AGENTS[selectedAgent].color }}
                    >
                      {(() => { const Icon = AGENTS[selectedAgent].icon; return <Icon className="w-3 h-3" />; })()}
                      {AGENTS[selectedAgent].name}
                      <button 
                        onClick={() => setSelectedAgent(null)}
                        className="ml-0.5 hover:opacity-70"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setAutoEnhancePrompt(!autoEnhancePrompt)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    autoEnhancePrompt 
                      ? 'bg-[#9CF35B]/20 text-[#9CF35B] border border-[#9CF35B]/30' 
                      : 'bg-gray-700/50 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  <Zap className={`w-3.5 h-3.5 ${autoEnhancePrompt ? 'text-[#9CF35B]' : 'text-gray-500'}`} />
                  Auto-Enhance
                  <div className={`w-8 h-4 rounded-full transition-colors relative ${autoEnhancePrompt ? 'bg-[#9CF35B]' : 'bg-gray-600'}`}>
                    <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${autoEnhancePrompt ? 'left-4' : 'left-0.5'}`} />
                  </div>
                </button>
              </div>
              
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Type / to select an agent, then your message..."
                className="w-full px-4 py-3 bg-transparent text-white placeholder:text-gray-500 resize-none focus:outline-none min-h-[52px] max-h-[200px]"
                rows={1}
                disabled={isProcessing}
              />
              
              <div className="flex items-center justify-between px-3 pb-3">
                {/* Agent quick-select buttons */}
                <div className="flex items-center gap-2">
                  {Object.values(AGENTS).map((agent) => {
                    const Icon = agent.icon;
                    const isActive = selectedAgent === agent.id;
                    return (
                      <button
                        key={agent.id}
                        onClick={() => setSelectedAgent(isActive ? null : agent.id as AgentId)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                        style={{
                          backgroundColor: isActive ? agent.color : '#374151',
                          color: isActive ? '#fff' : '#9ca3af',
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {agent.name}
                      </button>
                    );
                  })}
                </div>
                
                <Button
                  isIconOnly
                  size="sm"
                  className="bg-[#9CF35B] text-gray-900"
                  style={{
                    backgroundColor: inputValue.trim() ? '#9CF35B' : '#374151',
                    color: inputValue.trim() ? '#111827' : '#9ca3af',
                  }}
                  onPress={() => sendMessage(inputValue, selectedAgent || undefined)}
                  isDisabled={!inputValue.trim() || isProcessing}
                  isLoading={isProcessing}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
