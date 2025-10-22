/**
 * useAgent Hook
 * 
 * React hook for interacting with the BI and AI Agent APIs.
 * Handles session management, chat, file uploads, and image generation.
 */

import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

// Type-safe wrapper for agent tables (not yet in Supabase types)
const db = supabase as any;

// Types
export interface AgentSession {
  id: string;
  user_id: string;
  workspace_id?: string;
  agent_type: 'BI' | 'AI' | 'GX';
  title?: string;
  status: 'active' | 'archived' | 'deleted';
  message_count: number;
  file_count: number;
  image_count: number;
  created_at: string;
  updated_at: string;
  last_activity_at: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: {
    model?: string;
    tokens_used?: number;
    latency_ms?: number;
    referenced_files?: string[];
    generated_images?: string[];
    is_image_request?: boolean;
  };
  created_at: string;
}

export interface UserFile {
  id: string;
  user_id: string;
  session_id?: string;
  workspace_id?: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed';
  extracted_text?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface GeneratedImage {
  id: string;
  user_id: string;
  session_id?: string;
  prompt: string;
  storage_path: string;
  public_url?: string;
  model: string;
  created_at: string;
}

interface UseAgentOptions {
  agentType: 'BI' | 'AI' | 'GX';
  userId: string;
  workspaceId?: string;
}

interface ChatResponse {
  response: string;
  message: ChatMessage;
  generatedImage?: {
    url: string;
    prompt: string;
  };
  metadata?: {
    tokens_used?: number;
    latency_ms?: number;
    model?: string;
  };
}

export function useAgent({ agentType, userId, workspaceId }: UseAgentOptions) {
  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [activeSession, setActiveSession] = useState<AgentSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [files, setFiles] = useState<UserFile[]>([]);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apiEndpoint = `/api/agent/${agentType.toLowerCase()}`;

  // Load sessions on mount
  useEffect(() => {
    if (userId) {
      loadSessions();
    }
  }, [userId, agentType]);

  // Load messages when active session changes
  useEffect(() => {
    if (activeSession) {
      loadMessages(activeSession.id);
      loadFiles(activeSession.id);
      if (agentType === 'AI') {
        loadImages(activeSession.id);
      }
    }
  }, [activeSession?.id]);

  // Fetch sessions from API
  const loadSessions = useCallback(async () => {
    try {
      const response = await fetch(`${apiEndpoint}?userId=${userId}&action=sessions`);
      if (!response.ok) throw new Error('Failed to load sessions');
      const data = await response.json();
      setSessions(data.sessions || []);
    } catch (err) {
      console.error('Error loading sessions:', err);
      setError(err instanceof Error ? err.message : 'Failed to load sessions');
    }
  }, [userId, apiEndpoint]);

  // Load messages for a session
  const loadMessages = useCallback(async (sessionId: string) => {
    try {
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get_messages', sessionId, userId }),
      });
      if (!response.ok) throw new Error('Failed to load messages');
      const data = await response.json();
      setMessages(data.messages || []);
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  }, [userId, apiEndpoint]);

  // Load files for a session
  const loadFiles = useCallback(async (sessionId: string) => {
    try {
      const response = await fetch(`${apiEndpoint}?userId=${userId}&sessionId=${sessionId}&action=files`);
      if (!response.ok) throw new Error('Failed to load files');
      const data = await response.json();
      setFiles(data.files || []);
    } catch (err) {
      console.error('Error loading files:', err);
    }
  }, [userId, apiEndpoint]);

  // Load generated images (AI agent only)
  const loadImages = useCallback(async (sessionId?: string) => {
    if (agentType !== 'AI') return;
    
    try {
      let url = `/api/agent/ai?userId=${userId}&action=images`;
      if (sessionId) url += `&sessionId=${sessionId}`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to load images');
      const data = await response.json();
      setImages(data.images || []);
    } catch (err) {
      console.error('Error loading images:', err);
    }
  }, [userId, agentType]);

  // Create a new session
  const createSession = useCallback(async (title?: string): Promise<AgentSession | null> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'create_session', 
          userId, 
          workspaceId,
          title,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create session');
      }

      const data = await response.json();
      const session = data.session;
      
      setSessions(prev => [session, ...prev]);
      setActiveSession(session);
      setMessages([]);
      setFiles([]);
      
