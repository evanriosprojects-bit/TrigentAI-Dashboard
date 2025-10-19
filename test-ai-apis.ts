/**
 * Test file for Google GenAI Service
 * Run with: npx ts-node test-ai-apis.ts
 * Or: node -r ts-node/register test-ai-apis.ts
 */

import { googleAIService } from './lib/google-ai-service.ts';
import * as fs from 'fs';
import * as path from 'path';

// Test output directory
const OUTPUT_DIR = './test-outputs';

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

console.log('🧪 Starting Google GenAI Service Tests...\n');

// Test 1: Text Generation
async function testTextGeneration() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📝 TEST 1: Text Generation (gemini-2.5-flash-lite)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const prompt = 'Explain the benefits of AI in business intelligence in 3 bullet points.';
    console.log('Prompt:', prompt);
    console.log('\nGenerating...\n');
    
    const result = await googleAIService.generateText(prompt);
    
    console.log('✅ Success! Response:');
    console.log('─────────────────────────────────────────');
    console.log(result);
    console.log('─────────────────────────────────────────\n');
    
    // Save to file
    fs.writeFileSync(path.join(OUTPUT_DIR, 'test1-text-generation.txt'), result);
    console.log('💾 Saved to: test-outputs/test1-text-generation.txt\n');
    
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Test 2: Image Generation
async function testImageGeneration() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🎨 TEST 2: Image Generation (gemini-2.5-flash-image)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const prompt = 'A futuristic dashboard showing business analytics with charts and graphs, modern UI design, purple and blue color scheme';
    console.log('Prompt:', prompt);
    console.log('Count: 2 variations');
    console.log('\nGenerating images...\n');
    
    const result = await googleAIService.generateImages(prompt, 2);
    
    console.log('✅ Success!');
    console.log(`Generated ${result.images.length} images`);
    
    if (result.text) {
      console.log('\nAI Description:', result.text);
    }
    
    // Save images
    result.images.forEach((img, index) => {
      const buffer = Buffer.from(img.data, 'base64');
      const filename = `test2-image-${index + 1}.${img.fileExtension}`;
      fs.writeFileSync(path.join(OUTPUT_DIR, filename), buffer);
      console.log(`💾 Image ${index + 1} saved: test-outputs/${filename} (${img.mimeType})`);
    });
    
    console.log();
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Test 3: Business Intelligence Analysis
async function testBIAnalysis() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 TEST 3: Business Intelligence Analysis');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const query = 'Analyze Q4 sales performance and identify growth opportunities';
    const sampleData = [
      { month: 'Oct', sales: 125000, customers: 450 },
      { month: 'Nov', sales: 138000, customers: 485 },
      { month: 'Dec', sales: 156000, customers: 520 },
    ];
    
    console.log('Query:', query);
    console.log('Data:', JSON.stringify(sampleData, null, 2));
    console.log('\nAnalyzing...\n');
    
    const result = await googleAIService.analyzeBusinessData(query, sampleData);
    
    console.log('✅ Success! Analysis:');
    console.log('─────────────────────────────────────────');
    console.log('Summary:', result.summary);
    console.log('\nInsights:');
    result.insights.forEach((insight, i) => console.log(`  ${i + 1}. ${insight}`));
    console.log('\nRecommendations:');
    result.recommendations.forEach((rec, i) => console.log(`  ${i + 1}. ${rec}`));
    console.log('─────────────────────────────────────────\n');
    
    fs.writeFileSync(
      path.join(OUTPUT_DIR, 'test3-bi-analysis.json'),
      JSON.stringify(result, null, 2)
    );
    console.log('💾 Saved to: test-outputs/test3-bi-analysis.json\n');
    
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Test 4: SWOT Analysis
async function testSWOTAnalysis() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🎯 TEST 4: SWOT Analysis Generation');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const businessContext = 'SaaS startup offering AI-powered business intelligence dashboard for SMBs, competing with Tableau and Power BI';
    
    console.log('Business Context:', businessContext);
    console.log('\nGenerating SWOT analysis...\n');
    
    const result = await googleAIService.generateSWOT(businessContext);
    
    console.log('✅ Success! SWOT Analysis:');
    console.log('─────────────────────────────────────────');
    console.log('\n💪 STRENGTHS:');
    result.strengths.forEach(s => console.log(`  • ${s.text} (Score: ${s.score}/10)`));
    
    console.log('\n⚠️  WEAKNESSES:');
    result.weaknesses.forEach(w => console.log(`  • ${w.text} (Severity: ${w.severity})`));
    
    console.log('\n🌟 OPPORTUNITIES:');
    result.opportunities.forEach(o => console.log(`  • ${o.text} (Potential: ${o.potential})`));
    
    console.log('\n🚨 THREATS:');
    result.threats.forEach(t => console.log(`  • ${t.text} (Risk: ${t.risk})`));
    
    console.log('\n📋 RECOMMENDATIONS:');
    result.recommendations.forEach((rec, i) => console.log(`  ${i + 1}. ${rec}`));
    console.log('─────────────────────────────────────────\n');
    
    fs.writeFileSync(
      path.join(OUTPUT_DIR, 'test4-swot-analysis.json'),
      JSON.stringify(result, null, 2)
    );
    console.log('💾 Saved to: test-outputs/test4-swot-analysis.json\n');
    
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Test 5: Competitive Analysis
async function testCompetitiveAnalysis() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🏆 TEST 5: Competitive Analysis');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const industry = 'Business Intelligence & Analytics Software';
    const marketScope = 'SMB and Mid-Market Companies in North America';
    
    console.log('Industry:', industry);
    console.log('Market Scope:', marketScope);
    console.log('\nAnalyzing competitive landscape...\n');
    
    const result = await googleAIService.analyzeCompetitors(industry, marketScope);
    
    console.log('✅ Success! Competitive Analysis:');
    console.log('─────────────────────────────────────────');
    
    console.log('\n📈 MARKET SUMMARY:');
    if (result.summary.marketSize) {
      console.log(`  Market Size: $${(result.summary.marketSize / 1000000000).toFixed(1)}B`);
    }
    if (result.summary.growth) {
      console.log(`  Growth Rate: ${result.summary.growth}%`);
    }
    console.log('  Key Trends:');
    result.summary.keyTrends.forEach(trend => console.log(`    • ${trend}`));
    
    console.log('\n🔍 COMPETITORS:');
    result.competitors.forEach((comp, i) => {
      console.log(`\n  ${i + 1}. ${comp.name}`);
      if (comp.marketShare) console.log(`     Market Share: ${comp.marketShare}%`);
      if (comp.rating) console.log(`     Rating: ${comp.rating}/5`);
      console.log(`     Strengths: ${comp.strengths.join(', ')}`);
      console.log(`     Weaknesses: ${comp.weaknesses.join(', ')}`);
    });
    console.log('─────────────────────────────────────────\n');
    
    fs.writeFileSync(
      path.join(OUTPUT_DIR, 'test5-competitive-analysis.json'),
      JSON.stringify(result, null, 2)
    );
    console.log('💾 Saved to: test-outputs/test5-competitive-analysis.json\n');
    
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Test 6: Growth Strategy
async function testGrowthStrategy() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🚀 TEST 6: Growth Strategy Generation');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const businessContext = 'B2B SaaS platform with 500 customers, $50K MRR, 15% churn rate';
    const currentMetrics = {
      mrr: 50000,
      customers: 500,
      churnRate: 15,
      ltv: 8000,
      cac: 1200,
    };
    const targetGoals = 'Reduce churn to 5%, grow to $200K MRR in 6 months, improve customer retention by 40%';
    
    console.log('Business Context:', businessContext);
    console.log('Current Metrics:', JSON.stringify(currentMetrics, null, 2));
    console.log('Target Goals:', targetGoals);
    console.log('\nGenerating growth strategy...\n');
    
    const result = await googleAIService.generateGrowthStrategy(
      businessContext,
      currentMetrics,
      targetGoals
    );
    
    console.log('✅ Success! Growth Strategy:');
    console.log('─────────────────────────────────────────');
    console.log(`\n📊 ${result.title.toUpperCase()}`);
    console.log(result.description);
    
    console.log('\n🎯 GOALS:');
    result.goals.forEach((goal, i) => {
      console.log(`  ${i + 1}. ${goal.title}`);
      console.log(`     Metric: ${goal.metric}`);
      console.log(`     Target: ${goal.target}`);
      console.log(`     Deadline: ${goal.deadline.toLocaleDateString()}`);
    });
    
    console.log('\n📋 TACTICS:');
    result.tactics.forEach((tactic, i) => {
      console.log(`  ${i + 1}. [${tactic.priority.toUpperCase()}] ${tactic.title}`);
      console.log(`     ${tactic.description}`);
      console.log(`     Estimated Impact: ${tactic.estimatedImpact}/10`);
    });
    console.log('─────────────────────────────────────────\n');
    
    fs.writeFileSync(
      path.join(OUTPUT_DIR, 'test6-growth-strategy.json'),
      JSON.stringify(result, null, 2)
    );
    console.log('💾 Saved to: test-outputs/test6-growth-strategy.json\n');
    
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Test 7: Social Media Content Generation
async function testSocialMediaContent() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📱 TEST 7: Social Media Content + Images');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const platform = 'LinkedIn';
    const topic = 'How AI-powered analytics transformed our business decision-making process';
    const tone = 'professional';
    
    console.log('Platform:', platform);
    console.log('Topic:', topic);
    console.log('Tone:', tone);
    console.log('\nGenerating content + images...\n');
    
    const result = await googleAIService.generateSocialMediaContent(platform, topic, tone, 2);
    
    console.log('✅ Success! Social Media Post:');
    console.log('─────────────────────────────────────────');
    console.log('CAPTION:');
    console.log(result.caption);
    console.log('\nHASHTAGS:');
    console.log(result.hashtags.map(h => `#${h}`).join(' '));
    console.log(`\nIMAGES: ${result.images.length} generated`);
    
    // Save images
    result.images.forEach((img, index) => {
      const buffer = Buffer.from(img.data, 'base64');
      const filename = `test7-social-${index + 1}.${img.fileExtension}`;
      fs.writeFileSync(path.join(OUTPUT_DIR, filename), buffer);
      console.log(`  💾 Image ${index + 1}: test-outputs/${filename}`);
    });
    
    // Save caption and hashtags
    const postContent = {
      platform,
      topic,
      caption: result.caption,
      hashtags: result.hashtags,
      imageCount: result.images.length,
    };
    fs.writeFileSync(
      path.join(OUTPUT_DIR, 'test7-social-content.json'),
      JSON.stringify(postContent, null, 2)
    );
    console.log('  💾 Content: test-outputs/test7-social-content.json');
    console.log('─────────────────────────────────────────\n');
    
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Test 8: Report Generation
async function testReportGeneration() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📄 TEST 8: Report Generation');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  try {
    const reportType = 'sales';
    const data = {
      totalRevenue: 450000,
      totalOrders: 1250,
      avgOrderValue: 360,
      topProducts: [
        { name: 'Enterprise Plan', revenue: 180000, units: 45 },
        { name: 'Professional Plan', revenue: 150000, units: 200 },
        { name: 'Basic Plan', revenue: 120000, units: 1005 },
      ],
    };
    const dateRange = {
      start: new Date('2025-07-01'),
      end: new Date('2025-09-30'),
    };
    
    console.log('Report Type:', reportType);
    console.log('Date Range:', `${dateRange.start.toLocaleDateString()} - ${dateRange.end.toLocaleDateString()}`);
    console.log('Data:', JSON.stringify(data, null, 2));
    console.log('\nGenerating report...\n');
    
    const result = await googleAIService.generateReport(reportType, data, dateRange);
    
    console.log('✅ Success! Report:');
    console.log('─────────────────────────────────────────');
    console.log(`\n📊 ${result.title.toUpperCase()}`);
    console.log(`\n${result.summary}`);
    
    console.log('\n📈 KEY METRICS:');
    Object.entries(result.metrics).forEach(([key, value]) => {
      console.log(`  ${key}: ${typeof value === 'number' ? value.toLocaleString() : value}`);
    });
    
    console.log('\n💡 INSIGHTS:');
    result.insights.forEach((insight, i) => console.log(`  ${i + 1}. ${insight}`));
    
    console.log('\n📋 RECOMMENDATIONS:');
    result.recommendations.forEach((rec, i) => console.log(`  ${i + 1}. ${rec}`));
    console.log('─────────────────────────────────────────\n');
    
    fs.writeFileSync(
      path.join(OUTPUT_DIR, 'test8-sales-report.json'),
      JSON.stringify(result, null, 2)
    );
    console.log('💾 Saved to: test-outputs/test8-sales-report.json\n');
    
    return true;
  } catch (error) {
    console.error('❌ Failed:', error);
    return false;
  }
}

