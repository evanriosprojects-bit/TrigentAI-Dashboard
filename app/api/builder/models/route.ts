import { NextResponse } from 'next/server';

// ============ Full Model List (matching Dyad's model catalog) ============

interface ModelDef {
  provider: string;
  name: string;
  displayName: string;
  apiName: string;
  contextWindow: number;
  maxOutputTokens: number;
  dollarSigns: number; // 0=free, 1=$, 2=$$, 3=$$$, 4=$$$$, 5=$$$$$
  tag?: string;
}

interface ProviderDef {
  id: string;
  displayName: string;
  envKey: string;
  hasFreeTier: boolean;
  secondary?: boolean;
  models: ModelDef[];
}

const PROVIDERS: ProviderDef[] = [
  {
    id: 'openai',
    displayName: 'OpenAI',
    envKey: 'OPENAI_API_KEY',
    hasFreeTier: false,
    models: [
      { provider: 'openai', name: 'gpt-4.1', displayName: 'GPT 4.1', apiName: 'gpt-4.1', contextWindow: 1047576, maxOutputTokens: 32768, dollarSigns: 3 },
      { provider: 'openai', name: 'gpt-4.1-mini', displayName: 'GPT 4.1 Mini', apiName: 'gpt-4.1-mini', contextWindow: 1047576, maxOutputTokens: 32768, dollarSigns: 2 },
      { provider: 'openai', name: 'gpt-4.1-nano', displayName: 'GPT 4.1 Nano', apiName: 'gpt-4.1-nano', contextWindow: 1047576, maxOutputTokens: 32768, dollarSigns: 1 },
      { provider: 'openai', name: 'o4-mini', displayName: 'o4 Mini', apiName: 'o4-mini', contextWindow: 200000, maxOutputTokens: 100000, dollarSigns: 2, tag: 'Reasoning' },
      { provider: 'openai', name: 'o3', displayName: 'o3', apiName: 'o3', contextWindow: 200000, maxOutputTokens: 100000, dollarSigns: 4, tag: 'Reasoning' },
      { provider: 'openai', name: 'o3-mini', displayName: 'o3 Mini', apiName: 'o3-mini', contextWindow: 200000, maxOutputTokens: 100000, dollarSigns: 2, tag: 'Reasoning' },
    ],
  },
  {
    id: 'anthropic',
    displayName: 'Anthropic',
    envKey: 'ANTHROPIC_API_KEY',
    hasFreeTier: false,
    models: [
      { provider: 'anthropic', name: 'claude-sonnet-4', displayName: 'Claude Sonnet 4', apiName: 'claude-sonnet-4-20250514', contextWindow: 1000000, maxOutputTokens: 32000, dollarSigns: 3 },
      { provider: 'anthropic', name: 'claude-opus-4', displayName: 'Claude Opus 4', apiName: 'claude-opus-4-20250514', contextWindow: 200000, maxOutputTokens: 32000, dollarSigns: 5, tag: 'Most Capable' },
      { provider: 'anthropic', name: 'claude-3.5-sonnet', displayName: 'Claude 3.5 Sonnet', apiName: 'claude-3-5-sonnet-20241022', contextWindow: 200000, maxOutputTokens: 8192, dollarSigns: 3 },
      { provider: 'anthropic', name: 'claude-3.5-haiku', displayName: 'Claude 3.5 Haiku', apiName: 'claude-3-5-haiku-20241022', contextWindow: 200000, maxOutputTokens: 8192, dollarSigns: 1, tag: 'Fast' },
    ],
  },
  {
    id: 'google',
    displayName: 'Google',
    envKey: 'NEXT_PUBLIC_GEMINI_API_KEY',
    hasFreeTier: true,
    models: [
      { provider: 'google', name: 'gemini-3-pro', displayName: 'Gemini 3 Pro', apiName: 'gemini-3-pro-preview', contextWindow: 2097152, maxOutputTokens: 65535, dollarSigns: 4, tag: 'Most Capable' },
      { provider: 'google', name: 'gemini-3-flash', displayName: 'Gemini 3 Flash', apiName: 'gemini-3-flash-preview', contextWindow: 1048576, maxOutputTokens: 65535, dollarSigns: 2, tag: 'Fast' },
      { provider: 'google', name: 'gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', apiName: 'gemini-2.5-pro', contextWindow: 1048576, maxOutputTokens: 65535, dollarSigns: 3 },
      { provider: 'google', name: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', apiName: 'gemini-2.5-flash-preview-05-20', contextWindow: 1048576, maxOutputTokens: 65535, dollarSigns: 2 },
      { provider: 'google', name: 'gemini-2.0-flash', displayName: 'Gemini 2.0 Flash', apiName: 'gemini-2.0-flash', contextWindow: 1048576, maxOutputTokens: 8192, dollarSigns: 1 },
    ],
  },
  {
    id: 'openrouter',
    displayName: 'OpenRouter',
    envKey: 'OPENROUTER_API_KEY',
    hasFreeTier: true,
    models: [
      { provider: 'openrouter', name: 'qwen3-coder-free', displayName: 'Qwen3 Coder', apiName: 'qwen/qwen3-coder:free', contextWindow: 262144, maxOutputTokens: 32768, dollarSigns: 0, tag: 'Free' },
      { provider: 'openrouter', name: 'devstral-free', displayName: 'Devstral 2', apiName: 'mistralai/devstral-2512:free', contextWindow: 200000, maxOutputTokens: 32768, dollarSigns: 0, tag: 'Free' },
      { provider: 'openrouter', name: 'deepseek-v3', displayName: 'DeepSeek v3.1', apiName: 'deepseek/deepseek-chat-v3.1', contextWindow: 128000, maxOutputTokens: 16384, dollarSigns: 2 },
      { provider: 'openrouter', name: 'qwen3-coder', displayName: 'Qwen3 Coder (Pro)', apiName: 'qwen/qwen3-coder', contextWindow: 262144, maxOutputTokens: 32768, dollarSigns: 2 },
      { provider: 'openrouter', name: 'kimi-k2', displayName: 'Kimi K2', apiName: 'moonshotai/kimi-k2-0905', contextWindow: 256000, maxOutputTokens: 16384, dollarSigns: 2 },
    ],
  },
  {
    id: 'xai',
    displayName: 'xAI',
    envKey: 'XAI_API_KEY',
    hasFreeTier: false,
    secondary: true,
    models: [
      { provider: 'xai', name: 'grok-3', displayName: 'Grok 3', apiName: 'grok-3', contextWindow: 131072, maxOutputTokens: 16384, dollarSigns: 4 },
      { provider: 'xai', name: 'grok-3-mini', displayName: 'Grok 3 Mini', apiName: 'grok-3-mini', contextWindow: 131072, maxOutputTokens: 16384, dollarSigns: 2, tag: 'Fast' },
    ],
  },
];

export async function GET() {
  const result = PROVIDERS.map((providerDef) => {
    // For Google, check both forge builder key and general Gemini key
    let apiKey: string;
    if (providerDef.id === 'google') {
      apiKey = process.env.NEXT_PUBLIC_forge_builder_key || process.env[providerDef.envKey] || '';
    } else {
      apiKey = process.env[providerDef.envKey] || '';
    }
    const hasKey = apiKey.length > 0 && !apiKey.startsWith('your_');

    return {
      id: providerDef.id,
      displayName: providerDef.displayName,
      hasFreeTier: providerDef.hasFreeTier,
      secondary: providerDef.secondary || false,
      enabled: hasKey,
      models: providerDef.models.map((m) => ({
        ...m,
        enabled: hasKey,
      })),
    };
  });

  return NextResponse.json({ providers: result });
}