      return session;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create session';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [userId, workspaceId, apiEndpoint]);

  // Send a chat message
  const sendMessage = useCallback(async (
    content: string,
    fileContents?: Array<{ name: string; content: string; mimeType: string }>
  ): Promise<ChatResponse | null> => {
    if (!activeSession) {
      setError('No active session');
      return null;
    }

    setIsLoading(true);
    setError(null);

    // Optimistically add user message
    const tempUserMessage: ChatMessage = {
      id: `temp-${Date.now()}`,
      session_id: activeSession.id,
      user_id: userId,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempUserMessage]);

    try {
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'chat',
          sessionId: activeSession.id,
          userId,
          message: content,
          files: fileContents,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to send message');
      }

      const data = await response.json();

      // Replace temp message with real one and add assistant response
      setMessages(prev => {
        const withoutTemp = prev.filter(m => m.id !== tempUserMessage.id);
        const realUserMessage: ChatMessage = {
          ...tempUserMessage,
          id: `user-${Date.now()}`,
        };
        return [...withoutTemp, realUserMessage, data.message];
      });

      // If an image was generated, refresh images
      if (data.generatedImage) {
        loadImages(activeSession.id);
      }

      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send message';
      setError(message);
      
      // Remove temp message on error
      setMessages(prev => prev.filter(m => m.id !== tempUserMessage.id));
      
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [activeSession, userId, apiEndpoint, loadImages]);

  // Upload a file
  const uploadFile = useCallback(async (file: File): Promise<UserFile | null> => {
    if (!activeSession) {
      setError('No active session');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('userId', userId);
      formData.append('sessionId', activeSession.id);
      if (workspaceId) formData.append('workspaceId', workspaceId);

      const response = await fetch(apiEndpoint, {
        method: 'PUT',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to upload file');
      }

      const data = await response.json();
      setFiles(prev => [data.file, ...prev]);
      
      return data.file;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to upload file';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [activeSession, userId, workspaceId, apiEndpoint]);

  // Generate an image (AI agent only)
  const generateImage = useCallback(async (
    prompt: string,
    aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4'
  ): Promise<{ imageUrl: string } | null> => {
    if (agentType !== 'AI') {
      setError('Image generation only available for AI agent');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/agent/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_image',
          userId,
          sessionId: activeSession?.id,
          workspaceId,
          prompt,
          aspectRatio,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to generate image');
      }

      const data = await response.json();
      
      // Refresh images list
      loadImages(activeSession?.id);
      
      return { imageUrl: data.imageUrl };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate image';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [agentType, userId, workspaceId, activeSession, loadImages]);

  // Select an existing session
  const selectSession = useCallback((session: AgentSession) => {
    setActiveSession(session);
    setMessages([]);
    setFiles([]);
    setImages([]);
  }, []);

  // Archive a session
  const archiveSession = useCallback(async (sessionId: string) => {
    try {
      const { error } = await db
        .from('agent_sessions')
        .update({ status: 'archived' })
        .eq('id', sessionId);

      if (error) throw error;

      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (activeSession?.id === sessionId) {
        setActiveSession(null);
        setMessages([]);
        setFiles([]);
      }
    } catch (err) {
      console.error('Error archiving session:', err);
    }
  }, [activeSession]);

  // Read file content (for document Q&A)
  const readFileContent = useCallback(async (file: UserFile): Promise<string | null> => {
    try {
      const { data, error } = await db.storage
        .from('user-files')
        .download(file.storage_path);

      if (error) throw error;

      const text = await data.text();
      return text;
    } catch (err) {
      console.error('Error reading file:', err);
      return null;
    }
  }, []);

  return {
    // State
    sessions,
    activeSession,
    messages,
    files,
    images,
    isLoading,
    error,
    
    // Actions
    createSession,
    selectSession,
    archiveSession,
    sendMessage,
    uploadFile,
    generateImage,
    readFileContent,
    
    // Refresh functions
    refreshSessions: loadSessions,
    refreshMessages: () => activeSession && loadMessages(activeSession.id),
    refreshFiles: () => activeSession && loadFiles(activeSession.id),
    refreshImages: () => loadImages(activeSession?.id),
    
    // Clear error
    clearError: () => setError(null),
  };
}
