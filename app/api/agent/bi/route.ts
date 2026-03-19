/**
 * BI Agent API Route
 * 
 * Proxies requests to the Cloud Run BI Agent with user OAuth tokens
 * 
 * Handles:
 * - Chat messages with Vertex AI Gemini 2.0 Flash
 * - File upload and document analysis
 * - Document Q&A
 * - Session management
 * - Message persistence to Supabase
 * - Google Workspace integrations (Gmail, Drive, Sheets, Docs, Calendar)
 * 
 * POST /api/agent/bi
 * - action: 'create_session' | 'chat' | 'get_messages'
 * 
 * GET /api/agent/bi
 * - action: 'sessions' | 'files'
 * 
 * PUT /api/agent/bi (file upload)
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

// Initialize Supabase client for server-side
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Cloud Run BI Agent URL
const BI_AGENT_URL = process.env.BI_AGENT_URL || 'https://bi-agent-839223681631.us-central1.run.app';

// Fallback: Google AI Configuration for direct API calls
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 
                       (process.env.GOOGLE_CLOUD_API_KEY && process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY' ? process.env.GOOGLE_CLOUD_API_KEY : null);
const VERTEX_OAUTH_TOKEN = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.startsWith('ya29.') ? process.env.NEXT_PUBLIC_GEMINI_API_KEY : null;
const GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT || 'trigentai-app';
const GOOGLE_CLOUD_LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

const useVertexAI = !GEMINI_API_KEY && VERTEX_OAUTH_TOKEN && GOOGLE_CLOUD_PROJECT;
const hasValidCredentials = GEMINI_API_KEY || useVertexAI;

// System prompt for BI Agent
const BI_SYSTEM_PROMPT = `You are TrigentAI's Business Intelligence Agent. You help users analyze their business data, 
create reports, and provide strategic insights. You have access to documents the user uploads and can 
help them understand trends, patterns, and opportunities in their data.

Key capabilities:
- Analyze uploaded documents (PDFs, spreadsheets, CSVs)
- Provide business insights and recommendations
- Help with competitive analysis
- Generate summaries and reports
- Answer questions about business metrics and KPIs
- Create data visualizations recommendations
- Identify trends and anomalies in data
- Access user's connected Google services (Gmail, Drive, Sheets, Docs, Calendar)

Always be professional, data-driven, and actionable in your responses.
Format your responses with clear headings and bullet points when appropriate.
Use markdown formatting for better readability.
When analyzing documents, provide specific references to the data.`;

interface ChatRequest {
  action: 'create_session' | 'chat' | 'get_messages';
  sessionId?: string;
  userId: string;
  workspaceId?: string;
  message?: string;
  files?: Array<{ name: string; content: string; mimeType: string }>;
}

interface UserIntegration {
  integration_type: string;
  status: string;
  access_token: string;
  refresh_token: string | null;
  token_expiry: string | null;
  scopes: string[];
}

interface UserCredentials {
  google_gmail?: { access_token: string; refresh_token?: string; token_expiry?: string };
  google_drive?: { access_token: string; refresh_token?: string; token_expiry?: string };
  google_sheets?: { access_token: string; refresh_token?: string; token_expiry?: string };
  google_docs?: { access_token: string; refresh_token?: string; token_expiry?: string };
  google_calendar?: { access_token: string; refresh_token?: string; token_expiry?: string };
}

/**
 * Fetch user's OAuth tokens from Supabase
 */
async function getUserIntegrations(userId: string): Promise<UserCredentials> {
  const credentials: UserCredentials = {};
  
  try {
    // Use the function we created in the migration
    const { data, error } = await supabase.rpc('get_user_integrations_with_tokens', {
      p_user_id: userId
    });

    if (error) {
      console.error('Error fetching user integrations:', error);
      return credentials;
    }

    // Map integrations to credentials object
    if (data && Array.isArray(data)) {
      for (const integration of data as UserIntegration[]) {
        const key = integration.integration_type as keyof UserCredentials;
        credentials[key] = {
          access_token: integration.access_token,
          refresh_token: integration.refresh_token || undefined,
          token_expiry: integration.token_expiry || undefined,
        };
      }
    }
  } catch (error) {
    console.error('Error in getUserIntegrations:', error);
  }

  return credentials;
}

