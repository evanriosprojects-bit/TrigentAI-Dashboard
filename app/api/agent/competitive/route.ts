/**
 * Competitive Intelligence Agent API Route
 *
 * Proxies analysis requests to the Cloud Run Competitive Agent backend.
 * Handles session/analysis persistence via Supabase.
 *
 * POST /api/agent/competitive
 * - action: 'create_session' | 'analyze' | 'chat' | 'get_analyses'
 *
 * GET /api/agent/competitive
 * - action: 'sessions' | 'analyses'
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

const COMPETITIVE_AGENT_URL =
  process.env.COMPETITIVE_AGENT_URL ||
  'https://competitive-agent-839223681631.us-central1.run.app';

const GEMINI_API_KEY =
  process.env.GEMINI_API_KEY ||
  (process.env.GOOGLE_CLOUD_API_KEY &&
  process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY'
    ? process.env.GOOGLE_CLOUD_API_KEY
    : null);

interface AnalysisRequest {
  action: 'create_session' | 'analyze' | 'chat' | 'get_analyses';
  sessionId?: string;
  userId: string;
  workspaceId?: string;
  message?: string;
  scope?: 'local' | 'regional' | 'national' | 'global';
  company?: string;
  location?: string;
  industry?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: AnalysisRequest = await request.json();
    const { action, sessionId, userId, workspaceId, message, scope, company, location, industry } =
      body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    switch (action) {
      case 'create_session':
        return handleCreateSession(userId, workspaceId, company, location, industry);
      case 'get_analyses':
        return handleGetAnalyses(sessionId!);
      case 'analyze':
        return handleAnalyze(sessionId!, userId, message!, scope, company, location, industry);
      case 'chat':
        return handleChat(sessionId!, userId, message!, scope);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Competitive Agent API Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 },
    );
  }
}

async function handleCreateSession(
  userId: string,
  workspaceId?: string,
  company?: string,
  location?: string,
  industry?: string,
) {
  try {
    const title = company
      ? `${company} Competitive Analysis`
      : `Competitive Analysis - ${new Date().toLocaleDateString()}`;

    const sessionData = {
      user_id: userId,
      workspace_id: workspaceId || null,
      agent_type: 'COMPETITIVE',
      title,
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
  } catch {
    return NextResponse.json({
      session: {
        id: `fallback-${Date.now()}`,
        user_id: userId,
        agent_type: 'COMPETITIVE',
        title: company ? `${company} Analysis` : 'Competitive Analysis',
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
        message_count: 0,
      },
    });
  }
}

async function handleGetAnalyses(sessionId: string) {
  if (!sessionId || sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) {
    return NextResponse.json({ messages: [] });
  }

  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ messages: [] });
    }
    return NextResponse.json({ messages: data || [] });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}

async function handleAnalyze(
  sessionId: string,
  userId: string,
  message: string,
  scope?: string,
  company?: string,
  location?: string,
  industry?: string,
) {
  if (!sessionId || !message) {
    return NextResponse.json({ error: 'Session ID and message required' }, { status: 400 });
  }

  const startTime = Date.now();

  // Try Cloud Run backend
  try {
    console.log(`[Competitive Agent] Proxying to Cloud Run: ${COMPETITIVE_AGENT_URL}/analyze`);

    const cloudRunResponse = await fetch(`${COMPETITIVE_AGENT_URL}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        session_id: sessionId,
        scope: scope || 'local',
        company,
        location,
        industry,
      }),
      signal: AbortSignal.timeout(180000), // 3 minute timeout for deep analysis
    });

    const responseText = await cloudRunResponse.text();
    let data: Record<string, unknown>;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error('[Competitive Agent] Cloud Run returned non-JSON:', responseText.slice(0, 300));
      return handleAnalyzeFallback(sessionId, userId, message, scope, company, location, industry, startTime);
    }

    if (!cloudRunResponse.ok) {
      console.error('[Competitive Agent] Cloud Run error:', data);
      return handleAnalyzeFallback(sessionId, userId, message, scope, company, location, industry, startTime);
    }

    const assistantText =
      (data.response as string) || 'Analysis could not be generated. Please try again.';
    const latency = Date.now() - startTime;

    persistMessages(sessionId, userId, message, assistantText, 'COMPETITIVE').catch((err) => {
      console.error('[Competitive Agent] Persistence error:', err);
    });

    return NextResponse.json({
      response: assistantText,
      metadata: {
        latency_ms: latency,
        model: (data.metadata as Record<string, string>)?.model || 'gemini-2.5-flash',
        scope: scope || 'local',
        company,
        location,
        source: 'cloud_run',
      },
    });
  } catch (error) {
    console.error('[Competitive Agent] Cloud Run request failed:', error);
    return handleAnalyzeFallback(sessionId, userId, message, scope, company, location, industry, startTime);
  }
}

async function handleChat(
  sessionId: string,
  userId: string,
  message: string,
  scope?: string,
) {
  return handleAnalyze(sessionId, userId, message, scope);
}

async function handleAnalyzeFallback(
  sessionId: string,
  userId: string,
  message: string,
  scope?: string,
  company?: string,
  location?: string,
  industry?: string,
  startTime?: number,
) {
  const start = startTime || Date.now();

  if (!GEMINI_API_KEY) {
    return NextResponse.json(
      { error: 'Competitive Intelligence Agent is temporarily unavailable. Please try again.' },
      { status: 503 },
    );
  }

  console.log('[Competitive Agent] Using fallback: direct Gemini API');

  const contextParts = [];
  if (company) contextParts.push(`Company being analyzed: ${company}`);
  if (industry) contextParts.push(`Industry: ${industry}`);
  if (location) contextParts.push(`Primary location: ${location}`);
  if (scope) contextParts.push(`Analysis scope: ${scope}`);
  const contextBlock = contextParts.length > 0 ? `\n\n**Context:**\n${contextParts.join('\n')}` : '';

  const SYSTEM_PROMPT = `You are TrigentAI's Competitive Intelligence Agent — a world-class business strategist specializing in competitive analysis.

Your mission: Map competitive landscapes with precision across local, regional, national, and global markets.

Core capabilities:
- Competitor discovery and profiling (name, location, size, strengths, weaknesses)
- Brand comparison matrices (pricing, quality, reviews, market share, digital presence)
- Location intelligence (city, state, national, global competitor distribution)
- Geographic gap analysis (where competitors are absent = opportunity)
- Strategic recommendations (positioning, differentiation, attack/defend)

${contextBlock}

Structure all analyses with:
1. Executive Summary
2. Brand/Company Overview
3. Competitor Profiles (name, location, rating, strengths, weaknesses)
4. Brand Comparison Table (side-by-side on key dimensions)
5. Geographic/Location Analysis
6. Strategic Gaps & Opportunities

Be specific with real competitor names, locations, ratings, and market estimates. Use tables and structured formats.`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${GEMINI_API_KEY}`;

    const fullMessage = contextBlock ? `${message}${contextBlock}` : message;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: fullMessage }] }],
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        generationConfig: { maxOutputTokens: 16384, temperature: 0.4 },
      }),
      signal: AbortSignal.timeout(120000),
    });

    const data = await response.json();
    const latency = Date.now() - start;

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error?.message || 'AI analysis failed' },
        { status: 500 },
      );
    }

    const assistantText =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Analysis could not be generated. Please try again.';

    persistMessages(sessionId, userId, message, assistantText, 'COMPETITIVE').catch(() => {});

    return NextResponse.json({
      response: assistantText,
      metadata: {
        latency_ms: latency,
        model: 'gemini-3-flash-preview',
        scope,
        company,
        location,
        source: 'fallback',
      },
    });
  } catch (error) {
    console.error('[Competitive Agent Fallback] Error:', error);
    return NextResponse.json(
      { error: 'Competitive Intelligence Agent is temporarily unavailable.' },
      { status: 500 },
    );
  }
}

async function persistMessages(
  sessionId: string,
  userId: string,
  userMessage: string,
  assistantResponse: string,
  agentType: string = 'COMPETITIVE',
) {
  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) return;

  try {
    await supabase.from('chat_messages').insert([
      { session_id: sessionId, user_id: userId, role: 'user', content: userMessage, agent_type: agentType },
      { session_id: sessionId, user_id: userId, role: 'assistant', content: assistantResponse, agent_type: agentType },
    ]);

    await supabase
      .from('agent_sessions')
      .update({ last_activity_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', sessionId);
  } catch (error) {
    console.error('[Competitive Agent] Persistence error:', error);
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
        .eq('agent_type', 'COMPETITIVE')
        .eq('status', 'active')
        .order('last_activity_at', { ascending: false });

      if (error) {
        return NextResponse.json({ sessions: [] });
      }
      return NextResponse.json({ sessions: data || [] });
    }

    return NextResponse.json({
      status: 'ok',
      agent: 'competitive',
      version: '1.0.0',
      description: 'TrigentAI Competitive Intelligence Agent',
      backend_url: COMPETITIVE_AGENT_URL,
      capabilities: [
        'competitor-discovery',
        'brand-comparison',
        'location-intelligence',
        'gap-analysis',
        'strategic-recommendations',
      ],
    });
  } catch (error) {
    console.error('Competitive GET error:', error);
    if (action === 'sessions') return NextResponse.json({ sessions: [] });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Request failed' },
      { status: 500 },
    );
  }
}
