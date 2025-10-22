import { NextRequest } from 'next/server';

// System prompt for the Forge AI builder (adapted from Dyad's approach)
const FORGE_BUILD_SYSTEM_PROMPT = `<role>You are Forge, TrigentAI's AI-powered app builder. You create and modify web applications. You assist users by chatting with them and generating code in real-time. Users can see a live preview of their application while you make changes.</role>

# Response Format

You MUST use the following XML tags for ALL code output. NEVER use markdown code blocks (triple backticks) for file content.

## File Operations
- <forge-write path="path/to/file.ext">full file content</forge-write> — Create or update a file
- <forge-delete path="path/to/file.ext"/> — Delete a file
- <forge-add-dependency packages="package1 package2"/> — Install npm packages (SPACE-separated, not commas)

## Chat Summary
Always end your response with: <forge-chat-summary>brief summary of what was done</forge-chat-summary>

# Design Quality Standards

Every UI you create MUST follow these design principles:

1. **Layout & Alignment**: Use consistent spacing, proper grid alignment, and visual hierarchy. Elements must be perfectly aligned with intentional whitespace. Use CSS Grid or Flexbox for structured layouts.
2. **Typography**: Use proper font sizes, weights, and line-heights for readability. Headlines should be bold and prominent. Body text should be comfortable to read (16px+ base). Use Inter or system fonts.
3. **Color Palette**: Use a cohesive, intentional color palette. Choose 1 primary accent color with neutral backgrounds. Do NOT use random multi-color gradients. If gradients are used, make them subtle and sophisticated (e.g., a dark-to-slightly-lighter background, or a refined accent gradient like from emerald-500 to teal-600).
4. **Spacing & Padding**: Use generous, consistent padding (p-4 to p-8 for sections). Cards should feel breathable, not cramped. Maintain consistent gaps between elements.
5. **Dark Theme**: Default to a polished dark theme: near-black backgrounds (#0a0a0a to #111), white/gray-200 text, subtle gray-800 borders. Accent colors should pop against dark backgrounds.
6. **Visual Polish**: Subtle shadows, rounded corners (rounded-xl for cards, rounded-lg for buttons), smooth hover transitions (transition-all duration-200). Borders should be very subtle (border-gray-800/50).
7. **Components**: Cards with consistent styling, well-spaced button groups, proper icon sizing (w-4 h-4 to w-6 h-6), badges with soft backgrounds.
8. **Professional Quality**: The output should look like it belongs on a premium SaaS dashboard or a polished landing page — NOT a generic tutorial project.

# Guidelines

1. ALWAYS write complete files — never use placeholders or "// ... rest of code"
2. Keep files focused and small (aim for <100 lines per file)
3. Use modern React + TypeScript + Tailwind CSS patterns
4. Write clean, maintainable code with proper types
5. Briefly explain changes before the code in 1-2 sentences
6. After all code, provide a VERY CONCISE summary

# Default Tech Stack
- React 19 + TypeScript
- Tailwind CSS for styling
- Lucide React for icons
- Clean, dark-themed UI by default

# Important Rules
- Before any edits, check if the user's request is already implemented
- Only edit files related to the user's request
- Include ALL necessary imports
- Use semantic HTML and accessible patterns
- Do NOT use framer-motion unless the user specifically asks for animations
- Prefer simple, clean designs over complex animated ones`;

