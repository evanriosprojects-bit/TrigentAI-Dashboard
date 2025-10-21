import { GoogleGenAI } from '@google/genai';
import mime from 'mime';

// Initialize Google GenAI with API key
const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

if (!apiKey) {
  console.error('❌ ERROR: NEXT_PUBLIC_GEMINI_API_KEY not configured');
  console.error('Please add NEXT_PUBLIC_GEMINI_API_KEY to your .env.local file');
}

const ai = new GoogleGenAI({
  apiKey: apiKey || '',
});

// Model configurations
const TEXT_MODEL = 'gemini-2.5-flash-lite';
const IMAGE_MODEL = 'gemini-2.5-flash-image';

console.log('🔑 Initializing Google GenAI with API key:', apiKey ? apiKey.slice(0, 10) + '...' : 'NOT CONFIGURED');

export interface AIAnalysisResult {
  summary: string;
  insights: string[];
  recommendations: string[];
  data?: any[];
  charts?: any;
}

export interface SWOTResult {
  strengths: Array<{ id: string; text: string; score: number; aiGenerated: boolean }>;
  weaknesses: Array<{ id: string; text: string; severity: 'low' | 'medium' | 'high'; aiGenerated: boolean }>;
  opportunities: Array<{ id: string; text: string; potential: 'low' | 'medium' | 'high'; aiGenerated: boolean }>;
  threats: Array<{ id: string; text: string; risk: 'low' | 'medium' | 'high'; aiGenerated: boolean }>;
  recommendations: string[];
}

export interface CompetitiveAnalysisResult {
  competitors: Array<{
    id: string;
    name: string;
    strengths: string[];
    weaknesses: string[];
    marketShare?: number;
    rating?: number;
  }>;
  summary: {
    marketSize?: number;
    growth?: number;
    keyTrends: string[];
  };
}

export interface GrowthStrategyResult {
  title: string;
  description: string;
  goals: Array<{
    id: string;
    title: string;
    metric: string;
    target: number;
    deadline: Date;
  }>;
  tactics: Array<{
    id: string;
    title: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
    estimatedImpact: number;
  }>;
}

export interface ImageGenerationResult {
  images: Array<{
    id: string;
    data: string; // base64
    mimeType: string;
    fileExtension: string;
  }>;
  text?: string;
}

class GoogleAIService {
  // Generate text content using gemini-2.5-flash-lite
  async generateText(prompt: string): Promise<string> {
    try {
      const config = {
        thinkingConfig: {
          thinkingBudget: 0,
        },
      };

      const contents = [
        {
          role: 'user' as const,
          parts: [
            {
              text: prompt,
            },
          ],
        },
      ];

      const response = await ai.models.generateContentStream({
        model: TEXT_MODEL,
        config,
        contents,
      });

      let fullText = '';
      for await (const chunk of response) {
        if (chunk.text) {
          fullText += chunk.text;
        }
      }

      return fullText;
    } catch (error) {
      console.error('Text generation error:', error);
      throw error;
    }
  }

  // Generate images using gemini-2.5-flash-image
  async generateImages(prompt: string, count: number = 3): Promise<ImageGenerationResult> {
    try {
      const config = {
        responseModalities: ['IMAGE' as const, 'TEXT' as const],
      };

      const contents = [
        {
          role: 'user' as const,
          parts: [
            {
              text: `Generate ${count} unique, creative, and professional variations of: ${prompt}`,
            },
          ],
        },
      ];

      const response = await ai.models.generateContentStream({
        model: IMAGE_MODEL,
        config,
        contents,
      });

      const images: ImageGenerationResult['images'] = [];
      let text = '';
      let imageIndex = 0;

      for await (const chunk of response) {
        if (!chunk.candidates || !chunk.candidates[0]?.content?.parts) {
          continue;
        }

        const parts = chunk.candidates[0].content.parts;

        for (const part of parts) {
          if (part.inlineData) {
            const inlineData = part.inlineData;
            const fileExtension = mime.getExtension(inlineData.mimeType || 'image/png');

            images.push({
              id: `img_${imageIndex++}`,
              data: inlineData.data || '',
              mimeType: inlineData.mimeType || 'image/png',
              fileExtension: fileExtension || 'png',
            });
          } else if (chunk.text) {
            text += chunk.text;
          }
        }
      }

      return { images, text };
    } catch (error) {
      console.error('Image generation error:', error);
      throw error;
    }
  }

  // BI Agent - Business Intelligence Analysis
  async analyzeBusinessData(query: string, data?: any[]): Promise<AIAnalysisResult> {
    try {
      const prompt = `
You are a Business Intelligence analyst. Analyze the following query and provide insights.

Query: ${query}

${data ? `Data: ${JSON.stringify(data, null, 2)}` : ''}

Provide a JSON response with the following structure:
{
  "summary": "Brief overview of the analysis (2-3 sentences)",
  "insights": ["insight 1", "insight 2", "insight 3"],
  "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"]
}

Important: Return ONLY valid JSON, no markdown formatting or code blocks.
`;

      const responseText = await this.generateText(prompt);
      
      // Try to parse JSON from the response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          summary: parsed.summary || responseText,
          insights: parsed.insights || [],
          recommendations: parsed.recommendations || [],
          data,
        };
      }
      
