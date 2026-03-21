/**
 * AI Agent API Route
 * 
 * Handles:
 * - Chat messages with Google Generative AI (Gemini 2.0 Flash)
 * - Workflow automation mode
 * - Social media content generation mode
 * - Session management
 * - Message persistence to Supabase
 * 
 * POST /api/agent/ai
 * - action: 'create_session' | 'chat' | 'get_messages'
 * 
 * GET /api/agent/ai
 * - action: 'sessions'
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client for server-side
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Create client with service role to bypass RLS
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Google AI Configuration
// Priority: GEMINI_API_KEY (API key) > NEXT_PUBLIC_GEMINI_API_KEY (OAuth token for Vertex AI)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 
                       (process.env.GOOGLE_CLOUD_API_KEY && process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY' ? process.env.GOOGLE_CLOUD_API_KEY : null);
const VERTEX_OAUTH_TOKEN = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.startsWith('ya29.') ? process.env.NEXT_PUBLIC_GEMINI_API_KEY : null;
const GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT || 'trigentai-app';
const GOOGLE_CLOUD_LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

// Determine which API to use
const useVertexAI = !GEMINI_API_KEY && VERTEX_OAUTH_TOKEN && GOOGLE_CLOUD_PROJECT;
const hasValidCredentials = GEMINI_API_KEY || useVertexAI;

// API Endpoint helper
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

// System prompts for different modes
const SYSTEM_PROMPTS = {
  workflow: `You are TrigentAI's Workflow Automation Agent. Help users create and manage automated business workflows.

Key capabilities:
- Design workflow automation sequences
- Create email marketing campaigns
- Set up customer onboarding flows
- Automate repetitive tasks
- Generate process documentation

When creating workflows:
1. Provide clear step-by-step instructions
2. Include estimated time for each step
3. Suggest integrations/tools needed
4. Define success metrics

Format workflows with numbered steps and clear descriptions using markdown.`,

  social: `You are TrigentAI's Social Media Content Agent. Help users create engaging social media content.

Key capabilities:
- Generate social media posts for any platform (LinkedIn, Twitter/X, Instagram, Facebook)
- Create viral-worthy content with hooks
- Write engaging captions and hashtags
- Suggest optimal posting times
- Create content calendars

Always:
1. Tailor content to the specific platform
2. Include relevant hashtags (5-10)
3. Add call-to-action
4. Keep character limits in mind
5. Use emojis appropriately

Format with clear sections using markdown.`,

  default: `You are TrigentAI's AI Creative Agent. You help users with creative tasks including 
content generation, brainstorming, and creative writing.

Be creative, helpful, and use engaging language. Format responses with markdown.`
};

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
      
      // Fallback: return a local session if Supabase fails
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
    
    // Ultimate fallback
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

  // For local/fallback sessions, return empty messages (they don't persist to DB)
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
      // Return empty array instead of error - allows app to continue working
      return NextResponse.json({ messages: [] });
    }

    return NextResponse.json({ messages: data || [] });
  } catch (error) {
    console.error('Error getting messages:', error);
    // Return empty array as fallback
    return NextResponse.json({ messages: [] });
  }
}

// Handle image generation request - uses placeholder images for now
// Real image generation requires Google's Imagen API or similar
async function handleGenerateImages(userId: string, prompt: string) {
  if (!prompt) {
    return NextResponse.json({ error: 'Image prompt required' }, { status: 400 });
  }

  try {
    if (!hasValidCredentials) {
      return NextResponse.json(
        { error: 'API not configured. Missing credentials.' },
        { status: 500 }
      );
    }

    // Step 1: Enhance the prompt using gemini-2.5-flash
    console.log('🎨 Step 1: Enhancing prompt with gemini-2.5-flash...');
    const enhanceEndpoint = getGeminiEndpoint('gemini-2.5-flash');
    
    const enhanceResponse = await fetch(enhanceEndpoint, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{ text: `You are a creative director for social media content.

User's request: "${prompt}"

Create 3 engaging social media captions with hashtags for this topic.
Each should have:
- A catchy caption (2-3 sentences)
- Relevant hashtags (5-7 hashtags)
- Different tone: Professional, Engaging, Creative

Also describe what visual would work best for each.

Format as JSON array:
[
  {"style": "Professional", "caption": "...", "hashtags": "#tag1 #tag2...", "visualConcept": "description of ideal image"},
  {"style": "Engaging", "caption": "...", "hashtags": "#tag1 #tag2...", "visualConcept": "description of ideal image"},
  {"style": "Creative", "caption": "...", "hashtags": "#tag1 #tag2...", "visualConcept": "description of ideal image"}
]

Return ONLY the JSON array.` }],
        }],
        generationConfig: {
          maxOutputTokens: 2048,
          temperature: 0.8,
        },
      }),
    });

    const enhanceData = await enhanceResponse.json();
    
    // Parse enhanced content
    let socialContent: Array<{ style: string; caption: string; hashtags: string; visualConcept: string }> = [];
    if (enhanceResponse.ok) {
      const enhanceText = enhanceData.candidates?.[0]?.content?.parts?.[0]?.text || '';
      try {
        const jsonMatch = enhanceText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          socialContent = JSON.parse(jsonMatch[0]);
          console.log('✅ Social content generated:', socialContent.length);
        }
      } catch (e) {
        console.warn('Failed to parse social content, using defaults');
      }
    }
    
    // Fallback content if generation fails
    if (socialContent.length === 0) {
      socialContent = [
        { style: 'Professional', caption: `Discover the future of ${prompt}. Innovation meets excellence.`, hashtags: '#innovation #technology #future #business #growth', visualConcept: 'Modern professional imagery' },
        { style: 'Engaging', caption: `Ready to transform your world? ${prompt} is here! 🚀`, hashtags: '#exciting #trending #mustsee #viral #amazing', visualConcept: 'Dynamic engaging visuals' },
        { style: 'Creative', caption: `Think different. Think ${prompt}. ✨`, hashtags: '#creative #inspiration #unique #design #art', visualConcept: 'Creative artistic concept' },
      ];
    }

    // Step 2: Generate images using Imagen 3 via Vertex AI
    console.log('🎨 Step 2: Generating images with Imagen 3...');
    
    const images = [];
    const colors = ['#E93841', '#25C6F7', '#9CF35B'];
    
    // Use Vertex AI Imagen endpoint
    const imagenEndpoint = `https://${GOOGLE_CLOUD_LOCATION}-aiplatform.googleapis.com/v1/projects/${GOOGLE_CLOUD_PROJECT}/locations/${GOOGLE_CLOUD_LOCATION}/publishers/google/models/imagen-3.0-generate-002:predict`;
    
    for (let i = 0; i < socialContent.length; i++) {
      const content = socialContent[i];
      console.log(`🖼️ Generating image ${i + 1}/${socialContent.length}: ${content.style}`);
      
      try {
        const response = await fetch(imagenEndpoint, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({
            instances: [{
              prompt: `${content.visualConcept}. Professional social media post about: ${prompt}. Style: ${content.style}, high quality, vibrant, engaging.`,
            }],
            parameters: {
              sampleCount: 1,
              aspectRatio: '1:1',
              safetyFilterLevel: 'block_few',
              personGeneration: 'allow_adult',
            },
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          console.error(`Imagen error for image ${i + 1}:`, data);
          // Add placeholder on error
          images.push(createPlaceholderImage(i, content, prompt, colors[i]));
          continue;
        }

        // Extract image from Imagen response
        const predictions = data.predictions || [];
        if (predictions.length > 0 && predictions[0].bytesBase64Encoded) {
          images.push({
            id: `img_${i}`,
            data: predictions[0].bytesBase64Encoded,
            mimeType: 'image/png',
            description: content.visualConcept,
            style: content.style,
            caption: content.caption,
            hashtags: content.hashtags,
          });
          console.log(`✅ Image ${i + 1} generated successfully`);
        } else {
          console.warn(`No image data in response for image ${i + 1}`);
          images.push(createPlaceholderImage(i, content, prompt, colors[i]));
        }
      } catch (imgError) {
        console.error(`Error generating image ${i + 1}:`, imgError);
        images.push(createPlaceholderImage(i, content, prompt, colors[i]));
      }
    }

    return NextResponse.json({
      images,
      description: `Generated ${images.length} social media post${images.length !== 1 ? 's' : ''} for: "${prompt}"`,
      count: images.length,
    });
  } catch (error) {
    console.error('Image generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Image generation failed' },
      { status: 500 }
    );
  }
}

// Helper function to create placeholder images
function createPlaceholderImage(index: number, content: { style: string; caption: string; hashtags: string; visualConcept: string }, prompt: string, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="grad${index}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:${color};stop-opacity:1" />
        <stop offset="100%" style="stop-color:#060703;stop-opacity:1" />
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#grad${index})"/>
    <text x="200" y="180" font-family="Arial, sans-serif" font-size="20" fill="white" text-anchor="middle" font-weight="bold">Post ${index + 1}</text>
    <text x="200" y="210" font-family="Arial, sans-serif" font-size="14" fill="rgba(255,255,255,0.8)" text-anchor="middle">${content.style}</text>
    <circle cx="200" cy="300" r="40" fill="rgba(255,255,255,0.1)"/>
    <text x="200" y="310" font-family="Arial, sans-serif" font-size="40" fill="white" text-anchor="middle">📸</text>
  </svg>`;
  
  return {
    id: `img_${index}`,
    data: Buffer.from(svg).toString('base64'),
    mimeType: 'image/svg+xml',
    description: content.visualConcept,
    style: content.style,
    caption: content.caption,
    hashtags: content.hashtags,
  };
}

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

  if (!hasValidCredentials) {
    return NextResponse.json(
      { error: 'Gemini API not configured. Missing GEMINI_API_KEY or valid OAuth token.' },
      { status: 500 }
    );
  }

  const startTime = Date.now();
  
  // Get the appropriate system prompt
  const systemPrompt = customSystemPrompt || 
    (mode ? SYSTEM_PROMPTS[mode] : SYSTEM_PROMPTS.default);

  try {
    // Build conversation for Gemini
    const contents: any[] = [];

    contents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    // Call Gemini API (Vertex AI or Generative Language API)
    const endpoint = getGeminiEndpoint('gemini-2.5-flash');
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        contents,
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        generationConfig: {
          maxOutputTokens: 8192,
          temperature: 0.8,
        },
      }),
    });

    const data = await response.json();
    const latency = Date.now() - startTime;

    if (!response.ok) {
      console.error('Gemini API Error:', data);
      return NextResponse.json(
        { error: data.error?.message || 'AI generation failed' },
        { status: 500 }
      );
    }

    const assistantText = data.candidates?.[0]?.content?.parts?.[0]?.text || 
      'I apologize, but I could not generate a response.';

    return NextResponse.json({
      response: assistantText,
      metadata: {
        latency_ms: latency,
        model: 'gemini-2.5-flash',
        mode: mode || 'default',
      },
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Chat failed' },
      { status: 500 }
    );
  }
}

// Get sessions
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
      // Get all AI sessions for user
      const { data, error } = await supabase
        .from('agent_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('agent_type', 'AI')
        .eq('status', 'active')
        .order('last_activity_at', { ascending: false });

      if (error) {
        console.error('Error loading sessions:', error);
        // Return empty array instead of error
        return NextResponse.json({ sessions: [] });
      }
      return NextResponse.json({ sessions: data || [] });
    }

    if (action === 'files' && sessionId) {
      // For local/fallback sessions, return empty files
      if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) {
        return NextResponse.json({ files: [] });
      }

      // Get files for session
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
      // For local/fallback sessions, return empty images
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

    // Default: health check
    return NextResponse.json({
      status: 'ok',
      agent: 'ai',
      version: '2.0.0',
      description: 'TrigentAI AI Agent with Gemini 2.0 Flash',
      capabilities: ['chat', 'workflow-automation', 'social-media-generation', 'session-management'],
    });
  } catch (error) {
    console.error('GET error:', error);
    // Return appropriate empty response based on action
    if (action === 'sessions') return NextResponse.json({ sessions: [] });
    if (action === 'files') return NextResponse.json({ files: [] });
    if (action === 'images') return NextResponse.json({ images: [] });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Request failed' },
      { status: 500 }
    );
  }
}
