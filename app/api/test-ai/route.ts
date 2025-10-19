import { NextRequest, NextResponse } from 'next/server';
import { googleAIService } from '@/lib/google-ai-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const { testType, params } = await request.json();
    
    console.log(`🧪 Running test: ${testType}`);
    
    let result;
    
    switch (testType) {
      case 'text':
        result = await googleAIService.generateText(
          params.prompt || 'Explain AI in 3 sentences.'
        );
        break;
        
      case 'image':
        result = await googleAIService.generateImages(
          params.prompt || 'A futuristic dashboard with charts',
          params.count || 2
        );
        break;
        
      case 'bi':
        result = await googleAIService.analyzeBusinessData(
          params.query || 'Analyze sales performance',
          params.data || []
        );
        break;
        
      case 'swot':
        result = await googleAIService.generateSWOT(
          params.businessContext || 'SaaS startup in AI analytics space'
        );
        break;
        
      case 'competitive':
        result = await googleAIService.analyzeCompetitors(
          params.industry || 'Business Intelligence Software',
          params.marketScope || 'SMB Market'
        );
        break;
        
      case 'growth':
        result = await googleAIService.generateGrowthStrategy(
          params.businessContext || 'B2B SaaS with 500 customers',
          params.currentMetrics || { mrr: 50000, customers: 500 },
          params.targetGoals || 'Grow to $200K MRR'
        );
        break;
        
      case 'social':
        result = await googleAIService.generateSocialMediaContent(
          params.platform || 'LinkedIn',
          params.topic || 'AI in business',
          params.tone || 'professional',
          params.imageCount || 2
        );
        break;
        
      case 'report':
        const dateRange = params.dateRange || {
          start: '2025-01-01',
          end: '2025-03-31'
        };
        result = await googleAIService.generateReport(
          params.reportType || 'sales',
          params.data || { revenue: 100000 },
          {
            start: new Date(dateRange.start),
            end: new Date(dateRange.end)
          }
        );
        break;
        
      default:
        return NextResponse.json(
          { error: 'Invalid test type' },
          { status: 400 }
        );
    }
    
    return NextResponse.json({
      success: true,
      testType,
      result,
      timestamp: new Date().toISOString(),
    });
    
  } catch (error: any) {
    console.error('Test API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        stack: error.stack,
      },
      { status: 500 }
    );
  }
}