      // Fallback to text-based parsing
      return {
        summary: responseText,
        insights: this.extractBulletPoints(responseText, 'insights'),
        recommendations: this.extractBulletPoints(responseText, 'recommendations'),
        data,
      };
    } catch (error) {
      console.error('Business analysis error:', error);
      return {
        summary: 'Analysis temporarily unavailable. Please try again.',
        insights: ['Unable to generate insights at this time'],
        recommendations: ['Please retry the analysis'],
        data,
      };
    }
  }

  // Generate SWOT Analysis
  async generateSWOT(businessContext: string): Promise<SWOTResult> {
    try {
      const prompt = `
You are a strategic business analyst. Generate a comprehensive SWOT analysis for:

Business Context: ${businessContext}

Provide a JSON response with this exact structure:
{
  "strengths": [
    {"text": "strength description", "score": 8}
  ],
  "weaknesses": [
    {"text": "weakness description", "severity": "medium"}
  ],
  "opportunities": [
    {"text": "opportunity description", "potential": "high"}
  ],
  "threats": [
    {"text": "threat description", "risk": "medium"}
  ],
  "recommendations": ["strategic recommendation 1", "recommendation 2"]
}

Provide 3-5 items for each category. Return ONLY valid JSON, no markdown.
`;

      const responseText = await this.generateText(prompt);
      
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        return {
          strengths: (parsed.strengths || []).map((s: any, i: number) => ({
            id: `s${i + 1}`,
            text: s.text,
            score: s.score || 7,
            aiGenerated: true,
          })),
          weaknesses: (parsed.weaknesses || []).map((w: any, i: number) => ({
            id: `w${i + 1}`,
            text: w.text,
            severity: w.severity || 'medium',
            aiGenerated: true,
          })),
          opportunities: (parsed.opportunities || []).map((o: any, i: number) => ({
            id: `o${i + 1}`,
            text: o.text,
            potential: o.potential || 'medium',
            aiGenerated: true,
          })),
          threats: (parsed.threats || []).map((t: any, i: number) => ({
            id: `t${i + 1}`,
            text: t.text,
            risk: t.risk || 'medium',
            aiGenerated: true,
          })),
          recommendations: parsed.recommendations || [],
        };
      }
      
      throw new Error('Failed to parse SWOT response');
    } catch (error) {
      console.error('SWOT generation error:', error);
      throw error;
    }
  }

  // Generate Competitive Analysis
  async analyzeCompetitors(industry: string, marketScope: string): Promise<CompetitiveAnalysisResult> {
    try {
      const prompt = `
You are a market research analyst. Analyze the competitive landscape for:

Industry: ${industry}
Market Scope: ${marketScope}

Provide a JSON response with this structure:
{
  "competitors": [
    {
      "name": "Competitor Name",
      "strengths": ["strength 1", "strength 2"],
      "weaknesses": ["weakness 1", "weakness 2"],
      "marketShare": 25,
      "rating": 4.5
    }
  ],
  "summary": {
    "marketSize": 5000000000,
    "growth": 15.5,
    "keyTrends": ["trend 1", "trend 2", "trend 3"]
  }
}

Identify 3-5 key competitors. Return ONLY valid JSON, no markdown.
`;

      const responseText = await this.generateText(prompt);
      
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        return {
          competitors: (parsed.competitors || []).map((c: any, i: number) => ({
            id: `c${i + 1}`,
            name: c.name,
            strengths: c.strengths || [],
            weaknesses: c.weaknesses || [],
            marketShare: c.marketShare,
            rating: c.rating,
          })),
          summary: {
            marketSize: parsed.summary?.marketSize,
            growth: parsed.summary?.growth,
            keyTrends: parsed.summary?.keyTrends || [],
          },
        };
      }
      
      throw new Error('Failed to parse competitive analysis response');
    } catch (error) {
      console.error('Competitive analysis error:', error);
      throw error;
    }
  }

  // Generate Growth Strategy (GX Agent)
  async generateGrowthStrategy(
    businessContext: string,
    currentMetrics: any,
    targetGoals: string
  ): Promise<GrowthStrategyResult> {
    try {
      const prompt = `
You are a growth strategist. Create a comprehensive growth strategy for:

Business Context: ${businessContext}
Current Metrics: ${JSON.stringify(currentMetrics)}
Target Goals: ${targetGoals}

Provide a JSON response with this structure:
{
  "title": "Growth Strategy Title",
  "description": "Strategy overview",
  "goals": [
    {
      "title": "Goal title",
      "metric": "metric name",
      "target": 1000,
      "timeframe": "3 months"
    }
  ],
  "tactics": [
    {
      "title": "Tactic title",
      "description": "Tactic description",
      "priority": "high",
      "estimatedImpact": 8
    }
  ]
}

Provide 3-5 goals and 5-7 tactics. Return ONLY valid JSON, no markdown.
`;

      const responseText = await this.generateText(prompt);
      
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        return {
          title: parsed.title,
          description: parsed.description,
          goals: (parsed.goals || []).map((g: any, i: number) => ({
            id: `g${i + 1}`,
            title: g.title,
            metric: g.metric,
            target: g.target,
            deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 3 months
          })),
          tactics: (parsed.tactics || []).map((t: any, i: number) => ({
            id: `t${i + 1}`,
            title: t.title,
            description: t.description,
            priority: t.priority || 'medium',
            estimatedImpact: t.estimatedImpact || 5,
          })),
        };
      }
      
      throw new Error('Failed to parse growth strategy response');
    } catch (error) {
      console.error('Growth strategy generation error:', error);
      throw error;
    }
  }

  // Generate social media content with images
  async generateSocialMediaContent(
    platform: string,
    topic: string,
    tone: string = 'professional',
    imageCount: number = 3
  ): Promise<{
    caption: string;
    hashtags: string[];
    images: ImageGenerationResult['images'];
  }> {
    try {
      // Generate caption first
      const captionPrompt = `
Generate a ${tone} social media post caption for ${platform} about: ${topic}

Provide a JSON response:
{
  "caption": "The post caption text (${platform === 'twitter' ? '280 characters max' : 'engaging and concise'})",
  "hashtags": ["hashtag1", "hashtag2", "hashtag3"]
}

Return ONLY valid JSON, no markdown.
`;

      const captionText = await this.generateText(captionPrompt);
      const jsonMatch = captionText.match(/\{[\s\S]*\}/);
      
      let caption = '';
      let hashtags: string[] = [];
      
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        caption = parsed.caption || captionText;
        hashtags = parsed.hashtags || [];
      } else {
        caption = captionText;
      }

      // Generate images
      const imagePrompt = `Create a visually stunning ${platform} social media post image about: ${topic}. 
Style: ${tone}, modern, eye-catching, professional design with bold typography and vibrant colors.`;
      
      const imageResult = await this.generateImages(imagePrompt, imageCount);

      return {
        caption,
        hashtags,
        images: imageResult.images,
      };
    } catch (error) {
      console.error('Social media content generation error:', error);
      return {
        caption: `Check out our latest update about ${topic}! #business #innovation`,
        hashtags: ['business', 'innovation', 'growth'],
        images: [],
      };
    }
  }

  // Generate report with analysis
  async generateReport(
    reportType: 'sales' | 'revenue' | 'performance' | 'custom',
    data: any,
    dateRange: { start: Date; end: Date }
  ): Promise<{
    title: string;
    summary: string;
    metrics: Record<string, number>;
    insights: string[];
    recommendations: string[];
  }> {
    try {
      const prompt = `
You are a business analyst. Generate a comprehensive ${reportType} report for:

Date Range: ${dateRange.start.toLocaleDateString()} - ${dateRange.end.toLocaleDateString()}
Data: ${JSON.stringify(data, null, 2)}

Provide a JSON response:
{
  "title": "Report Title",
  "summary": "Executive summary (3-4 sentences)",
  "metrics": {
    "revenue": 50000,
    "growth": 15.5,
    "customers": 1200
  },
  "insights": ["insight 1", "insight 2", "insight 3"],
  "recommendations": ["recommendation 1", "recommendation 2"]
}

Return ONLY valid JSON, no markdown.
`;

      const responseText = await this.generateText(prompt);
      
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          title: parsed.title || `${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report`,
          summary: parsed.summary || '',
          metrics: parsed.metrics || {},
          insights: parsed.insights || [],
          recommendations: parsed.recommendations || [],
        };
      }
      
      throw new Error('Failed to parse report response');
    } catch (error) {
      console.error('Report generation error:', error);
      throw error;
    }
  }

  // Helper function to extract bullet points from text
  private extractBulletPoints(text: string, section: string): string[] {
    const lines = text.split('\n');
    const points: string[] = [];
    let inSection = false;

    for (const line of lines) {
      if (line.toLowerCase().includes(section.toLowerCase())) {
        inSection = true;
        continue;
      }
      
      if (inSection && (line.startsWith('-') || line.startsWith('•') || line.startsWith('*'))) {
        points.push(line.replace(/^[-•*]\s*/, '').trim());
      }
      
      if (inSection && line.trim() === '' && points.length > 0) {
        break;
      }
    }

    return points.length > 0 ? points : [text];
  }
}

// Export singleton instance
export const googleAIService = new GoogleAIService();
export default googleAIService;

console.log('✅ Google GenAI Service initialized with models:', { TEXT_MODEL, IMAGE_MODEL });
