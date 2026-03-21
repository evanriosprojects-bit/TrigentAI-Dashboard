'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Button, ScrollShadow } from '@heroui/react';
import { Send, Plus, MessageSquare, Sparkles, X, Trash2, PanelLeftClose, PanelLeft, AlertCircle, Wand2, Share2, Workflow, Bot, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/lib/store';
import { generateId } from '@/lib/utils';
import { agentThemes } from '@/lib/theme';
import AILoadingState from '@/components/ui/ai-loading-state';
import { ConnectorDropdown } from '@/components/ui/connector-dropdown';

// Improved markdown rendering helper
const renderMarkdown = (text: string) => {
  if (!text) return '';
  
  let html = text
    // Code blocks first (preserve content inside)
    .replace(/```([\s\S]*?)```/g, '<pre class="bg-gray-900 p-3 rounded-lg my-2 overflow-x-auto"><code>$1</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code class="bg-gray-700 px-1.5 py-0.5 rounded text-[#9CF35B]">$1</code>')
    // Headers (order matters - check ### before ## before #)
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2 text-white">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-semibold mt-4 mb-2 text-white">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-2 text-white">$1</h1>')
    // Bold (must be before italic to handle **text** properly)
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
    // Italic
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
    // Unordered lists with bullet
    .replace(/^[\s]*[-*] (.+)$/gm, '<li class="ml-4 mb-1">$1</li>')
    // Ordered lists
    .replace(/^[\s]*\d+\. (.+)$/gm, '<li class="ml-4 mb-1">$1</li>')
    // Wrap consecutive li elements in ul
    .replace(/(<li[^>]*>.*?<\/li>\n?)+/g, '<ul class="list-disc list-inside my-2 space-y-1">$&</ul>')
    // Line breaks (but not inside pre/code blocks)
    .replace(/\n(?![\s]*<)/g, '<br/>')
    // Clean up extra br tags
    .replace(/<br\/><br\/>/g, '</p><p class="mb-2">')
    .replace(/<br\/><\/li>/g, '</li>')
    .replace(/<br\/><ul/g, '<ul');
  
  return html;
};

// Types
interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  mode: 'workflow' | 'social';
  messages: ChatMessage[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: {
    mode?: 'workflow' | 'social';
    generatedImage?: string;
    socialCards?: Array<{
      id: string;
      image: string; // base64 data
      mimeType?: string; // e.g., 'image/svg+xml' or 'image/png'
      description?: string; // AI-generated concept description
      caption: string;
      hashtags?: string;
    }>;
    enhancedPrompt?: string;
  };
}

// Mode configurations
const MODES = {
  workflow: {
    id: 'workflow',
    name: 'Workflow Automation',
    description: 'Create and manage automated workflows',
    icon: Workflow,
    color: '#25C6F7',
    bgColor: 'bg-[#25C6F7]',
    bgColorLight: 'bg-[#25C6F7]/20',
    textColor: 'text-[#25C6F7]',
    systemPrompt: `You are TrigentAI's Workflow Automation Agent. Help users create and manage automated business workflows.

Key capabilities:
- Design workflow automation sequences
- Create email marketing campaigns
- Set up customer onboarding flows
- Automate repetitive tasks
- Generate process documentation

When creating workflows, provide clear step-by-step instructions with estimated time for each step.`,
  },
  social: {
    id: 'social',
    name: 'Social Media',
    description: 'Generate social media content',
    icon: Share2,
    color: '#9CF35B',
    bgColor: 'bg-[#9CF35B]',
    bgColorLight: 'bg-[#9CF35B]/20',
    textColor: 'text-[#9CF35B]',
    systemPrompt: `You are TrigentAI's Social Media Content Agent. Help users create engaging social media content.

Key capabilities:
- Generate social media posts for any platform
- Create viral-worthy content
- Write engaging captions and hashtags
- Suggest posting schedules
- Create content calendars

Always include relevant hashtags and tailor content to the specific platform.`,
  },
};

// Quick action suggestions per mode
const QUICK_ACTIONS = {
  workflow: [
    { label: 'Email campaign workflow', prompt: 'Create an email marketing campaign workflow for product launches' },
    { label: 'Customer onboarding', prompt: 'Design a customer onboarding automation workflow' },
    { label: 'Lead nurturing', prompt: 'Create a lead nurturing workflow with follow-up sequences' },
    { label: 'Report automation', prompt: 'Set up an automated weekly report generation workflow' },
  ],
  social: [
    { label: 'LinkedIn post', prompt: 'Write a professional LinkedIn post about business growth' },
    { label: 'Twitter thread', prompt: 'Create a viral Twitter thread about productivity tips' },
    { label: 'Instagram caption', prompt: 'Write an engaging Instagram caption for a product photo' },
    { label: 'Content calendar', prompt: 'Generate a week-long social media content calendar' },
  ],
};

export function AIAgent() {
  const { user, currentWorkspace } = useAuthStore();
  const theme = agentThemes.ai;
  
  // State
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<'workflow' | 'social'>('workflow');
  
  // UI state
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [autoEnhancePrompt, setAutoEnhancePrompt] = useState(true); // ON by default
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, [user]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadSessions = async () => {
    if (!user) return;
    
    // Load from localStorage
    const stored = localStorage.getItem(`ai_sessions_${user.id}`);
    if (stored) {
      const loadedSessions = JSON.parse(stored);
      setSessions(loadedSessions);
      if (loadedSessions.length > 0 && !activeSession) {
        setActiveSession(loadedSessions[0]);
        setMessages(loadedSessions[0].messages || []);
        setActiveMode(loadedSessions[0].mode || 'workflow');
      }
    }
  };

  const saveSessions = useCallback((updatedSessions: ChatSession[]) => {
    if (!user) return;
    
    try {
      // Clean sessions before saving - remove large base64 image data to prevent quota issues
      const cleanedSessions = updatedSessions.map(session => ({
        ...session,
        messages: session.messages.map(msg => ({
          ...msg,
          metadata: msg.metadata ? {
            ...msg.metadata,
            // Remove base64 image data, keep only references
            generatedImage: undefined,
            socialCards: msg.metadata.socialCards?.map(card => ({
              ...card,
              image: undefined, // Remove base64 data
              hasImage: !!card.image, // Keep flag that image existed
            })),
          } : undefined,
        })),
      }));
      
      // Keep only last 10 sessions to prevent quota issues
      const limitedSessions = cleanedSessions.slice(0, 10);
      
      localStorage.setItem(`ai_sessions_${user.id}`, JSON.stringify(limitedSessions));
      setSessions(updatedSessions); // Keep full data in memory
    } catch (error) {
      console.warn('Failed to save sessions to localStorage:', error);
      // If quota exceeded, try clearing old sessions
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        try {
          // Keep only the most recent session
          const recentSession = updatedSessions[0];
          if (recentSession) {
            const minimalSessions = [{
              ...recentSession,
              messages: recentSession.messages.slice(-10).map(msg => ({
                ...msg,
                metadata: undefined, // Remove all metadata
              })),
            }];
            localStorage.setItem(`ai_sessions_${user.id}`, JSON.stringify(minimalSessions));
          }
        } catch {
          // Last resort: clear all sessions from storage
          localStorage.removeItem(`ai_sessions_${user.id}`);
        }
      }
      setSessions(updatedSessions);
    }
  }, [user]);

  const createSession = useCallback(() => {
    const newSession: ChatSession = {
      id: generateId(),
      title: `${MODES[activeMode].name} - ${new Date().toLocaleDateString()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      mode: activeMode,
      messages: [],
    };
    
    const updatedSessions = [newSession, ...sessions];
    saveSessions(updatedSessions);
    setActiveSession(newSession);
    setMessages([]);
    setError(null);
    
    return newSession;
  }, [activeMode, sessions, saveSessions]);

  const selectSession = useCallback((session: ChatSession) => {
    setActiveSession(session);
    setMessages(session.messages || []);
    setActiveMode(session.mode || 'workflow');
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

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isProcessing) return;
    
    // Create session if none exists
    let session = activeSession;
    if (!session) {
      session = createSession();
    }
    
    setIsProcessing(true);
    setError(null);
    
    // Add user message
    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      metadata: { mode: activeMode },
    };
    
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInputValue('');
    
    try {
      let finalPrompt = content;
      let enhancedPrompt: string | undefined;
      
      // Step 1: Auto-enhance prompt if enabled
      if (autoEnhancePrompt) {
        const enhanceResponse = await fetch('/api/agent/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'chat',
            userId: user?.id,
            sessionId: session.id,
            message: `Enhance and expand this prompt to be more detailed and specific for ${activeMode === 'social' ? 'social media content generation' : 'workflow automation'}. Return ONLY the enhanced prompt, nothing else: "${content}"`,
            mode: activeMode,
            systemPrompt: 'You are a prompt enhancement specialist. Take the user\'s simple prompt and make it more detailed, specific, and actionable. Return ONLY the enhanced prompt text, no explanations or prefixes.',
          }),
        });
        
        const enhanceData = await enhanceResponse.json();
        if (enhanceResponse.ok && enhanceData.response) {
          enhancedPrompt = enhanceData.response.trim();
          finalPrompt = enhancedPrompt || content;
        }
      }
      
      // Step 2: Generate social media cards with images if in social mode
      if (activeMode === 'social') {
        // Generate images for social media posts
        const imageResponse = await fetch('/api/agent/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'generate_images',
            userId: user?.id,
            imagePrompt: finalPrompt,
          }),
        });
        
        const imageData = await imageResponse.json();
        
        // Generate captions for each image
        const captionResponse = await fetch('/api/agent/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'chat',
            userId: user?.id,
            sessionId: session.id,
            message: `Based on this request: "${finalPrompt}", generate 3 unique and engaging social media captions with hashtags. Format as JSON array: [{"caption": "...", "hashtags": "#tag1 #tag2 ..."}]`,
            mode: activeMode,
            systemPrompt: 'You are a social media expert. Generate engaging, platform-appropriate captions. Return ONLY valid JSON array with 3 objects containing caption and hashtags.',
          }),
        });
        
        const captionData = await captionResponse.json();
        
        // Parse captions
        let captions: Array<{ caption: string; hashtags: string }> = [];
        try {
          const captionText = captionData.response || '';
          const jsonMatch = captionText.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            captions = JSON.parse(jsonMatch[0]);
          }
        } catch {
          // Fallback captions - will be overridden by image data if available
          captions = [
            { caption: 'Engaging content for your audience!', hashtags: '#socialmedia #content' },
            { caption: 'Share your story with the world!', hashtags: '#marketing #growth' },
            { caption: 'Connect with your community!', hashtags: '#engagement #social' },
          ];
        }
        
        // Create social cards with all image data - prioritize captions from image data
        const socialCards = (imageData.images || []).map((img: any, index: number) => ({
          id: `card-${index}`,
          image: img.data,
          mimeType: img.mimeType || 'image/svg+xml',
          description: img.description || '',
          style: img.style || '',
          caption: img.caption || captions[index]?.caption || `Creative post variation ${index + 1}`,
          hashtags: img.hashtags || captions[index]?.hashtags || '#socialmedia #content',
        }));
        
        // Add assistant message with social cards
        const assistantMessage: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: imageData.description || `Generated ${socialCards.length} social media post variations for: "${content}"`,
          timestamp: new Date().toISOString(),
          metadata: {
            mode: activeMode,
            socialCards: socialCards.length > 0 ? socialCards : undefined,
            enhancedPrompt,
          },
        };
        
        const finalMessages = [...updatedMessages, assistantMessage];
        setMessages(finalMessages);
        
        // Update session
        const updatedSession = {
          ...session,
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
        
      } else {
        // Regular workflow mode - just chat
        const response = await fetch('/api/agent/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'chat',
            userId: user?.id,
            sessionId: session.id,
            message: finalPrompt,
            mode: activeMode,
            systemPrompt: MODES[activeMode].systemPrompt,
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
          metadata: {
            mode: activeMode,
            enhancedPrompt,
          },
        };
        
        const finalMessages = [...updatedMessages, assistantMessage];
        setMessages(finalMessages);
        
        // Update session
        const updatedSession = {
          ...session,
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
      }
      
    } catch (err) {
      console.error('Chat error:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setIsProcessing(false);
    }
  }, [activeSession, activeMode, messages, user, sessions, createSession, saveSessions, isProcessing, autoEnhancePrompt]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  const clearError = () => setError(null);

  // Render empty state
  const renderEmptyState = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-lg"
      >
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-[#25C6F7] to-[#1a9fd4] flex items-center justify-center">
          <Bot className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-3">AI Creative Agent</h2>
        <p className="text-neutral-400 mb-8">
          Create workflows, generate social media content, and automate your creative tasks.
        </p>
        
        {/* Mode selector buttons */}
        <div className="flex gap-4 mb-8 justify-center">
          {Object.values(MODES).map((mode) => {
            const Icon = mode.icon;
            const isActive = activeMode === mode.id;
            return (
              <button
                key={mode.id}
                onClick={() => setActiveMode(mode.id as 'workflow' | 'social')}
                className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                  isActive
                    ? `border-[${mode.color}] bg-[${mode.color}]/10`
                    : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]'
                }`}
                style={isActive ? { borderColor: mode.color, backgroundColor: `${mode.color}10` } : {}}
              >
                <div 
                  className={`w-12 h-12 rounded-xl flex items-center justify-center`}
                  style={{ backgroundColor: isActive ? mode.color : '#374151' }}
                >
                  <Icon className={`w-6 h-6 ${isActive ? 'text-white' : 'text-neutral-400'}`} />
                </div>
                <span className={`text-sm font-medium ${isActive ? 'text-white' : 'text-neutral-400'}`}>
                  {mode.name}
                </span>
              </button>
            );
          })}
        </div>
        
        {/* Quick actions */}
        <div className="grid grid-cols-2 gap-3">
          {QUICK_ACTIONS[activeMode].map((action, index) => (
            <button
              key={index}
              onClick={() => sendMessage(action.prompt)}
              className="flex items-center gap-3 p-4 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] transition-all text-left"
            >
              <Sparkles className="w-5 h-5 text-[#25C6F7]" />
              <span className="text-sm text-neutral-300">{action.label}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );

  // Render chat messages
  const renderMessages = () => (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      <AnimatePresence>
        {messages.map((message) => (
          <motion.div
            key={message.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[80%] ${message.role === 'user' ? 'order-2' : 'order-1'}`}>
              {message.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#25C6F7] to-[#1a9fd4] flex items-center justify-center">
                    <Bot className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-xs text-neutral-400">AI Agent</span>
                  {message.metadata?.mode && (
                    <span 
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{ 
                        backgroundColor: `${MODES[message.metadata.mode].color}20`,
                        color: MODES[message.metadata.mode].color 
                      }}
                    >
                      {MODES[message.metadata.mode].name}
                    </span>
                  )}
                </div>
              )}
              <div className={`rounded-2xl p-4 ${
                message.role === 'user'
                  ? 'bg-[#25C6F7] text-white'
                  : 'bg-white/[0.04] text-neutral-200'
              }`}>
                {message.role === 'assistant' ? (
                  <>
                    {/* Enhanced prompt indicator */}
                    {message.metadata?.enhancedPrompt && (
                      <div className="mb-3 p-2 bg-[#9CF35B]/10 border border-[#9CF35B]/30 rounded-lg">
                        <span className="text-xs text-[#9CF35B] font-medium">✨ Enhanced Prompt</span>
                      </div>
                    )}
                    
                    {/* Regular text content */}
                    <div 
                      className="prose prose-invert max-w-none"
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
                    />
                    
                    {/* Social Media Cards */}
                    {message.metadata?.socialCards && message.metadata.socialCards.length > 0 && (
                      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                        {message.metadata.socialCards.map((card, index) => (
                          <motion.div
                            key={card.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="bg-white/[0.03] rounded-xl overflow-hidden border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                          >
                            {/* Image */}
                            {card.image && (
                              <div className="aspect-square bg-white/[0.03] border border-white/[0.06] relative">
                                <img 
                                  src={`data:${card.mimeType || 'image/svg+xml'};base64,${card.image}`}
                                  alt={`Social post ${index + 1}`}
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute top-2 right-2 px-2 py-1 bg-black/70 rounded-full text-xs text-white">
                                  Post {index + 1}
                                </div>
                              </div>
                            )}
                            {/* Concept Description */}
                            {card.description && (
                              <div className="p-3 bg-white/[0.03] border-b border-white/[0.06]">
                                <p className="text-xs text-neutral-400 italic">{card.description}</p>
                              </div>
                            )}
                            {/* Caption */}
                            <div className="p-4">
                              <p className="text-sm text-neutral-200 mb-2 line-clamp-3">
                                {card.caption}
                              </p>
                              {card.hashtags && (
                                <p className="text-xs text-[#9CF35B]">
                                  {card.hashtags}
                                </p>
                              )}
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
                
                {/* Generated image (legacy) */}
                {message.metadata?.generatedImage && (
                  <div className="mt-4">
                    <img 
                      src={message.metadata.generatedImage} 
                      alt="Generated" 
                      className="rounded-lg max-w-full"
                    />
                  </div>
                )}
              </div>
              <span className="text-xs text-neutral-500 mt-1 block">
                {new Date(message.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
      
      {isProcessing && (
        <div className="flex justify-start">
          <div className="bg-white/[0.03] border border-white/[0.06] backdrop-blur-sm rounded-2xl p-4 min-w-[320px]">
            <AILoadingState customSequences={[
              {
                status: 'Creating your content',
                lines: [
                  'Analyzing your request...',
                  'Generating creative ideas...',
                  'Crafting engaging copy...',
                  'Optimizing for engagement...',
                  'Adding trending hashtags...',
                ],
              },
              {
                status: 'Building social posts',
                lines: [
                  'Designing visual concepts...',
                  'Creating image variations...',
                  'Writing compelling captions...',
                  'Tailoring for platforms...',
                  'Polishing final content...',
                ],
              },
              {
                status: 'Automating workflows',
                lines: [
                  'Mapping process steps...',
                  'Optimizing task sequences...',
                  'Setting up automations...',
                  'Configuring triggers...',
                  'Finalizing workflow...',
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
    <div className="h-full flex bg-[#111214]">
      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full border-r border-white/[0.06] bg-white/[0.02] flex flex-col overflow-hidden"
          >
            {/* Sidebar Header */}
            <div className="p-4 border-b border-white/[0.06]">
              <Button
                className="w-full bg-gradient-to-r from-[#25C6F7] to-[#1a9fd4] text-white font-medium"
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
                  <MessageSquare className="w-8 h-8 mx-auto text-neutral-600 mb-2" />
                  <p className="text-sm text-neutral-500">No conversations yet</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {sessions.map((session) => {
                    const ModeIcon = MODES[session.mode || 'workflow'].icon;
                    const modeColor = MODES[session.mode || 'workflow'].color;
                    return (
                      <div
                        key={session.id}
                        onClick={() => selectSession(session)}
                        className={`w-full text-left p-3 rounded-xl transition-all group cursor-pointer ${
                          activeSession?.id === session.id
                            ? 'bg-[#25C6F7]/10 border border-[#25C6F7]/30'
                            : 'hover:bg-white/[0.03] border border-transparent'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div 
                            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: `${modeColor}20` }}
                          >
                            <ModeIcon className="w-4 h-4" style={{ color: modeColor }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {session.title}
                            </p>
                            <p className="text-xs text-neutral-500">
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
                    );
                  })}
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
              className="text-neutral-400"
              onPress={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeft className="w-5 h-5" />}
            </Button>
            <h1 className="text-lg font-semibold text-white">AI Agent</h1>
            
            {/* Error display */}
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
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-neutral-400">
              <span>Mode:</span>
              <span className="font-medium" style={{ color: MODES[activeMode].color }}>
                {MODES[activeMode].name}
              </span>
            </div>
            
            {/* Connector Dropdown */}
            <ConnectorDropdown agentType="ai" />
          </div>
        </div>
        
        {/* Chat Area */}
        {messages.length === 0 && !isProcessing ? renderEmptyState() : renderMessages()}
        
        {/* Input Area - Fixed at bottom */}
        <div className="flex-shrink-0 p-4 border-t border-white/[0.06]">
          <div className="max-w-4xl mx-auto">
            <div className="relative flex flex-col rounded-xl bg-white/[0.03] border border-white/[0.06] focus-within:border-[#25C6F7]/50 transition-colors">
              {/* Input Header with Auto-Enhance Toggle */}
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.06]/50">
                <span className="text-xs text-neutral-400">AI Assistant</span>
                <button
                  onClick={() => setAutoEnhancePrompt(!autoEnhancePrompt)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    autoEnhancePrompt 
                      ? 'bg-[#9CF35B]/20 text-[#9CF35B] border border-[#9CF35B]/30' 
                      : 'bg-gray-700/50 text-neutral-400 hover:bg-gray-700'
                  }`}
                >
                  <Zap className={`w-3.5 h-3.5 ${autoEnhancePrompt ? 'text-[#9CF35B]' : 'text-neutral-500'}`} />
                  Auto-Enhance
                  <div className={`w-8 h-4 rounded-full transition-colors relative ${autoEnhancePrompt ? 'bg-[#9CF35B]' : 'bg-gray-600'}`}>
                    <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${autoEnhancePrompt ? 'left-4' : 'left-0.5'}`} />
                  </div>
                </button>
              </div>
              
              <textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={activeMode === 'workflow' 
                  ? "Describe a workflow you want to create..." 
                  : "What social media content do you need?"}
                className="w-full px-4 py-3 bg-transparent text-white placeholder:text-neutral-500 resize-none focus:outline-none min-h-[52px] max-h-[200px]"
                rows={1}
                disabled={isProcessing}
              />
              
              <div className="flex items-center justify-between px-3 pb-3">
                {/* Mode selector buttons */}
                <div className="flex items-center gap-2">
                  {Object.values(MODES).map((mode) => {
                    const Icon = mode.icon;
                    const isActive = activeMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        onClick={() => setActiveMode(mode.id as 'workflow' | 'social')}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                        style={{
                          backgroundColor: isActive ? mode.color : '#374151',
                          color: isActive ? (mode.id === 'social' ? '#111827' : '#fff') : '#9ca3af',
                        }}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {mode.name}
                      </button>
                    );
                  })}
                </div>
                
                <Button
                  isIconOnly
                  size="sm"
                  style={{
                    backgroundColor: inputValue.trim() ? MODES[activeMode].color : '#374151',
                    color: inputValue.trim() ? (activeMode === 'social' ? '#111827' : '#fff') : '#9ca3af',
                  }}
                  onPress={() => sendMessage(inputValue)}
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
