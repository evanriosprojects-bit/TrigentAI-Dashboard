/**
 * Vertex AI Gemini API Test Suite
 * 
 * Run with: npx tsx scripts/test-gemini-api.ts
 * 
 * This tests Gemini via Google Cloud Vertex AI:
 * 1. Text generation with Gemini 2.0 Flash
 * 2. Vision capability
 * 3. Image generation (if available)
 * 
 * Required environment variables:
 * - NEXT_PUBLIC_GEMINI_API_KEY (OAuth2 access token from Vertex AI)
 * - GOOGLE_CLOUD_PROJECT (your GCP project ID)
 * - GOOGLE_CLOUD_LOCATION (e.g., us-central1)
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
  reset: '\x1b[0m',
  bold: '\x1b[1m',
};

function log(type: 'success' | 'error' | 'warn' | 'info', message: string) {
  const icons = { success: '✅', error: '❌', warn: '⚠️', info: 'ℹ️' };
  const colorMap = { success: colors.green, error: colors.red, warn: colors.yellow, info: colors.blue };
  console.log(`${colorMap[type]}${icons[type]} ${message}${colors.reset}`);
}

// Vertex AI configuration
const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || process.env.NEXT_PUBLIC_GOOGLE_CLOUD_PROJECT;
const LOCATION = process.env.GOOGLE_CLOUD_LOCATION || process.env.NEXT_PUBLIC_GOOGLE_CLOUD_LOCATION || 'us-central1';
const ACCESS_TOKEN = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

function getVertexAIEndpoint(model: string): string {
  return `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/${model}:generateContent`;
}

async function testVertexAITextGeneration(): Promise<boolean> {
  console.log('\n' + colors.bold + '=== Testing Vertex AI Text Generation ===' + colors.reset);
  
  if (!ACCESS_TOKEN) {
    log('error', 'NEXT_PUBLIC_GEMINI_API_KEY (access token) not found');
    return false;
  }
  
  if (!PROJECT_ID) {
    log('error', 'GOOGLE_CLOUD_PROJECT not found in environment');
    log('warn', 'Add GOOGLE_CLOUD_PROJECT=your-project-id to .env.local');
    return false;
  }
  
  log('info', `Project: ${PROJECT_ID}`);
  log('info', `Location: ${LOCATION}`);
  log('info', `Token: ${ACCESS_TOKEN.substring(0, 15)}...${ACCESS_TOKEN.substring(ACCESS_TOKEN.length - 5)}`);
  
  const endpoint = getVertexAIEndpoint('gemini-2.0-flash');
  log('info', `Endpoint: ${endpoint.substring(0, 60)}...`);
  
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{ text: 'Say "Hello! Vertex AI Gemini is working correctly." and nothing else.' }]
        }],
        generationConfig: {
          maxOutputTokens: 50,
          temperature: 0.1,
        }
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      log('error', `API Error: ${response.status}`);
      console.log('Response:', JSON.stringify(data, null, 2));
      
      if (response.status === 401) {
        log('warn', 'SOLUTION: Your access token may be expired. Get a new one with:');
        console.log('  gcloud auth print-access-token');
      } else if (response.status === 403) {
        log('warn', 'SOLUTION: Enable Vertex AI API and check IAM permissions:');
        console.log('  https://console.cloud.google.com/apis/library/aiplatform.googleapis.com');
      } else if (response.status === 404) {
        log('warn', 'SOLUTION: Check project ID and location are correct');
      }
      
      return false;
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
      log('success', `Text generation works! Response: "${text.trim()}"`);
      return true;
    } else {
      log('error', 'Unexpected response format: ' + JSON.stringify(data));
      return false;
    }
  } catch (error) {
    log('error', `Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return false;
  }
}

async function testVertexAIVision(): Promise<boolean> {
  console.log('\n' + colors.bold + '=== Testing Vertex AI Vision ===' + colors.reset);
  
  if (!ACCESS_TOKEN || !PROJECT_ID) {
    log('error', 'Missing credentials');
    return false;
  }
  
  const endpoint = getVertexAIEndpoint('gemini-2.0-flash');
  
  try {
    // Test with a simple base64 image (1x1 red pixel PNG)
    const tinyRedPixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: 'What color is this single pixel image? Reply with just the color name.' },
            {
              inlineData: {
                mimeType: 'image/png',
                data: tinyRedPixel
              }
            }
          ]
        }],
        generationConfig: {
          maxOutputTokens: 20,
          temperature: 0.1,
        }
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      log('error', `Vision API Error: ${response.status}`);
      return false;
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
      log('success', `Vision capability works! Response: "${text.trim()}"`);
      return true;
    } else {
      log('warn', 'Vision test returned unexpected format');
      return false;
    }
  } catch (error) {
    log('error', `Vision test failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    return false;
  }
}

async function testVertexAIImageGeneration(): Promise<boolean> {
  console.log('\n' + colors.bold + '=== Testing Vertex AI Image Generation (Imagen) ===' + colors.reset);
  
  if (!ACCESS_TOKEN || !PROJECT_ID) {
    log('error', 'Missing credentials');
    return false;
  }
  
  // Imagen 3 endpoint for image generation
  const imagenEndpoint = `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/imagen-3.0-generate-002:predict`;
  
  log('info', 'Testing Imagen 3 image generation...');
  
  try {
    const response = await fetch(imagenEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        instances: [{
          prompt: 'A simple green circle on a white background, minimalist design'
        }],
        parameters: {
          sampleCount: 1,
          aspectRatio: '1:1',
          outputOptions: {
            mimeType: 'image/png'
          }
        }
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      if (response.status === 404) {
        log('warn', 'Imagen 3 model not found - trying Imagen 2...');
        return await testImagen2();
      }
      log('error', `Imagen Error: ${response.status} - ${JSON.stringify(data.error?.message || data)}`);
      return false;
    }

    if (data.predictions?.[0]?.bytesBase64Encoded) {
      log('success', 'Image generation works! Got image data back.');
      const imageSize = data.predictions[0].bytesBase64Encoded.length;
      log('info', `Image size: ~${Math.round(imageSize / 1024)}KB`);
      return true;
    }

    log('warn', 'Unexpected response format');
    return false;
  } catch (error) {
    log('error', `Image generation failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    return false;
  }
}

async function testImagen2(): Promise<boolean> {
  const imagen2Endpoint = `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/imagegeneration@006:predict`;
  
  try {
    const response = await fetch(imagen2Endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        instances: [{
          prompt: 'A simple green circle on a white background'
        }],
        parameters: {
          sampleCount: 1
        }
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      log('error', `Imagen 2 Error: ${response.status}`);
      log('warn', 'Image generation may not be enabled for your project');
      log('info', 'Enable at: https://console.cloud.google.com/vertex-ai/generative/vision');
      return false;
    }

    if (data.predictions?.[0]?.bytesBase64Encoded) {
      log('success', 'Imagen 2 image generation works!');
      return true;
    }

    return false;
  } catch (error) {
    log('error', `Imagen 2 failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    return false;
  }
}

async function testGeminiFlashLite(): Promise<boolean> {
  console.log('\n' + colors.bold + '=== Testing Gemini 2.0 Flash Lite ===' + colors.reset);
  
  if (!ACCESS_TOKEN || !PROJECT_ID) {
    log('error', 'Missing credentials');
    return false;
  }
  
  const endpoint = getVertexAIEndpoint('gemini-2.0-flash-lite');
  
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{ text: 'What is 2+2? Reply with just the number.' }]
        }],
        generationConfig: {
          maxOutputTokens: 10,
          temperature: 0.1,
        }
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      log('warn', `Flash Lite not available: ${response.status}`);
      return false;
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
      log('success', `Flash Lite works! Response: "${text.trim()}"`);
      return true;
    }
    return false;
  } catch (error) {
    log('error', `Flash Lite test failed: ${error instanceof Error ? error.message : 'Unknown'}`);
    return false;
  }
}

async function checkEnvironment(): Promise<void> {
  console.log('\n' + colors.bold + '=== Environment Check ===' + colors.reset);
  
  const checks = [
    { name: 'NEXT_PUBLIC_GEMINI_API_KEY', value: ACCESS_TOKEN, required: true },
    { name: 'GOOGLE_CLOUD_PROJECT', value: PROJECT_ID, required: true },
    { name: 'GOOGLE_CLOUD_LOCATION', value: LOCATION, required: false },
  ];
  
  for (const check of checks) {
    if (check.value) {
      const display = check.name.includes('KEY') 
        ? `${check.value.substring(0, 10)}...` 
        : check.value;
      log('success', `${check.name}: ${display}`);
    } else if (check.required) {
      log('error', `${check.name}: NOT SET (required)`);
    } else {
      log('warn', `${check.name}: Using default`);
    }
  }
}

async function runAllTests() {
  console.log(colors.bold + '\n╔════════════════════════════════════════════╗');
  console.log('║     VERTEX AI GEMINI API TEST SUITE        ║');
  console.log('╚════════════════════════════════════════════╝' + colors.reset);

  await checkEnvironment();
  
  if (!ACCESS_TOKEN || !PROJECT_ID) {
    console.log('\n' + colors.red + '❌ Missing required environment variables!' + colors.reset);
    console.log('\nAdd to your .env.local:');
    console.log('  GOOGLE_CLOUD_PROJECT=your-project-id');
    console.log('  GOOGLE_CLOUD_LOCATION=us-central1');
    console.log('  NEXT_PUBLIC_GEMINI_API_KEY=your-access-token');
    console.log('\nTo get an access token, run:');
    console.log('  gcloud auth print-access-token');
    process.exit(1);
  }

  const results: { test: string; passed: boolean }[] = [];

  // Test 1: Text Generation
  results.push({ test: 'Gemini 2.0 Flash Text', passed: await testVertexAITextGeneration() });

  // Test 2: Flash Lite
  results.push({ test: 'Gemini 2.0 Flash Lite', passed: await testGeminiFlashLite() });

  // Test 3: Vision
  results.push({ test: 'Gemini Vision', passed: await testVertexAIVision() });

  // Test 4: Image Generation
  results.push({ test: 'Imagen Image Gen', passed: await testVertexAIImageGeneration() });

  // Summary
  console.log('\n' + colors.bold + '═══ TEST SUMMARY ═══' + colors.reset);
  for (const result of results) {
    const icon = result.passed ? colors.green + '✅' : colors.red + '❌';
    console.log(`${icon} ${result.test}${colors.reset}`);
  }

  const passedCount = results.filter(r => r.passed).length;
  console.log(`\n${colors.bold}Result: ${passedCount}/${results.length} tests passed${colors.reset}`);

  if (passedCount < results.length) {
    console.log('\n' + colors.yellow + '📋 TROUBLESHOOTING TIPS:' + colors.reset);
    console.log('1. Refresh access token: gcloud auth print-access-token');
    console.log('2. Enable Vertex AI API: https://console.cloud.google.com/apis/library/aiplatform.googleapis.com');
    console.log('3. Check IAM permissions: roles/aiplatform.user');
    console.log('4. For Imagen: https://console.cloud.google.com/vertex-ai/generative/vision');
  }

  process.exit(passedCount === results.length ? 0 : 1);
}

runAllTests().catch(console.error);
