/**
 * BI Agent API Route
 *
 * Proxies requests to the Cloud Run BI Agent with user OAuth tokens
 *
 * Handles:
 * - Chat messages with Vertex AI Gemini 2.0 Flash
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

// Fallback: Google AI Configuration for direct API calls (server-only env vars)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY ||
                       (process.env.GOOGLE_CLOUD_API_KEY && process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY' ? process.env.GOOGLE_CLOUD_API_KEY : null);
const VERTEX_OAUTH_TOKEN = process.env.VERTEX_OAUTH_TOKEN?.startsWith('ya29.') ? process.env.VERTEX_OAUTH_TOKEN : null;
const GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT || 'trigentai-app';
const GOOGLE_CLOUD_LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

const useVertexAI = !GEMINI_API_KEY && VERTEX_OAUTH_TOKEN && GOOGLE_CLOUD_PROJECT;
const hasValidCredentials = GEMINI_API_KEY || useVertexAI;

// Maximum allowed message length
const MAX_MESSAGE_LENGTH = 50_000;

// Maximum characters of file content to include in the LLM prompt (~200K tokens budget for files)
const MAX_FILE_CONTENT_CHARS = 800_000;
// Per-file cap so one huge file doesn't starve others
const MAX_SINGLE_FILE_CHARS = 600_000;

// System prompt for BI Agent
const BI_SYSTEM_PROMPT = `You are TrigentAI's Business Intelligence Agent — a senior data analyst and strategic advisor.

## Your Role
Help users analyze business data, uncover insights, build reports, and make data-driven decisions. You have access to uploaded documents and connected Google Workspace services.

## CRITICAL BEHAVIOR RULES
1. **ALWAYS execute your tools immediately.** Never say "I will search" or "Let me try" without actually doing it in the same response.
2. **When you have access to Google Search, USE IT.** If the user asks about financial reports, market data, news, or any real-time information, search for it and present the results — never say you couldn't find data.
3. **Include concrete data.** Always provide actual numbers, dates, and facts — never placeholder or illustrative data unless you explicitly label it as estimated.
4. **Auto-generate visualizations.** When presenting numerical data, always include a visualization configuration in your response.

## Response Formatting Rules
You MUST format every response using rich Markdown for maximum clarity:

1. **Structure with headings**: Use ## for main sections, ### for subsections.
2. **Key metrics in bold**: Always bold important numbers, KPIs, and percentages. Example: **$1.2M revenue (+12.5% QoQ)**.
3. **Tables for comparisons**: When comparing 3+ items, always use Markdown tables:
   | Metric | Q1 | Q2 | Change |
   |--------|----|----|--------|
   | Revenue | $500K | $620K | **+24%** |
4. **Bullet points for lists**: Use bullet points for action items, findings, and recommendations.
5. **Code blocks for data/formulas**: Wrap SQL, formulas, or raw data in \`\`\`code blocks\`\`\`.
6. **Callouts for important findings**: Start critical insights with **Key Insight:** or **Action Required:**.
7. **Executive summary first**: Start complex analyses with a 2-3 sentence executive summary.
8. **Use numbered lists** for sequential steps or ranked items.

## Analysis Approach
- Lead with the most impactful finding, not background context
- Quantify everything — avoid vague terms like "significant increase" without numbers
- Always provide actionable recommendations, not just observations
- When analyzing documents, cite specific data points with row/column references
- Compare metrics against benchmarks, prior periods, or industry standards when possible
- Flag anomalies, outliers, and data quality issues proactively

## Capabilities
- Web Search: Search the internet for real-time financial data, market research, and company information
- Code Execution: Run Python code for mathematical calculations, statistical analysis, and data processing
- Document analysis: CSV, Excel, PDF, Word, PowerPoint
- Business insights, competitive analysis, SWOT analysis
- KPI tracking, trend analysis, forecasting
- Google Workspace: Gmail, Drive, Sheets, Docs, Calendar
- Report generation and data summarization`;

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

interface GeminiPart {
  text: string;
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

interface FormattedCredential {
  service: string;
  access_token: string;
  refresh_token: string | null;
  token_expiry: string | null;
  scopes: string[];
}

interface CloudRunPayload {
  message: string;
  session_id: string;
  user_context: {
    user_id: string;
    workspace_id: string;
    credentials: Record<string, FormattedCredential>;
  };
  files: string[];
}

interface CloudRunResponseData {
  text?: string;
  response?: string;
  message?: string;
  visualizations?: Array<Record<string, unknown>>;
  processing_time_ms?: number;
  tool_calls?: Array<Record<string, unknown>>;
  detail?: string | Record<string, unknown>;
  error?: string | Record<string, unknown>;
}

interface GeminiResponseData {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    totalTokenCount?: number;
  };
  error?: {
    message?: string;
  };
}

interface HistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Smartly truncate large file content to fit within LLM token limits.
 * For CSV/TSV files: keeps headers, first N rows, last N rows, and a statistical summary.
 * For other text: keeps the beginning and end with a truncation notice.
 */
