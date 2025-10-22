// Edge Function: Create a new workspace with settings
// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface WorkspaceRequest {
  name: string
  slug: string
  businessName?: string
  workspaceType: 'personal' | 'startup' | 'agency' | 'enterprise'
  industry?: string
  brandColor?: string
  logoUrl?: string
  siteUrl?: string
  location?: {
    country: string
    city?: string
    region?: string
    marketFocus?: string
  }
  goals?: {
    businessGoals: string[]
    keyMetrics: string[]
    timeframe: string
  }
  plan?: {
    selectedPlan: 'free' | 'pro' | 'business'
    billingCycle: 'monthly' | 'annual'
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Get the authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('Missing authorization header')
    }

    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    )

    // Get authenticated user
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      throw new Error('Unauthorized')
    }

    // Parse request body
    const body: WorkspaceRequest = await req.json()

    // Validate required fields
    if (!body.name || !body.slug) {
      throw new Error('Name and slug are required')
    }

    // Get user record from database
    const { data: dbUser, error: dbUserError } = await supabaseClient
      .from('users')
      .select('id')
      .eq('auth_id', user.id)
      .single()

    if (dbUserError || !dbUser) {
      throw new Error('User not found in database')
    }

    // Create workspace
    const { data: workspace, error: workspaceError } = await supabaseClient
      .from('workspaces')
      .insert({
        owner_id: dbUser.id,
        name: body.name,
        slug: body.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        business_name: body.businessName,
        workspace_type: body.workspaceType || 'personal',
        industry: body.industry,
        brand_color: body.brandColor || '#9CF35B',
        logo_url: body.logoUrl,
        site_url: body.siteUrl,
        plan: body.plan?.selectedPlan || 'free',
        billing_cycle: body.plan?.billingCycle || 'monthly',
        plan_activated_at: new Date().toISOString(),
        trial_started_at: new Date().toISOString(),
        trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select()
      .single()

    if (workspaceError) {
      throw new Error(`Failed to create workspace: ${workspaceError.message}`)
    }

    // Create workspace settings if location or goals provided
    if (body.location || body.goals) {
      const { error: settingsError } = await supabaseClient
        .from('workspace_settings')
        .insert({
          workspace_id: workspace.id,
          country: body.location?.country,
          city: body.location?.city,
          region: body.location?.region,
          market_focus: body.location?.marketFocus,
          business_goals: body.goals?.businessGoals || [],
          key_metrics: body.goals?.keyMetrics || [],
          timeframe: body.goals?.timeframe,
        })

      if (settingsError) {
        console.error('Failed to create workspace settings:', settingsError)
      }
    }

    // Create default agents for the workspace
    const defaultAgents = [
      {
        workspace_id: workspace.id,
        user_id: dbUser.id,
        agent_type: 'bi',
        name: 'BI Agent',
        description: 'Business Intelligence Agent for analytics and insights',
        model_name: 'gemini-2.5-flash',
        is_enabled: true,
      },
      {
        workspace_id: workspace.id,
        user_id: dbUser.id,
        agent_type: 'ai',
        name: 'AI Agent',
        description: 'General AI Agent for content and assistance',
        model_name: 'gemini-2.5-flash',
        is_enabled: true,
      },
      {
        workspace_id: workspace.id,
        user_id: dbUser.id,
        agent_type: 'gx',
        name: 'GX Agent',
        description: 'Growth Experience Agent for optimization',
        model_name: 'gemini-2.5-flash',
        is_enabled: true,
      },
    ]

    const { error: agentsError } = await supabaseClient
      .from('agents')
      .insert(defaultAgents)

    if (agentsError) {
      console.error('Failed to create default agents:', agentsError)
    }

    // Log audit event
    await supabaseClient.rpc('log_audit_event', {
      p_workspace_id: workspace.id,
      p_user_id: dbUser.id,
      p_action_type: 'create',
      p_resource_type: 'workspace',
      p_resource_id: workspace.id,
      p_changes: { created: body },
      p_metadata: { source: 'edge_function' },
    })

    return new Response(
      JSON.stringify({
        success: true,
        workspace,
        message: 'Workspace created successfully',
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
