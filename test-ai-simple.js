#!/usr/bin/env node

/**
 * Test script for Google GenAI Service APIs
 * Run: node test-ai-simple.js
 */

const API_URL = 'http://localhost:3001/api/test-ai';

const tests = [
  {
    name: '📝 Text Generation',
    testType: 'text',
    params: {
      prompt: 'Explain the benefits of AI in business intelligence in 3 bullet points.',
    },
  },
  {
    name: '🎨 Image Generation',
    testType: 'image',
    params: {
      prompt: 'A futuristic dashboard showing business analytics with charts and graphs, modern UI design, purple and blue color scheme',
      count: 2,
    },
  },
  {
    name: '📊 Business Intelligence Analysis',
    testType: 'bi',
    params: {
      query: 'Analyze Q4 sales performance and identify growth opportunities',
      data: [
        { month: 'Oct', sales: 125000, customers: 450 },
        { month: 'Nov', sales: 138000, customers: 485 },
        { month: 'Dec', sales: 156000, customers: 520 },
      ],
    },
  },
  {
    name: '🎯 SWOT Analysis',
    testType: 'swot',
    params: {
      businessContext: 'SaaS startup offering AI-powered business intelligence dashboard for SMBs, competing with Tableau and Power BI',
    },
  },
  {
    name: '🏆 Competitive Analysis',
    testType: 'competitive',
    params: {
      industry: 'Business Intelligence & Analytics Software',
      marketScope: 'SMB and Mid-Market Companies in North America',
    },
  },
  {
    name: '🚀 Growth Strategy',
    testType: 'growth',
    params: {
      businessContext: 'B2B SaaS platform with 500 customers, $50K MRR, 15% churn rate',
      currentMetrics: {
        mrr: 50000,
        customers: 500,
        churnRate: 15,
        ltv: 8000,
        cac: 1200,
      },
      targetGoals: 'Reduce churn to 5%, grow to $200K MRR in 6 months',
    },
  },
  {
    name: '📱 Social Media Content',
    testType: 'social',
    params: {
      platform: 'LinkedIn',
      topic: 'How AI-powered analytics transformed our business decision-making process',
      tone: 'professional',
      imageCount: 2,
    },
  },
  {
    name: '📄 Report Generation',
    testType: 'report',
    params: {
      reportType: 'sales',
      data: {
        totalRevenue: 450000,
        totalOrders: 1250,
        avgOrderValue: 360,
      },
      dateRange: {
        start: new Date('2025-07-01'),
        end: new Date('2025-09-30'),
      },
    },
  },
];

async function runTest(test) {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`${test.name}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  const startTime = Date.now();
  
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        testType: test.testType,
        params: test.params,
      }),
    });
    
    const duration = Date.now() - startTime;
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.error || 'Test failed');
    }
    
    console.log('✅ SUCCESS');
    console.log(`⏱️  Duration: ${(duration / 1000).toFixed(2)}s\n`);
    
    // Display results based on test type
    switch (test.testType) {
      case 'text':
        console.log('Response:', data.result.substring(0, 200) + '...');
        break;
        
      case 'image':
        console.log(`Generated ${data.result.images.length} images`);
        data.result.images.forEach((img, i) => {
          console.log(`  Image ${i + 1}: ${img.mimeType} (${Math.round(img.data.length * 0.75 / 1024)}KB)`);
        });
        break;
        
      case 'bi':
        console.log('Summary:', data.result.summary);
        console.log('\nInsights:');
        data.result.insights.forEach((insight, i) => console.log(`  ${i + 1}. ${insight}`));
        break;
        
      case 'swot':
        console.log(`Strengths: ${data.result.strengths.length}`);
        console.log(`Weaknesses: ${data.result.weaknesses.length}`);
        console.log(`Opportunities: ${data.result.opportunities.length}`);
        console.log(`Threats: ${data.result.threats.length}`);
        console.log(`Recommendations: ${data.result.recommendations.length}`);
        break;
        
      case 'competitive':
        console.log(`Competitors: ${data.result.competitors.length}`);
        console.log(`Market Trends: ${data.result.summary.keyTrends.length}`);
        break;
        
      case 'growth':
        console.log('Title:', data.result.title);
        console.log(`Goals: ${data.result.goals.length}`);
        console.log(`Tactics: ${data.result.tactics.length}`);
        break;
        
      case 'social':
        console.log('Caption:', data.result.caption.substring(0, 100) + '...');
        console.log(`Hashtags: ${data.result.hashtags.join(', ')}`);
        console.log(`Images: ${data.result.images.length}`);
        break;
        
      case 'report':
        console.log('Title:', data.result.title);
        console.log('Summary:', data.result.summary.substring(0, 150) + '...');
        console.log(`Insights: ${data.result.insights.length}`);
        console.log(`Recommendations: ${data.result.recommendations.length}`);
        break;
    }
    
    return { passed: true, duration };
    
  } catch (error) {
    const duration = Date.now() - startTime;
    console.log('❌ FAILED');
    console.log(`⏱️  Duration: ${(duration / 1000).toFixed(2)}s`);
    console.log('Error:', error.message);
    return { passed: false, duration, error: error.message };
  }
}

async function runAllTests() {
  console.log('╔═══════════════════════════════════════════╗');
  console.log('║   GOOGLE GENAI SERVICE API TEST SUITE     ║');
  console.log('╚═══════════════════════════════════════════╝');
  console.log('\n⚠️  Make sure Next.js dev server is running on port 3000!\n');
  
  // Wait for server
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  const results = {
    passed: 0,
    failed: 0,
    totalDuration: 0,
    tests: [],
  };
  
  for (const test of tests) {
    const result = await runTest(test);
    results.tests.push({ name: test.name, ...result });
    
    if (result.passed) {
      results.passed++;
    } else {
      results.failed++;
    }
    
    results.totalDuration += result.duration;
    
    // Brief pause between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  // Summary
  console.log('\n\n╔═══════════════════════════════════════════╗');
  console.log('║           TEST RESULTS SUMMARY            ║');
  console.log('╚═══════════════════════════════════════════╝\n');
  
  results.tests.forEach((test) => {
    const status = test.passed ? '✅ PASS' : '❌ FAIL';
    const time = (test.duration / 1000).toFixed(2);
    console.log(`${status} | ${test.name.padEnd(30)} | ${time}s`);
  });
  
  const total = results.passed + results.failed;
  const successRate = ((results.passed / total) * 100).toFixed(1);
  
  console.log('\n─────────────────────────────────────────');
  console.log(`Total Tests: ${total}`);
  console.log(`✅ Passed: ${results.passed}`);
  console.log(`❌ Failed: ${results.failed}`);
  console.log(`📊 Success Rate: ${successRate}%`);
  console.log(`⏱️  Total Time: ${(results.totalDuration / 1000).toFixed(2)}s`);
  console.log('─────────────────────────────────────────\n');
  
  process.exit(results.failed > 0 ? 1 : 0);
}

// Check if server is running
fetch('http://localhost:3000/')
  .then(() => {
    console.log('✅ Server is running, starting tests...\n');
    return runAllTests();
  })
  .catch(() => {
    console.error('❌ Error: Next.js dev server is not running!');
    console.error('Please run: npm run dev');
    console.error('Then run this test script again.\n');
    process.exit(1);
  });
