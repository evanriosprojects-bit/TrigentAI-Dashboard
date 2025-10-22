// Edge Function: Generate AI content using Google Gemini
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ContentRequest {
  workspaceId: string
  contentType: 'social_post' | 'email' | 'blog' | 'ad_copy' | 'swot' | 'report'
  prompt: string
  context?: {
    industry?: string
    tone?: string
    platform?: string
    length?: 'short' | 'medium' | 'long'
  }
  saveResult?: boolean
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('Missing authorization header')
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      throw new Error('Unauthorized')
    }

    const body: ContentRequest = await req.json()

    // Get user record
    const { data: dbUser } = await supabaseClient
      .from('users')
      .select('id')
      .eq('auth_id', user.id)
      .single()

    if (!dbUser) {
      throw new Error('User not found')
    }

    // Get workspace for context
    const { data: workspace } = await supabaseClient
      .from('workspaces')
      .select('name, business_name, industry, brand_color')
      .eq('id', body.workspaceId)
      .single()

    // Build the prompt with context
    const systemPrompt = buildSystemPrompt(body.contentType, body.context, workspace)
    const fullPrompt = `${systemPrompt}\n\nUser Request: ${body.prompt}`

    // Call Google Gemini API
    const GOOGLE_API_KEY = Deno.env.get('GOOGLE_AI_API_KEY')
    if (!GOOGLE_API_KEY) {
      throw new Error('Google AI API key not configured')
    }

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GOOGLE_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: fullPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: body.context?.length === 'long' ? 4096 : body.context?.length === 'medium' ? 2048 : 1024,
          },
        }),
      }
    )

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text()
      throw new Error(`Gemini API error: ${errorText}`)
    }

    const geminiData = await geminiResponse.json()
    const generatedContent = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || ''

    // Save result if requested
    let savedRecord = null
    if (body.saveResult && generatedContent) {
      if (body.contentType === 'social_post') {
        const { data: post } = await supabaseClient
          .from('social_posts')
          .insert({
            workspace_id: body.workspaceId,
            user_id: dbUser.id,
            content: generatedContent,
            platforms: body.context?.platform ? [body.context.platform] : [],
            ai_generated: true,
            ai_prompt: body.prompt,
            status: 'draft',
          })
          .select()
          .single()
        savedRecord = post
      } else if (body.contentType === 'swot') {
        // Parse SWOT from generated content
        const swotData = parseSWOTContent(generatedContent)
        const { data: swot } = await supabaseClient
          .from('swot_analysis')
          .insert({
            workspace_id: body.workspaceId,
            user_id: dbUser.id,
            title: `SWOT Analysis - ${new Date().toLocaleDateString()}`,
            strengths: swotData.strengths,
            weaknesses: swotData.weaknesses,
            opportunities: swotData.opportunities,
            threats: swotData.threats,
            ai_generated: true,
          })
          .select()
          .single()
        savedRecord = swot
      } else if (body.contentType === 'report') {
        const { data: report } = await supabaseClient
          .from('reports')
          .insert({
            workspace_id: body.workspaceId,
            user_id: dbUser.id,
            title: `AI Report - ${new Date().toLocaleDateString()}`,
            report_type: 'ai_generated',
            content: { text: generatedContent, prompt: body.prompt },
          })
          .select()
          .single()
        savedRecord = report
      }
    }

    // Log usage for agents
    await supabaseClient
      .from('agents')
      .update({
        last_used_at: new Date().toISOString(),
        usage_count: supabaseClient.rpc('increment_usage_count'),
      })
      .eq('workspace_id', body.workspaceId)
      .eq('agent_type', 'ai')

    return new Response(
      JSON.stringify({
        success: true,
        content: generatedContent,
        contentType: body.contentType,
        savedRecord,
        tokensUsed: geminiData.usageMetadata?.totalTokenCount || 0,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('Error:', error.message)
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})

function buildSystemPrompt(
  contentType: string,
  context?: ContentRequest['context'],
  workspace?: { name: string; business_name: string; industry: string } | null
): string {
  const brand = workspace?.business_name || workspace?.name || 'the business'
  const industry = context?.industry || workspace?.industry || 'general'
  const tone = context?.tone || 'professional'

  const prompts: Record<string, string> = {
    social_post: `You are a social media marketing expert. Create engaging ${context?.platform || 'social media'} content for ${brand} in the ${industry} industry. Use a ${tone} tone. Include relevant hashtags and call-to-actions.`,
    email: `You are an email marketing specialist. Write compelling email copy for ${brand} in the ${industry} industry. Use a ${tone} tone. Include a subject line and clear call-to-action.`,
    blog: `You are a content marketing expert. Write SEO-optimized blog content for ${brand} in the ${industry} industry. Use a ${tone} tone. Include headings and subheadings.`,
    ad_copy: `You are an advertising copywriter. Create persuasive ad copy for ${brand} in the ${industry} industry. Use a ${tone} tone. Focus on benefits and emotional triggers.`,
    swot: `You are a business analyst. Conduct a SWOT analysis for ${brand} in the ${industry} industry. Format your response with clear sections: STRENGTHS:, WEAKNESSES:, OPPORTUNITIES:, THREATS:`,
    report: `You are a business intelligence analyst. Create a detailed report for ${brand} in the ${industry} industry. Use data-driven insights and actionable recommendations.`,
  }

  return prompts[contentType] || prompts.social_post
}

function parseSWOTContent(content: string): {
  strengths: string[]
  weaknesses: string[]
  opportunities: string[]
  threats: string[]
} {
  const result = {
    strengths: [] as string[],
    weaknesses: [] as string[],
    opportunities: [] as string[],
    threats: [] as string[],
  }

  const sections = content.split(/(?=STRENGTHS:|WEAKNESSES:|OPPORTUNITIES:|THREATS:)/i)
  
  for (const section of sections) {
    const lines = section.split('\n').filter(line => line.trim() && !line.match(/^(STRENGTHS|WEAKNESSES|OPPORTUNITIES|THREATS):/i))
    const cleanLines = lines.map(line => line.replace(/^[-*•]\s*/, '').trim()).filter(Boolean)
    
    if (section.match(/^STRENGTHS:/i)) {
      result.strengths = cleanLines
    } else if (section.match(/^WEAKNESSES:/i)) {
      result.weaknesses = cleanLines
    } else if (section.match(/^OPPORTUNITIES:/i)) {
      result.opportunities = cleanLines
    } else if (section.match(/^THREATS:/i)) {
      result.threats = cleanLines
    }
  }

  return result
}
