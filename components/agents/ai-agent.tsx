'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Button, ScrollShadow } from '@heroui/react';
import { Send, Plus, MessageSquare, Sparkles, X, Trash2, PanelLeftClose, PanelLeft, AlertCircle, Wand2, Share2, Workflow, Bot, Zap, ChevronDown, ChevronRight, Palette, PenTool, Save, Type, ImageIcon, ExternalLink, FolderOpen } from 'lucide-react';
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
      image: string;
      mimeType?: string;
      description?: string;
      style?: string;
      caption: string;
      hashtags?: string;
      storagePath?: string; // Supabase storage path
      publicUrl?: string;   // Public URL for persistent access
    }>;
    enhancedPrompt?: string;
  };
}

interface PromptTone {
  id: string;
  name: string;
  description: string;
  is_custom: boolean;
  tone_type: 'general' | 'caption' | 'both';
}

// Default tones (used before Supabase loads)
const DEFAULT_TONES: PromptTone[] = [
  { id: 'professional', name: 'Professional', description: 'Formal, business-appropriate tone', is_custom: false, tone_type: 'both' },
  { id: 'casual', name: 'Casual', description: 'Friendly, conversational tone', is_custom: false, tone_type: 'both' },
  { id: 'creative', name: 'Creative', description: 'Imaginative, bold with vivid language', is_custom: false, tone_type: 'both' },
  { id: 'persuasive', name: 'Persuasive', description: 'Compelling, action-oriented', is_custom: false, tone_type: 'both' },
  { id: 'witty', name: 'Witty', description: 'Clever, humorous with personality', is_custom: false, tone_type: 'caption' },
  { id: 'inspirational', name: 'Inspirational', description: 'Motivating, uplifting', is_custom: false, tone_type: 'caption' },
  { id: 'minimalist', name: 'Minimalist', description: 'Short, punchy maximum impact', is_custom: false, tone_type: 'caption' },
];

