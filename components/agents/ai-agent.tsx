'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Button, ScrollShadow } from '@heroui/react';
import { Send, Plus, MessageSquare, Sparkles, X, Trash2, PanelLeftClose, PanelLeft, AlertCircle, Wand2, Share2, Workflow, Bot, Zap, ChevronDown, ChevronRight, Palette, PenTool, Save, Type, ImageIcon, ExternalLink, FolderOpen, Edit2, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/lib/store';
import { generateId } from '@/lib/utils';
import { agentThemes } from '@/lib/theme';
import AILoadingState from '@/components/ui/ai-loading-state';
import { ConnectorDropdown } from '@/components/ui/connector-dropdown';

// Proper markdown message component using react-markdown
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
        <blockquote className="border-l-2 border-[#25C6F7]/60 pl-4 my-3 text-neutral-400 dark:text-neutral-400 italic">{children}</blockquote>
      ),
      code: ({ className, children, ...props }) => {
        const isBlock = className?.includes('language-');
        if (isBlock) {
          return (
            <pre className="bg-[#0a0b08] border border-black/[0.10] dark:border-white/[0.08] rounded-lg p-4 my-3 overflow-x-auto">
              <code className="text-sm text-[#9CF35B] font-mono whitespace-pre">{children}</code>
            </pre>
          );
        }
        return (
          <code className="bg-black/[0.08] dark:bg-white/[0.08] px-1.5 py-0.5 rounded text-[#9CF35B] text-sm font-mono" {...props}>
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
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#25C6F7] hover:underline">
          {children}
        </a>
      ),
      hr: () => <hr className="border-black/[0.10] dark:border-white/[0.08] my-4" />,
    }}
  >
    {content}
  </ReactMarkdown>
);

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
  const lower = message.toLowerCase().trim();

  // Short messages that clearly request images/content
  const shortImageRequests = ['images', 'images?', 'images??', 'image', 'image?', 'photos', 'visuals', 'pics', 'pictures'];
  if (shortImageRequests.some(kw => lower === kw || lower.startsWith(kw + ' ') || lower.endsWith(' ' + kw))) return true;

  const generateKeywords = [
    // Action words
    'generate', 'create', 'make', 'design', 'build', 'produce', 'write', 'draft',
    // Post/content types
    'social media post', 'instagram post', 'facebook post', 'twitter post',
    'linkedin post', 'x post', 'reel', 'story', 'carousel', 'ad ', 'advertisement',
    // Campaign / content terms
    'campaign', 'social media campaign', 'marketing campaign', 'content',
    'caption', 'hashtags', 'post', 'banner',
    // Image requests
    'image', 'images', 'photo', 'visual', 'graphic', 'thumbnail',
    // Action phrases
    'post about', 'post for', 'post on', 'content for', 'caption for', 'hashtags for',
  ];
  return generateKeywords.some(kw => lower.includes(kw));
};