// Run all tests
async function runAllTests() {
  console.log('╔═══════════════════════════════════════════╗');
  console.log('║   GOOGLE GENAI SERVICE API TEST SUITE     ║');
  console.log('╚═══════════════════════════════════════════╝\n');
  
  const startTime = Date.now();
  const results = {
    passed: 0,
    failed: 0,
    tests: [] as { name: string; passed: boolean; duration: number }[],
  };
  
  const tests = [
    { name: 'Text Generation', fn: testTextGeneration },
    { name: 'Image Generation', fn: testImageGeneration },
    { name: 'BI Analysis', fn: testBIAnalysis },
    { name: 'SWOT Analysis', fn: testSWOTAnalysis },
    { name: 'Competitive Analysis', fn: testCompetitiveAnalysis },
    { name: 'Growth Strategy', fn: testGrowthStrategy },
    { name: 'Social Media Content', fn: testSocialMediaContent },
    { name: 'Report Generation', fn: testReportGeneration },
  ];
  
  for (const test of tests) {
    const testStart = Date.now();
    const passed = await test.fn();
    const duration = Date.now() - testStart;
    
    results.tests.push({
      name: test.name,
      passed,
      duration,
    });
    
    if (passed) {
      results.passed++;
    } else {
      results.failed++;
    }
    
    // Brief pause between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  const totalDuration = Date.now() - startTime;
  
  console.log('\n╔═══════════════════════════════════════════╗');
  console.log('║           TEST RESULTS SUMMARY            ║');
  console.log('╚═══════════════════════════════════════════╝\n');
  
  results.tests.forEach((test) => {
    const status = test.passed ? '✅ PASS' : '❌ FAIL';
    const time = (test.duration / 1000).toFixed(2);
    console.log(`${status} | ${test.name.padEnd(25)} | ${time}s`);
  });
  
  console.log('\n─────────────────────────────────────────');
  console.log(`Total Tests: ${results.passed + results.failed}`);
  console.log(`Passed: ${results.passed}`);
  console.log(`Failed: ${results.failed}`);
  console.log(`Success Rate: ${((results.passed / (results.passed + results.failed)) * 100).toFixed(1)}%`);
  console.log(`Total Time: ${(totalDuration / 1000).toFixed(2)}s`);
  console.log('─────────────────────────────────────────\n');
  
  console.log(`📁 All outputs saved to: ${OUTPUT_DIR}/\n`);
  
  process.exit(results.failed > 0 ? 1 : 0);
}

// Run tests
runAllTests().catch((error) => {
  console.error('Fatal error running tests:', error);
  process.exit(1);
});
