// lib/agent-sessions.ts
// Service layer for BI/AI/GX Agent sessions and messages with Supabase persistence

// IMPORTANT: Use the shared authenticated Supabase client from lib/getSupabase().ts
// This ensures the user's session is available for RLS policies to work correctly.
// DO NOT create a new client here - it won't have the auth session!
import { getSupabaseClient } from '@/lib/supabase';

// Get fresh client reference for each operation to avoid module initialization timing issues.
// Cast to any to allow operations on tables not in the Database type definition.
// The agent_sessions, chat_messages, user_files tables exist but aren't typed yet.
function getSupabase() {
  return getSupabaseClient() as any;
}

// Types
export type AgentType = 'BI' | 'AI' | 'GX';

export interface AgentSession {
  id: string;
  user_id: string;
  workspace_id: string | null;
  agent_type: string;
  title: string | null;
  status: string | null;
  message_count: number | null;
  file_count: number | null;
  image_count: number | null;
  created_at: string | null;
  updated_at: string | null;
  last_activity_at: string | null;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: string;
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

export interface UserFile {
  id: string;
  user_id: string;
  session_id: string | null;
  workspace_id: string | null;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  processing_status: string | null;
  extracted_text: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface CreateSessionParams {
  userId: string;
  agentType: AgentType;
  workspaceId?: string;
  title?: string;
}

export interface AddMessageParams {
  sessionId: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: Record<string, unknown>;
}

export interface UploadFileParams {
  userId: string;
  sessionId?: string;
  workspaceId?: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  storagePath: string;
}

// ============================================
// SESSION OPERATIONS
// ============================================

/**
 * Create a new agent session
 */
export async function createSession(params: CreateSessionParams): Promise<AgentSession | null> {
  console.log('[agent-sessions] createSession called with:', params);
  
  // Check if we have a valid auth session
  const { data: authData } = await getSupabase().auth.getSession();
  console.log('[agent-sessions] Auth session:', authData?.session ? 'Present' : 'Missing', 'User:', authData?.session?.user?.id);
  
  const { data, error } = await getSupabase()
    .from('agent_sessions')
    .insert({
      user_id: params.userId,
      agent_type: params.agentType,
      workspace_id: params.workspaceId || null,
      title: params.title || `New ${params.agentType} Chat`,
      status: 'active',
    })
    .select()
    .single();

  if (error) {
    console.error('[agent-sessions] Error creating session:', error);
    return null;
  }

  console.log('[agent-sessions] Session created successfully:', data?.id);
  return data as AgentSession;
}

/**
 * Get all sessions for a user and agent type
 */
export async function getSessions(
  userId: string,
  agentType: AgentType,
  options?: { limit?: number; status?: 'active' | 'archived' | 'deleted' }
): Promise<AgentSession[]> {
  console.log('[agent-sessions] getSessions called for user:', userId, 'agent:', agentType);
  
  // Check if we have a valid auth session
  const { data: authData } = await getSupabase().auth.getSession();
  console.log('[agent-sessions] Auth session:', authData?.session ? 'Present' : 'Missing', 'User:', authData?.session?.user?.id);
  
  let query = getSupabase()
    .from('agent_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('agent_type', agentType)
    .order('last_activity_at', { ascending: false });

  if (options?.status) {
    query = query.eq('status', options.status);
  } else {
    // Default: exclude deleted sessions
    query = query.neq('status', 'deleted');
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[agent-sessions] Error fetching sessions:', error);
    return [];
  }

  console.log('[agent-sessions] Fetched sessions:', data?.length || 0);
  return (data || []) as AgentSession[];
}

/**
 * Get a single session by ID
 */
export async function getSession(sessionId: string): Promise<AgentSession | null> {
  const { data, error } = await getSupabase()
    .from('agent_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) {
    console.error('Error fetching session:', error);
    return null;
  }

  return data as AgentSession;
}

/**
 * Update session title
 */
export async function updateSessionTitle(sessionId: string, title: string): Promise<boolean> {
  const { error } = await getSupabase()
    .from('agent_sessions')
    .update({ title, updated_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (error) {
    console.error('Error updating session title:', error);
    return false;
  }

  return true;
}

/**
 * Archive a session (soft delete)
 */
export async function archiveSession(sessionId: string): Promise<boolean> {
  const { error } = await getSupabase()
    .from('agent_sessions')
    .update({ status: 'archived', updated_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (error) {
    console.error('Error archiving session:', error);
    return false;
  }

  return true;
}

/**
 * Delete a session (soft delete, marks as deleted)
 */
export async function deleteSession(sessionId: string): Promise<boolean> {
  const { error } = await getSupabase()
    .from('agent_sessions')
    .update({ status: 'deleted', updated_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (error) {
    console.error('Error deleting session:', error);
    return false;
  }

  return true;
}

/**
 * Permanently delete a session and all related data
 */
export async function hardDeleteSession(sessionId: string): Promise<boolean> {
  // Messages and files are cascade deleted due to FK constraints
  const { error } = await getSupabase()
    .from('agent_sessions')
    .delete()
    .eq('id', sessionId);

  if (error) {
    console.error('Error hard deleting session:', error);
    return false;
  }

  return true;
}

// ============================================
// MESSAGE OPERATIONS
// ============================================

/**
 * Add a message to a session
 */
export async function addMessage(params: AddMessageParams): Promise<ChatMessage | null> {
  const { data, error } = await getSupabase()
    .from('chat_messages')
    .insert({
      session_id: params.sessionId,
      user_id: params.userId,
      role: params.role,
      content: params.content,
      metadata: params.metadata || {},
    })
    .select()
    .single();

  if (error) {
    console.error('Error adding message:', error);
    return null;
  }

  return data as ChatMessage;
}

/**
 * Get all messages for a session
 */
export async function getMessages(
  sessionId: string,
  options?: { limit?: number; offset?: number }
): Promise<ChatMessage[]> {
  let query = getSupabase()
    .from('chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 100) - 1);
  } else if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching messages:', error);
    return [];
  }

  return (data || []) as ChatMessage[];
}

/**
 * Get the most recent messages for context (for sending to agent)
 */
export async function getRecentMessages(
  sessionId: string,
  limit: number = 20
): Promise<ChatMessage[]> {
  const { data, error } = await getSupabase()
    .from('chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching recent messages:', error);
    return [];
  }

  // Reverse to get chronological order
  return ((data || []) as ChatMessage[]).reverse();
}

/**
 * Delete all messages in a session (clear chat)
 */
export async function clearSessionMessages(sessionId: string): Promise<boolean> {
  const { error } = await getSupabase()
    .from('chat_messages')
    .delete()
    .eq('session_id', sessionId);

  if (error) {
    console.error('Error clearing messages:', error);
    return false;
  }

  // Reset message count
  await getSupabase()
    .from('agent_sessions')
    .update({ message_count: 0, updated_at: new Date().toISOString() })
    .eq('id', sessionId);

  return true;
}

// ============================================
// FILE OPERATIONS
// ============================================

/**
 * Record a file upload
 */
export async function addFile(params: UploadFileParams): Promise<UserFile | null> {
  const { data, error } = await getSupabase()
    .from('user_files')
    .insert({
      user_id: params.userId,
      session_id: params.sessionId || null,
      workspace_id: params.workspaceId || null,
      file_name: params.fileName,
      file_type: params.fileType,
      file_size: params.fileSize,
      storage_path: params.storagePath,
      processing_status: 'pending',
    })
    .select()
    .single();

  if (error) {
    console.error('Error adding file record:', error);
    return null;
  }

  return data as UserFile;
}

/**
 * Get files for a session
 */
export async function getSessionFiles(sessionId: string): Promise<UserFile[]> {
  const { data, error } = await getSupabase()
    .from('user_files')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching session files:', error);
    return [];
  }

  return (data || []) as UserFile[];
}

/**
 * Get all files for a user
 */
export async function getUserFiles(userId: string, limit?: number): Promise<UserFile[]> {
  let query = getSupabase()
    .from('user_files')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching user files:', error);
    return [];
  }

  return (data || []) as UserFile[];
}

/**
 * Delete a file record (doesn't delete from storage)
 */
export async function deleteFileRecord(fileId: string): Promise<boolean> {
  const { error } = await getSupabase()
    .from('user_files')
    .delete()
    .eq('id', fileId);

  if (error) {
    console.error('Error deleting file record:', error);
    return false;
  }

  return true;
}

/**
 * Update file processing status
 */
export async function updateFileStatus(
  fileId: string,
  status: 'pending' | 'processing' | 'completed' | 'failed',
  extractedText?: string
): Promise<boolean> {
  const update: { processing_status: string; updated_at: string; extracted_text?: string } = {
    processing_status: status,
    updated_at: new Date().toISOString(),
  };

  if (extractedText !== undefined) {
    update.extracted_text = extractedText;
  }

  const { error } = await getSupabase()
    .from('user_files')
    .update(update)
    .eq('id', fileId);

  if (error) {
    console.error('Error updating file status:', error);
    return false;
  }

  return true;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Generate a title from the first user message
 */
export function generateTitleFromMessage(message: string, maxLength: number = 50): string {
  // Clean up the message
  let title = message.trim();
  
  // Remove markdown formatting
  title = title.replace(/[#*_`]/g, '');
  
  // Take first line only
  title = title.split('\n')[0];
  
  // Truncate if too long
  if (title.length > maxLength) {
    title = title.substring(0, maxLength - 3) + '...';
  }
  
  return title || 'New Chat';
}

/**
 * Auto-update session title from first message if title is default
 */
export async function autoUpdateSessionTitle(
  sessionId: string,
  firstUserMessage: string
): Promise<void> {
  const session = await getSession(sessionId);
  
  if (session && (
    session.title === `New ${session.agent_type} Chat` ||
    session.title === 'New Chat'
  )) {
    const newTitle = generateTitleFromMessage(firstUserMessage);
    await updateSessionTitle(sessionId, newTitle);
  }
}

/**
 * Format messages for agent API (convert from DB format to API format)
 */
export function formatMessagesForAgent(messages: ChatMessage[]): Array<{
  role: 'user' | 'assistant' | 'system';
  content: string;
}> {
  return messages.map(msg => ({
    role: msg.role as 'user' | 'assistant' | 'system',
    content: msg.content,
  }));
}
