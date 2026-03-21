/**
 * AI Agent API Route
 * 
 * Proxies chat/image requests to the Cloud Run AI Agent backend.
 * Handles session/message persistence via Supabase.
 * 
 * POST /api/agent/ai
 * - action: 'create_session' | 'chat' | 'get_messages' | 'generate_images'
 * 
 * GET /api/agent/ai
 * - action: 'sessions' | 'files' | 'images'
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Cloud Run AI Agent URL
const AI_AGENT_URL = process.env.AI_AGENT_URL || 'https://ai-agent-839223681631.us-central1.run.app';

// Fallback: direct Gemini API for local dev (when no Cloud Run URL)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY ||
  (process.env.GOOGLE_CLOUD_API_KEY && process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY' ? process.env.GOOGLE_CLOUD_API_KEY : null);

interface ChatRequest {
  action: 'create_session' | 'chat' | 'get_messages' | 'generate_images';
  sessionId?: string;
  userId: string;
  workspaceId?: string;
  message?: string;
  mode?: 'workflow' | 'social';
  systemPrompt?: string;
  generateImages?: boolean;
  imagePrompt?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: ChatRequest = await request.json();
    const { action, sessionId, userId, workspaceId, message, mode, systemPrompt, generateImages: shouldGenerateImages, imagePrompt } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    switch (action) {
      case 'create_session':
        return handleCreateSession(userId, workspaceId);
      
      case 'get_messages':
        return handleGetMessages(sessionId!);
      
      case 'chat':
        return handleChat(sessionId!, userId, message!, workspaceId, mode, systemPrompt, shouldGenerateImages, imagePrompt);
      
      case 'generate_images':
        return handleGenerateImages(userId, imagePrompt || message!);
      
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('AI Agent API Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// ---- Session management (Supabase) ----

async function handleCreateSession(userId: string, workspaceId?: string) {
  try {
    const sessionData = {
      user_id: userId,
      workspace_id: workspaceId || null,
      agent_type: 'AI',
      title: `AI Creative - ${new Date().toLocaleDateString()}`,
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
      agent_type: 'AI',
      title: `AI Creative - ${new Date().toLocaleDateString()}`,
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

// ---- Chat: proxy to Cloud Run AI Agent ----

async function handleChat(
  sessionId: string,
  userId: string,
  message: string,
  workspaceId?: string,
  mode?: 'workflow' | 'social',
  customSystemPrompt?: string,
  shouldGenerateImages?: boolean,
  imagePrompt?: string
) {
  if (!sessionId || !message) {
    return NextResponse.json({ error: 'Session ID and message required' }, { status: 400 });
  }

  const startTime = Date.now();

  try {
    // Try Cloud Run backend first
    console.log(`[AI Agent] Proxying chat to Cloud Run: ${AI_AGENT_URL}/chat`);
    
    const cloudRunResponse = await fetch(`${AI_AGENT_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        session_id: sessionId,
        mode: mode || 'workflow',
      }),
      signal: AbortSignal.timeout(120000), // 2 min timeout
    });

    const responseText = await cloudRunResponse.text();
    let data: any;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error('[AI Agent] Cloud Run returned non-JSON:', responseText.slice(0, 500));
      // Fall through to fallback
      return handleChatFallback(sessionId, userId, message, mode, customSystemPrompt, startTime);
    }

    if (!cloudRunResponse.ok) {
      console.error('[AI Agent] Cloud Run error:', data);
      // Fall through to fallback
      return handleChatFallback(sessionId, userId, message, mode, customSystemPrompt, startTime);
    }

    const assistantText = data.response || data.text || 'I apologize, but I could not generate a response.';
    const latency = Date.now() - startTime;

    // Persist messages to Supabase (fire & forget)
    persistMessages(sessionId, userId, message, assistantText).catch(err => {
      console.error('[AI Agent] Message persistence error:', err);
    });

    // If user also wants images generated alongside the chat
    if (shouldGenerateImages && imagePrompt) {
      const imageResult = await generateImagesFromCloudRun(imagePrompt);
      return NextResponse.json({
        response: assistantText,
        images: imageResult?.images || [],
        metadata: {
          latency_ms: latency,
          model: data.metadata?.model || 'gemini-3.1-flash-lite-preview',
          mode: mode || 'default',
          source: 'cloud_run',
        },
      });
    }

    return NextResponse.json({
      response: assistantText,
      metadata: {
        latency_ms: latency,
        model: data.metadata?.model || 'gemini-3.1-flash-lite-preview',
        mode: mode || 'default',
        source: 'cloud_run',
      },
    });
  } catch (error) {
    console.error('[AI Agent] Cloud Run request failed:', error);
    return handleChatFallback(sessionId, userId, message, mode, customSystemPrompt, startTime);
  }
}

// Fallback: direct Gemini API call (for local dev or Cloud Run outage)
async function handleChatFallback(
  sessionId: string,
  userId: string,
  message: string,
  mode?: 'workflow' | 'social',
  customSystemPrompt?: string,
  startTime?: number
) {
  const start = startTime || Date.now();
  
  if (!GEMINI_API_KEY) {
    return NextResponse.json(
      { error: 'AI Agent is temporarily unavailable. Please try again in a moment.' },
      { status: 503 }
    );
  }

  console.log('[AI Agent] Using fallback: direct Gemini API');

  const SYSTEM_PROMPTS: Record<string, string> = {
    workflow: `You are TrigentAI's Workflow Automation Agent. Help users create and manage automated business workflows.
Key capabilities: Design workflow sequences, create email campaigns, set up onboarding flows, automate tasks, generate process documentation.
Format workflows with numbered steps and clear descriptions using markdown.`,
    social: `You are TrigentAI's Social Media Content Agent. Help users create engaging social media content.
Key capabilities: Generate posts for any platform, create viral content, write captions and hashtags, suggest posting times.
Tailor content to the specific platform, include relevant hashtags, add call-to-action. Format with markdown.`,
    default: `You are TrigentAI's AI Creative Agent. You help users with creative tasks including content generation, brainstorming, and creative writing.
Be creative, helpful, and use engaging language. Format responses with markdown.`
  };

  const systemPrompt = customSystemPrompt || SYSTEM_PROMPTS[mode || 'default'] || SYSTEM_PROMPTS.default;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: message }] }],
        systemInstruction: { parts: [{ text: systemPrompt }] },
        generationConfig: {
          maxOutputTokens: 8192,
          temperature: 0.8,
        },
      }),
    });

    const data = await response.json();
    const latency = Date.now() - start;

    if (!response.ok) {
      console.error('[AI Agent Fallback] Gemini API Error:', data);
      return NextResponse.json(
        { error: data.error?.message || 'AI generation failed' },
        { status: 500 }
      );
    }

    const assistantText = data.candidates?.[0]?.content?.parts?.[0]?.text || 
      'I apologize, but I could not generate a response.';

    // Persist messages (fire & forget)
    persistMessages(sessionId, userId, message, assistantText).catch(() => {});

    return NextResponse.json({
      response: assistantText,
      metadata: {
        latency_ms: latency,
        model: 'gemini-2.5-flash',
        mode: mode || 'default',
        source: 'fallback',
      },
    });
  } catch (error) {
    console.error('[AI Agent Fallback] Error:', error);
    return NextResponse.json(
      { error: 'AI Agent is temporarily unavailable. Please try again.' },
      { status: 500 }
    );
  }
}

// ---- Image generation: proxy to Cloud Run ----

async function handleGenerateImages(userId: string, prompt: string) {
  if (!prompt) {
    return NextResponse.json({ error: 'Image prompt required' }, { status: 400 });
  }

  try {
    const result = await generateImagesFromCloudRun(prompt);
    if (result) {
      return NextResponse.json(result);
    }

    // Fallback to placeholder images
    return NextResponse.json({
      images: createFallbackImages(prompt),
      description: `Generated 3 social media posts for: "${prompt}"`,
      count: 3,
    });
  } catch (error) {
    console.error('Image generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Image generation failed' },
      { status: 500 }
    );
  }
}

async function generateImagesFromCloudRun(prompt: string): Promise<any | null> {
  try {
    console.log(`[AI Agent] Proxying image generation to Cloud Run: ${AI_AGENT_URL}/generate-images`);

    const response = await fetch(`${AI_AGENT_URL}/generate-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        count: 3,
        aspect_ratio: '1:1',
      }),
      signal: AbortSignal.timeout(180000), // 3 min for image gen
    });

    if (!response.ok) {
      console.error('[AI Agent] Cloud Run image generation error:', response.status);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('[AI Agent] Cloud Run image generation failed:', error);
    return null;
  }
}

// ---- Helpers ----

function createFallbackImages(prompt: string) {
  const colors = ['#9CF35B', '#25C6F7', '#E93841'];
  const styles = ['Professional', 'Engaging', 'Creative'];
  
  return styles.map((style, index) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
      <defs>
        <linearGradient id="g${index}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:${colors[index]};stop-opacity:1" />
          <stop offset="100%" style="stop-color:#0a0a0a;stop-opacity:1" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" fill="url(#g${index})" rx="24"/>
      <text x="256" y="230" font-family="system-ui,sans-serif" font-size="22" fill="white" text-anchor="middle" font-weight="600">Post ${index + 1}</text>
      <text x="256" y="265" font-family="system-ui,sans-serif" font-size="15" fill="rgba(255,255,255,0.7)" text-anchor="middle">${style}</text>
      <circle cx="256" cy="360" r="45" fill="rgba(255,255,255,0.08)"/>
      <text x="256" y="375" font-family="system-ui,sans-serif" font-size="44" text-anchor="middle">📸</text>
    </svg>`;
    
    return {
      id: `img_${index}`,
      data: Buffer.from(svg).toString('base64'),
      mimeType: 'image/svg+xml',
      description: `${style} visual for: ${prompt}`,
      style,
      caption: `${style} social media post about ${prompt}`,
      hashtags: '#trigentai #social #content',
    };
  });
}

async function persistMessages(sessionId: string, userId: string, userMessage: string, assistantResponse: string) {
  // Skip persistence for local/fallback sessions
  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) {
    return;
  }

  try {
    const messages = [
      {
        session_id: sessionId,
        user_id: userId,
        role: 'user',
        content: userMessage,
        agent_type: 'AI',
      },
      {
        session_id: sessionId,
        user_id: userId,
        role: 'assistant',
        content: assistantResponse,
        agent_type: 'AI',
      },
    ];

    const { error } = await supabase
      .from('chat_messages')
      .insert(messages);

    if (error) {
      console.error('[AI Agent] Message persistence error:', error);
    }

    // Update session activity
    await supabase
      .from('agent_sessions')
      .update({
        last_activity_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId);
  } catch (error) {
    console.error('[AI Agent] Persistence error:', error);
  }
}

// ---- GET handler (sessions, files, images) ----

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  const sessionId = searchParams.get('sessionId');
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
        .eq('agent_type', 'AI')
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

    if (action === 'images') {
      if (sessionId && (sessionId.startsWith('local-') || sessionId.startsWith('fallback-'))) {
        return NextResponse.json({ images: [] });
      }

      let query = supabase
        .from('generated_images')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (sessionId) {
        query = query.eq('session_id', sessionId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error loading images:', error);
        return NextResponse.json({ images: [] });
      }
      return NextResponse.json({ images: data || [] });
    }

    // Health check
    return NextResponse.json({
      status: 'ok',
      agent: 'ai',
      version: '2.0.0',
      description: 'TrigentAI AI Agent - proxied to Cloud Run',
      backend_url: AI_AGENT_URL,
      capabilities: ['chat', 'workflow-automation', 'social-media-generation', 'image-generation', 'session-management'],
    });
  } catch (error) {
    console.error('GET error:', error);
    if (action === 'sessions') return NextResponse.json({ sessions: [] });
    if (action === 'files') return NextResponse.json({ files: [] });
    if (action === 'images') return NextResponse.json({ images: [] });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Request failed' },
      { status: 500 }
    );
  }
}
