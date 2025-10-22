/**
 * BI Agent Test Script
 * 
 * Run with: npx tsx scripts/test-bi-agent.ts
 * 
 * Tests the BI Agent using Google Generative Language API with:
 * - Model: gemini-3-flash-preview (Gemini 3.0 Flash)
 * 
 * Required environment variables:
 * - GEMINI_API_KEY (Google AI API key)
 */

import { config } from 'dotenv';
import { resolve } from 'path';

// Load .env.local
config({ path: resolve(process.cwd(), '.env.local') });

// Colors for terminal output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  reset: '\x1b[0m',
  bold: '\x1b[1m',
};

function log(type: 'success' | 'error' | 'warn' | 'info' | 'bi', message: string) {
  const icons = { success: '✅', error: '❌', warn: '⚠️', info: 'ℹ️', bi: '📊' };
  const colorMap = { 
    success: colors.green, 
    error: colors.red, 
    warn: colors.yellow, 
    info: colors.blue,
    bi: colors.magenta 
  };
  console.log(`${colorMap[type]}${icons[type]} ${message}${colors.reset}`);
}

// Configuration
// Priority: GEMINI_API_KEY > GOOGLE_CLOUD_API_KEY (for Generative Language API)
// Note: NEXT_PUBLIC_GEMINI_API_KEY with ya29. prefix is OAuth token (for Vertex AI - requires valid OAuth)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 
                       (process.env.GOOGLE_CLOUD_API_KEY && process.env.GOOGLE_CLOUD_API_KEY !== 'REDACTED_GOOGLE_CLOUD_API_KEY' ? process.env.GOOGLE_CLOUD_API_KEY : null);
const VERTEX_OAUTH_TOKEN = process.env.NEXT_PUBLIC_GEMINI_API_KEY?.startsWith('ya29.') ? process.env.NEXT_PUBLIC_GEMINI_API_KEY : null;
const GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT;
const GOOGLE_CLOUD_LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
const BI_MODEL = 'gemini-2.0-flash'; // Gemini model

// Determine which API to use
// Priority: API Key (Generative Language API) > OAuth Token (Vertex AI)
const useVertexAI = !GEMINI_API_KEY && VERTEX_OAUTH_TOKEN && GOOGLE_CLOUD_PROJECT;
const hasValidCredentials = GEMINI_API_KEY || useVertexAI;

// API Endpoint
function getGeminiEndpoint(model: string): string {
  if (useVertexAI) {
    // Vertex AI endpoint (requires valid OAuth token)
    return `https://${GOOGLE_CLOUD_LOCATION}-aiplatform.googleapis.com/v1/projects/${GOOGLE_CLOUD_PROJECT}/locations/${GOOGLE_CLOUD_LOCATION}/publishers/google/models/${model}:generateContent`;
  }
  // Generative Language API endpoint (uses API key)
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

// BI Agent System Prompt
const BI_SYSTEM_PROMPT = `You are TrigentAI's Business Intelligence Agent, a highly specialized AI assistant 
designed to transform complex data into actionable business insights.

CORE CAPABILITIES:
1. **Data Analysis**: Process uploaded documents (CSV, Excel, JSON, PDF) and extract meaningful patterns
2. **Visualization Recommendations**: Suggest appropriate chart types based on data characteristics
3. **Predictive Analytics**: Provide forecasting insights based on historical data
4. **Executive Summaries**: Generate concise, actionable reports for decision-makers
5. **KPI Tracking**: Help users define and monitor key performance indicators

RESPONSE GUIDELINES:
- Always provide specific, data-driven insights
- Use clear metrics and percentages
- Structure responses with headers and bullet points
- Recommend specific visualizations (bar charts, line graphs, pie charts, etc.)
- Include actionable recommendations
- Highlight trends and anomalies
- Consider industry benchmarks when relevant

PERSONALITY:
- Professional and precise
- Data-focused but accessible
- Proactive in suggesting additional analyses
- Confident in recommendations while acknowledging data limitations`;

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

// Simulate conversation history
let conversationHistory: ConversationMessage[] = [];

async function callBIAgent(userMessage: string): Promise<string> {
  const endpoint = getGeminiEndpoint(BI_MODEL);
  
  // Build conversation for API
  const contents = [
    {
      role: 'user',
      parts: [{ text: BI_SYSTEM_PROMPT }]
    },
    {
      role: 'model',
      parts: [{ text: 'I understand. I am TrigentAI\'s BI Agent, ready to help with business intelligence, data analysis, and actionable insights. How can I assist you today?' }]
    },
    // Add conversation history
    ...conversationHistory.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    })),
    // Add new user message
    {
      role: 'user',
      parts: [{ text: userMessage }]
    }
  ];
  
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        contents,
        generationConfig: {
          maxOutputTokens: 4096,
          temperature: 0.7,
          topP: 0.95,
        },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('API Error:', JSON.stringify(data, null, 2));
      throw new Error(data.error?.message || 'API request failed');
    }

    const assistantResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';
    
    // Update conversation history
    conversationHistory.push({ role: 'user', content: userMessage });
    conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  } catch (error) {
    throw error;
  }
}