/**
 * Fallback: Get tokens from cookies
 */
async function getTokensFromCookies(): Promise<UserCredentials> {
  const credentials: UserCredentials = {};
  const cookieStore = await cookies();
  
  const services = ['gmail', 'drive', 'sheets', 'docs', 'calendar'];
  
  for (const service of services) {
    const token = cookieStore.get(`google_${service}_token`)?.value;
    const refresh = cookieStore.get(`google_${service}_refresh`)?.value;
    
    if (token) {
      const key = `google_${service}` as keyof UserCredentials;
      credentials[key] = {
        access_token: token,
        refresh_token: refresh,
      };
    }
  }
  
  return credentials;
}

export async function POST(request: NextRequest) {
  try {
    const body: ChatRequest = await request.json();
    const { action, sessionId, userId, workspaceId, message, files } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    switch (action) {
      case 'create_session':
        return handleCreateSession(userId, workspaceId);
      
      case 'get_messages':
        return handleGetMessages(sessionId!);
      
      case 'chat':
        return handleChat(sessionId!, userId, message!, files);
      
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('BI Agent API Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

async function handleCreateSession(userId: string, workspaceId?: string) {
  try {
    const sessionData = {
      user_id: userId,
      workspace_id: workspaceId || null,
      agent_type: 'BI',
      title: `BI Analysis - ${new Date().toLocaleDateString()}`,
      status: 'active',
    };

    const { data, error } = await supabase
      .from('agent_sessions')
      .insert(sessionData)
      .select()
      .single();

    if (error) {
      console.error('Supabase session creation error:', error);
      
      const localSession = {
        id: `local-${Date.now()}`,
        ...sessionData,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        message_count: 0,
        file_count: 0,
        image_count: 0,
      };
      
      return NextResponse.json({ session: localSession });
    }

    return NextResponse.json({ session: data });
  } catch (error) {
    console.error('Error creating session:', error);
    
    const fallbackSession = {
      id: `fallback-${Date.now()}`,
      user_id: userId,
      workspace_id: workspaceId || null,
      agent_type: 'BI',
      title: `BI Analysis - ${new Date().toLocaleDateString()}`,
      status: 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_activity_at: new Date().toISOString(),
      message_count: 0,
      file_count: 0,
      image_count: 0,
    };
    
    return NextResponse.json({ session: fallbackSession });
  }
}

async function handleGetMessages(sessionId: string) {
  if (!sessionId) {
    return NextResponse.json({ error: 'Session ID required' }, { status: 400 });
  }

  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) {
    return NextResponse.json({ messages: [] });
  }

  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error getting messages from Supabase:', error);
      return NextResponse.json({ messages: [] });
    }

    return NextResponse.json({ messages: data || [] });
  } catch (error) {
    console.error('Error getting messages:', error);
    return NextResponse.json({ messages: [] });
  }
}

async function handleChat(
  sessionId: string,
  userId: string,
  message: string,
  files?: Array<{ name: string; content: string; mimeType: string }>
) {
  if (!message) {
    return NextResponse.json({ error: 'Message required' }, { status: 400 });
  }

  const startTime = Date.now();

  try {
    // Try to get user's OAuth credentials from Supabase first, then cookies as fallback
    let userCredentials = await getUserIntegrations(userId);
    
    // If no credentials from Supabase, try cookies
    if (Object.keys(userCredentials).length === 0) {
      userCredentials = await getTokensFromCookies();
    }
    
    // Try Cloud Run agent first
    try {
      const cloudRunResponse = await callCloudRunAgent(
        sessionId,
        userId,
        message,
        files,
        userCredentials
      );
      
      if (cloudRunResponse) {
        return cloudRunResponse;
      }
    } catch (cloudRunError) {
      console.warn('Cloud Run agent unavailable, falling back to direct API:', cloudRunError);
    }

    // Fallback: Direct Gemini API call
    return await callGeminiDirectly(sessionId, userId, message, files, startTime);
    
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Chat failed' },
      { status: 500 }
    );
  }
}

