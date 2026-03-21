/**
 * BI Agent API Route
 *
 * Proxies requests to the Cloud Run BI Agent with user OAuth tokens.
 * Files are fetched server-side from Supabase using fileIds — the client
 * only sends IDs, not content, to avoid large payloads and JSON parse errors.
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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_SECRET_SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

// Cloud Run BI Agent URL
const BI_AGENT_URL = process.env.BI_AGENT_URL || 'https://bi-agent-839223681631.us-central1.run.app';

// Gemini fallback config
const GEMINI_API_KEY = process.env.GEMINI_API_KEY ||
  (process.env.GOOGLE_CLOUD_API_KEY && process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY'
    ? process.env.GOOGLE_CLOUD_API_KEY : null);
const VERTEX_OAUTH_TOKEN = process.env.VERTEX_OAUTH_TOKEN?.startsWith('ya29.') ? process.env.VERTEX_OAUTH_TOKEN : null;
const GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT || 'trigentai-app';
const GOOGLE_CLOUD_LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

const useVertexAI = !GEMINI_API_KEY && VERTEX_OAUTH_TOKEN && GOOGLE_CLOUD_PROJECT;
const hasValidCredentials = GEMINI_API_KEY || useVertexAI;

// Limits
const MAX_MESSAGE_LENGTH = 50_000;
// Total file content budget for the LLM prompt — kept smaller to avoid Cloud Run 413 errors
const MAX_FILE_CONTENT_CHARS = 300_000; // ~75K tokens (was 800K, too large for Cloud Run)
const MAX_SINGLE_FILE_CHARS = 250_000;  // per-file cap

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
3. **Tables for comparisons**: When comparing 3+ items, always use Markdown tables.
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
  // New preferred path: pass file IDs, server fetches content
  fileIds?: string[];
  // Legacy path (kept for backward compat): client passes content directly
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

interface GeminiPart { text: string; }
interface GeminiContent { role: 'user' | 'model'; parts: GeminiPart[]; }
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
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  usageMetadata?: { totalTokenCount?: number };
  error?: { message?: string };
}
interface HistoryMessage { role: 'user' | 'assistant'; content: string; }

interface FileRecord {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  extracted_text: string | null;
  file_summary: string | null;
}

/**
 * Fetch file contents from Supabase by file IDs (server-side — no client payload needed).
 * Falls back to Supabase Storage download if extracted_text is empty.
 */
async function fetchFileContentsFromSupabase(
  fileIds: string[]
): Promise<Array<{ name: string; content: string; mimeType: string }>> {
  if (!fileIds.length) return [];

  const { data, error } = await supabase
    .from('user_files')
    .select('id, file_name, file_type, file_size, storage_path, extracted_text, file_summary')
    .in('id', fileIds);

  if (error || !data) {
    console.error('[BI Agent] Error fetching file contents:', error);
    return [];
  }

  const results: Array<{ name: string; content: string; mimeType: string }> = [];

  for (const file of data as FileRecord[]) {
    let content = file.extracted_text || '';

    // If extracted_text is empty/short and we can download from storage, try that
    if (content.length < 100 && file.storage_path) {
      try {
        const { data: blob, error: downloadError } = await supabase.storage
          .from('agent-files')
          .download(file.storage_path);

        if (!downloadError && blob) {
          const arrayBuffer = await blob.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);

          const fileName = file.file_name.toLowerCase();
          const isTextFile =
            file.file_type.includes('text/') ||
            file.file_type === 'application/json' ||
            fileName.endsWith('.csv') ||
            fileName.endsWith('.tsv') ||
            fileName.endsWith('.json') ||
            fileName.endsWith('.txt') ||
            fileName.endsWith('.md') ||
            fileName.endsWith('.xml') ||
            fileName.endsWith('.log');

          if (isTextFile) {
            content = new TextDecoder('utf-8').decode(buffer);
            // Update extracted_text in DB for future requests
            await supabase
              .from('user_files')
              .update({ extracted_text: content.substring(0, 200_000) })
              .eq('id', file.id);
          } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
            try {
              const XLSX = await import('xlsx');
              const workbook = XLSX.read(buffer, { type: 'buffer' });
              const sheetTexts: string[] = [];
              for (const sheetName of workbook.SheetNames) {
                const sheet = workbook.Sheets[sheetName];
                const csv = XLSX.utils.sheet_to_csv(sheet, { FS: ',', RS: '\n' });
                if (csv.trim()) sheetTexts.push(`=== Sheet: ${sheetName} ===\n${csv}`);
              }
              content = sheetTexts.join('\n\n');
              await supabase
                .from('user_files')
                .update({ extracted_text: content.substring(0, 200_000) })
                .eq('id', file.id);
            } catch {
              content = `[Excel file: ${file.file_name}, ${file.file_size} bytes]`;
            }
          }
        }
      } catch (err) {
        console.error(`[BI Agent] Failed to download file ${file.id}:`, err);
      }
    }

    // Prepend file summary if available and content is being truncated
    if (file.file_summary && content.length > MAX_SINGLE_FILE_CHARS) {
      content = `[AI Summary of ${file.file_name}]\n${file.file_summary}\n\n[Full Content (truncated)]\n${content}`;
    }

    results.push({
      name: file.file_name,
      content,
      mimeType: file.file_type,
    });
  }

  return results;
}

