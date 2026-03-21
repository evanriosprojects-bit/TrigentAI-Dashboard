// Edge Function: Complete onboarding and setup workspace
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface OnboardingData {
  workspaceId: string
  profile: {
    firstName: string
    lastName: string
    role: string
  }
  workspace: {
    name: string
    businessName: string
    industry: string
    brandColor: string
    siteUrl?: string
  }
  location: {
    country: string
    city?: string
    region?: string
    marketFocus: string
  }
  goals: {
    businessGoals: string[]
    keyMetrics: string[]
    timeframe: string
  }
  plan: {
    selectedPlan: 'free' | 'pro' | 'business'
    billingCycle: 'monthly' | 'annual'
  }
  integrations: {
    connectedServices: string[]
  }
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

    const body: OnboardingData = await req.json()

    // Get user record
    const { data: dbUser, error: dbUserError } = await supabaseClient
      .from('users')
      .select('id')
      .eq('auth_id', user.id)
      .single()

    if (dbUserError || !dbUser) {
      throw new Error('User not found')
    }

    // Update user profile
    await supabaseClient
      .from('users')
      .update({
        full_name: `${body.profile.firstName} ${body.profile.lastName}`,
        preferred_name: body.profile.firstName,
      })
      .eq('id', dbUser.id)

    // Update user profile table
    await supabaseClient
      .from('user_profiles')
      .upsert({
        user_id: dbUser.id,
        job_title: body.profile.role,
      }, { onConflict: 'user_id' })

    // Update workspace
    await supabaseClient
      .from('workspaces')
      .update({
        name: body.workspace.name,
        business_name: body.workspace.businessName,
        industry: body.workspace.industry,
        brand_color: body.workspace.brandColor,
        site_url: body.workspace.siteUrl,
        plan: body.plan.selectedPlan,
        billing_cycle: body.plan.billingCycle,
        plan_activated_at: new Date().toISOString(),
        trial_started_at: new Date().toISOString(),
        trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .eq('id', body.workspaceId)

    // Update workspace settings
    await supabaseClient
      .from('workspace_settings')
      .upsert({
        workspace_id: body.workspaceId,
        country: body.location.country,
        city: body.location.city,
        region: body.location.region,
        market_focus: body.location.marketFocus,
        business_goals: body.goals.businessGoals,
        key_metrics: body.goals.keyMetrics,
        timeframe: body.goals.timeframe,
      }, { onConflict: 'workspace_id' })

    // Mark onboarding as complete
    await supabaseClient
      .from('onboarding_progress')
      .upsert({
        user_id: dbUser.id,
        workspace_id: body.workspaceId,
        current_step: 'completed',
        is_complete: true,
        completed_at: new Date().toISOString(),
        step_data: body,
      }, { onConflict: 'user_id,workspace_id' })

    // Create integrations records for connected services
    if (body.integrations?.connectedServices?.length > 0) {
      const integrations = body.integrations.connectedServices.map(service => ({
        workspace_id: body.workspaceId,
        integration_name: service,
        status: 'pending',
        is_active: false,
      }))

      await supabaseClient
        .from('integrations')
        .upsert(integrations, { onConflict: 'workspace_id,integration_name' })
    }

    // Send welcome marketing email (fire-and-forget — don't block onboarding if it fails)
    try {
      const emailRes = await fetch(
        `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-marketing-email`,
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
            apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
          },
          body: JSON.stringify({ emailType: 'welcome' }),
        },
      )
      if (!emailRes.ok) {
        console.warn('Welcome email skipped:', await emailRes.text())
      }
    } catch (emailErr) {
      console.warn('Welcome email error (non-fatal):', emailErr.message)
    }

    // Log audit event
    await supabaseClient.rpc('log_audit_event', {
      p_workspace_id: body.workspaceId,
      p_user_id: dbUser.id,
      p_action_type: 'complete',
      p_resource_type: 'onboarding',
      p_resource_id: body.workspaceId,
      p_changes: { completed: true, plan: body.plan.selectedPlan },
      p_metadata: { source: 'edge_function' },
    })

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Onboarding completed successfully',
        workspaceId: body.workspaceId,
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
