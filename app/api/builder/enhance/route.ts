import { NextRequest } from 'next/server';

const ENHANCE_SYSTEM_PROMPT = `You are a prompt enhancer for an AI app builder called Forge. Your job is to take a user's brief description and enhance it into a detailed, specific prompt that will produce better results.

Rules:
- Keep the original intent and meaning
- Add specific technical details (UI components, layout, colors, interactions)
- Mention modern design patterns (dark theme, gradients, animations, responsive)
- Keep it concise — 2-4 sentences max
- Do NOT add code or markdown formatting
- Do NOT add greetings or meta-commentary
- Output ONLY the enhanced prompt text, nothing else`;

export async function POST(request: NextRequest) {
  try {
    const { prompt } = await request.json();
    if (!prompt?.trim()) {
      return new Response(JSON.stringify({ error: 'No prompt provided' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const apiKey = process.env.NEXT_PUBLIC_forge_builder_key || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ enhanced: prompt }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            { role: 'user', parts: [{ text: `${ENHANCE_SYSTEM_PROMPT}\n\nOriginal prompt: "${prompt}"\n\nEnhanced prompt:` }] },
          ],
          generationConfig: {
            maxOutputTokens: 256,
            temperature: 0.7,
          },
        }),
      }
    );

    if (!response.ok) {
      console.error('Enhance API error:', response.status);
      return new Response(JSON.stringify({ enhanced: prompt }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    const enhanced = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || prompt;

    return new Response(JSON.stringify({ enhanced }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Enhance error:', error);
    return new Response(JSON.stringify({ enhanced: (await request.clone().json()).prompt }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