// Brand SVG icons for social platforms
const InstagramIcon = ({ size = 16 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 256 256">
    <g fill="none">
      <rect width="256" height="256" fill="url(#ig0)" rx="60"/>
      <rect width="256" height="256" fill="url(#ig1)" rx="60"/>
      <path fill="#fff" d="M128.009 28c-27.158 0-30.567.119-41.233.604c-10.646.488-17.913 2.173-24.271 4.646c-6.578 2.554-12.157 5.971-17.715 11.531c-5.563 5.559-8.98 11.138-11.542 17.713c-2.48 6.36-4.167 13.63-4.646 24.271c-.477 10.667-.602 14.077-.602 41.236s.12 30.557.604 41.223c.49 10.646 2.175 17.913 4.646 24.271c2.556 6.578 5.973 12.157 11.533 17.715c5.557 5.563 11.136 8.988 17.709 11.542c6.363 2.473 13.631 4.158 24.275 4.646c10.667.485 14.073.604 41.23.604c27.161 0 30.559-.119 41.225-.604c10.646-.488 17.921-2.173 24.284-4.646c6.575-2.554 12.146-5.979 17.702-11.542c5.563-5.558 8.979-11.137 11.542-17.712c2.458-6.361 4.146-13.63 4.646-24.272c.479-10.666.604-14.066.604-41.225s-.125-30.567-.604-41.234c-.5-10.646-2.188-17.912-4.646-24.27c-2.563-6.578-5.979-12.157-11.542-17.716c-5.562-5.562-11.125-8.979-17.708-11.53c-6.375-2.474-13.646-4.16-24.292-4.647c-10.667-.485-14.063-.604-41.23-.604h.031Zm-8.971 18.021c2.663-.004 5.634 0 8.971 0c26.701 0 29.865.096 40.409.575c9.75.446 15.042 2.075 18.567 3.444c4.667 1.812 7.994 3.979 11.492 7.48c3.5 3.5 5.666 6.833 7.483 11.5c1.369 3.52 3 8.812 3.444 18.562c.479 10.542.583 13.708.583 40.396c0 26.688-.104 29.855-.583 40.396c-.446 9.75-2.075 15.042-3.444 18.563c-1.812 4.667-3.983 7.99-7.483 11.488c-3.5 3.5-6.823 5.666-11.492 7.479c-3.521 1.375-8.817 3-18.567 3.446c-10.542.479-13.708.583-40.409.583c-26.702 0-29.867-.104-40.408-.583c-9.75-.45-15.042-2.079-18.57-3.448c-4.666-1.813-8-3.979-11.5-7.479s-5.666-6.825-7.483-11.494c-1.369-3.521-3-8.813-3.444-18.563c-.479-10.542-.575-13.708-.575-40.413c0-26.704.096-29.854.575-40.396c.446-9.75 2.075-15.042 3.444-18.567c1.813-4.667 3.983-8 7.484-11.5c3.5-3.5 6.833-5.667 11.5-7.483c3.525-1.375 8.819-3 18.569-3.448c9.225-.417 12.8-.542 31.437-.563v.025Zm62.351 16.604c-6.625 0-12 5.37-12 11.996c0 6.625 5.375 12 12 12s12-5.375 12-12s-5.375-12-12-12v.004Zm-53.38 14.021c-28.36 0-51.354 22.994-51.354 51.355c0 28.361 22.994 51.344 51.354 51.344c28.361 0 51.347-22.983 51.347-51.344c0-28.36-22.988-51.355-51.349-51.355h.002Zm0 18.021c18.409 0 33.334 14.923 33.334 33.334c0 18.409-14.925 33.334-33.334 33.334c-18.41 0-33.333-14.925-33.333-33.334c0-18.411 14.923-33.334 33.333-33.334Z"/>
      <defs>
        <radialGradient id="ig0" cx="0" cy="0" r="1" gradientTransform="matrix(0 -253.715 235.975 0 68 275.717)" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FD5"/><stop offset=".1" stopColor="#FD5"/><stop offset=".5" stopColor="#FF543E"/><stop offset="1" stopColor="#C837AB"/>
        </radialGradient>
        <radialGradient id="ig1" cx="0" cy="0" r="1" gradientTransform="matrix(22.25952 111.2061 -458.39518 91.75449 -42.881 18.441)" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3771C8"/><stop offset=".128" stopColor="#3771C8"/><stop offset="1" stopColor="#60F" stopOpacity="0"/>
        </radialGradient>
      </defs>
    </g>
  </svg>
);

const FacebookIcon = ({ size = 16 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 256 256">
    <path fill="#1877F2" d="M256 128C256 57.308 198.692 0 128 0C57.308 0 0 57.307 0 128c0 63.888 46.808 116.843 108 126.445V165H75.5v-37H108V99.8c0-32.08 19.11-49.8 48.347-49.8C170.352 50 185 52.5 185 52.5V84h-16.14C152.958 84 148 93.867 148 103.99V128h35.5l-5.675 37H148v89.445c61.192-9.602 108-62.556 108-126.445"/>
    <path fill="#FFF" d="m177.825 165l5.675-37H148v-24.01C148 93.866 152.959 84 168.86 84H185V52.5S170.352 50 156.347 50C127.11 50 108 67.72 108 99.8V128H75.5v37H108v89.445A128.959 128.959 0 0 0 128 256a128.9 128.9 0 0 0 20-1.555V165h29.825"/>
  </svg>
);

const XIcon = ({ size = 16 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24">
    <path fill="currentColor" d="M17.751 2.96h3.067l-6.7 7.659L22 21.039h-6.172l-4.833-6.32l-5.531 6.32h-3.07l7.167-8.19L2 2.96h6.328l4.37 5.777zm-1.076 16.243h1.7L7.404 4.7H5.58z"/>
  </svg>
);

const LinkedInIcon = ({ size = 16 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 256 256">
    <g fill="none">
      <rect width="256" height="256" fill="#0A66C2" rx="60"/>
      <path fill="#fff" d="M184.715 217.685h29.27a4 4 0 0 0 4-3.999l.015-61.842c0-32.323-6.965-57.168-44.738-57.168c-14.359-.534-27.9 6.868-35.207 19.228a.32.32 0 0 1-.595-.161V101.66a4 4 0 0 0-4-4h-27.777a4 4 0 0 0-4 4v112.02a4 4 0 0 0 4 4h29.268a4 4 0 0 0 4-4v-55.373c0-15.657 2.97-30.82 22.381-30.82c19.135 0 19.383 17.916 19.383 31.834v54.364a4 4 0 0 0 4 4ZM38 59.627c0 11.865 9.767 21.627 21.632 21.627c11.862-.001 21.623-9.769 21.623-21.631C81.253 47.761 71.491 38 59.628 38C47.762 38 38 47.763 38 59.627Zm6.959 158.058h29.307a4 4 0 0 0 4-4V101.66a4 4 0 0 0-4-4H44.959a4 4 0 0 0-4 4v112.025a4 4 0 0 0 4 4Z"/>
    </g>
  </svg>
);

const PLATFORM_ICONS: Record<string, React.FC<{ size?: number }>> = {
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  x: XIcon,
  linkedin: LinkedInIcon,
};

// Social platform configs for sharing
const SOCIAL_PLATFORMS = [
  {
    id: 'instagram',
    name: 'Instagram',
    color: '#E1306C',
    getDraftUrl: (caption: string, hashtags: string) =>
      `https://www.instagram.com/`,
    label: 'Post to Instagram',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    color: '#1877F2',
    getDraftUrl: (caption: string, hashtags: string) =>
      `https://www.facebook.com/sharer/sharer.php?quote=${encodeURIComponent(caption + '\n' + hashtags)}`,
    label: 'Post to Facebook',
  },
  {
    id: 'x',
    name: 'X',
    color: '#ffffff',
    getDraftUrl: (caption: string, hashtags: string) =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(caption + '\n' + hashtags)}`,
    label: 'Post to X',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    color: '#0A66C2',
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
  
  // UI state — collapse sidebar by default on mobile
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [inputValue, setInputValue] = useState('');
  const [showMediaPanel, setShowMediaPanel] = useState(false);
  const [expandedCardPlatforms, setExpandedCardPlatforms] = useState<Record<string, boolean>>({});
  const [autoEnhancePrompt, setAutoEnhancePrompt] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Sidebar filter state
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'workflow' | 'social'>('all');
  const [workflowExpanded, setWorkflowExpanded] = useState(true);
  const [socialExpanded, setSocialExpanded] = useState(true);

  // Delete confirmation
  const [deleteConfirmSessionId, setDeleteConfirmSessionId] = useState<string | null>(null);

  // Social card editing state
  const [editingCard, setEditingCard] = useState<{ messageId: string; cardIndex: number } | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editHashtags, setEditHashtags] = useState('');
  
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

  // ---- Update a social card's caption/hashtags ----
  const updateSocialCard = useCallback((messageId: string, cardIndex: number, caption: string, hashtags: string) => {
    const updatedMessages = messages.map(msg => {
      if (msg.id !== messageId || !msg.metadata?.socialCards) return msg;
      const updatedCards = msg.metadata.socialCards.map((card, idx) =>
        idx === cardIndex ? { ...card, caption, hashtags } : card
      );
      return { ...msg, metadata: { ...msg.metadata, socialCards: updatedCards } };
    });
    setMessages(updatedMessages);

    // Persist to session
    if (activeSession) {
      const updatedSession = { ...activeSession, messages: updatedMessages, updatedAt: new Date().toISOString() };
      const updatedSessions = sessions.map(s => s.id === activeSession.id ? updatedSession : s);
      saveSessions(updatedSessions);
      setActiveSession(updatedSession);
    }
    setEditingCard(null);
  }, [messages, activeSession, sessions, saveSessions]);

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
      
      // Upload to dedicated images endpoint → generated-images bucket
      const formData = new FormData();
      formData.append('file', blob, fileName);
      formData.append('path', fileName);

      const response = await fetch('/api/images', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        return {
          storagePath: data.path || fileName,
          publicUrl: data.publicUrl || '',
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
        // === GENERATION MODE: call Cloud Run directly to bypass Vercel 60s timeout ===
        // Image generation takes ~90s; calling through Vercel causes timeout failures
        const AI_AGENT_URL = process.env.NEXT_PUBLIC_AI_AGENT_URL || 'https://ai-agent-839223681631.us-central1.run.app';
        const imageResponse = await fetch(`${AI_AGENT_URL}/generate-images`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: finalPrompt,
            count: 3,
            aspect_ratio: '1:1',
          }),
        });

        let imageData: { images?: Array<{ id: string; data: string; mimeType: string; description?: string; style?: string; caption?: string; hashtags?: string }>; description?: string; count?: number } = { images: [] };
        if (imageResponse.ok) {
          imageData = await imageResponse.json();
        }
        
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
            className="absolute bottom-full left-0 mb-2 w-80 bg-[#1a1b1e] border border-black/[0.10] dark:border-white/[0.08] rounded-xl shadow-2xl overflow-hidden z-50"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-black/[0.08] dark:border-white/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#25C6F7]" />
                <span className="text-sm font-medium text-white">Prompt Tone</span>
              </div>
              <button onClick={() => setShowTonePicker(false)} className="text-neutral-400 dark:text-neutral-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            {/* General tones */}
            <div className="p-3">
              <p className="text-xs text-neutral-400 dark:text-neutral-500 mb-2 uppercase tracking-wider">Prompt Tone</p>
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
                        : 'bg-black/[0.03] dark:bg-white/[0.03] border border-transparent hover:bg-black/[0.06] dark:bg-white/[0.06] text-neutral-400 dark:text-neutral-300'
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
                <p className="text-xs text-neutral-400 dark:text-neutral-500 mb-2 uppercase tracking-wider">Caption Tone</p>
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
                          : 'bg-black/[0.03] dark:bg-white/[0.03] border border-transparent hover:bg-black/[0.06] dark:bg-white/[0.06] text-neutral-400 dark:text-neutral-300'
                      }`}
                    >
                      <span className="font-medium">{tone.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            {/* Custom tone form */}
            <div className="px-3 pb-3 border-t border-black/[0.08] dark:border-white/[0.06] pt-3">
              {showCustomToneForm ? (
                <div className="space-y-2">
                  <input
                    value={customToneName}
                    onChange={e => setCustomToneName(e.target.value)}
                    placeholder="Tone name (e.g. My Brand Voice)"
                    className="w-full px-3 py-2 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.10] dark:border-white/[0.08] rounded-lg text-xs text-white placeholder:text-neutral-400 dark:text-neutral-500 focus:outline-none focus:border-[#25C6F7]/50"
                  />
                  <textarea
                    value={customToneDesc}
                    onChange={e => setCustomToneDesc(e.target.value)}
                    placeholder="Describe the tone (e.g. Friendly, expert, uses tech jargon...)"
                    className="w-full px-3 py-2 bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.10] dark:border-white/[0.08] rounded-lg text-xs text-white placeholder:text-neutral-400 dark:text-neutral-500 focus:outline-none focus:border-[#25C6F7]/50 resize-none"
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
                      className="px-3 py-1.5 text-neutral-400 dark:text-neutral-400 hover:text-white text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowCustomToneForm(true)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-black/[0.03] dark:bg-white/[0.03] border border-dashed border-black/[0.12] dark:border-white/[0.1] rounded-lg text-xs text-neutral-400 dark:text-neutral-400 hover:text-white hover:border-black/[0.15] dark:border-white/[0.2] transition-all"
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
        <p className="text-neutral-400 dark:text-neutral-400 mb-8">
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
                    ? `border-white/20 bg-black/[0.05] dark:bg-white/[0.05]` 
                    : 'border-transparent bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:bg-white/[0.04]'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center`}
                  style={{ backgroundColor: isActive ? mode.color : '#374151' }}
                >
                  <Icon className={`w-6 h-6 ${isActive ? 'text-white' : 'text-neutral-400 dark:text-neutral-400'}`} />
                </div>
                <span className={`text-sm font-medium ${isActive ? 'text-white' : 'text-neutral-400 dark:text-neutral-400'}`}>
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
              className="flex items-center gap-3 p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:bg-white/[0.04] transition-all text-left"
            >
              <Sparkles className="w-5 h-5 text-[#25C6F7]" />
              <span className="text-sm text-neutral-400 dark:text-neutral-300">{action.label}</span>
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
                  <span className="text-xs text-neutral-400 dark:text-neutral-400">AI Agent</span>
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
                  : 'bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] backdrop-blur-sm text-neutral-700 dark:text-neutral-200'
              }`}>
                {message.role === 'assistant' ? (
                  <>
                    {message.metadata?.enhancedPrompt && (
                      <div className="mb-3 p-2 bg-[#9CF35B]/10 border border-[#9CF35B]/30 rounded-lg">
                        <span className="text-xs text-[#9CF35B] font-medium">✨ Enhanced Prompt</span>
                      </div>
                    )}
                    
                    <MarkdownMessage content={message.content} />
                    
                    {/* Social Cards */}
                    {message.metadata?.socialCards && message.metadata.socialCards.length > 0 && (
                      <div className="mt-4 grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {message.metadata.socialCards.map((card, cardIndex) => (
                          <motion.div
                            key={card.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: cardIndex * 0.1 }}
                            className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl overflow-hidden border border-black/[0.08] dark:border-white/[0.06] hover:border-black/[0.15] dark:border-white/[0.12] transition-colors"
                          >
                            <div className="aspect-square bg-black/[0.05] dark:bg-white/[0.05] relative overflow-hidden">
                              {(card.image || card.publicUrl) ? (
                                <img
                                  src={card.publicUrl || (card.mimeType?.includes('svg')
                                    ? `data:image/svg+xml;base64,${card.image}`
                                    : `data:${card.mimeType || 'image/png'};base64,${card.image}`)}
                                  alt={card.description || 'Social media post'}
                                  className="w-full h-full object-cover"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <ImageIcon className="w-8 h-8 text-neutral-400 dark:text-neutral-600" />
                                </div>
                              )}
                              <div className="absolute top-2 right-2 flex items-center gap-1.5">
                                <span className="px-2 py-1 bg-black/70 rounded-full text-xs text-white hidden sm:inline">
                                  {card.style || `Post ${cardIndex + 1}`}
                                </span>
                                <button
                                  onClick={() => { setEditingCard({ messageId: message.id, cardIndex }); setEditCaption(card.caption || ''); setEditHashtags(card.hashtags || ''); }}
                                  className="p-1 bg-black/70 rounded-full hover:bg-black/90 transition-colors"
                                  title="Edit caption"
                                >
                                  <Edit2 className="w-3 h-3 text-white" />
                                </button>
                              </div>
                            </div>
                            
                            {card.description && (
                              <div className="p-3 bg-black/[0.03] dark:bg-white/[0.03] border-b border-black/[0.08] dark:border-white/[0.06]">
                                <p className="text-xs text-neutral-400 dark:text-neutral-400 italic">{card.description}</p>
                              </div>
                            )}
                            
                            <div className="p-2 sm:p-4">
                              {editingCard?.messageId === message.id && editingCard?.cardIndex === cardIndex ? (
                                <div className="mb-3 space-y-2">
                                  <textarea
                                    value={editCaption}
                                    onChange={(e) => setEditCaption(e.target.value)}
                                    rows={3}
                                    className="w-full bg-black/[0.06] dark:bg-white/[0.06] border border-black/[0.15] dark:border-white/[0.12] rounded-lg p-2 text-sm text-neutral-700 dark:text-neutral-200 resize-none focus:outline-none focus:border-[#25C6F7]/50"
                                    placeholder="Caption..."
                                  />
                                  <input
                                    value={editHashtags}
                                    onChange={(e) => setEditHashtags(e.target.value)}
                                    className="w-full bg-black/[0.06] dark:bg-white/[0.06] border border-black/[0.15] dark:border-white/[0.12] rounded-lg p-2 text-xs text-[#9CF35B] focus:outline-none focus:border-[#25C6F7]/50"
                                    placeholder="#hashtags..."
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => updateSocialCard(message.id, cardIndex, editCaption, editHashtags)}
                                      className="flex items-center gap-1 px-3 py-1 bg-[#25C6F7]/20 hover:bg-[#25C6F7]/30 text-[#25C6F7] text-xs rounded-lg transition-colors"
                                    >
                                      <Check className="w-3 h-3" /> Save
                                    </button>
                                    <button
                                      onClick={() => setEditingCard(null)}
                                      className="px-3 py-1 bg-black/[0.05] dark:bg-white/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] text-neutral-400 dark:text-neutral-400 text-xs rounded-lg transition-colors"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <p className="text-sm text-neutral-700 dark:text-neutral-200 mb-2 line-clamp-3">
                                    {card.caption}
                                  </p>
                                  {card.hashtags && (
                                    <p className="text-xs text-[#9CF35B] mb-3">
                                      {card.hashtags}
                                    </p>
                                  )}
                                </>
                              )}
                              
                              {/* Platform sharing buttons */}
                              <div className="flex items-center justify-center gap-2 pt-2 border-t border-black/[0.08] dark:border-white/[0.06] flex-wrap">
                                {SOCIAL_PLATFORMS.map((platform) => {
                                  const PlatformIcon = PLATFORM_ICONS[platform.id];
                                  return (
                                    <motion.a
                                      key={platform.id}
                                      href={platform.getDraftUrl(card.caption, card.hashtags || '')}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="group/platform h-8 w-8 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0 cursor-pointer transition-all duration-200 hover:w-auto hover:px-3 hover:gap-1.5"
                                      style={{ backgroundColor: 'rgba(128,128,128,0.08)' }}
                                      whileHover={{ backgroundColor: `${platform.color}20` }}
                                      title={`Post to ${platform.name}`}
                                    >
                                      <span className="flex-shrink-0">
                                        <PlatformIcon size={15} />
                                      </span>
                                      <span
                                        className="whitespace-nowrap text-[10px] font-medium max-w-0 opacity-0 group-hover/platform:max-w-[100px] group-hover/platform:opacity-100 transition-all duration-200 overflow-hidden"
                                        style={{ color: platform.color }}
                                      >
                                        {platform.name}
                                      </span>
                                    </motion.a>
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
              
              <span className="text-xs text-neutral-400 dark:text-neutral-500 mt-1 block">
                {new Date(message.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </div>
        </motion.div>
      ))}

      {/* Loading state */}
      {isProcessing && (
        <div className="flex justify-start">
          <div className="bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] backdrop-blur-sm rounded-2xl p-4 min-w-[320px]">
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
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-black/[0.03] dark:bg-white/[0.03] transition-all text-left"
        >
          {expanded ? <ChevronDown className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" /> : <ChevronRight className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />}
          <ModeIcon className="w-3.5 h-3.5" style={{ color }} />
          <span className="text-xs font-medium text-neutral-400 dark:text-neutral-300 flex-1">{label}</span>
          <span className="text-[10px] text-neutral-400 dark:text-neutral-500 bg-black/[0.05] dark:bg-white/[0.05] px-1.5 py-0.5 rounded-full">{modeSessions.length}</span>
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
                          ? `bg-black/[0.06] dark:bg-white/[0.06] border border-black/[0.12] dark:border-white/[0.1]`
                          : 'hover:bg-black/[0.03] dark:bg-white/[0.03] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-900 dark:text-white truncate">{session.title}</p>
                          <p className="text-[10px] text-neutral-400 dark:text-neutral-500">{session.messages?.length || 0} msgs</p>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); setDeleteConfirmSessionId(session.id); }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 rounded transition-all"
                        >
                          <Trash2 className="w-3 h-3 text-red-400" />
                        </button>
                      </div>
                      {deleteConfirmSessionId === session.id && (
                        <div className="mt-1.5 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <span className="text-[10px] text-neutral-400 dark:text-neutral-400 flex-1">Delete this chat?</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); deleteSession(session.id); setDeleteConfirmSessionId(null); }}
                            className="text-[10px] px-2 py-0.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded transition-colors"
                          >Yes</button>
                          <button
                            onClick={(e) => { e.stopPropagation(); setDeleteConfirmSessionId(null); }}
                            className="text-[10px] px-2 py-0.5 bg-black/[0.06] dark:bg-white/[0.06] hover:bg-white/[0.1] text-neutral-400 dark:text-neutral-400 rounded transition-colors"
                          >No</button>
                        </div>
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
                      ? 'bg-black/[0.08] dark:bg-white/[0.08] text-white'
                      : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-400 dark:text-neutral-300 hover:bg-black/[0.03] dark:bg-white/[0.03]'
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
                  <MessageSquare className="w-8 h-8 mx-auto text-neutral-400 dark:text-neutral-600 mb-2" />
                  <p className="text-sm text-neutral-400 dark:text-neutral-500">No conversations yet</p>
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
        <div className="h-14 border-b border-black/[0.08] dark:border-white/[0.06] flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button
              isIconOnly
              variant="light"
              className="text-neutral-400 dark:text-neutral-400"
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
            <div className="flex items-center gap-2 text-sm text-neutral-400 dark:text-neutral-400">
              <span>Mode:</span>
              <span className="font-medium" style={{ color: MODES[activeMode].color }}>
                {MODES[activeMode].name}
              </span>
            </div>
            
            {/* Media Gallery Button (Social Media mode only) — icon-only, hover-expand */}
            {activeMode === 'social' && (
              <button
                onClick={() => setShowMediaPanel(!showMediaPanel)}
                className="group/media relative h-8 rounded-lg flex items-center gap-1.5 bg-black/[0.04] dark:bg-white/[0.04] hover:bg-[#9CF35B]/10 border border-transparent hover:border-[#9CF35B]/30 transition-all duration-200 overflow-hidden px-2"
              >
                <FolderOpen className="w-4 h-4 text-neutral-400 dark:text-neutral-400 group-hover/media:text-[#9CF35B] transition-colors flex-shrink-0" />
                {(() => {
                  const mediaCount = messages.reduce((count, msg) => 
                    count + (msg.metadata?.socialCards?.length || 0), 0
                  );
                  return mediaCount > 0 ? (
                    <span className="absolute -top-1 -right-1 text-[9px] bg-[#9CF35B] text-black font-bold w-4 h-4 rounded-full flex items-center justify-center group-hover/media:hidden">
                      {mediaCount}
                    </span>
                  ) : null;
                })()}
                <span className="text-xs text-[#9CF35B] max-w-0 opacity-0 group-hover/media:max-w-[60px] group-hover/media:opacity-100 transition-all duration-200 overflow-hidden whitespace-nowrap">
                  Media
                </span>
              </button>
            )}
            
            {/* Connector — icon-only, hover-expand */}
            <div className="group/conn relative">
              <ConnectorDropdown agentType="ai" />
            </div>
          </div>
        </div>
        
        {/* Media Panel (slide-out) */}
        <AnimatePresence>
          {showMediaPanel && activeMode === 'social' && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-black/[0.08] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] overflow-hidden"
            >
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-[#9CF35B]" />
                    <span className="text-sm font-medium text-white">Generated Media</span>
                  </div>
                  <button onClick={() => setShowMediaPanel(false)} className="text-neutral-400 dark:text-neutral-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {messages
                    .flatMap(msg => msg.metadata?.socialCards || [])
                    .map((card, i) => (
                      <div key={i} className="flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border border-black/[0.08] dark:border-white/[0.06] bg-black/[0.03] dark:bg-white/[0.03]">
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
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 py-4">No media generated yet. Ask me to create social media posts!</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Chat Area */}
        {messages.length === 0 && !isProcessing ? renderEmptyState() : renderMessages()}
        
        {/* Input Area */}
        <div className="flex-shrink-0 p-4 border-t border-black/[0.08] dark:border-white/[0.06]">
          <div className="max-w-4xl mx-auto">
            <div className="relative flex flex-col rounded-xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] focus-within:border-[#25C6F7]/50 transition-colors">
              {/* Input Header with Auto-Enhance & Tone */}
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.04]">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-400 dark:text-neutral-500">AI Assistant</span>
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
                          : 'bg-black/[0.03] dark:bg-white/[0.03] text-neutral-400 dark:text-neutral-400 hover:bg-black/[0.06] dark:bg-white/[0.06] border border-transparent'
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
                        : 'bg-black/[0.03] dark:bg-white/[0.03] text-neutral-400 dark:text-neutral-400 hover:bg-black/[0.06] dark:bg-white/[0.06] border border-transparent'
                    }`}
                  >
                    <Zap className={`w-3.5 h-3.5 ${autoEnhancePrompt ? 'text-[#9CF35B]' : 'text-neutral-400 dark:text-neutral-500'}`} />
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
                className="w-full px-4 py-3 bg-transparent text-white placeholder:text-neutral-400 dark:text-neutral-500 resize-none focus:outline-none min-h-[52px] max-h-[200px]"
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
