'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Button, ScrollShadow, Tooltip, Modal, ModalContent, ModalHeader, ModalBody, Badge } from '@heroui/react';
import { Upload, FileText, Send, Plus, MessageSquare, Trash2, PanelLeftClose, PanelLeft, AlertCircle, X, Bot, FileSpreadsheet, File, FolderOpen, MoreVertical, Edit2, Check, Loader2, RefreshCw, FileType } from 'lucide-react';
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

// Types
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
  id: string;
  name: string;
  type: string;
  size: number;
  content: string;
  dbId?: string; // ID in Supabase
}

// Quick action suggestions
const QUICK_ACTIONS = [
  { label: 'Analyze trends', prompt: 'Analyze the key trends in this data' },
  { label: 'Generate summary', prompt: 'Generate a summary of the uploaded data' },
  { label: 'Find insights', prompt: 'What are the most important insights from this data?' },
  { label: 'Create report', prompt: 'Create a business report based on the data' },
];

export function BIAgent() {
  const { user } = useAuthStore();
  const theme = agentThemes.bi;

  // Sessions state
  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectedServices, setConnectedServices] = useState<string[]>([]);

  // UI state
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isFilesModalOpen, setIsFilesModalOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [deleteConfirmSessionId, setDeleteConfirmSessionId] = useState<string | null>(null);

  // Track whether current session has had its first message (for title generation)
  const isFirstMessageRef = useRef(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-dismiss error after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [inputValue]);

  // Load sessions on mount
  useEffect(() => {
    if (user?.id) {
      setIsLoadingSessions(true);
      loadSessions();
    }
  }, [user?.id]);

  // Load messages when session changes
  useEffect(() => {
    if (currentSessionId && user?.id) {
      loadSessionMessages(currentSessionId);
      loadSessionFiles(currentSessionId);
    } else {
      setMessages([]);
      setUploadedFiles([]);
    }
  }, [currentSessionId, user?.id]);

  // Reset first-message flag when session changes or messages load
  useEffect(() => {
    isFirstMessageRef.current = messages.length === 0;
  }, [currentSessionId, messages.length]);

  // Load files for a session from Supabase
  const loadSessionFiles = async (sessionId: string) => {
    if (!user?.id) return;
    try {
      const res = await fetch(`/api/files?userId=${user.id}&sessionId=${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        const files: UploadedFile[] = (data.files || []).map((f: any) => ({
          id: f.id,
          name: f.file_name,
          type: f.file_type,
          size: f.file_size,
          content: f.extracted_text || '',
          dbId: f.id,
        }));
        setUploadedFiles(files);
      }
    } catch (err) {
      console.error('Error loading session files:', err);
    }
  };

  const loadSessions = async () => {
    if (!user?.id) {
      setIsLoadingSessions(false);
      return;
    }

    setIsLoadingSessions(true);
    try {
      const loadedSessions = await getSessions(user.id, 'BI');
      setSessions(loadedSessions);

      // Auto-select the most recent session if none selected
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
        visualization: (msg.metadata as any)?.visualization,
        metadata: msg.metadata as ChatMessage['metadata'],
      }));
      setMessages(formattedMessages);
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  };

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
    } catch (err) {
      console.error('Error creating session:', err);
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
    } catch (err) {
      console.error('Error deleting session:', err);
      setError('Failed to delete chat');
    } finally {
      setDeleteConfirmSessionId(null);
    }
  };

  const startEditingSession = (session: AgentSession) => {
    setEditingSessionId(session.id);
    setEditingTitle(session.title || '');
  };

  const saveSessionTitle = async () => {
    if (!editingSessionId || !editingTitle.trim() || !user?.id) return;

    try {
      await updateSessionTitle(user.id, editingSessionId, editingTitle.trim());
      setSessions(prev => prev.map(s =>
        s.id === editingSessionId ? { ...s, title: editingTitle.trim() } : s
      ));
    } catch (err) {
      console.error('Error updating title:', err);
    } finally {
      setEditingSessionId(null);
      setEditingTitle('');
    }
  };

  // Upload file to Supabase Storage
  const uploadFile = useCallback(async (file: File) => {
    if (!user?.id) {
      setError('Please sign in to upload files');
      return;
    }

    // Create session if none exists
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

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('userId', user.id);
      formData.append('sessionId', sessionId);

      const res = await fetch('/api/files', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Upload failed');
      }

      const data = await res.json();

      // Add to local state
      const uploadedFile: UploadedFile = {
        id: data.file.id,
        name: data.file.file_name,
        type: data.file.file_type,
        size: data.file.file_size,
        content: data.content || '',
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

  // Handle file input change
  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (const file of Array.from(files)) {
      await uploadFile(file);
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Open file picker
  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  // File upload via dropzone (for drag & drop)
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    for (const file of acceptedFiles) {
      await uploadFile(file);
    }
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

  // Remove file from storage and local state
  const removeFile = async (fileId: string) => {
    const file = uploadedFiles.find(f => f.id === fileId);
    if (file?.dbId && user?.id) {
      try {
        await fetch(`/api/files?fileId=${file.dbId}&userId=${user.id}`, {
          method: 'DELETE',
        });
      } catch (err) {
        console.error('Error deleting file:', err);
      }
    }
    setUploadedFiles(prev => prev.filter(f => f.id !== fileId));
  };

  // Detach all files from current chat context (does NOT delete from storage)
  const clearAllFiles = () => {
    setUploadedFiles([]);
  };

  // Send message to API
  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isProcessing) return;

    // Set processing immediately to prevent double-sends
    setIsProcessing(true);
    setError(null);

    // Capture first-message state before modifying messages
    const isFirstMsg = isFirstMessageRef.current;
    isFirstMessageRef.current = false;

    // Create session if none exists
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
      } catch (err) {
        console.error('Error creating session:', err);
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

    // Add user message locally
    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');

    // Save user message to DB
    if (user?.id) {
      await addMessage(user.id, sessionId, 'user', content);

      // Auto-update session title from first message
      if (isFirstMsg) {
        const newTitle = generateTitleFromMessage(content);
        await updateSessionTitle(user.id, sessionId, newTitle);
        loadSessions();
      }
    }

    try {
      // Prepare file contents for the API
      const fileContents = uploadedFiles.map(f => ({
        name: f.name,
        content: f.content,
        mimeType: f.type,
      }));

      // Call BI API with session ID for memory isolation
      const response = await fetch('/api/agent/bi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          userId: user?.id || 'anonymous',
          sessionId,
          message: content,
          files: fileContents.length > 0 ? fileContents : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error) || 'Failed to get response');
      }

      // Add assistant message locally
      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: data.response,
        timestamp: new Date().toISOString(),
        visualization: data.visualization,
        metadata: {
          source: data.metadata?.source,
          tool_calls: data.metadata?.tool_calls,
          connected_services: data.metadata?.connected_services,
        },
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Save assistant message to DB (include visualization in metadata for persistence)
      if (user?.id) {
        await addMessage(user.id, sessionId, 'assistant', data.response, {
          ...assistantMessage.metadata,
          visualization: data.visualization,
        });
      }

      // Scroll to bottom
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);

    } catch (err) {
      console.error('Chat error:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
      // Mark the last user message as failed so retry button shows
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

  // Retry a failed message
  const retryMessage = useCallback((messageId: string) => {
    const msg = messages.find(m => m.id === messageId);
    if (!msg) return;
    // Remove the failed message and resend
    setMessages(prev => prev.filter(m => m.id !== messageId));
    sendMessage(msg.content);
  }, [messages, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  const getFileIcon = (type: string) => {
    if (type.includes('spreadsheet') || type.includes('csv') || type.includes('excel')) {
      return <FileSpreadsheet className="w-4 h-4 text-green-400" />;
    }
    if (type.includes('json')) {
      return <FileText className="w-4 h-4 text-yellow-400" />;
    }
    if (type.includes('pdf')) {
      return <FileType className="w-4 h-4 text-red-400" />;
    }
    return <File className="w-4 h-4 text-gray-400" />;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return date.toLocaleDateString();
  };

  // Render empty state (no session selected)
  const renderEmptyState = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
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
          Upload your data files and ask questions. I'll help you analyze trends, generate insights, and create reports.
        </p>

        {/* Upload Area */}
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
          <p className="text-gray-500 text-sm mt-1">CSV, Excel, PDF, Word, PowerPoint, JSON, TXT</p>
        </div>

        {/* Quick Actions */}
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

  // Render chat messages
  const renderMessages = () => (
    <div className="flex-1 overflow-y-auto p-6 space-y-5">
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
            <div className={`${message.role === 'user' ? 'max-w-[70%]' : 'max-w-[85%]'}`}>
              {message.role === 'assistant' && (
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#E93841] to-[#c72d35] flex items-center justify-center">
                    <Bot className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-xs font-medium text-neutral-400">BI Agent</span>
                  {message.metadata?.connected_services && message.metadata.connected_services.length > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
                      {message.metadata.connected_services.length} service{message.metadata.connected_services.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              )}
              <div className={`rounded-2xl ${
                message.role === 'user'
                  ? 'bg-white/[0.08] border border-white/[0.06] text-white px-4 py-3'
                  : 'text-gray-200'
              }`}>
                {message.role === 'assistant' ? (
                  <OpenUIRenderer
                    content={message.content}
                    visualization={message.visualization}
                    metadata={{
                      source: message.metadata?.source,
                      responseType: 'analysis',
                    }}
                  />
                ) : (
                  <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{message.content}</p>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1.5 px-1">
                <span className="text-[11px] text-neutral-600">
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
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-4 min-w-[320px] backdrop-blur-sm">
            <AILoadingState customSequences={[
              {
                status: 'Searching & analyzing data',
                lines: [
                  'Searching the web for real-time data...',
                  'Extracting key data points...',
                  'Parsing financial metrics...',
                  'Identifying business trends...',
                  'Processing numerical data...',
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

  return (
    <div className="h-full flex bg-[#0a0b08] relative" {...getRootProps()}>
      <input {...getInputProps()} />
      {/* Hidden file input for programmatic file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".csv,.json,.txt,.md,.xml,.log,.pdf,.xls,.xlsx,.doc,.docx,.ppt,.pptx,.tsv"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Toast-like error notification */}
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

      {/* Sessions Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full border-r border-gray-800 bg-[#060703] flex flex-col overflow-hidden"
          >
            {/* Sidebar Header */}
            <div className="p-4 border-b border-gray-800">
              <Button
                className="w-full bg-gradient-to-r from-[#E93841] to-[#c72d35] text-white font-medium"
                startContent={<Plus className="w-4 h-4" />}
                onPress={createNewSession}
              >
                New Chat
              </Button>
            </div>

            {/* Sessions List */}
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
                      onClick={() => setCurrentSessionId(session.id)}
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
                            onClick={(e) => {
                              e.stopPropagation();
                              saveSessionTitle();
                            }}
                            className="p-1 hover:bg-gray-700 rounded"
                          >
                            <Check className="w-4 h-4 text-green-400" />
                          </button>
                        </div>
                      ) : deleteConfirmSessionId === session.id ? (
                        <div className="flex-1 flex items-center gap-2">
                          <span className="text-xs text-red-400 flex-1">Delete this chat?</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSession(session.id);
                            }}
                            className="px-2 py-0.5 text-xs bg-red-500/20 text-red-400 rounded hover:bg-red-500/30"
                          >
                            Yes
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmSessionId(null);
                            }}
                            className="px-2 py-0.5 text-xs bg-gray-700 text-gray-300 rounded hover:bg-gray-600"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {session.title || 'New Chat'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {formatDate(session.last_activity_at)}
                              {session.message_count ? ` · ${session.message_count} messages` : ''}
                            </p>
                          </div>

                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                startEditingSession(session);
                              }}
                              className="p-1 hover:bg-gray-700 rounded"
                            >
                              <Edit2 className="w-3 h-3 text-gray-400" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirmSessionId(session.id);
                              }}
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
              isIconOnly
              variant="light"
              className="text-gray-400"
              onPress={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeft className="w-5 h-5" />}
            </Button>
            <h1 className="text-lg font-semibold text-white">BI Agent</h1>

            {/* Files indicator */}
            {uploadedFiles.length > 0 && (
              <span className="px-2 py-0.5 bg-[#E93841]/20 text-[#E93841] text-xs rounded-full">
                {uploadedFiles.length} file{uploadedFiles.length > 1 ? 's' : ''} loaded
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Files Button */}
            <Tooltip content="Manage Files">
              <Button
                isIconOnly
                variant="light"
                className="text-gray-400"
                onPress={() => setIsFilesModalOpen(true)}
              >
                <Badge content={uploadedFiles.length} color="danger" isInvisible={uploadedFiles.length === 0} size="sm">
                  <FolderOpen className="w-5 h-5" />
                </Badge>
              </Button>
            </Tooltip>

            {/* Upload Button */}
            <Tooltip content="Upload Files">
              <Button
                isIconOnly
                variant="light"
                className="text-gray-400"
                onPress={openFilePicker}
              >
                <Upload className="w-5 h-5" />
              </Button>
            </Tooltip>

            {/* Connector Dropdown */}
            <ConnectorDropdown
              agentType="bi"
              onConnectionChange={setConnectedServices}
            />
          </div>
        </div>

        {/* Chat Area */}
        {messages.length === 0 && !isProcessing ? renderEmptyState() : renderMessages()}

        {/* Input Area */}
        <div className="flex-shrink-0 px-4 pb-4 pt-3">
          <div className="max-w-4xl mx-auto">
            <div className="relative flex flex-col rounded-2xl bg-[#111214] border border-white/[0.08] focus-within:border-[#E93841]/40 focus-within:shadow-[0_0_0_1px_rgba(233,56,65,0.15)] transition-all duration-200">
              {/* Uploaded files indicator in input */}
              {uploadedFiles.length > 0 && (
                <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/[0.06]">
                  <FileText className="w-3.5 h-3.5 text-[#E93841]" />
                  <span className="text-xs text-neutral-400 font-medium">
                    {uploadedFiles.length} file{uploadedFiles.length > 1 ? 's' : ''} attached
                  </span>
                  <div className="flex-1" />
                  <button
                    onClick={clearAllFiles}
                    className="flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-300 transition-colors"
                  >
                    <X className="w-3 h-3" />
                    Detach
                  </button>
                </div>
              )}

              {/* Upload progress indicator */}
              {isUploading && (
                <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/[0.06]">
                  <Loader2 className="w-3.5 h-3.5 text-[#E93841] animate-spin" />
                  <span className="text-xs text-neutral-400">Uploading file...</span>
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask questions about your data..."
                className="w-full px-4 py-3.5 bg-transparent text-white placeholder:text-neutral-500 resize-none focus:outline-none min-h-[52px] max-h-[200px] text-[15px] leading-relaxed"
                rows={1}
                disabled={isProcessing}
              />

              <div className="flex items-center justify-between px-3 pb-2.5">
                <div className="flex items-center gap-1">
                  <Tooltip content="Upload file">
                    <Button
                      isIconOnly
                      size="sm"
                      variant="light"
                      className="text-neutral-500 hover:text-neutral-300 w-8 h-8"
                      onPress={openFilePicker}
                    >
                      <Upload className="w-4 h-4" />
                    </Button>
                  </Tooltip>
                </div>

                <Button
                  isIconOnly
                  size="sm"
                  className={`w-8 h-8 rounded-lg transition-all duration-200 ${
                    inputValue.trim() 
                      ? 'bg-[#E93841] text-white shadow-md shadow-[#E93841]/20 hover:bg-[#d42f38]' 
                      : 'bg-white/[0.06] text-neutral-500'
                  }`}
                  onPress={() => sendMessage(inputValue)}
                  isDisabled={!inputValue.trim() || isProcessing}
                  isLoading={isProcessing}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <p className="text-[11px] text-neutral-600 text-center mt-2">TrigentAI can make mistakes. Verify important data.</p>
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
              <span>Your Files</span>
            </div>
          </ModalHeader>
          <ModalBody>
            {/* Session files - single list */}
            {uploadedFiles.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-8 h-8 mx-auto text-gray-600 mb-2" />
                <p className="text-sm text-gray-500">No files in this session</p>
              </div>
            ) : (
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-3">Session Files</h3>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {uploadedFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center gap-3 p-3 rounded-xl bg-gray-800/50 group"
                    >
                      {getFileIcon(file.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{file.name}</p>
                        <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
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

            {/* Upload button in modal */}
            <div className="mt-6 pt-4 border-t border-gray-800">
              <Button
                className="w-full bg-gradient-to-r from-[#E93841] to-[#c72d35] text-white font-medium"
                startContent={<Upload className="w-4 h-4" />}
                onPress={() => {
                  setIsFilesModalOpen(false);
                  openFilePicker();
                }}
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
            <p className="text-gray-400 mt-2">CSV, Excel, PDF, Word, PowerPoint, JSON, TXT</p>
          </div>
        </div>
      )}
    </div>
  );
}
