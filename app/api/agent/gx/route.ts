/**
 * GX Agent API Route
 *
 * Proxies chat requests to the Cloud Run GX Agent backend.
 * Handles session/message persistence via Supabase.
 *
 * POST /api/agent/gx
 * - action: 'create_session' | 'chat' | 'get_messages'
 *
 * GET /api/agent/gx
 * - action: 'sessions'
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey =
  process.env.NEXT_SECRET_SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const GX_AGENT_URL =
  process.env.GX_AGENT_URL || 'https://gx-agent-839223681631.us-central1.run.app';

const GEMINI_API_KEY =
  process.env.GEMINI_API_KEY ||
  (process.env.GOOGLE_CLOUD_API_KEY &&
  process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY'
    ? process.env.GOOGLE_CLOUD_API_KEY
    : null);

interface ChatRequest {
  action: 'create_session' | 'chat' | 'get_messages';
  sessionId?: string;
  userId: string;
  workspaceId?: string;
  message?: string;
  mode?: 'research' | 'strategy' | 'acquisition';
}

export async function POST(request: NextRequest) {
  try {
    const body: ChatRequest = await request.json();
    const { action, sessionId, userId, workspaceId, message, mode } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    switch (action) {
      case 'create_session':
        return handleCreateSession(userId, workspaceId);
      case 'get_messages':
        return handleGetMessages(sessionId!);
      case 'chat':
        return handleChat(sessionId!, userId, message!, mode);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('GX Agent API Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}

async function handleCreateSession(userId: string, workspaceId?: string) {
  try {
    const sessionData = {
      user_id: userId,
      workspace_id: workspaceId || null,
      agent_type: 'GX',
      title: `Growth Session - ${new Date().toLocaleDateString()}`,
      status: 'active',
    };

    const { data, error } = await supabase
      .from('agent_sessions')
      .insert(sessionData)
      .select()
      .single();

    if (error) {
      console.error('Supabase session creation error:', error);
      return NextResponse.json({
        session: {
          id: `local-${Date.now()}`,
          ...sessionData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          last_activity_at: new Date().toISOString(),
          message_count: 0,
        },
      });
    }

    return NextResponse.json({ session: data });
  } catch (error) {
    return NextResponse.json({
      session: {
        id: `fallback-${Date.now()}`,
        user_id: userId,
        workspace_id: workspaceId || null,
        agent_type: 'GX',
        title: `Growth Session - ${new Date().toLocaleDateString()}`,
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        message_count: 0,
      },
    });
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
      console.error('Error getting messages:', error);
      return NextResponse.json({ messages: [] });
    }
    return NextResponse.json({ messages: data || [] });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}

async function handleChat(
  sessionId: string,
  userId: string,
  message: string,
  mode?: 'research' | 'strategy' | 'acquisition',
) {
  if (!sessionId || !message) {
    return NextResponse.json({ error: 'Session ID and message required' }, { status: 400 });
  }

  const startTime = Date.now();

  // Try Cloud Run backend
  try {
    console.log(`[GX Agent] Proxying chat to Cloud Run: ${GX_AGENT_URL}/chat`);

    const cloudRunResponse = await fetch(`${GX_AGENT_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        session_id: sessionId,
        mode: mode || 'research',
      }),
      signal: AbortSignal.timeout(120000),
    });

    const responseText = await cloudRunResponse.text();
    let data: Record<string, unknown>;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error('[GX Agent] Cloud Run returned non-JSON:', responseText.slice(0, 300));
      return handleChatFallback(sessionId, userId, message, mode, startTime);
    }

    if (!cloudRunResponse.ok) {
      console.error('[GX Agent] Cloud Run error:', data);
      return handleChatFallback(sessionId, userId, message, mode, startTime);
    }

    const assistantText =
      (data.response as string) || 'I apologize, but I could not generate a response.';
    const latency = Date.now() - startTime;

    persistMessages(sessionId, userId, message, assistantText).catch((err) => {
      console.error('[GX Agent] Persistence error:', err);
    });

    return NextResponse.json({
      response: assistantText,
      metadata: {
        latency_ms: latency,
        model: (data.metadata as Record<string, string>)?.model || 'gemini-2.5-flash',
        mode: mode || 'research',
        source: 'cloud_run',
      },
    });
  } catch (error) {
    console.error('[GX Agent] Cloud Run request failed:', error);
    return handleChatFallback(sessionId, userId, message, mode, startTime);
  }
}

async function handleChatFallback(
  sessionId: string,
  userId: string,
  message: string,
  mode?: string,
  startTime?: number,
) {
  const start = startTime || Date.now();

  if (!GEMINI_API_KEY) {
    return NextResponse.json(
      { error: 'GX Agent is temporarily unavailable. Please try again in a moment.' },
      { status: 503 },
    );
  }

  console.log('[GX Agent] Using fallback: direct Gemini API');

  const SYSTEM_PROMPT = `You are TrigentAI's Growth Experience (GX) Agent — an elite growth advisor.

Your mission: Help businesses identify growth opportunities, outmaneuver competitors, acquire customers profitably, and build sustainable revenue engines.

Key capabilities:
- Market Research: TAM/SAM/SOM, PESTLE, competitive analysis, trend identification
- Growth Strategy: AARRR frameworks, growth loops, OKR alignment, prioritized roadmaps
- Customer Acquisition: Channel selection, funnel optimization, retention playbooks, referral mechanics
- Revenue Optimization: Pricing strategy, LTV:CAC improvement, expansion revenue

Current mode: ${mode || 'research'}

Be specific, actionable, and data-driven. Use structured formats with headers and lists. Think like a McKinsey analyst meets growth hacker.`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: message }] }],
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        generationConfig: { maxOutputTokens: 8192, temperature: 0.7 },
      }),
    });

    const data = await response.json();
    const latency = Date.now() - start;

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error?.message || 'AI generation failed' },
        { status: 500 },
      );
    }

    const assistantText =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      'I apologize, but I could not generate a response.';

    persistMessages(sessionId, userId, message, assistantText).catch(() => {});

    return NextResponse.json({
      response: assistantText,
      metadata: { latency_ms: latency, model: 'gemini-2.5-flash', mode, source: 'fallback' },
    });
  } catch (error) {
    console.error('[GX Agent Fallback] Error:', error);
    return NextResponse.json(
      { error: 'GX Agent is temporarily unavailable. Please try again.' },
      { status: 500 },
    );
  }
}

async function persistMessages(
  sessionId: string,
  userId: string,
  userMessage: string,
  assistantResponse: string,
) {
  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) return;

  try {
    await supabase.from('chat_messages').insert([
      { session_id: sessionId, user_id: userId, role: 'user', content: userMessage, agent_type: 'GX' },
      { session_id: sessionId, user_id: userId, role: 'assistant', content: assistantResponse, agent_type: 'GX' },
    ]);

    await supabase
      .from('agent_sessions')
      .update({ last_activity_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', sessionId);
  } catch (error) {
    console.error('[GX Agent] Persistence error:', error);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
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
        .eq('agent_type', 'GX')
        .eq('status', 'active')
        .order('last_activity_at', { ascending: false });

      if (error) {
        console.error('Error loading GX sessions:', error);
        return NextResponse.json({ sessions: [] });
      }
      return NextResponse.json({ sessions: data || [] });
    }

    return NextResponse.json({
      status: 'ok',
      agent: 'gx',
      version: '1.0.0',
      description: 'TrigentAI GX Agent — Growth Experience',
      backend_url: GX_AGENT_URL,
      capabilities: ['market-research', 'growth-strategy', 'customer-acquisition', 'competitive-analysis'],
    });
  } catch (error) {
    console.error('GX GET error:', error);
    if (action === 'sessions') return NextResponse.json({ sessions: [] });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Request failed' },
      { status: 500 },
    );
  }
}
