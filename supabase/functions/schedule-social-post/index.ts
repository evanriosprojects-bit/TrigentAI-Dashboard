// Edge Function: Schedule and manage social media posts
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SocialPostRequest {
  action: 'create' | 'schedule' | 'publish' | 'update' | 'delete'
  workspaceId: string
  postId?: string
  post?: {
    content: string
    platforms: string[]
    mediaUrls?: string[]
    hashtags?: string[]
    scheduledFor?: string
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

    const body: SocialPostRequest = await req.json()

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
      case 'create': {
        if (!body.post) {
          throw new Error('Post data required')
        }
        
        const { data: post, error } = await supabaseClient
          .from('social_posts')
          .insert({
            workspace_id: body.workspaceId,
            user_id: dbUser.id,
            content: body.post.content,
            platforms: body.post.platforms || [],
            media_urls: body.post.mediaUrls || [],
            hashtags: body.post.hashtags || [],
            status: 'draft',
          })
          .select()
          .single()

        if (error) throw error
        result = { post, message: 'Post created as draft' }
        break
      }

      case 'schedule': {
        if (!body.postId || !body.post?.scheduledFor) {
          throw new Error('Post ID and scheduled time required')
        }

        const scheduledDate = new Date(body.post.scheduledFor)
        if (scheduledDate <= new Date()) {
          throw new Error('Scheduled time must be in the future')
        }

        const { data: post, error } = await supabaseClient
          .from('social_posts')
          .update({
            scheduled_for: body.post.scheduledFor,
            status: 'scheduled',
            ...(body.post.content && { content: body.post.content }),
            ...(body.post.platforms && { platforms: body.post.platforms }),
            ...(body.post.mediaUrls && { media_urls: body.post.mediaUrls }),
            ...(body.post.hashtags && { hashtags: body.post.hashtags }),
          })
          .eq('id', body.postId)
          .eq('user_id', dbUser.id)
          .select()
          .single()

        if (error) throw error
        result = { post, message: 'Post scheduled successfully' }
        break
      }

      case 'publish': {
        if (!body.postId) {
          throw new Error('Post ID required')
        }

        // Get the post
        const { data: post, error: fetchError } = await supabaseClient
          .from('social_posts')
          .select('*')
          .eq('id', body.postId)
          .eq('user_id', dbUser.id)
          .single()

        if (fetchError || !post) {
          throw new Error('Post not found')
        }

        // Get integrations for the workspace
        const { data: integrations } = await supabaseClient
          .from('integrations')
          .select('*')
          .eq('workspace_id', body.workspaceId)
          .eq('status', 'connected')
          .eq('is_active', true)

        const publishResults: Record<string, { success: boolean; error?: string; postId?: string }> = {}

        // Publish to each platform
        for (const platform of post.platforms) {
          const integration = integrations?.find(i => 
            i.integration_name.toLowerCase() === platform.toLowerCase()
          )

          if (!integration) {
            publishResults[platform] = { 
              success: false, 
              error: `${platform} integration not connected` 
            }
            continue
          }

          // Simulate publishing (replace with actual API calls)
          try {
            // Here you would call the actual platform APIs
            // For now, we simulate success
            publishResults[platform] = { 
              success: true, 
              postId: `${platform}_${Date.now()}` 
            }
          } catch (platformError) {
            publishResults[platform] = { 
              success: false, 
              error: platformError.message 
            }
          }
        }

        // Determine overall status
        const allSuccess = Object.values(publishResults).every(r => r.success)
        const anySuccess = Object.values(publishResults).some(r => r.success)
        const status = allSuccess ? 'published' : anySuccess ? 'published' : 'failed'

        // Update post status
        const { data: updatedPost, error: updateError } = await supabaseClient
          .from('social_posts')
          .update({
            status,
            published_at: anySuccess ? new Date().toISOString() : null,
            platform_post_ids: publishResults,
          })
          .eq('id', body.postId)
          .select()
          .single()

        if (updateError) throw updateError

        result = { 
          post: updatedPost, 
          publishResults,
          message: allSuccess 
            ? 'Published to all platforms' 
            : anySuccess 
              ? 'Published to some platforms'
              : 'Failed to publish'
        }
        break
      }

      case 'update': {
        if (!body.postId || !body.post) {
          throw new Error('Post ID and update data required')
        }

        const { data: post, error } = await supabaseClient
          .from('social_posts')
          .update({
            ...(body.post.content && { content: body.post.content }),
            ...(body.post.platforms && { platforms: body.post.platforms }),
            ...(body.post.mediaUrls && { media_urls: body.post.mediaUrls }),
            ...(body.post.hashtags && { hashtags: body.post.hashtags }),
            ...(body.post.scheduledFor && { scheduled_for: body.post.scheduledFor }),
          })
          .eq('id', body.postId)
          .eq('user_id', dbUser.id)
          .select()
          .single()

        if (error) throw error
        result = { post, message: 'Post updated successfully' }
        break
      }

      case 'delete': {
        if (!body.postId) {
          throw new Error('Post ID required')
        }

        const { error } = await supabaseClient
          .from('social_posts')
          .delete()
          .eq('id', body.postId)
          .eq('user_id', dbUser.id)

        if (error) throw error
        result = { message: 'Post deleted successfully' }
        break
      }

      default:
        throw new Error('Invalid action')
    }

    // Log audit event
    await supabaseClient.rpc('log_audit_event', {
      p_workspace_id: body.workspaceId,
      p_user_id: dbUser.id,
      p_action_type: body.action,
      p_resource_type: 'social_post',
      p_resource_id: body.postId || result?.post?.id,
      p_changes: { action: body.action },
      p_metadata: { source: 'edge_function' },
    })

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
