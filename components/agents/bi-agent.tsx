'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Button, ScrollShadow, Tooltip, Modal, ModalContent, ModalHeader, ModalBody, Badge } from '@heroui/react';
import { Upload, FileText, Send, Plus, MessageSquare, Trash2, PanelLeftClose, PanelLeft, AlertCircle, X, Bot, FileSpreadsheet, File, FolderOpen, Edit2, Check, Loader2, RefreshCw, FileType, Hash } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { useAuthStore } from '@/lib/store';
import { generateId } from '@/lib/utils';
import { agentThemes } from '@/lib/theme';
import AILoadingState from '@/components/ui/ai-loading-state';
import { ConnectorDropdown } from '@/components/ui/connector-dropdown';
import { OpenUIRenderer, type VisualizationConfig } from '@/components/ui/openui-renderer';
import {
  createSession,
  getSessions,
  deleteSession,
  updateSessionTitle,
  addMessage,
  getSessionWithMessages,
  generateTitleFromMessage,
  type AgentSession,
  type ChatMessage as DBChatMessage,
} from '@/lib/sessions-api';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  visualization?: VisualizationConfig | VisualizationConfig[];
  failed?: boolean;
  metadata?: {
    source?: string;
    tool_calls?: unknown[];
    connected_services?: string[];
  };
}

interface UploadedFile {
  id: string;       // DB UUID (used as fileId for server-side fetching)
  name: string;
  type: string;
  size: number;
  dbId?: string;    // alias for id (backward compat)
}

const QUICK_ACTIONS = [
  { label: 'Analyze trends', prompt: 'Analyze the key trends in this data' },
  { label: 'Generate summary', prompt: 'Generate a summary of the uploaded data' },
  { label: 'Find insights', prompt: 'What are the most important insights from this data?' },
  { label: 'Create report', prompt: 'Create a business report based on the data' },
];

// ─── Component ────────────────────────────────────────────────────────────────