/**
 * Smartly truncate large file content to fit within LLM token limits.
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

    const headCount = Math.min(500, Math.floor(totalRows * 0.7));
    const tailCount = Math.min(100, Math.floor(totalRows * 0.2));
    const headRows = dataLines.slice(0, headCount);
    const tailRows = dataLines.slice(-tailCount);

    // Column summary from first 1000 rows
    const sampleLines = dataLines.slice(0, 1000);
    const headers = headerLine.split(/[,\t]/);
    const columnSummary = headers.map((h, i) => {
      const values = sampleLines.map(l => l.split(/[,\t]/)[i]?.trim()).filter(Boolean);
      const numericValues = values.map(Number).filter(v => !isNaN(v));
      if (numericValues.length > values.length * 0.5) {
        const min = Math.min(...numericValues);
        const max = Math.max(...numericValues);
        const avg = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
        return `  ${h.trim()}: numeric, min=${min}, max=${max}, avg=${avg.toFixed(2)}, count=${numericValues.length}`;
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

    if (result.length > maxChars) {
      return result.substring(0, maxChars - 200) +
        `\n\n[Content truncated at ${maxChars} characters. File has ${totalRows} rows and ${headers.length} columns.]`;
    }
    return result;
  }

  // Non-CSV: keep beginning and end
  const headChars = Math.floor(maxChars * 0.75);
  const tailChars = Math.floor(maxChars * 0.2);
  const head = content.substring(0, headChars);
  const tail = content.substring(content.length - tailChars);
  return `${head}\n\n[... Content truncated: ${content.length} total chars, showing first ${headChars} and last ${tailChars} ...]\n\n${tail}`;
}

/**
 * Fetch user's OAuth tokens from Supabase
 */
async function getUserIntegrations(userId: string): Promise<UserCredentials> {
  const credentials: UserCredentials = {};
  try {
    const { data, error } = await supabase.rpc('get_user_integrations_with_tokens', {
      p_user_id: userId
    });
    if (error) return credentials;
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
  } catch {
    // ignore
  }
  return credentials;
}

async function getTokensFromCookies(): Promise<UserCredentials> {
  const credentials: UserCredentials = {};
  const cookieStore = await cookies();
  for (const service of ['gmail', 'drive', 'sheets', 'docs', 'calendar']) {
    const token = cookieStore.get(`google_${service}_token`)?.value;
    const refresh = cookieStore.get(`google_${service}_refresh`)?.value;
    if (token) {
      const key = `google_${service}` as keyof UserCredentials;
      credentials[key] = { access_token: token, refresh_token: refresh };
    }
  }
  return credentials;
}

/**
 * Fetch recent conversation history from Supabase
 */
async function getConversationHistory(sessionId: string, limit = 20): Promise<HistoryMessage[]> {
  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) return [];
  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return (data as HistoryMessage[]).reverse();
  } catch {
    return [];
  }
}

/**
 * Fetch session memory from Supabase
 */
async function getSessionMemory(sessionId: string): Promise<string | null> {
  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) return null;
  try {
    const { data } = await supabase
      .from('agent_sessions')
      .select('session_memory')
      .eq('id', sessionId)
      .single();
    return data?.session_memory || null;
  } catch {
    return null;
  }
}

/**
 * Update session memory in Supabase (fire-and-forget after each successful response)
 */