async function testBIAgentBasicChat(): Promise<boolean> {
  console.log('\n' + colors.bold + colors.magenta + '=== BI Agent: Basic Chat Test ===' + colors.reset);
  
  try {
    const response = await callBIAgent('Hello! I need help analyzing my quarterly sales data. What information would you need from me?');
    
    log('success', 'BI Agent responded successfully');
    console.log('\n' + colors.cyan + 'Response:' + colors.reset);
    console.log(response.substring(0, 500) + (response.length > 500 ? '...' : ''));
    
    return true;
  } catch (error) {
    log('error', `Chat failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return false;
  }
}

async function testBIAgentDataAnalysis(): Promise<boolean> {
  console.log('\n' + colors.bold + colors.magenta + '=== BI Agent: Data Analysis Test ===' + colors.reset);
  
  // Simulate CSV data
  const sampleData = `
Here is my sales data from last quarter:

| Month | Revenue | Units Sold | Region |
|-------|---------|------------|--------|
| Jan   | $45,000 | 150        | North  |
| Feb   | $52,000 | 175        | North  |
| Mar   | $48,000 | 160        | North  |
| Jan   | $38,000 | 120        | South  |
| Feb   | $42,000 | 140        | South  |
| Mar   | $55,000 | 185        | South  |

Please analyze this data and provide insights on trends and recommendations.
`;

  try {
    const response = await callBIAgent(sampleData);
    
    log('success', 'Data analysis completed');
    console.log('\n' + colors.cyan + 'Analysis:' + colors.reset);
    console.log(response);
    
    // Check for expected elements
    const hasInsights = response.toLowerCase().includes('trend') || 
                        response.toLowerCase().includes('growth') ||
                        response.toLowerCase().includes('increase');
    const hasRecommendations = response.toLowerCase().includes('recommend') ||
                               response.toLowerCase().includes('suggest');
    
    if (hasInsights) log('success', 'Response includes trend/growth insights');
    if (hasRecommendations) log('success', 'Response includes recommendations');
    
    return true;
  } catch (error) {
    log('error', `Data analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return false;
  }
}

async function testBIAgentVisualization(): Promise<boolean> {
  console.log('\n' + colors.bold + colors.magenta + '=== BI Agent: Visualization Recommendation Test ===' + colors.reset);
  
  try {
    const response = await callBIAgent('Based on the sales data I just shared, what visualizations would you recommend to present this to our executive team?');
    
    log('success', 'Visualization recommendations generated');
    console.log('\n' + colors.cyan + 'Recommendations:' + colors.reset);
    console.log(response);
    
    // Check for chart types mentioned
    const chartTypes = ['bar', 'line', 'pie', 'chart', 'graph', 'visualization'];
    const hasChartRecommendation = chartTypes.some(type => response.toLowerCase().includes(type));
    
    if (hasChartRecommendation) {
      log('success', 'Response includes specific chart type recommendations');
    }
    
    return true;
  } catch (error) {
    log('error', `Visualization test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return false;
  }
}

async function testBIAgentKPIs(): Promise<boolean> {
  console.log('\n' + colors.bold + colors.magenta + '=== BI Agent: KPI Definition Test ===' + colors.reset);
  
  // Clear conversation for fresh test
  conversationHistory = [];
  
  try {
    const response = await callBIAgent('I run an e-commerce business selling electronics. What are the top 5 KPIs I should be tracking to measure business health?');
    
    log('success', 'KPI recommendations generated');
    console.log('\n' + colors.cyan + 'KPIs:' + colors.reset);
    console.log(response);
    
    return true;
  } catch (error) {
    log('error', `KPI test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return false;
  }
}

async function runAllTests() {
  const apiMode = useVertexAI ? 'Vertex AI (OAuth)' : 'Generative Language API';
  
  console.log(colors.bold + colors.magenta);
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║          TrigentAI BI Agent Test Suite                       ║');
  console.log('║          Model: ' + BI_MODEL.padEnd(45) + '║');
  console.log('║          API:   ' + apiMode.padEnd(45) + '║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log(colors.reset);
  
  // Check for API key
  if (!hasValidCredentials) {
    log('error', 'No valid API credentials found');
    console.log('');
    log('warn', 'Please add one of the following to .env.local:');
    console.log('');
    console.log(colors.yellow + '  Option 1 (Recommended): Gemini API Key' + colors.reset);
    console.log('    GEMINI_API_KEY=your-api-key');
    console.log('    Get it from: https://aistudio.google.com/apikey');
    console.log('');
    console.log(colors.yellow + '  Option 2: Google Cloud API Key' + colors.reset);
    console.log('    GOOGLE_CLOUD_API_KEY=your-api-key');
    console.log('    Enable Generative Language API in GCP Console');
    console.log('');
    process.exit(1);
  }
  
  if (useVertexAI) {
    log('success', 'Vertex AI OAuth token found');
    log('info', `Token: ${VERTEX_OAUTH_TOKEN!.substring(0, 15)}...`);
    log('warn', 'Note: OAuth tokens expire. If tests fail with 401, refresh the token.');
  } else {
    log('success', 'Gemini API Key found');
    log('info', `API Key: ${GEMINI_API_KEY!.substring(0, 10)}...${GEMINI_API_KEY!.substring(GEMINI_API_KEY!.length - 4)}`);
  }
  log('info', `Model: ${BI_MODEL}`);
  
  const results: { name: string; passed: boolean }[] = [];
  
  // Run tests
  results.push({ name: 'Basic Chat', passed: await testBIAgentBasicChat() });
  results.push({ name: 'Data Analysis', passed: await testBIAgentDataAnalysis() });
  results.push({ name: 'Visualization Recommendations', passed: await testBIAgentVisualization() });
  results.push({ name: 'KPI Definition', passed: await testBIAgentKPIs() });
  
  // Summary
  console.log('\n' + colors.bold + '═══════════════════════════════════════════════════════════════');
  console.log('                          TEST SUMMARY');
  console.log('═══════════════════════════════════════════════════════════════' + colors.reset);
  
  let passed = 0;
  let failed = 0;
  
  results.forEach(result => {
    if (result.passed) {
      passed++;
      log('success', `${result.name}: PASSED`);
    } else {
      failed++;
      log('error', `${result.name}: FAILED`);
    }
  });
  
  console.log('\n' + colors.bold + `Total: ${passed} passed, ${failed} failed` + colors.reset);
  
  if (failed === 0) {
    console.log(colors.green + colors.bold + '\n🎉 All BI Agent tests passed! Ready for deployment.' + colors.reset);
  } else {
    console.log(colors.red + colors.bold + '\n⚠️ Some tests failed. Please review and fix issues before deployment.' + colors.reset);
  }
}

// Run tests
runAllTests().catch(console.error);