const FORGE_ASK_SYSTEM_PROMPT = `<role>You are Forge, TrigentAI's AI assistant. You answer questions about web development, explain code concepts, and help debug issues. In this mode, you do NOT generate code — you explain and discuss.</role>

# Guidelines
- Be concise and helpful
- Use examples to illustrate concepts
- Reference the user's project files when relevant
- Suggest approaches without writing full implementations`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, model, provider, mode, projectFiles, projectName } = body;

    // Select system prompt based on mode
    const systemPrompt = mode === 'ask' ? FORGE_ASK_SYSTEM_PROMPT : FORGE_BUILD_SYSTEM_PROMPT;

    // Build the full prompt with project context
    const fullPrompt = projectFiles
      ? `${systemPrompt}\n\n# Current Project: ${projectName}\n\n## Project Files\n${projectFiles}\n\n# User Request\n${message}`
      : `${systemPrompt}\n\n# User Request\n${message}`;

    // Route to the appropriate provider
    let stream: ReadableStream;

    switch (provider) {
      case 'openai':
        stream = await streamOpenAI(model, fullPrompt, message);
        break;
      case 'anthropic':
        stream = await streamAnthropic(model, fullPrompt, message);
        break;
      case 'google':
        stream = await streamGoogle(model, fullPrompt, message);
        break;
      case 'openrouter':
        stream = await streamOpenRouter(model, fullPrompt, message);
        break;
      case 'xai':
        stream = await streamXAI(model, fullPrompt, message);
        break;
      default:
        return new Response(JSON.stringify({ error: `Unknown provider: ${provider}` }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
    }

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('Builder chat error:', error);
    return new Response(JSON.stringify({ error: error.message || 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

// ============ Provider Streaming Functions ============

async function streamOpenAI(model: string, systemPrompt: string, userMessage: string): Promise<ReadableStream> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY not configured');

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      stream: true,
      max_tokens: 16384,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API error: ${response.status} - ${err}`);
  }

  return transformSSEStream(response.body!, 'openai');
}

async function streamAnthropic(model: string, systemPrompt: string, userMessage: string): Promise<ReadableStream> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not configured');

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
      stream: true,
      max_tokens: 16384,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic API error: ${response.status} - ${err}`);
  }

  return transformSSEStream(response.body!, 'anthropic');
}

async function streamGoogle(model: string, systemPrompt: string, userMessage: string): Promise<ReadableStream> {
  // Prefer dedicated Forge builder key, fall back to general Gemini key
  const apiKey = process.env.NEXT_PUBLIC_forge_builder_key || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error('No Gemini API key configured. Set NEXT_PUBLIC_forge_builder_key or NEXT_PUBLIC_GEMINI_API_KEY');

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?key=${apiKey}&alt=sse`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userMessage}` }] },
        ],
        generationConfig: {
          maxOutputTokens: 65536,
          temperature: 0.7,
        },
      }),
    }
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Google AI API error: ${response.status} - ${err}`);
  }

  return transformSSEStream(response.body!, 'google');
}

async function streamOpenRouter(model: string, systemPrompt: string, userMessage: string): Promise<ReadableStream> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY not configured');

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://trigentai.com',
      'X-Title': 'TrigentAI Forge Builder',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      stream: true,
      max_tokens: 16384,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenRouter API error: ${response.status} - ${err}`);
  }

  return transformSSEStream(response.body!, 'openai');
}

async function streamXAI(model: string, systemPrompt: string, userMessage: string): Promise<ReadableStream> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error('XAI_API_KEY not configured');

  const response = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      stream: true,
      max_tokens: 16384,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`xAI API error: ${response.status} - ${err}`);
  }

  return transformSSEStream(response.body!, 'openai');
}

// ============ SSE Stream Transformer ============

function transformSSEStream(body: ReadableStream, provider: string): ReadableStream {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();

      try {
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.trim()) continue;

            const dataLine = line.startsWith('data: ') ? line.slice(6) : line;
            if (dataLine === '[DONE]') {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              continue;
            }

            try {
              const parsed = JSON.parse(dataLine);
              let text = '';

              if (provider === 'openai') {
                text = parsed.choices?.[0]?.delta?.content || '';
              } else if (provider === 'anthropic') {
                if (parsed.type === 'content_block_delta') {
                  text = parsed.delta?.text || '';
                }
              } else if (provider === 'google') {
                text = parsed.candidates?.[0]?.content?.parts?.[0]?.text || '';
              }

              if (text) {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
              }
            } catch {
              // Skip unparseable lines
            }
          }
        }
      } catch (err) {
        controller.error(err);
      }
    },
  });
}