/**
 * Call the Cloud Run BI Agent with user context and OAuth tokens
 */
async function callCloudRunAgent(
  sessionId: string,
  userId: string,
  message: string,
  files: Array<{ name: string; content: string; mimeType: string }> | undefined,
  credentials: UserCredentials
): Promise<NextResponse | null> {
  const startTime = Date.now();
  
  try {
    // Convert credentials to the format expected by the server
    const formattedCredentials: Record<string, any> = {};
    for (const [key, value] of Object.entries(credentials)) {
      if (value) {
        formattedCredentials[key] = {
          service: key,
          access_token: value.access_token,
          refresh_token: value.refresh_token || null,
          token_expiry: value.token_expiry || null,
          scopes: [],
        };
      }
    }

    // Build the request payload for Cloud Run agent (matches server.py QueryRequest)
    const payload = {
      message,
      session_id: sessionId,
      user_context: {
        user_id: userId,
        workspace_id: sessionId,
        credentials: formattedCredentials,
      },
      files: files?.map(f => f.name) || [],
    };

    const response = await fetch(`${BI_AGENT_URL}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      // 60 second timeout for complex queries
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Cloud Run agent error:', errorText);
      return null; // Fall back to direct API
    }

    const data = await response.json();
    const latency = Date.now() - startTime;

    // Extract response from Cloud Run agent format (matches server.py QueryResponse)
    const assistantText = data.text || data.response || data.message || 'I apologize, but I could not generate a response.';
    
    // Extract visualization metadata
    const visualizations = data.visualizations || [];

    return NextResponse.json({
      response: assistantText,
      message: {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        content: assistantText,
        created_at: new Date().toISOString(),
      },
      metadata: {
        model: 'gemini-2.0-flash',
        tokens_used: null,
        latency_ms: latency,
        source: 'cloud_run',
        processing_time_ms: data.processing_time_ms,
        connected_services: Object.keys(credentials),
        tool_calls: data.tool_calls || [],
      },
      visualization: visualizations.length > 0 ? visualizations : null,
    });
  } catch (error) {
    console.error('Cloud Run request failed:', error);
    return null;
  }
}

/**
 * Fallback: Direct Gemini API call (no Google Workspace tools)
 */
async function callGeminiDirectly(
  sessionId: string,
  userId: string,
  message: string,
  files: Array<{ name: string; content: string; mimeType: string }> | undefined,
  startTime: number
): Promise<NextResponse> {
  if (!hasValidCredentials) {
    return NextResponse.json(
      { error: 'Gemini API not configured. Missing GEMINI_API_KEY or valid OAuth token.' },
      { status: 500 }
    );
  }

  // Build message with file contents
  const parts: any[] = [];
  
  if (files && files.length > 0) {
    for (const file of files) {
      parts.push({
        text: `[Document: ${file.name}]\n${file.content}\n[End of ${file.name}]`
      });
    }
  }
  
  parts.push({ text: message });

  const contents: any[] = [{
    role: 'user',
    parts,
  }];

  // Call Gemini API
  const endpoint = getGeminiEndpoint('gemini-2.0-flash');
  
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      contents,
      systemInstruction: {
        parts: [{ text: BI_SYSTEM_PROMPT }]
      },
      generationConfig: {
        maxOutputTokens: 8192,
        temperature: 0.7,
      },
    }),
  });

  const data = await response.json();
  const latency = Date.now() - startTime;

  if (!response.ok) {
    console.error('Vertex AI Error:', data);
    return NextResponse.json(
      { error: data.error?.message || 'AI generation failed' },
      { status: 500 }
    );
  }

  const assistantText = data.candidates?.[0]?.content?.parts?.[0]?.text || 'I apologize, but I could not generate a response.';
  const tokensUsed = data.usageMetadata?.totalTokenCount;

  return NextResponse.json({
    response: assistantText,
    message: {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      content: assistantText,
      created_at: new Date().toISOString(),
    },
    metadata: {
      model: 'gemini-2.0-flash',
      tokens_used: tokensUsed,
      latency_ms: latency,
      source: 'direct_api',
    },
  });
}

function getGeminiEndpoint(model: string): string {
  if (useVertexAI) {
    return `https://${GOOGLE_CLOUD_LOCATION}-aiplatform.googleapis.com/v1/projects/${GOOGLE_CLOUD_PROJECT}/locations/${GOOGLE_CLOUD_LOCATION}/publishers/google/models/${model}:generateContent`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
}

function getHeaders(): HeadersInit {
  if (useVertexAI) {
    return {
      'Authorization': `Bearer ${VERTEX_OAUTH_TOKEN}`,
      'Content-Type': 'application/json',
    };
  }
  return {
    'Content-Type': 'application/json',
  };
}

// Handle file uploads
export async function PUT(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const userId = formData.get('userId') as string;
    const sessionId = formData.get('sessionId') as string;
    const workspaceId = formData.get('workspaceId') as string | null;

    if (!file || !userId || !sessionId) {
      return NextResponse.json(
        { error: 'File, userId, and sessionId required' },
        { status: 400 }
      );
    }

    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size exceeds 50MB limit' },
        { status: 400 }
      );
    }

    const timestamp = Date.now();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storagePath = `${userId}/${sessionId}/${timestamp}_${safeName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await supabase.storage
      .from('user-files')
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return NextResponse.json(
        { error: 'Failed to upload file' },
        { status: 500 }
      );
    }

    const { data: fileData, error: dbError } = await supabase
      .from('user_files')
      .insert({
        user_id: userId,
        session_id: sessionId,
        workspace_id: workspaceId,
        file_name: file.name,
        file_type: file.type,
        file_size: file.size,
        storage_path: storagePath,
        processing_status: 'completed',
      })
      .select()
      .single();

    if (dbError) throw dbError;

    return NextResponse.json({ file: fileData });
  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 }
    );
  }
}

// Get sessions or files
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('sessionId');
  const userId = searchParams.get('userId');
  const action = searchParams.get('action');

  if (!userId) {
    return NextResponse.json({ error: 'User ID required' }, { status: 400 });
  }

  try {
    if (action === 'sessions') {
      const { data, error } = await supabase
        .from('agent_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('agent_type', 'BI')
        .eq('status', 'active')
        .order('last_activity_at', { ascending: false });

      if (error) {
        console.error('Error loading sessions:', error);
        return NextResponse.json({ sessions: [] });
      }
      return NextResponse.json({ sessions: data || [] });
    }

    if (action === 'files' && sessionId) {
      if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) {
        return NextResponse.json({ files: [] });
      }

      const { data, error } = await supabase
        .from('user_files')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading files:', error);
        return NextResponse.json({ files: [] });
      }
      return NextResponse.json({ files: data || [] });
    }

    // Default: health check with Cloud Run agent status
    let cloudRunStatus = 'unknown';
    try {
      const healthCheck = await fetch(`${BI_AGENT_URL}/health`, {
        signal: AbortSignal.timeout(5000),
      });
      cloudRunStatus = healthCheck.ok ? 'healthy' : 'unhealthy';
    } catch {
      cloudRunStatus = 'unavailable';
    }

    return NextResponse.json({
      status: 'ok',
      agent: 'bi',
      version: '3.0.0',
      description: 'TrigentAI Business Intelligence Agent with Google Workspace Integration',
      capabilities: [
        'chat',
        'document-analysis',
        'file-upload',
        'session-management',
        'gmail-integration',
        'drive-integration',
        'sheets-integration',
        'docs-integration',
        'calendar-integration',
      ],
      cloud_run_agent: {
        url: BI_AGENT_URL,
        status: cloudRunStatus,
      },
    });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Request failed' },
      { status: 500 }
    );
  }
}