// Mode configurations
const MODES = {
  workflow: {
    id: 'workflow',
    name: 'Workflow',
    description: 'Create and manage automated workflows',
    icon: Workflow,
    color: '#25C6F7',
    bgColor: 'bg-[#25C6F7]',
    bgColorLight: 'bg-[#25C6F7]/20',
    textColor: 'text-[#25C6F7]',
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

// Detect if user wants to GENERATE posts vs just chatting
const isGenerationIntent = (message: string): boolean => {
  const lower = message.toLowerCase();
  const generateKeywords = [
    'generate', 'create', 'make', 'design', 'build', 'produce',
    'write a post', 'draft a post', 'social media post', 'instagram post',
    'facebook post', 'twitter post', 'linkedin post', 'x post',
    'create content', 'generate content', 'make content',
    'create image', 'generate image', 'make image',
    'create a', 'generate a', 'make a',
    'post about', 'post for', 'post on',
    'content for', 'caption for', 'hashtags for',
  ];
  return generateKeywords.some(kw => lower.includes(kw));
};

// Social platform configs for sharing
const SOCIAL_PLATFORMS = [
  {
    id: 'instagram',
    name: 'Instagram',
    color: '#E1306C',
    icon: '📸',
    getDraftUrl: (caption: string, hashtags: string) =>
      `https://www.instagram.com/`, // Instagram doesn't support draft URLs, open app
    label: 'Post to Instagram',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    color: '#1877F2',
    icon: '📘',
    getDraftUrl: (caption: string, hashtags: string) =>
      `https://www.facebook.com/sharer/sharer.php?quote=${encodeURIComponent(caption + '\n' + hashtags)}`,
    label: 'Post to Facebook',
  },
  {
    id: 'x',
    name: 'X',
    color: '#000000',
    icon: '𝕏',
    getDraftUrl: (caption: string, hashtags: string) =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(caption + '\n' + hashtags)}`,
    label: 'Post to X',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    color: '#0A66C2',
    icon: '💼',
    getDraftUrl: (caption: string, hashtags: string) =>
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://trigentai.com')}&summary=${encodeURIComponent(caption)}`,
    label: 'Post to LinkedIn',
  },
];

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
  const [showMediaPanel, setShowMediaPanel] = useState(false);
  const [expandedCardPlatforms, setExpandedCardPlatforms] = useState<Record<string, boolean>>({});
  const [autoEnhancePrompt, setAutoEnhancePrompt] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Sidebar filter state
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'workflow' | 'social'>('all');
  const [workflowExpanded, setWorkflowExpanded] = useState(true);
  const [socialExpanded, setSocialExpanded] = useState(true);
  
  // Tone picker state
  const [showTonePicker, setShowTonePicker] = useState(false);
  const [selectedTone, setSelectedTone] = useState<PromptTone | null>(null);
  const [captionTone, setCaptionTone] = useState<PromptTone | null>(null);
  const [tones, setTones] = useState<PromptTone[]>(DEFAULT_TONES);
  const [showCustomToneForm, setShowCustomToneForm] = useState(false);
  const [customToneName, setCustomToneName] = useState('');
  const [customToneDesc, setCustomToneDesc] = useState('');
  const tonePickerRef = useRef<HTMLDivElement>(null);

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, [user]);

  // Close tone picker on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (tonePickerRef.current && !tonePickerRef.current.contains(e.target as Node)) {
        setShowTonePicker(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadSessions = async () => {
    if (!user) return;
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
      const cleanedSessions = updatedSessions.map(session => ({
        ...session,
        messages: session.messages.map(msg => ({
          ...msg,
          metadata: msg.metadata ? {
            ...msg.metadata,
            generatedImage: undefined,
            socialCards: msg.metadata.socialCards?.map(card => ({
              ...card,
              image: card.publicUrl ? undefined : card.image, // Keep base64 only if no publicUrl
              hasImage: !!card.image || !!card.publicUrl,
              publicUrl: card.publicUrl, // Always keep the public URL
              storagePath: card.storagePath,
            })),
          } : undefined,
        })),
      }));
      
      const limitedSessions = cleanedSessions.slice(0, 15);
      localStorage.setItem(`ai_sessions_${user.id}`, JSON.stringify(limitedSessions));
      setSessions(updatedSessions);
    } catch (error) {
      console.warn('Failed to save sessions to localStorage:', error);
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        try {
          const recentSession = updatedSessions[0];
          if (recentSession) {
            const minimalSessions = [{
              ...recentSession,
              messages: recentSession.messages.slice(-10).map(msg => ({
                ...msg,
                metadata: msg.metadata ? {
                  ...msg.metadata,
                  socialCards: msg.metadata.socialCards?.map(c => ({
                    ...c,
                    image: undefined,
                    publicUrl: c.publicUrl,
                    storagePath: c.storagePath,
                  })),
                } : undefined,
              })),
            }];
            localStorage.setItem(`ai_sessions_${user.id}`, JSON.stringify(minimalSessions));
          }
        } catch {
          localStorage.removeItem(`ai_sessions_${user.id}`);
        }
      }
      setSessions(updatedSessions);
    }
  }, [user]);

  // ---- Mode switching: auto-create new session ----
  const switchMode = useCallback((newMode: 'workflow' | 'social') => {
    if (newMode === activeMode) return;
    
    setActiveMode(newMode);
    
    // Find existing session for this mode, or create new
    const modeSession = sessions.find(s => s.mode === newMode);
    if (modeSession) {
      setActiveSession(modeSession);
      setMessages(modeSession.messages || []);
    } else {
      // Create new session for the new mode
      const newSession: ChatSession = {
        id: generateId(),
        title: `${MODES[newMode].name} - ${new Date().toLocaleDateString()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        mode: newMode,
        messages: [],
      };
      const updatedSessions = [newSession, ...sessions];
      saveSessions(updatedSessions);
      setActiveSession(newSession);
      setMessages([]);
    }
    
    setError(null);
  }, [activeMode, sessions, saveSessions]);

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

  // ---- Upload image to Supabase Storage ----
  const uploadImageToSupabase = async (base64Data: string, mimeType: string, sessionId: string, index: number): Promise<{ storagePath: string; publicUrl: string } | null> => {
    try {
      // Convert base64 to blob
      const byteChars = atob(base64Data);
      const byteNums = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNums[i] = byteChars.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNums);
      const ext = mimeType.includes('svg') ? 'svg' : mimeType.includes('png') ? 'png' : 'jpg';
      const blob = new Blob([byteArray], { type: mimeType });
      
      const fileName = `${sessionId}/${Date.now()}_${index}.${ext}`;
      
      // Upload via our API or directly to Supabase
      const formData = new FormData();
      formData.append('file', blob, fileName);
      formData.append('bucket', 'generated-images');
      formData.append('path', fileName);
      
      const response = await fetch('/api/files', {
        method: 'POST',
        body: formData,
      });
      
      if (response.ok) {
        const data = await response.json();
        return {
          storagePath: data.path || fileName,
          publicUrl: data.publicUrl || data.url || '',
        };
      }
      
      console.warn('Image upload failed, keeping base64');
      return null;
    } catch (err) {
      console.warn('Image upload error:', err);
      return null;
    }
  };

  // ---- Save custom tone to Supabase ----
  const saveCustomTone = async () => {
    if (!customToneName.trim() || !customToneDesc.trim()) return;
    
    const newTone: PromptTone = {
      id: generateId(),
      name: customToneName.trim(),
      description: customToneDesc.trim(),
      is_custom: true,
      tone_type: 'both',
    };
    
    setTones(prev => [...prev, newTone]);
    setSelectedTone(newTone);
    setCustomToneName('');
    setCustomToneDesc('');
    setShowCustomToneForm(false);
    
    // TODO: persist to Supabase prompt_tones table
    // This will work once the SQL migration is run
  };

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isProcessing) return;
    
    let session = activeSession;
    if (!session) {
      session = createSession();
    }
    
    // Ensure session mode matches active mode
    if (session.mode !== activeMode) {
      session = createSession();
    }
    
    setIsProcessing(true);
    setError(null);
    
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
      
      // Build tone instruction
      const toneInstruction = selectedTone 
        ? `Use a ${selectedTone.name.toLowerCase()} tone: ${selectedTone.description}.` 
        : '';
      const captionToneInstruction = captionTone
        ? `For captions, use a ${captionTone.name.toLowerCase()} tone: ${captionTone.description}.`
        : '';
      
      // Step 1: Auto-enhance prompt if enabled
      if (autoEnhancePrompt) {
        const enhancePromptText = `Enhance and expand this prompt to be more detailed and specific for ${
          activeMode === 'social' ? 'social media content generation' : 'workflow automation'
        }. ${toneInstruction} Return ONLY the enhanced prompt, nothing else: "${content}"`;
        
        const enhanceResponse = await fetch('/api/agent/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'chat',
            userId: user?.id,
            sessionId: session.id,
            message: enhancePromptText,
            mode: activeMode,
          }),
        });
        
        const enhanceData = await enhanceResponse.json();
        if (enhanceResponse.ok && enhanceData.response) {
          enhancedPrompt = enhanceData.response.trim();
          finalPrompt = enhancedPrompt || content;
        }
      }
      
      // Step 2: Determine if we should generate posts or just chat
      const shouldGeneratePosts = activeMode === 'social' && isGenerationIntent(content);
      
      if (shouldGeneratePosts) {
        // === GENERATION MODE: user explicitly asked to create posts ===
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
        
        const captionPrompt = `Based on this request: "${finalPrompt}", generate 3 unique and engaging social media captions with hashtags. ${captionToneInstruction || toneInstruction} Format as JSON array: [{"caption": "...", "hashtags": "#tag1 #tag2 ..."}]`;
        
        const captionResponse = await fetch('/api/agent/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'chat',
            userId: user?.id,
            sessionId: session.id,
            message: captionPrompt,
            mode: activeMode,
          }),
        });
        
        const captionData = await captionResponse.json();
        
        let captions: Array<{ caption: string; hashtags: string }> = [];
        try {
          const captionText = captionData.response || '';
          const jsonMatch = captionText.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            captions = JSON.parse(jsonMatch[0]);
          }
        } catch {
          captions = [
            { caption: 'Engaging content for your audience!', hashtags: '#socialmedia #content' },
            { caption: 'Share your story with the world!', hashtags: '#marketing #growth' },
            { caption: 'Connect with your community!', hashtags: '#engagement #social' },
          ];
        }
        
        const socialCards = await Promise.all(
          (imageData.images || []).map(async (img: any, index: number) => {
            let storagePath: string | undefined;
            let publicUrl: string | undefined;
            
            if (img.data && img.mimeType !== 'image/svg+xml') {
              const uploadResult = await uploadImageToSupabase(
                img.data, img.mimeType || 'image/png', session!.id, index
              );
              if (uploadResult) {
                storagePath = uploadResult.storagePath;
                publicUrl = uploadResult.publicUrl;
              }
            }
            
            return {
              id: `card-${index}`,
              image: img.data,
              mimeType: img.mimeType || 'image/svg+xml',
              description: img.description || '',
              style: img.style || '',
              caption: img.caption || captions[index]?.caption || `Creative post variation ${index + 1}`,
              hashtags: img.hashtags || captions[index]?.hashtags || '#socialmedia #content',
              storagePath,
              publicUrl,
            };
          })
        );
        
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
        
        const updatedSession = { ...session, messages: finalMessages, updatedAt: new Date().toISOString() };
        const updatedSessions = sessions.map(s => s.id === session!.id ? updatedSession : s);
        if (!sessions.find(s => s.id === session!.id)) updatedSessions.unshift(updatedSession);
        saveSessions(updatedSessions);
        setActiveSession(updatedSession);
        
      } else {
        // === NATURAL CHAT MODE: works for both workflow AND social ===
        const response = await fetch('/api/agent/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'chat',
            userId: user?.id,
            sessionId: session.id,
            message: `${toneInstruction ? toneInstruction + ' ' : ''}${finalPrompt}`,
            mode: activeMode,
          }),
        });
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to get response');
        
        const assistantMessage: ChatMessage = {
          id: generateId(),
          role: 'assistant',
          content: data.response,
          timestamp: new Date().toISOString(),
          metadata: { mode: activeMode, enhancedPrompt },
        };
        
        const finalMessages = [...updatedMessages, assistantMessage];
        setMessages(finalMessages);
        
        const updatedSession = { ...session, messages: finalMessages, updatedAt: new Date().toISOString() };
        const updatedSessions = sessions.map(s => s.id === session!.id ? updatedSession : s);
        if (!sessions.find(s => s.id === session!.id)) updatedSessions.unshift(updatedSession);
        saveSessions(updatedSessions);
        setActiveSession(updatedSession);
      }
      
    } catch (err) {
      console.error('Chat error:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setIsProcessing(false);
    }
  }, [activeSession, activeMode, messages, user, sessions, createSession, saveSessions, isProcessing, autoEnhancePrompt, selectedTone, captionTone]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  const clearError = () => setError(null);

  // ---- Filter sessions by mode ----
  const workflowSessions = sessions.filter(s => s.mode === 'workflow');
  const socialSessions = sessions.filter(s => s.mode === 'social');

  // ---- Render tone picker ----
  const renderTonePicker = () => {
    const generalTones = tones.filter(t => t.tone_type === 'general' || t.tone_type === 'both');
    const captionTones = tones.filter(t => t.tone_type === 'caption' || t.tone_type === 'both');
    
    return (
      <AnimatePresence>
        {showTonePicker && (
          <motion.div
            ref={tonePickerRef}
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full left-0 mb-2 w-80 bg-[#1a1b1e] border border-white/[0.08] rounded-xl shadow-2xl overflow-hidden z-50"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#25C6F7]" />
                <span className="text-sm font-medium text-white">Prompt Tone</span>
              </div>
              <button onClick={() => setShowTonePicker(false)} className="text-neutral-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            {/* General tones */}
            <div className="p-3">
              <p className="text-xs text-neutral-500 mb-2 uppercase tracking-wider">Prompt Tone</p>
              <div className="grid grid-cols-2 gap-1.5">
                {generalTones.map(tone => (
                  <button
                    key={tone.id}
                    onClick={() => {
                      setSelectedTone(selectedTone?.id === tone.id ? null : tone);
                    }}
                    className={`text-left px-3 py-2 rounded-lg text-xs transition-all ${
                      selectedTone?.id === tone.id
                        ? 'bg-[#25C6F7]/20 border border-[#25C6F7]/40 text-[#25C6F7]'
                        : 'bg-white/[0.03] border border-transparent hover:bg-white/[0.06] text-neutral-300'
                    }`}
                  >
                    <span className="font-medium">{tone.name}</span>
                    {tone.is_custom && <span className="ml-1 text-[10px] text-[#9CF35B]">✦</span>}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Caption tone (only in social mode) */}
            {activeMode === 'social' && (
              <div className="px-3 pb-3">
                <p className="text-xs text-neutral-500 mb-2 uppercase tracking-wider">Caption Tone</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {captionTones.map(tone => (
                    <button
                      key={`caption-${tone.id}`}
                      onClick={() => {
                        setCaptionTone(captionTone?.id === tone.id ? null : tone);
                      }}
                      className={`text-left px-3 py-2 rounded-lg text-xs transition-all ${
                        captionTone?.id === tone.id
                          ? 'bg-[#9CF35B]/20 border border-[#9CF35B]/40 text-[#9CF35B]'
                          : 'bg-white/[0.03] border border-transparent hover:bg-white/[0.06] text-neutral-300'
                      }`}
                    >
                      <span className="font-medium">{tone.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            {/* Custom tone form */}
            <div className="px-3 pb-3 border-t border-white/[0.06] pt-3">
              {showCustomToneForm ? (
                <div className="space-y-2">
                  <input
                    value={customToneName}
                    onChange={e => setCustomToneName(e.target.value)}
                    placeholder="Tone name (e.g. My Brand Voice)"
                    className="w-full px-3 py-2 bg-white/[0.03] border border-white/[0.08] rounded-lg text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#25C6F7]/50"
                  />
                  <textarea
                    value={customToneDesc}
                    onChange={e => setCustomToneDesc(e.target.value)}
                    placeholder="Describe the tone (e.g. Friendly, expert, uses tech jargon...)"
                    className="w-full px-3 py-2 bg-white/[0.03] border border-white/[0.08] rounded-lg text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#25C6F7]/50 resize-none"
                    rows={2}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={saveCustomTone}
                      disabled={!customToneName.trim() || !customToneDesc.trim()}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#25C6F7]/20 text-[#25C6F7] rounded-lg text-xs font-medium hover:bg-[#25C6F7]/30 disabled:opacity-40 transition-all"
                    >
                      <Save className="w-3 h-3" />
                      Save Tone
                    </button>
                    <button
                      onClick={() => { setShowCustomToneForm(false); setCustomToneName(''); setCustomToneDesc(''); }}
                      className="px-3 py-1.5 text-neutral-400 hover:text-white text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowCustomToneForm(true)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-white/[0.03] border border-dashed border-white/[0.1] rounded-lg text-xs text-neutral-400 hover:text-white hover:border-white/[0.2] transition-all"
                >
                  <PenTool className="w-3 h-3" />
                  Create Custom Tone
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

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
          Create automated workflows or generate social media content with AI-powered images.
        </p>
        
        {/* Mode Selector */}
        <div className="flex gap-4 mb-8 justify-center">
          {Object.values(MODES).map((mode) => {
            const Icon = mode.icon;
            const isActive = activeMode === mode.id;
            return (
              <button
                key={mode.id}
                onClick={() => switchMode(mode.id as 'workflow' | 'social')}
                className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                  isActive 
                    ? `border-white/20 bg-white/[0.05]` 
                    : 'border-transparent bg-white/[0.02] hover:bg-white/[0.04]'
                }`}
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

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          {QUICK_ACTIONS[activeMode].map((action, index) => (
            <button
              key={index}
              onClick={() => { setInputValue(action.prompt); }}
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

  // Render messages
  const renderMessages = () => (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {messages.map((message, index) => (
        <motion.div
          key={message.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
        >
          <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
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
                  : 'bg-white/[0.03] border border-white/[0.06] backdrop-blur-sm text-neutral-200'
              }`}>
                {message.role === 'assistant' ? (
                  <>
                    {message.metadata?.enhancedPrompt && (
                      <div className="mb-3 p-2 bg-[#9CF35B]/10 border border-[#9CF35B]/30 rounded-lg">
                        <span className="text-xs text-[#9CF35B] font-medium">✨ Enhanced Prompt</span>
                      </div>
                    )}
                    
                    <div
                      className="prose prose-invert max-w-none"
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
                    />
                    
                    {/* Social Cards */}
                    {message.metadata?.socialCards && message.metadata.socialCards.length > 0 && (
                      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                        {message.metadata.socialCards.map((card, cardIndex) => (
                          <motion.div
                            key={card.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: cardIndex * 0.1 }}
                            className="bg-white/[0.03] rounded-xl overflow-hidden border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                          >
                            {(card.image || card.publicUrl) && (
                              <div className="aspect-square bg-white/[0.03] border border-white/[0.06] relative">
                                <img 
                                  src={card.publicUrl || (card.mimeType?.includes('svg') 
                                    ? `data:image/svg+xml;base64,${card.image}` 
                                    : `data:${card.mimeType || 'image/png'};base64,${card.image}`)}
                                  alt={card.description || 'Social media post'}
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute top-2 right-2 px-2 py-1 bg-black/70 rounded-full text-xs text-white">
                                  {card.style || `Post ${cardIndex + 1}`}
                                </div>
                              </div>
                            )}
                            
                            {card.description && (
                              <div className="p-3 bg-white/[0.03] border-b border-white/[0.06]">
                                <p className="text-xs text-neutral-400 italic">{card.description}</p>
                              </div>
                            )}
                            
                            <div className="p-4">
                              <p className="text-sm text-neutral-200 mb-2 line-clamp-3">
                                {card.caption}
                              </p>
                              {card.hashtags && (
                                <p className="text-xs text-[#9CF35B] mb-3">
                                  {card.hashtags}
                                </p>
                              )}
                              
                              {/* Platform sharing buttons */}
                              <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.06]">
                                {SOCIAL_PLATFORMS.map((platform) => {
                                  const cardKey = `${card.id}-${platform.id}`;
                                  const isExpanded = expandedCardPlatforms[cardKey];
                                  return (
                                    <motion.button
                                      key={platform.id}
                                      onClick={() => {
                                        if (isExpanded) {
                                          // Open draft URL
                                          window.open(
                                            platform.getDraftUrl(card.caption, card.hashtags || ''),
                                            '_blank'
                                          );
                                        } else {
                                          setExpandedCardPlatforms(prev => ({
                                            ...prev,
                                            [cardKey]: true,
                                          }));
                                          // Auto-collapse after 3s
                                          setTimeout(() => {
                                            setExpandedCardPlatforms(prev => ({
                                              ...prev,
                                              [cardKey]: false,
                                            }));
                                          }, 3000);
                                        }
                                      }}
                                      animate={{ width: isExpanded ? 'auto' : 28 }}
                                      className="h-7 rounded-md flex items-center gap-1.5 text-[10px] font-medium transition-colors overflow-hidden flex-shrink-0"
                                      style={{
                                        backgroundColor: isExpanded ? `${platform.color}20` : 'rgba(255,255,255,0.04)',
                                        color: isExpanded ? platform.color : '#9ca3af',
                                        border: isExpanded ? `1px solid ${platform.color}40` : '1px solid transparent',
                                        paddingLeft: 6,
                                        paddingRight: isExpanded ? 8 : 6,
                                      }}
                                      title={platform.label}
                                    >
                                      <span className="text-xs flex-shrink-0">{platform.icon}</span>
                                      {isExpanded && (
                                        <motion.span
                                          initial={{ opacity: 0, width: 0 }}
                                          animate={{ opacity: 1, width: 'auto' }}
                                          className="whitespace-nowrap flex items-center gap-1"
                                        >
                                          Post to {platform.name}
                                          <ExternalLink className="w-2.5 h-2.5" />
                                        </motion.span>
                                      )}
                                    </motion.button>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
              </div>
              
              <span className="text-xs text-neutral-500 mt-1 block">
                {new Date(message.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </div>
        </motion.div>
      ))}

      {/* Loading state */}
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
            ]} />
          </div>
        </div>
      )}
      
      <div ref={messagesEndRef} />
    </div>
  );

  // ---- Sidebar session group ----
  const renderSessionGroup = (label: string, modeSessions: ChatSession[], modeKey: 'workflow' | 'social', expanded: boolean, setExpanded: (v: boolean) => void) => {
    const ModeIcon = MODES[modeKey].icon;
    const color = MODES[modeKey].color;
    
    return (
      <div className="mb-2">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/[0.03] transition-all text-left"
        >
          {expanded ? <ChevronDown className="w-3.5 h-3.5 text-neutral-500" /> : <ChevronRight className="w-3.5 h-3.5 text-neutral-500" />}
          <ModeIcon className="w-3.5 h-3.5" style={{ color }} />
          <span className="text-xs font-medium text-neutral-300 flex-1">{label}</span>
          <span className="text-[10px] text-neutral-500 bg-white/[0.05] px-1.5 py-0.5 rounded-full">{modeSessions.length}</span>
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
                  <p className="text-xs text-neutral-600 px-3 py-2">No conversations</p>
                ) : (
                  modeSessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => selectSession(session)}
                      className={`w-full text-left p-2.5 rounded-lg transition-all group cursor-pointer ${
                        activeSession?.id === session.id
                          ? `bg-white/[0.06] border border-white/[0.1]`
                          : 'hover:bg-white/[0.03] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-white truncate">{session.title}</p>
                          <p className="text-[10px] text-neutral-500">{session.messages?.length || 0} msgs</p>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 rounded transition-all"
                        >
                          <Trash2 className="w-3 h-3 text-red-400" />
                        </button>
                      </div>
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

  return (
    <div className="h-full flex bg-[#111214]">
      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full border-r border-white/[0.06] bg-white/[0.02] flex flex-col overflow-hidden"
          >
            {/* Sidebar Header */}
            <div className="p-3 border-b border-white/[0.06]">
              <Button
                className="w-full bg-gradient-to-r from-[#25C6F7] to-[#1a9fd4] text-white font-medium text-sm"
                size="sm"
                startContent={<Plus className="w-4 h-4" />}
                onPress={createSession}
              >
                New Chat
              </Button>
            </div>
            
            {/* Mode Filter Tabs */}
            <div className="px-3 pt-3 pb-1 flex gap-1">
              {(['all', 'workflow', 'social'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setSidebarFilter(filter)}
                  className={`flex-1 text-[10px] font-medium py-1.5 px-2 rounded-md transition-all capitalize ${
                    sidebarFilter === filter
                      ? 'bg-white/[0.08] text-white'
                      : 'text-neutral-500 hover:text-neutral-300 hover:bg-white/[0.03]'
                  }`}
                >
                  {filter === 'all' ? 'All' : MODES[filter].name}
                </button>
              ))}
            </div>
            
            {/* Sessions List - Grouped by Mode */}
            <ScrollShadow className="flex-1 p-2">
              {sessions.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="w-8 h-8 mx-auto text-neutral-600 mb-2" />
                  <p className="text-sm text-neutral-500">No conversations yet</p>
                </div>
              ) : (
                <>
                  {(sidebarFilter === 'all' || sidebarFilter === 'workflow') && (
                    renderSessionGroup('Workflow Automation', workflowSessions, 'workflow', workflowExpanded, setWorkflowExpanded)
                  )}
                  {(sidebarFilter === 'all' || sidebarFilter === 'social') && (
                    renderSessionGroup('Social Media', socialSessions, 'social', socialExpanded, setSocialExpanded)
                  )}
                </>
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
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-neutral-400">
              <span>Mode:</span>
              <span className="font-medium" style={{ color: MODES[activeMode].color }}>
                {MODES[activeMode].name}
              </span>
            </div>
            
            {/* Media Gallery Button (Social Media mode only) */}
            {activeMode === 'social' && (
              <Button
                size="sm"
                variant="light"
                className="text-neutral-400 hover:text-white"
                startContent={<FolderOpen className="w-4 h-4" />}
                onPress={() => setShowMediaPanel(!showMediaPanel)}
              >
                <span className="text-xs">Media</span>
                {(() => {
                  const mediaCount = messages.reduce((count, msg) => 
                    count + (msg.metadata?.socialCards?.length || 0), 0
                  );
                  return mediaCount > 0 ? (
                    <span className="ml-1 text-[10px] bg-[#9CF35B]/20 text-[#9CF35B] px-1.5 py-0.5 rounded-full">
                      {mediaCount}
                    </span>
                  ) : null;
                })()}
              </Button>
            )}
            
            <ConnectorDropdown agentType="ai" />
          </div>
        </div>
        
        {/* Media Panel (slide-out) */}
        <AnimatePresence>
          {showMediaPanel && activeMode === 'social' && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-white/[0.06] bg-white/[0.02] overflow-hidden"
            >
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-[#9CF35B]" />
                    <span className="text-sm font-medium text-white">Generated Media</span>
                  </div>
                  <button onClick={() => setShowMediaPanel(false)} className="text-neutral-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {messages
                    .flatMap(msg => msg.metadata?.socialCards || [])
                    .map((card, i) => (
                      <div key={i} className="flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border border-white/[0.06] bg-white/[0.03]">
                        {(card.image || card.publicUrl) && (
                          <img 
                            src={card.publicUrl || (card.mimeType?.includes('svg') 
                              ? `data:image/svg+xml;base64,${card.image}` 
                              : `data:${card.mimeType || 'image/png'};base64,${card.image}`)}
                            alt={card.description || 'Generated'}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                    ))
                  }
                  {messages.flatMap(msg => msg.metadata?.socialCards || []).length === 0 && (
                    <p className="text-xs text-neutral-500 py-4">No media generated yet. Ask me to create social media posts!</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Chat Area */}
        {messages.length === 0 && !isProcessing ? renderEmptyState() : renderMessages()}
        
        {/* Input Area */}
        <div className="flex-shrink-0 p-4 border-t border-white/[0.06]">
          <div className="max-w-4xl mx-auto">
            <div className="relative flex flex-col rounded-xl bg-white/[0.03] border border-white/[0.06] focus-within:border-[#25C6F7]/50 transition-colors">
              {/* Input Header with Auto-Enhance & Tone */}
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.04]">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-500">AI Assistant</span>
                  {selectedTone && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#25C6F7]/15 text-[#25C6F7]">
                      {selectedTone.name}
                    </span>
                  )}
                  {captionTone && activeMode === 'social' && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#9CF35B]/15 text-[#9CF35B]">
                      Caption: {captionTone.name}
                    </span>
                  )}
                </div>
                
                <div className="flex items-center gap-2">
                  {/* Tone Picker Button */}
                  <div className="relative">
                    <button
                      onClick={() => setShowTonePicker(!showTonePicker)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                        selectedTone || captionTone
                          ? 'bg-[#25C6F7]/20 text-[#25C6F7] border border-[#25C6F7]/30'
                          : 'bg-white/[0.03] text-neutral-400 hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" />
                      Tone
                    </button>
                    {renderTonePicker()}
                  </div>
                  
                  {/* Auto-Enhance Toggle */}
                  <button
                    onClick={() => setAutoEnhancePrompt(!autoEnhancePrompt)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                      autoEnhancePrompt 
                        ? 'bg-[#9CF35B]/20 text-[#9CF35B] border border-[#9CF35B]/30' 
                        : 'bg-white/[0.03] text-neutral-400 hover:bg-white/[0.06] border border-transparent'
                    }`}
                  >
                    <Zap className={`w-3.5 h-3.5 ${autoEnhancePrompt ? 'text-[#9CF35B]' : 'text-neutral-500'}`} />
                    Enhance
                    <div className={`w-7 h-3.5 rounded-full transition-colors relative ${autoEnhancePrompt ? 'bg-[#9CF35B]' : 'bg-gray-600'}`}>
                      <div className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-all ${autoEnhancePrompt ? 'left-3.5' : 'left-0.5'}`} />
                    </div>
                  </button>
                </div>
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
                        onClick={() => switchMode(mode.id as 'workflow' | 'social')}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                        style={{
                          backgroundColor: isActive ? mode.color : 'rgba(255,255,255,0.03)',
                          color: isActive ? (mode.id === 'social' ? '#111827' : '#fff') : '#9ca3af',
                          border: isActive ? 'none' : '1px solid rgba(255,255,255,0.06)',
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
                    backgroundColor: inputValue.trim() ? MODES[activeMode].color : 'rgba(255,255,255,0.05)',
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