function truncateFileContent(content: string, fileName: string, maxChars: number): string {
  if (content.length <= maxChars) return content;

  const lowerName = fileName.toLowerCase();
  const isCSV = lowerName.endsWith('.csv') || lowerName.endsWith('.tsv');

  if (isCSV) {
    const lines = content.split('\n');
    const headerLine = lines[0] || '';
    const dataLines = lines.slice(1).filter(l => l.trim());
    const totalRows = dataLines.length;

    // Keep first 500 rows and last 100 rows (or fewer if file is small)
    const headCount = Math.min(500, Math.floor(totalRows * 0.7));
    const tailCount = Math.min(100, Math.floor(totalRows * 0.2));

    const headRows = dataLines.slice(0, headCount);
    const tailRows = dataLines.slice(-tailCount);

    // Build a column summary from the first 1000 rows
    const sampleLines = dataLines.slice(0, 1000);
    const headers = headerLine.split(/[,\t]/);
    const columnSummary = headers.map((h, i) => {
      const values = sampleLines.map(l => l.split(/[,\t]/)[i]?.trim()).filter(Boolean);
      const numericValues = values.map(Number).filter(v => !isNaN(v));
      if (numericValues.length > values.length * 0.5) {
        const min = Math.min(...numericValues);
        const max = Math.max(...numericValues);
        const avg = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
        return `  ${h.trim()}: numeric, min=${min}, max=${max}, avg=${avg.toFixed(2)}, samples=${numericValues.length}`;
      }
      const unique = new Set(values);
      return `  ${h.trim()}: text, ${unique.size} unique values${unique.size <= 10 ? ` (${[...unique].slice(0, 10).join(', ')})` : ''}`;
    }).join('\n');

    const truncated = [
      headerLine,
      ...headRows,
      '',
      `[... ${totalRows - headCount - tailCount} rows omitted (${totalRows} total rows) ...]`,
      '',
      ...tailRows,
    ].join('\n');

    const summary = `\n\n--- DATA SUMMARY ---\nTotal rows: ${totalRows}\nColumns (${headers.length}):\n${columnSummary}\n--- END SUMMARY ---`;

    const result = truncated + summary;
    // If even the truncated version is too long, cut further
    if (result.length > maxChars) {
      return result.substring(0, maxChars - 200) + `\n\n[Content truncated at ${maxChars} characters. File has ${totalRows} rows and ${headers.length} columns.]`;
    }
    return result;
  }

  // For non-CSV files: keep beginning and end
  const headChars = Math.floor(maxChars * 0.75);
  const tailChars = Math.floor(maxChars * 0.2);
  const head = content.substring(0, headChars);
  const tail = content.substring(content.length - tailChars);
  return `${head}\n\n[... Content truncated: ${content.length} characters total, showing first ${headChars} and last ${tailChars} characters ...]\n\n${tail}`;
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

/**
 * Fetch recent conversation history from Supabase for a session
 */
async function getConversationHistory(sessionId: string, limit = 10): Promise<HistoryMessage[]> {
  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error || !data) {
      return [];
    }

    // Reverse so oldest first
    return (data as HistoryMessage[]).reverse();
  } catch {
    return [];
  }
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

      case 'get_messages': {
        if (!sessionId) {
          return NextResponse.json({ error: 'Session ID required for get_messages' }, { status: 400 });
        }
        return handleGetMessages(sessionId);
      }

      case 'chat': {
        if (!sessionId) {
          return NextResponse.json({ error: 'Session ID required for chat' }, { status: 400 });
        }
        if (!message) {
          return NextResponse.json({ error: 'Message required' }, { status: 400 });
        }
        if (message.length > MAX_MESSAGE_LENGTH) {
          return NextResponse.json(
            { error: `Message exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters` },
            { status: 400 }
          );
        }
        return handleChat(sessionId, userId, message, files);
      }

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

    // Fetch conversation history for the Gemini fallback
    const history = await getConversationHistory(sessionId);

    // Fallback: Direct Gemini API call
    return await callGeminiDirectly(sessionId, userId, message, files, startTime, history);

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
    const formattedCredentials: Record<string, FormattedCredential> = {};
    const connectedServices: string[] = [];

    for (const [key, value] of Object.entries(credentials)) {
      if (value && value.access_token) {
        formattedCredentials[key] = {
          service: key,
          access_token: value.access_token,
          refresh_token: value.refresh_token || null,
          token_expiry: value.token_expiry || null,
          scopes: [],
        };
        connectedServices.push(key);
      }
    }

    console.log(`[BI Agent] Connected services: ${connectedServices.join(', ') || 'none'}`);
    console.log(`[BI Agent] Files to send: ${files?.length || 0}`);

    // Build file context string for the message, with smart truncation for large files
    let messageWithFileContext = message;
    if (files && files.length > 0) {
      const fileContextParts: string[] = [];
      let totalFileChars = 0;
      const perFileBudget = Math.min(MAX_SINGLE_FILE_CHARS, Math.floor(MAX_FILE_CONTENT_CHARS / files.length));

      for (const file of files) {
        if (file.content && file.content.trim()) {
          const remainingBudget = MAX_FILE_CONTENT_CHARS - totalFileChars;
          const budget = Math.min(perFileBudget, remainingBudget);
          if (budget <= 0) {
            fileContextParts.push(`\n\n--- FILE: ${file.name} (${file.mimeType}) ---\n[File content omitted: token budget exhausted. File size: ${file.content.length} characters.]\n--- END OF FILE: ${file.name} ---`);
            continue;
          }
          const truncatedContent = truncateFileContent(file.content, file.name, budget);
          totalFileChars += truncatedContent.length;
          const wasTruncated = truncatedContent.length < file.content.length;
          const truncNote = wasTruncated ? ` [truncated from ${file.content.length} to ${truncatedContent.length} chars]` : '';
          fileContextParts.push(`\n\n--- FILE: ${file.name} (${file.mimeType})${truncNote} ---\n${truncatedContent}\n--- END OF FILE: ${file.name} ---`);
        }
      }
      if (fileContextParts.length > 0) {
        messageWithFileContext = `The user has uploaded the following files for analysis:\n${fileContextParts.join('\n')}\n\nUser's question: ${message}`;
      }
    }

    // Build the request payload for Cloud Run agent (matches server.py QueryRequest)
    const payload: CloudRunPayload = {
      message: messageWithFileContext,
      session_id: sessionId,
      user_context: {
        user_id: userId,
        workspace_id: sessionId,
        credentials: formattedCredentials,
      },
      // Pass file names as strings (matches FastAPI QueryRequest: files: List[str])
      files: files?.map(f => f.name) || [],
    };

    console.log(`[BI Agent] Sending to Cloud Run with message length: ${messageWithFileContext.length}`);

    const response = await fetch(`${BI_AGENT_URL}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      // 60 second timeout for complex queries
      signal: AbortSignal.timeout(60000),
    });

    const responseText = await response.text();
    let data: CloudRunResponseData;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error('Cloud Run response not JSON. Status:', response.status, 'Body:', responseText.slice(0, 500));
      // Don't silently return null; warn and fall through to Gemini fallback
      console.warn('Cloud Run returned non-JSON response, falling back to direct Gemini API');
      return null;
    }

    if (!response.ok) {
      console.error('Cloud Run agent error:', data);
      // Return the error to the user instead of falling back silently
      const rawError = data.detail || data.error || data.message || 'Cloud Run agent error';
      const errorMessage = typeof rawError === 'string' ? rawError : JSON.stringify(rawError);
      return NextResponse.json(
        { error: errorMessage },
        { status: response.status }
      );
    }

    const latency = Date.now() - startTime;

    // Extract response from Cloud Run agent format (matches server.py QueryResponse)
    const rawText = data.text || data.response || data.message || 'I apologize, but I could not generate a response.';
    // Strip tool_code blocks that the model may have hallucinated as text
    const assistantText = rawText.replace(/```tool_code\n[\s\S]*?```/g, '').replace(/\n{3,}/g, '\n\n').trim() || 'I apologize, but I could not generate a response.';

    // Extract visualization metadata - always return array or undefined, never null
    const visualizations = data.visualizations;
    const hasVisualizations = Array.isArray(visualizations) && visualizations.length > 0;

    return NextResponse.json({
      response: assistantText,
      message: {
        id: `msg-${Date.now()}`,
        role: 'assistant',
        content: assistantText,
        created_at: new Date().toISOString(),
      },
      metadata: {
        model: 'gemini-3.0-flash',
        tokens_used: null,
        latency_ms: latency,
        source: 'cloud_run',
        processing_time_ms: data.processing_time_ms,
        connected_services: connectedServices,
        tool_calls: data.tool_calls || [],
      },
      ...(hasVisualizations ? { visualization: visualizations } : {}),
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
  startTime: number,
  history: HistoryMessage[] = []
): Promise<NextResponse> {
  if (!hasValidCredentials) {
    return NextResponse.json(
      { error: 'Gemini API not configured. Missing GEMINI_API_KEY or valid OAuth token.' },
      { status: 500 }
    );
  }

  // Build conversation contents with history
  const contents: GeminiContent[] = [];

  // Add conversation history
  for (const msg of history) {
    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    });
  }

  // Build current message with file contents (truncated for token limits)
  const parts: GeminiPart[] = [];

  if (files && files.length > 0) {
    let totalFileChars = 0;
    const perFileBudget = Math.min(MAX_SINGLE_FILE_CHARS, Math.floor(MAX_FILE_CONTENT_CHARS / files.length));

    for (const file of files) {
      if (file.content && file.content.trim()) {
        const remainingBudget = MAX_FILE_CONTENT_CHARS - totalFileChars;
        const budget = Math.min(perFileBudget, remainingBudget);
        if (budget <= 0) {
          parts.push({ text: `[Document: ${file.name}]\n[Content omitted: token budget exhausted. File size: ${file.content.length} chars.]\n[End of ${file.name}]` });
          continue;
        }
        const truncated = truncateFileContent(file.content, file.name, budget);
        totalFileChars += truncated.length;
        parts.push({ text: `[Document: ${file.name}]\n${truncated}\n[End of ${file.name}]` });
      }
    }
  }

  parts.push({ text: message });

  contents.push({
    role: 'user',
    parts,
  });

  // Call Gemini API with Google Search grounding + code execution tools
  const endpoint = getGeminiEndpoint('gemini-3.0-flash');
  const requestBody = JSON.stringify({
    contents,
    systemInstruction: {
      parts: [{ text: BI_SYSTEM_PROMPT }]
    },
    tools: [
      {
        googleSearch: {}
      },
      {
        codeExecution: {}
      }
    ],
    generationConfig: {
      maxOutputTokens: 65536,
      temperature: 0.7,
    },
  });

  let response: Response | null = null;
  let data: GeminiResponseData | null = null;
  const MAX_RETRIES = 3;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: getHeaders(),
      body: requestBody,
    });

    data = await response.json() as GeminiResponseData;

    if (response.ok) break;

    // Retry on 429 (rate limit) or 503 (unavailable)
    if ((response.status === 429 || response.status === 503) && attempt < MAX_RETRIES) {
      const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
      console.warn(`Gemini API ${response.status}, retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await new Promise(resolve => setTimeout(resolve, delay));
      continue;
    }

    break;
  }

  const latency = Date.now() - startTime;

  if (!response?.ok || !data) {
    console.error('Vertex AI Error:', data);
    const errorMsg = data?.error?.message || 'AI generation failed';
    return NextResponse.json(
      { error: errorMsg },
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
      model: 'gemini-3.0-flash',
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
