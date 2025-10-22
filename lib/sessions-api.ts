// lib/sessions-api.ts
// Client-side helper for sessions API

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
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

// Get all sessions for a user
export async function getSessions(userId: string, agentType: AgentType = 'BI'): Promise<AgentSession[]> {
  const res = await fetch(`/api/sessions?userId=${userId}&agentType=${agentType}`);
  if (!res.ok) {
    console.error('Failed to fetch sessions');
    return [];
  }
  const data = await res.json();
  return data.sessions || [];
}

// Get a session with its messages
export async function getSessionWithMessages(userId: string, sessionId: string): Promise<{
  session: AgentSession | null;
  messages: ChatMessage[];
}> {
  const res = await fetch(`/api/sessions?userId=${userId}&sessionId=${sessionId}`);
  if (!res.ok) {
    console.error('Failed to fetch session');
    return { session: null, messages: [] };
  }
  const data = await res.json();
  return {
    session: data.session || null,
    messages: data.messages || []
  };
}

// Create a new session
export async function createSession(userId: string, agentType: AgentType = 'BI', title?: string): Promise<AgentSession | null> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'createSession',
      userId,
      agentType,
      title
    })
  });
  if (!res.ok) {
    console.error('Failed to create session');
    return null;
  }
  const data = await res.json();
  return data.session || null;
}

// Add a message to a session
export async function addMessage(
  userId: string,
  sessionId: string,
  role: 'user' | 'assistant' | 'system',
  content: string,
  metadata?: Record<string, unknown>
): Promise<ChatMessage | null> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'addMessage',
      userId,
      sessionId,
      role,
      content,
      metadata
    })
  });
  if (!res.ok) {
    console.error('Failed to add message');
    return null;
  }
  const data = await res.json();
  return data.message || null;
}

// Update session title
export async function updateSessionTitle(userId: string, sessionId: string, title: string): Promise<boolean> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'updateTitle',
      userId,
      sessionId,
      title
    })
  });
  return res.ok;
}

// Delete a session (soft delete)
export async function deleteSession(userId: string, sessionId: string): Promise<boolean> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'deleteSession',
      userId,
      sessionId
    })
  });
  return res.ok;
}

// Generate a title from first message
export function generateTitleFromMessage(message: string, maxLength: number = 50): string {
  let title = message.trim().replace(/[#*_`]/g, '').split('\n')[0];
  if (title.length > maxLength) {
    title = title.substring(0, maxLength - 3) + '...';
  }
  return title || 'New Chat';
}
