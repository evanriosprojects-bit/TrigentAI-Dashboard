// Edge Function: Sync and manage third-party integrations
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface IntegrationRequest {
  action: 'connect' | 'disconnect' | 'sync' | 'refresh' | 'list'
  workspaceId: string
  integrationName?: string
  credentials?: {
    accessToken?: string
    refreshToken?: string
    apiKey?: string
    scopes?: string[]
    expiresAt?: string
  }
}

// Integration configuration
const SUPPORTED_INTEGRATIONS = {
  google: {
    types: ['google_drive', 'google_calendar', 'google_sheets', 'gmail'],
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
  },
  microsoft: {
    types: ['outlook', 'teams', 'onedrive'],
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
  },
  slack: {
    types: ['slack'],
    authUrl: 'https://slack.com/oauth/v2/authorize',
  },
  notion: {
    types: ['notion'],
    authUrl: 'https://api.notion.com/v1/oauth/authorize',
  },
  salesforce: {
    types: ['salesforce'],
    authUrl: 'https://login.salesforce.com/services/oauth2/authorize',
  },
  hubspot: {
    types: ['hubspot'],
    authUrl: 'https://app.hubspot.com/oauth/authorize',
  },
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

    const body: IntegrationRequest = await req.json()

    // Get user record
    const { data: dbUser } = await supabaseClient
      .from('users')
      .select('id')
      .eq('auth_id', user.id)
      .single()

    if (!dbUser) {
      throw new Error('User not found')
    }

    let result: any = null

    switch (body.action) {
      case 'list': {
        // Get all integrations for workspace
        const { data: integrations, error } = await supabaseClient
          .from('integrations')
          .select('*')
          .eq('workspace_id', body.workspaceId)

        if (error) throw error

        // Get available integrations that aren't connected
        const connectedNames = integrations?.map(i => i.integration_name) || []
        const availableIntegrations = Object.entries(SUPPORTED_INTEGRATIONS).flatMap(
          ([provider, config]) => config.types.map(type => ({
            name: type,
            provider,
            connected: connectedNames.includes(type),
          }))
        )

        result = { 
          integrations: integrations || [],
          available: availableIntegrations,
        }
        break
      }

      case 'connect': {
        if (!body.integrationName) {
          throw new Error('Integration name required')
        }

        // Check if integration already exists
        const { data: existing } = await supabaseClient
          .from('integrations')
          .select('id')
          .eq('workspace_id', body.workspaceId)
          .eq('integration_name', body.integrationName)
          .single()

        if (existing) {
          // Update existing integration
          const { data: integration, error } = await supabaseClient
            .from('integrations')
            .update({
              status: 'connected',
              is_active: true,
              scopes: body.credentials?.scopes || [],
              error_message: null,
              error_count: 0,
            })
            .eq('id', existing.id)
            .select()
            .single()

          if (error) throw error

          // Save credentials
          if (body.credentials) {
            await supabaseClient
              .from('integration_credentials')
              .upsert({
                integration_id: existing.id,
                encrypted_credentials: JSON.stringify(body.credentials),
                token_type: 'bearer',
                expires_at: body.credentials.expiresAt,
                scopes: body.credentials.scopes || [],
              }, { onConflict: 'integration_id' })
          }

          result = { integration, message: 'Integration reconnected' }
        } else {
          // Create new integration
          const { data: integration, error } = await supabaseClient
            .from('integrations')
            .insert({
              workspace_id: body.workspaceId,
              integration_name: body.integrationName,
              integration_type: getIntegrationType(body.integrationName),
              provider: getProvider(body.integrationName),
              status: 'connected',
              is_active: true,
              scopes: body.credentials?.scopes || [],
            })
            .select()
            .single()

          if (error) throw error

          // Save credentials
          if (body.credentials) {
            await supabaseClient
              .from('integration_credentials')
              .insert({
                integration_id: integration.id,
                encrypted_credentials: JSON.stringify(body.credentials),
                token_type: 'bearer',
                expires_at: body.credentials.expiresAt,
                scopes: body.credentials.scopes || [],
              })
          }

          result = { integration, message: 'Integration connected' }
        }
        break
      }

      case 'disconnect': {
        if (!body.integrationName) {
          throw new Error('Integration name required')
        }

        const { data: integration, error } = await supabaseClient
          .from('integrations')
          .update({
            status: 'disconnected',
            is_active: false,
          })
          .eq('workspace_id', body.workspaceId)
          .eq('integration_name', body.integrationName)
          .select()
          .single()

        if (error) throw error

        // Delete credentials
        if (integration) {
          await supabaseClient
            .from('integration_credentials')
            .delete()
            .eq('integration_id', integration.id)
        }

        result = { integration, message: 'Integration disconnected' }
        break
      }

      case 'sync': {
        if (!body.integrationName) {
          throw new Error('Integration name required')
        }

        // Get integration
        const { data: integration, error: fetchError } = await supabaseClient
          .from('integrations')
          .select('*, integration_credentials(*)')
          .eq('workspace_id', body.workspaceId)
          .eq('integration_name', body.integrationName)
          .single()

        if (fetchError || !integration) {
          throw new Error('Integration not found')
        }

        if (integration.status !== 'connected') {
          throw new Error('Integration not connected')
        }

        // Simulate sync (replace with actual sync logic)
        const syncResult = await performSync(integration)

        // Update last sync time
        await supabaseClient
          .from('integrations')
          .update({
            last_sync_at: new Date().toISOString(),
            error_message: syncResult.error || null,
            error_count: syncResult.error ? (integration.error_count || 0) + 1 : 0,
          })
          .eq('id', integration.id)

        result = { 
          syncResult, 
          message: syncResult.error ? 'Sync completed with errors' : 'Sync completed successfully' 
        }
        break
      }

      case 'refresh': {
        if (!body.integrationName) {
          throw new Error('Integration name required')
        }

        // Get integration with credentials
        const { data: integration } = await supabaseClient
          .from('integrations')
          .select('*, integration_credentials(*)')
          .eq('workspace_id', body.workspaceId)
          .eq('integration_name', body.integrationName)
          .single()

        if (!integration) {
          throw new Error('Integration not found')
        }

        // Refresh token logic would go here
        // For now, simulate refresh
        result = { 
          integration, 
          message: 'Token refresh not implemented - would refresh OAuth tokens' 
        }
        break
      }

      default:
        throw new Error('Invalid action')
    }

    // Log audit event
    if (body.action !== 'list') {
      await supabaseClient.rpc('log_audit_event', {
        p_workspace_id: body.workspaceId,
        p_user_id: dbUser.id,
        p_action_type: body.action,
        p_resource_type: 'integration',
        p_resource_id: result?.integration?.id,
        p_changes: { action: body.action, integration: body.integrationName },
        p_metadata: { source: 'edge_function' },
      })
    }

    return new Response(
      JSON.stringify({
        success: true,
        ...result,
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

function getProvider(integrationName: string): string {
  for (const [provider, config] of Object.entries(SUPPORTED_INTEGRATIONS)) {
    if (config.types.includes(integrationName)) {
      return provider
    }
  }
  return 'other'
}

function getIntegrationType(integrationName: string): string {
  const types: Record<string, string> = {
    google_drive: 'storage',
    google_calendar: 'calendar',
    google_sheets: 'spreadsheet',
    gmail: 'email',
    outlook: 'email',
    teams: 'communication',
    onedrive: 'storage',
    slack: 'communication',
    notion: 'productivity',
    salesforce: 'crm',
    hubspot: 'crm',
  }
  return types[integrationName] || 'other'
}

async function performSync(integration: any): Promise<{ success: boolean; data?: any; error?: string }> {
  // This would contain actual sync logic for each integration type
  // For now, simulate a successful sync
  try {
    // Simulate some work
    await new Promise(resolve => setTimeout(resolve, 100))
    
    return {
      success: true,
      data: {
        itemsSynced: Math.floor(Math.random() * 50) + 10,
        lastItem: new Date().toISOString(),
      },
    }
  } catch (error) {
    return {
      success: false,
      error: error.message,
    }
  }
}