async function updateSessionMemory(
  sessionId: string,
  history: HistoryMessage[],
  latestUserMsg: string,
  latestAssistantMsg: string
) {
  if (sessionId.startsWith('local-') || sessionId.startsWith('fallback-')) return;

  try {
    // Build compact memory from last 15 exchanges (user + assistant pairs)
    const recentHistory = history.slice(-15);
    const memoryLines: string[] = [];

    for (const msg of recentHistory) {
      const preview = msg.content.substring(0, 200).replace(/\n+/g, ' ');
      memoryLines.push(`${msg.role === 'user' ? 'User' : 'Agent'}: ${preview}`);
    }
    // Add the latest exchange
    memoryLines.push(`User: ${latestUserMsg.substring(0, 200).replace(/\n+/g, ' ')}`);
    memoryLines.push(`Agent: ${latestAssistantMsg.substring(0, 200).replace(/\n+/g, ' ')}`);

    const memoryText = memoryLines.join('\n');

    await supabase
      .from('agent_sessions')
      .update({
        session_memory: memoryText,
        memory_updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId);
  } catch (err) {
    console.error('[BI Agent] Failed to update session memory:', err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: ChatRequest = await request.json();
    const { action, sessionId, userId, workspaceId, message, files, fileIds } = body;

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
        return handleChat(sessionId, userId, message, fileIds, files);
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
      return NextResponse.json({
        session: {
          id: `local-${Date.now()}`,
          ...sessionData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          last_activity_at: new Date().toISOString(),
          message_count: 0,
          file_count: 0,
          image_count: 0,
        }
      });
    }

    return NextResponse.json({ session: data });
  } catch (error) {
    console.error('Error creating session:', error);
    return NextResponse.json({
      session: {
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
      }
    });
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

    if (error) return NextResponse.json({ messages: [] });
    return NextResponse.json({ messages: data || [] });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}

async function handleChat(
  sessionId: string,
  userId: string,
  message: string,
  fileIds?: string[],
  legacyFiles?: Array<{ name: string; content: string; mimeType: string }>
) {
  const startTime = Date.now();

  // Resolve file contents server-side
  let resolvedFiles: Array<{ name: string; content: string; mimeType: string }> = [];

  if (fileIds && fileIds.length > 0) {
    // Preferred path: fetch from Supabase by ID
    resolvedFiles = await fetchFileContentsFromSupabase(fileIds);
    console.log(`[BI Agent] Fetched ${resolvedFiles.length} files from Supabase by ID`);
  } else if (legacyFiles && legacyFiles.length > 0) {
    // Legacy path: client passed content directly
    resolvedFiles = legacyFiles;
    console.log(`[BI Agent] Using legacy client-passed file content (${resolvedFiles.length} files)`);
  }

  try {
    let userCredentials = await getUserIntegrations(userId);
    if (Object.keys(userCredentials).length === 0) {
      userCredentials = await getTokensFromCookies();
    }

    // Try Cloud Run agent first
    try {
      const cloudRunResponse = await callCloudRunAgent(
        sessionId, userId, message, resolvedFiles, userCredentials
      );
      if (cloudRunResponse) {
        // Update session memory in background
        const history = await getConversationHistory(sessionId, 15);
        const data = await cloudRunResponse.clone().json();
        updateSessionMemory(sessionId, history, message, data.response || '').catch(() => {});
        return cloudRunResponse;
      }
    } catch (cloudRunError) {
      console.warn('[BI Agent] Cloud Run unavailable, falling back to direct API:', cloudRunError);
    }

    // Fallback: Direct Gemini API
    const history = await getConversationHistory(sessionId);
    const sessionMemory = await getSessionMemory(sessionId);
    const response = await callGeminiDirectly(
      sessionId, userId, message, resolvedFiles, startTime, history, sessionMemory
    );

    // Update session memory in background
    const data = await response.clone().json();
    updateSessionMemory(sessionId, history, message, data.response || '').catch(() => {});

    return response;
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Chat failed' },
      { status: 500 }
    );
  }
}

/**
 * Build the file context string with smart truncation.
 */
function buildFileContext(
  files: Array<{ name: string; content: string; mimeType: string }>
): string {
  if (!files.length) return '';

  const fileContextParts: string[] = [];
  let totalFileChars = 0;
  const perFileBudget = Math.min(MAX_SINGLE_FILE_CHARS, Math.floor(MAX_FILE_CONTENT_CHARS / files.length));

  for (const file of files) {
    if (!file.content?.trim()) continue;

    const remainingBudget = MAX_FILE_CONTENT_CHARS - totalFileChars;
    const budget = Math.min(perFileBudget, remainingBudget);

    if (budget <= 0) {
      fileContextParts.push(
        `\n\n--- FILE: ${file.name} (${file.mimeType}) ---\n[Content omitted: token budget exhausted]\n--- END: ${file.name} ---`
      );
      continue;
    }

    const truncated = truncateFileContent(file.content, file.name, budget);
    totalFileChars += truncated.length;
    const truncNote = truncated.length < file.content.length
      ? ` [truncated from ${file.content.length} to ${truncated.length} chars]` : '';
    fileContextParts.push(
      `\n\n--- FILE: ${file.name} (${file.mimeType})${truncNote} ---\n${truncated}\n--- END: ${file.name} ---`
    );
  }

  return fileContextParts.join('\n');
}

async function callCloudRunAgent(
  sessionId: string,
  userId: string,
  message: string,
  files: Array<{ name: string; content: string; mimeType: string }>,
  credentials: UserCredentials
): Promise<NextResponse | null> {
  const startTime = Date.now();

  const formattedCredentials: Record<string, FormattedCredential> = {};
  const connectedServices: string[] = [];

  for (const [key, value] of Object.entries(credentials)) {
    if (value?.access_token) {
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

  // Build message with file context
  const fileContext = buildFileContext(files);
  const messageWithFileContext = fileContext
    ? `The user has uploaded the following files for analysis:${fileContext}\n\nUser's question: ${message}`
    : message;

  const totalPayloadSize = JSON.stringify(messageWithFileContext).length;
  console.log(`[BI Agent] Cloud Run payload size: ~${Math.round(totalPayloadSize / 1024)}KB`);

  const payload: CloudRunPayload = {
    message: messageWithFileContext,
    session_id: sessionId,
    user_context: {
      user_id: userId,
      workspace_id: sessionId,
      credentials: formattedCredentials,
    },
    files: files.map(f => f.name),
  };

  try {
    const response = await fetch(`${BI_AGENT_URL}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120_000), // increased to 2 minutes
    });

    const responseText = await response.text();
    let data: CloudRunResponseData;

    try {
      data = JSON.parse(responseText);
    } catch {
      // Cloud Run returned non-JSON (e.g. "Request Entity Too Large", cold-start HTML, etc.)
      const snippet = responseText.substring(0, 200);
      console.error(`[BI Agent] Cloud Run non-JSON response (status ${response.status}): ${snippet}`);

      if (response.status === 413) {
        // Payload too large — retry with no file content, just summaries
        console.warn('[BI Agent] Payload too large (413), retrying with file summaries only');
        return await callCloudRunWithSummariesOnly(
          sessionId, userId, message, files, formattedCredentials, connectedServices, startTime
        );
      }

      // Other non-JSON — fall back to Gemini
      return null;
    }

    if (!response.ok) {
      const rawError = data.detail || data.error || data.message || 'Cloud Run agent error';
      const errorMessage = typeof rawError === 'string' ? rawError : JSON.stringify(rawError);
      console.error('[BI Agent] Cloud Run error:', errorMessage);

      if (response.status >= 500) {
        // Server error — fall back to Gemini
        return null;
      }

      return NextResponse.json({ error: errorMessage }, { status: response.status });
    }

    const latency = Date.now() - startTime;
    const rawText = data.text || data.response || data.message || 'I apologize, but I could not generate a response.';
    const assistantText = rawText
      .replace(/```tool_code\n[\s\S]*?```/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim() || 'I apologize, but I could not generate a response.';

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
        model: 'gemini-2.5-flash',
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
    console.error('[BI Agent] Cloud Run request failed:', error);
    return null;
  }
}

/**
 * Retry Cloud Run with only file summaries (no full content) when payload was too large.
 */
async function callCloudRunWithSummariesOnly(
  sessionId: string,
  userId: string,
  message: string,
  files: Array<{ name: string; content: string; mimeType: string }>,
  credentials: Record<string, FormattedCredential>,
  connectedServices: string[],
  startTime: number
): Promise<NextResponse | null> {
  // Build a summary-only context (first 2000 chars per file)
  const summaryParts = files.map(f => {
    const preview = f.content.substring(0, 2000);
    return `\n\n--- FILE SUMMARY: ${f.name} ---\n${preview}\n[Content truncated for size limits]\n--- END: ${f.name} ---`;
  }).join('\n');

  const messageWithSummaries = summaryParts
    ? `The user has uploaded files (summaries only due to size):\n${summaryParts}\n\nUser's question: ${message}`
    : message;

  const payload: CloudRunPayload = {
    message: messageWithSummaries,
    session_id: sessionId,
    user_context: {
      user_id: userId,
      workspace_id: sessionId,
      credentials,
    },
    files: files.map(f => f.name),
  };

  try {
    const response = await fetch(`${BI_AGENT_URL}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120_000),
    });

    const responseText = await response.text();
    let data: CloudRunResponseData;
    try {
      data = JSON.parse(responseText);
    } catch {
      return null;
    }

    if (!response.ok) return null;

    const latency = Date.now() - startTime;
    const rawText = data.text || data.response || data.message || '';
    const assistantText = rawText.replace(/```tool_code\n[\s\S]*?```/g, '').replace(/\n{3,}/g, '\n\n').trim()
      || 'I apologize, but I could not generate a response.';

    const visualizations = data.visualizations;
    const hasVisualizations = Array.isArray(visualizations) && visualizations.length > 0;

    return NextResponse.json({
      response: assistantText,
      message: { id: `msg-${Date.now()}`, role: 'assistant', content: assistantText, created_at: new Date().toISOString() },
      metadata: {
        model: 'gemini-2.5-flash', tokens_used: null, latency_ms: latency,
        source: 'cloud_run_summary', connected_services: connectedServices, tool_calls: data.tool_calls || [],
      },
      ...(hasVisualizations ? { visualization: visualizations } : {}),
    });
  } catch {
    return null;
  }
}

/**
 * Fallback: Direct Gemini API call
 */
async function callGeminiDirectly(
  sessionId: string,
  userId: string,
  message: string,
  files: Array<{ name: string; content: string; mimeType: string }>,
  startTime: number,
  history: HistoryMessage[] = [],
  sessionMemory: string | null = null
): Promise<NextResponse> {
  if (!hasValidCredentials) {
    return NextResponse.json(
      { error: 'Gemini API not configured. Missing GEMINI_API_KEY.' },
      { status: 500 }
    );
  }

  const contents: GeminiContent[] = [];

  // Add conversation history
  for (const msg of history) {
    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    });
  }

  // Build current message
  const parts: GeminiPart[] = [];

  // Include session memory context if available
  if (sessionMemory) {
    parts.push({ text: `[Previous session context]\n${sessionMemory}\n\n[Current message]` });
  }

  // Add file contents
  const fileContext = buildFileContext(files);
  if (fileContext) {
    parts.push({ text: `Files uploaded for analysis:${fileContext}` });
  }

  parts.push({ text: message });

  contents.push({ role: 'user', parts });

  const endpoint = getGeminiEndpoint('gemini-2.5-flash');
  const requestBody = JSON.stringify({
    contents,
    systemInstruction: { parts: [{ text: BI_SYSTEM_PROMPT }] },
    tools: [{ googleSearch: {} }, { codeExecution: {} }],
    generationConfig: { maxOutputTokens: 65536, temperature: 0.7 },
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
    if ((response.status === 429 || response.status === 503) && attempt < MAX_RETRIES) {
      const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
      console.warn(`[BI Agent] Gemini ${response.status}, retrying in ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
    } else break;
  }

  const latency = Date.now() - startTime;

  if (!response?.ok || !data) {
    return NextResponse.json(
      { error: data?.error?.message || 'AI generation failed' },
      { status: 500 }
    );
  }

  const assistantText = data.candidates?.[0]?.content?.parts?.[0]?.text
    || 'I apologize, but I could not generate a response.';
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
      model: 'gemini-2.5-flash',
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
    return { 'Authorization': `Bearer ${VERTEX_OAUTH_TOKEN}`, 'Content-Type': 'application/json' };
  }
  return { 'Content-Type': 'application/json' };
}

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

      if (error) return NextResponse.json({ sessions: [] });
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

      if (error) return NextResponse.json({ files: [] });
      return NextResponse.json({ files: data || [] });
    }

    // Health check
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
      status: 'ok', agent: 'bi', version: '4.0.0',
      description: 'TrigentAI Business Intelligence Agent',
      cloud_run_agent: { url: BI_AGENT_URL, status: cloudRunStatus },
    });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Request failed' },
      { status: 500 }
    );
  }
}