export function BIAgent() {
  const { user } = useAuthStore();
  const theme = agentThemes.bi;

  // Sessions
  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  // Chat
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectedServices, setConnectedServices] = useState<string[]>([]);

  // UI
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [isFilesModalOpen, setIsFilesModalOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [deleteConfirmSessionId, setDeleteConfirmSessionId] = useState<string | null>(null);

  // # File mention state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);

  const isFirstMessageRef = useRef(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mentionDropdownRef = useRef<HTMLDivElement>(null);

  // Filtered files for mention dropdown
  const mentionFiles = uploadedFiles.filter(f =>
    mentionQuery === null
      ? false
      : mentionQuery === ''
        ? true
        : f.name.toLowerCase().includes(mentionQuery.toLowerCase())
  );

  // ── Effects ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [inputValue]);

  useEffect(() => {
    if (user?.id) {
      setIsLoadingSessions(true);
      loadSessions();
    }
  }, [user?.id]);

  useEffect(() => {
    if (currentSessionId && user?.id) {
      loadSessionMessages(currentSessionId);
      loadSessionFiles(currentSessionId);
    } else {
      setMessages([]);
      setUploadedFiles([]);
    }
  }, [currentSessionId, user?.id]);

  useEffect(() => {
    isFirstMessageRef.current = messages.length === 0;
  }, [currentSessionId, messages.length]);

  // Close mention dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (mentionDropdownRef.current && !mentionDropdownRef.current.contains(e.target as Node)) {
        setMentionQuery(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Session / message loaders ─────────────────────────────────────────────

  const loadSessionFiles = async (sessionId: string) => {
    if (!user?.id) return;
    try {
      const res = await fetch(`/api/files?userId=${user.id}&sessionId=${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        const files: UploadedFile[] = (data.files || []).map((f: Record<string, unknown>) => ({
          id: f.id as string,
          name: f.file_name as string,
          type: f.file_type as string,
          size: f.file_size as number,
          dbId: f.id as string,
        }));
        setUploadedFiles(files);
      }
    } catch (err) {
      console.error('Error loading session files:', err);
    }
  };

  const loadSessions = async () => {
    if (!user?.id) { setIsLoadingSessions(false); return; }
    setIsLoadingSessions(true);
    try {
      const loadedSessions = await getSessions(user.id, 'BI');
      setSessions(loadedSessions);
      if (loadedSessions.length > 0 && !currentSessionId) {
        setCurrentSessionId(loadedSessions[0].id);
      }
    } catch (err) {
      console.error('Error loading sessions:', err);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  const loadSessionMessages = async (sessionId: string) => {
    if (!user?.id) return;
    try {
      const { messages: dbMessages } = await getSessionWithMessages(user.id, sessionId);
      const formattedMessages: ChatMessage[] = dbMessages.map((msg: DBChatMessage) => ({
        id: msg.id,
        role: msg.role as 'user' | 'assistant' | 'system',
        content: msg.content,
        timestamp: msg.created_at || new Date().toISOString(),
        visualization: (msg.metadata as Record<string, unknown>)?.visualization as VisualizationConfig | undefined,
        metadata: msg.metadata as ChatMessage['metadata'],
      }));
      setMessages(formattedMessages);
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  };

  // ── Session CRUD ─────────────────────────────────────────────────────────

  const createNewSession = async () => {
    if (!user?.id) return;
    try {
      const newSession = await createSession(user.id, 'BI', 'New BI Chat');
      if (newSession) {
        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(newSession.id);
        setMessages([]);
        setUploadedFiles([]);
      }
    } catch {
      setError('Failed to create new chat');
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!user?.id) return;
    try {
      const success = await deleteSession(user.id, sessionId);
      if (success) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        if (currentSessionId === sessionId) {
          const remaining = sessions.filter(s => s.id !== sessionId);
          setCurrentSessionId(remaining.length > 0 ? remaining[0].id : null);
        }
      }
    } catch {
      setError('Failed to delete chat');
    } finally {
      setDeleteConfirmSessionId(null);
    }
  };

  const saveSessionTitle = async () => {
    if (!editingSessionId || !editingTitle.trim() || !user?.id) return;
    try {
      await updateSessionTitle(user.id, editingSessionId, editingTitle.trim());
      setSessions(prev => prev.map(s =>
        s.id === editingSessionId ? { ...s, title: editingTitle.trim() } : s
      ));
    } catch {
      // ignore
    } finally {
      setEditingSessionId(null);
      setEditingTitle('');
    }
  };

  // ── File upload ───────────────────────────────────────────────────────────

  const uploadFile = useCallback(async (file: File) => {
    if (!user?.id) { setError('Please sign in to upload files'); return; }

    let sessionId = currentSessionId;
    if (!sessionId) {
      const newSession = await createSession(user.id, 'BI', 'New BI Chat');
      if (newSession) {
        sessionId = newSession.id;
        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(newSession.id);
      } else {
        setError('Failed to create session for file upload');
        return;
      }
    }

    // Client-side size check — Vercel API route limit is ~4.5MB
    const MAX_CLIENT_SIZE = 4.5 * 1024 * 1024;
    if (file.size > MAX_CLIENT_SIZE) {
      setError(`File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum upload size is 4.5MB. Try compressing or splitting the file.`);
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('userId', user.id);
      formData.append('sessionId', sessionId);

      const res = await fetch('/api/files', { method: 'POST', body: formData });

      if (!res.ok) {
        let errorMsg = 'Upload failed';
        try {
          const errData = await res.json();
          errorMsg = errData.error || errorMsg;
        } catch {
          // Response was not JSON (e.g. "Request Entity Too Large")
          if (res.status === 413) {
            errorMsg = `File too large. Maximum size is 100MB.`;
          } else {
            errorMsg = `Upload failed (HTTP ${res.status})`;
          }
        }
        throw new Error(errorMsg);
      }

      const data = await res.json();

      // Store only metadata — no large content in client state
      const uploadedFile: UploadedFile = {
        id: data.file.id,
        name: data.file.file_name,
        type: data.file.file_type,
        size: data.file.file_size,
        dbId: data.file.id,
      };
      setUploadedFiles(prev => [...prev, uploadedFile]);
    } catch (err) {
      console.error('Error uploading file:', err);
      setError(err instanceof Error ? err.message : 'Failed to upload file');
    } finally {
      setIsUploading(false);
    }
  }, [currentSessionId, user?.id]);

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) await uploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openFilePicker = () => fileInputRef.current?.click();

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    for (const file of acceptedFiles) await uploadFile(file);
  }, [uploadFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/json': ['.json'],
      'text/plain': ['.txt', '.md', '.xml', '.log'],
      'application/pdf': ['.pdf'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/vnd.ms-powerpoint': ['.ppt'],
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
      'text/tab-separated-values': ['.tsv'],
    },
    noClick: true,
    noKeyboard: true,
  });

  const removeFile = async (fileId: string) => {
    const file = uploadedFiles.find(f => f.id === fileId);
    if (file?.dbId && user?.id) {
      try {
        await fetch(`/api/files?fileId=${file.dbId}&userId=${user.id}`, { method: 'DELETE' });
      } catch (err) {
        console.error('Error deleting file:', err);
      }
    }
    setUploadedFiles(prev => prev.filter(f => f.id !== fileId));
  };

  const clearAllFiles = () => setUploadedFiles([]);

  // ── # Mention autocomplete ────────────────────────────────────────────────

  /**
   * Detect #query pattern at cursor position and update mention state.
   */
  const detectMention = (value: string, cursorPos: number) => {
    const textBeforeCursor = value.substring(0, cursorPos);
    // Match # followed by optional word chars (no spaces)
    const hashMatch = textBeforeCursor.match(/#([\w.\-]*)$/);
    if (hashMatch) {
      setMentionQuery(hashMatch[1]);
      setMentionStartIndex(cursorPos - hashMatch[0].length);
      setSelectedMentionIndex(0);
    } else {
      setMentionQuery(null);
      setMentionStartIndex(-1);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInputValue(value);
    const cursorPos = e.target.selectionStart ?? value.length;
    detectMention(value, cursorPos);
  };

  /**
   * Insert a file mention at the current # position.
   */
  const insertFileMention = useCallback((file: UploadedFile) => {
    if (mentionStartIndex === -1 || !textareaRef.current) return;
    const cursorPos = textareaRef.current.selectionStart ?? inputValue.length;
    const before = inputValue.substring(0, mentionStartIndex);
    const after = inputValue.substring(cursorPos);
    const newValue = `${before}#${file.name} ${after}`;
    setInputValue(newValue);
    setMentionQuery(null);
    setMentionStartIndex(-1);

    // Move cursor after the inserted mention
    setTimeout(() => {
      if (textareaRef.current) {
        const newCursor = mentionStartIndex + file.name.length + 2; // `#name `
        textareaRef.current.setSelectionRange(newCursor, newCursor);
        textareaRef.current.focus();
      }
    }, 0);
  }, [inputValue, mentionStartIndex]);

  // ── Send message ──────────────────────────────────────────────────────────

  /**
   * Parse #filename mentions from message text and return matching file IDs.
   * If no mentions found, return all uploaded file IDs (include all context).
   */
  const resolveFileIds = (content: string): string[] => {
    const tagPattern = /#([\w.\-]+)/g;
    const taggedNames = new Set<string>();
    let match: RegExpExecArray | null;

    while ((match = tagPattern.exec(content)) !== null) {
      taggedNames.add(match[1].toLowerCase());
    }

    if (taggedNames.size > 0) {
      // Only include explicitly tagged files
      return uploadedFiles
        .filter(f => taggedNames.has(f.name.toLowerCase()))
        .map(f => f.id)
        .filter(Boolean);
    }

    // No tags — include all uploaded files
    return uploadedFiles.map(f => f.id).filter(Boolean);
  };

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isProcessing) return;

    setIsProcessing(true);
    setError(null);

    const isFirstMsg = isFirstMessageRef.current;
    isFirstMessageRef.current = false;

    let sessionId = currentSessionId;
    if (!sessionId && user?.id) {
      try {
        const newSession = await createSession(user.id, 'BI', 'New BI Chat');
        if (newSession) {
          sessionId = newSession.id;
          setSessions(prev => [newSession, ...prev]);
          setCurrentSessionId(newSession.id);
        } else {
          setError('Failed to create session');
          setIsProcessing(false);
          return;
        }
      } catch {
        setError('Failed to create session');
        setIsProcessing(false);
        return;
      }
    }

    if (!sessionId) {
      setError('Please sign in to use the BI Agent');
      setIsProcessing(false);
      return;
    }

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setMentionQuery(null);

    if (user?.id) {
      await addMessage(user.id, sessionId, 'user', content);
      if (isFirstMsg) {
        const newTitle = generateTitleFromMessage(content);
        await updateSessionTitle(user.id, sessionId, newTitle);
        loadSessions();
      }
    }

    try {
      // Resolve which file IDs to send (tagged or all)
      const fileIds = resolveFileIds(content);

      const response = await fetch('/api/agent/bi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          userId: user?.id || 'anonymous',
          sessionId,
          message: content,
          fileIds: fileIds.length > 0 ? fileIds : undefined,
        }),
      });

      // Guard against non-JSON response from the Next.js layer
      const responseText = await response.text();
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(`Server returned non-JSON response (HTTP ${response.status}). Please try again.`);
      }

      if (!response.ok) {
        throw new Error(
          typeof data.error === 'string' ? data.error : JSON.stringify(data.error) || 'Failed to get response'
        );
      }

      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: data.response as string,
        timestamp: new Date().toISOString(),
        visualization: data.visualization as VisualizationConfig | undefined,
        metadata: {
          source: (data.metadata as Record<string, unknown>)?.source as string | undefined,
          tool_calls: (data.metadata as Record<string, unknown>)?.tool_calls as unknown[] | undefined,
          connected_services: (data.metadata as Record<string, unknown>)?.connected_services as string[] | undefined,
        },
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (user?.id) {
        await addMessage(user.id, sessionId, 'assistant', data.response as string, {
          ...assistantMessage.metadata,
          visualization: data.visualization,
        });
      }

      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);

    } catch (err) {
      console.error('Chat error:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
      setMessages(prev => {
        const updated = [...prev];
        const lastIdx = updated.length - 1;
        if (lastIdx >= 0 && updated[lastIdx].role === 'user') {
          updated[lastIdx] = { ...updated[lastIdx], failed: true };
        }
        return updated;
      });
    } finally {
      setIsProcessing(false);
    }
  }, [uploadedFiles, user, isProcessing, currentSessionId]);

  const retryMessage = useCallback((messageId: string) => {
    const msg = messages.find(m => m.id === messageId);
    if (!msg) return;
    setMessages(prev => prev.filter(m => m.id !== messageId));
    sendMessage(msg.content);
  }, [messages, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Navigate mention dropdown with arrow keys
    if (mentionQuery !== null && mentionFiles.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedMentionIndex(i => Math.min(i + 1, mentionFiles.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedMentionIndex(i => Math.max(i - 1, 0));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertFileMention(mentionFiles[selectedMentionIndex]);
        return;
      }
      if (e.key === 'Escape') {
        setMentionQuery(null);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  // ── Helpers ──────────────────────────────────────────────────────────────

  const getFileIcon = (type: string, size = 'w-4 h-4') => {
    if (type.includes('spreadsheet') || type.includes('csv') || type.includes('excel') || type.includes('sheet')) {
      return <FileSpreadsheet className={`${size} text-green-400`} />;
    }
    if (type.includes('json')) return <FileText className={`${size} text-yellow-400`} />;
    if (type.includes('pdf')) return <FileType className={`${size} text-red-400`} />;
    return <File className={`${size} text-gray-400`} />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const days = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return date.toLocaleDateString();
  };

  // ── Render helpers ────────────────────────────────────────────────────────

  const renderEmptyState = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-lg"
      >
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-[#E93841] to-[#c72d35] flex items-center justify-center">
          <Bot className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-3">BI Agent</h2>
        <p className="text-gray-400 mb-6">
          Upload your data files and ask questions. Type <kbd className="px-1.5 py-0.5 bg-gray-700 rounded text-xs text-gray-300">#</kbd> to reference a specific file.
        </p>

        <div
          className={`border-2 border-dashed rounded-xl p-8 mb-6 transition-colors cursor-pointer ${
            isDragActive ? 'border-[#E93841] bg-[#E93841]/10' : 'border-gray-700 hover:border-gray-600'
          }`}
          onClick={openFilePicker}
        >
          <Upload className="w-8 h-8 mx-auto mb-3 text-gray-500" />
          <p className="text-gray-400">
            {isDragActive ? 'Drop files here...' : 'Drop files here or click to upload'}
          </p>
          <p className="text-gray-500 text-sm mt-1">CSV, Excel, PDF, Word, PowerPoint, JSON, TXT · up to 4.5MB</p>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {QUICK_ACTIONS.map((action) => (
            <Button
              key={action.label}
              size="sm"
              variant="bordered"
              className="border-gray-700 text-gray-300 hover:bg-gray-800"
              onPress={() => sendMessage(action.prompt)}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </motion.div>
    </div>
  );

  const renderMessages = () => (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-4 sm:space-y-5 max-w-4xl mx-auto w-full">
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
            <div className={`${message.role === 'user' ? 'max-w-[85%] sm:max-w-[70%]' : 'max-w-[95%] sm:max-w-[85%]'}`}>
              {message.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#E93841] to-[#c72d35] flex items-center justify-center">
                    <Bot className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-xs font-medium text-neutral-400 dark:text-neutral-400">BI Agent</span>
                  {message.metadata?.connected_services && message.metadata.connected_services.length > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
                      {message.metadata.connected_services.length} service{message.metadata.connected_services.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              )}
              <div className={`rounded-2xl ${
                message.role === 'user'
                  ? 'bg-black/[0.08] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.06] text-white px-4 py-3'
                  : 'text-gray-200'
              }`}>
                {message.role === 'assistant' ? (
                  <OpenUIRenderer
                    content={message.content}
                    visualization={message.visualization}
                    metadata={{ source: message.metadata?.source, responseType: 'analysis' }}
                  />
                ) : (
                  <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{message.content}</p>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1.5 px-1">
                <span className="text-[11px] text-neutral-400 dark:text-neutral-600">
                  {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                {message.failed && (
                  <button
                    onClick={() => retryMessage(message.id)}
                    className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300 transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {isProcessing && (
        <div className="flex justify-start">
          <div className="bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.08] dark:border-white/[0.06] rounded-2xl p-4 min-w-[320px] backdrop-blur-sm">
            <AILoadingState customSequences={[
              {
                status: 'Searching & analyzing data',
                lines: [
                  'Fetching file content from storage...',
                  'Searching the web for real-time data...',
                  'Extracting key data points...',
                  'Parsing financial metrics...',
                  'Identifying business trends...',
                ],
              },
              {
                status: 'Generating insights',
                lines: [
                  'Analyzing trends and patterns...',
                  'Calculating KPI metrics...',
                  'Comparing with benchmarks...',
                  'Identifying opportunities...',
                  'Building recommendations...',
                ],
              },
              {
                status: 'Preparing visualizations',
                lines: [
                  'Creating interactive charts...',
                  'Building data visualizations...',
                  'Formatting final report...',
                  'Adding interactive elements...',
                  'Finalizing dashboard...',
                ],
              },
            ]} />
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );

  // ── Main render ───────────────────────────────────────────────────────────

  return (
    <div className="h-full flex bg-[#0a0b08] relative" {...getRootProps()}>
      <input {...getInputProps()} />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".csv,.json,.txt,.md,.xml,.log,.pdf,.xls,.xlsx,.doc,.docx,.ppt,.pptx,.tsv"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Error toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 px-4 py-3 bg-red-500/15 border border-red-500/30 rounded-xl backdrop-blur-md shadow-lg"
          >
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <span className="text-sm text-red-400">{error}</span>
            <button onClick={() => setError(null)} className="ml-2 text-red-400 hover:text-red-300">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sessions Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full border-r border-gray-800 bg-[#060703] flex flex-col overflow-hidden md:relative fixed inset-y-0 left-0 z-40"
          >
            <div className="p-4 border-b border-gray-800">
              <Button
                className="w-full bg-gradient-to-r from-[#E93841] to-[#c72d35] text-white font-medium"
                startContent={<Plus className="w-4 h-4" />}
                onPress={createNewSession}
              >
                New Chat
              </Button>
            </div>

            <ScrollShadow className="flex-1 p-2">
              {isLoadingSessions ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="w-8 h-8 mx-auto text-gray-600 mb-2" />
                  <p className="text-sm text-gray-500">No chats yet</p>
                  <p className="text-xs text-gray-600 mt-1">Start a new conversation</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      className={`group relative flex items-center gap-2 p-3 rounded-xl cursor-pointer transition-colors ${
                        currentSessionId === session.id
                          ? 'bg-[#E93841]/20 border border-[#E93841]/30'
                          : 'hover:bg-gray-800/50'
                      }`}
                      onClick={() => {
                        setCurrentSessionId(session.id);
                        if (typeof window !== 'undefined' && window.innerWidth < 768) {
                          setIsSidebarOpen(false);
                        }
                      }}
                    >
                      <MessageSquare className="w-4 h-4 text-gray-400 flex-shrink-0" />

                      {editingSessionId === session.id ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && saveSessionTitle()}
                            className="flex-1 bg-gray-800 rounded px-2 py-1 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#E93841]"
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                          />
                          <button
                            onClick={(e) => { e.stopPropagation(); saveSessionTitle(); }}
                            className="p-1 hover:bg-gray-700 rounded"
                          >
                            <Check className="w-4 h-4 text-green-400" />
                          </button>
                        </div>
                      ) : deleteConfirmSessionId === session.id ? (
                        <div className="flex-1 flex items-center gap-2">
                          <span className="text-xs text-red-400 flex-1">Delete this chat?</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteSession(session.id); }}
                            className="px-2 py-0.5 text-xs bg-red-500/20 text-red-400 rounded hover:bg-red-500/30"
                          >Yes</button>
                          <button
                            onClick={(e) => { e.stopPropagation(); setDeleteConfirmSessionId(null); }}
                            className="px-2 py-0.5 text-xs bg-gray-700 text-gray-300 rounded hover:bg-gray-600"
                          >No</button>
                        </div>
                      ) : (
                        <>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {session.title || 'New Chat'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {formatDate(session.last_activity_at)}
                              {session.message_count ? ` · ${session.message_count} msgs` : ''}
                              {session.file_count ? ` · ${session.file_count} files` : ''}
                            </p>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                            <button
                              onClick={(e) => { e.stopPropagation(); setEditingSessionId(session.id); setEditingTitle(session.title || ''); }}
                              className="p-1 hover:bg-gray-700 rounded"
                            >
                              <Edit2 className="w-3 h-3 text-gray-400" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setDeleteConfirmSessionId(session.id); }}
                              className="p-1 hover:bg-red-500/20 rounded"
                            >
                              <Trash2 className="w-3 h-3 text-red-400" />
                            </button>
                          </div>
                        </>
                      )}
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
        <div className="h-14 border-b border-gray-800 flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Button
              isIconOnly variant="light" className="text-gray-400"
              onPress={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeft className="w-5 h-5" />}
            </Button>
            <h1 className="text-lg font-semibold text-white">BI Agent</h1>
            {uploadedFiles.length > 0 && (
              <span className="px-2 py-0.5 bg-[#E93841]/20 text-[#E93841] text-xs rounded-full">
                {uploadedFiles.length} file{uploadedFiles.length > 1 ? 's' : ''} loaded
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Tooltip content="Manage Files">
              <Button isIconOnly variant="light" className="text-gray-400" onPress={() => setIsFilesModalOpen(true)}>
                <Badge content={uploadedFiles.length} color="danger" isInvisible={uploadedFiles.length === 0} size="sm">
                  <FolderOpen className="w-5 h-5" />
                </Badge>
              </Button>
            </Tooltip>
            <Tooltip content="Upload Files">
              <Button isIconOnly variant="light" className="text-gray-400" onPress={openFilePicker}>
                <Upload className="w-5 h-5" />
              </Button>
            </Tooltip>
            <ConnectorDropdown agentType="bi" onConnectionChange={setConnectedServices} />
          </div>
        </div>

        {/* Chat Area */}
        {messages.length === 0 && !isProcessing ? renderEmptyState() : renderMessages()}

        {/* Input Area */}
        <div className="flex-shrink-0 px-4 pb-4 pt-3">
          <div className="max-w-4xl mx-auto relative">

            {/* # File Mention Dropdown */}
            <AnimatePresence>
              {mentionQuery !== null && mentionFiles.length > 0 && (
                <motion.div
                  ref={mentionDropdownRef}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.12 }}
                  className="absolute bottom-full mb-2 left-0 right-0 z-50 bg-[#1a1b18] border border-gray-700 rounded-xl shadow-2xl overflow-hidden max-h-64 overflow-y-auto"
                >
                  <div className="px-3 py-2 border-b border-gray-800 flex items-center gap-1.5">
                    <Hash className="w-3 h-3 text-[#E93841]" />
                    <span className="text-xs text-gray-400">Reference a file</span>
                  </div>
                  {mentionFiles.map((file, idx) => (
                    <button
                      key={file.id}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                        idx === selectedMentionIndex
                          ? 'bg-[#E93841]/15 text-white'
                          : 'text-gray-300 hover:bg-black/[0.05] dark:bg-white/[0.05]'
                      }`}
                      onMouseEnter={() => setSelectedMentionIndex(idx)}
                      onMouseDown={(e) => { e.preventDefault(); insertFileMention(file); }}
                    >
                      {getFileIcon(file.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                      </div>
                      <kbd className="text-[10px] text-gray-600 bg-gray-800 px-1.5 py-0.5 rounded hidden group-hover:block">
                        ↵
                      </kbd>
                    </button>
                  ))}
                  {mentionFiles.length === 0 && mentionQuery !== '' && (
                    <p className="text-xs text-gray-500 px-3 py-3">No files match &quot;{mentionQuery}&quot;</p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Input Box */}
            <div className="relative flex flex-col rounded-2xl bg-[#111214] border border-black/[0.10] dark:border-white/[0.08] focus-within:border-[#E93841]/40 focus-within:shadow-[0_0_0_1px_rgba(233,56,65,0.15)] transition-all duration-200">
              {/* Attached files indicator */}
              {uploadedFiles.length > 0 && (
                <div className="flex items-center gap-2 px-4 py-2.5 border-b border-black/[0.08] dark:border-white/[0.06] flex-wrap">
                  <FileText className="w-3.5 h-3.5 text-[#E93841] flex-shrink-0" />
                  <div className="flex items-center gap-1.5 flex-wrap flex-1">
                    {uploadedFiles.map(file => (
                      <span
                        key={file.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-black/[0.06] dark:bg-white/[0.06] rounded-full text-xs text-gray-300 cursor-default"
                        title={`${file.name} — ${formatFileSize(file.size)}`}
                      >
                        {getFileIcon(file.type, 'w-3 h-3')}
                        <span className="max-w-[120px] truncate">{file.name}</span>
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={clearAllFiles}
                    className="flex items-center gap-1 text-xs text-neutral-400 dark:text-neutral-500 hover:text-neutral-400 dark:text-neutral-300 transition-colors flex-shrink-0"
                  >
                    <X className="w-3 h-3" />
                    Detach all
                  </button>
                </div>
              )}

              {/* Upload progress */}
              {isUploading && (
                <div className="flex items-center gap-2 px-4 py-2.5 border-b border-black/[0.08] dark:border-white/[0.06]">
                  <Loader2 className="w-3.5 h-3.5 text-[#E93841] animate-spin" />
                  <span className="text-xs text-neutral-400 dark:text-neutral-400">Uploading &amp; analyzing file...</span>
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={uploadedFiles.length > 0
                  ? 'Ask about your data... type # to reference a specific file'
                  : 'Ask questions about your data...'}
                className="w-full px-4 py-3.5 bg-transparent text-white placeholder:text-neutral-400 dark:text-neutral-500 resize-none focus:outline-none min-h-[52px] max-h-[200px] text-[15px] leading-relaxed"
                rows={1}
                disabled={isProcessing}
              />

              <div className="flex items-center justify-between px-3 pb-2.5">
                <div className="flex items-center gap-1">
                  <Tooltip content="Upload file">
                    <Button
                      isIconOnly size="sm" variant="light"
                      className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-400 dark:text-neutral-300 w-8 h-8"
                      onPress={openFilePicker}
                    >
                      <Upload className="w-4 h-4" />
                    </Button>
                  </Tooltip>
                  {uploadedFiles.length > 0 && (
                    <Tooltip content="Type # to reference a file">
                      <span className="flex items-center gap-1 text-xs text-neutral-400 dark:text-neutral-600 px-2">
                        <Hash className="w-3 h-3" />
                        <span>to tag a file</span>
                      </span>
                    </Tooltip>
                  )}
                </div>

                <Button
                  isIconOnly size="sm"
                  className={`w-8 h-8 rounded-lg transition-all duration-200 ${
                    inputValue.trim()
                      ? 'bg-[#E93841] text-white shadow-md shadow-[#E93841]/20 hover:bg-[#d42f38]'
                      : 'bg-black/[0.06] dark:bg-white/[0.06] text-neutral-400 dark:text-neutral-500'
                  }`}
                  onPress={() => sendMessage(inputValue)}
                  isDisabled={!inputValue.trim() || isProcessing}
                  isLoading={isProcessing}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-600 text-center mt-2">TrigentAI can make mistakes. Verify important data.</p>
          </div>
        </div>
      </div>

      {/* Files Modal */}
      <Modal
        isOpen={isFilesModalOpen}
        onClose={() => setIsFilesModalOpen(false)}
        size="2xl"
        classNames={{
          base: 'bg-gray-900 border border-gray-800',
          header: 'border-b border-gray-800',
          body: 'py-6',
        }}
      >
        <ModalContent>
          <ModalHeader className="text-white">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-[#E93841]" />
              <span>Session Files</span>
              {uploadedFiles.length > 0 && (
                <span className="text-sm font-normal text-gray-400">({uploadedFiles.length} files)</span>
              )}
            </div>
          </ModalHeader>
          <ModalBody>
            {uploadedFiles.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-8 h-8 mx-auto text-gray-600 mb-2" />
                <p className="text-sm text-gray-500">No files in this session</p>
                <p className="text-xs text-gray-500 mt-1">Upload files to analyze them with the BI Agent</p>
              </div>
            ) : (
              <div>
                <p className="text-xs text-gray-500 mb-3">
                  All files are stored in Supabase and fetched server-side when you send a message.
                  Type <kbd className="px-1 bg-gray-800 rounded text-gray-300">#filename</kbd> in your message to reference a specific file.
                </p>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {uploadedFiles.map((file) => (
                    <div key={file.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-800/50 group">
                      {getFileIcon(file.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{file.name}</p>
                        <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                      </div>
                      <button
                        onClick={() => removeFile(file.id)}
                        className="p-1 hover:bg-red-500/20 rounded transition-all"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-6 pt-4 border-t border-gray-800">
              <Button
                className="w-full bg-gradient-to-r from-[#E93841] to-[#c72d35] text-white font-medium"
                startContent={<Upload className="w-4 h-4" />}
                onPress={() => { setIsFilesModalOpen(false); openFilePicker(); }}
              >
                Upload New Files
              </Button>
            </div>
          </ModalBody>
        </ModalContent>
      </Modal>

      {/* Drag Overlay */}
      {isDragActive && (
        <div className="absolute inset-0 bg-[#E93841]/10 backdrop-blur-sm flex items-center justify-center z-50 pointer-events-none">
          <div className="bg-gray-900 border-2 border-dashed border-[#E93841] rounded-2xl p-8 text-center">
            <Upload className="w-12 h-12 mx-auto mb-4 text-[#E93841]" />
            <p className="text-xl font-semibold text-white">Drop files here</p>
            <p className="text-gray-400 mt-2">CSV, Excel, PDF, Word, PowerPoint, JSON, TXT · up to 4.5MB</p>
          </div>
        </div>
      )}
    </div>
  );
}
