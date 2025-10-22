/**
 * Supabase Edge Functions Client
 * 
 * This module provides type-safe wrappers for calling Supabase Edge Functions.
 * All functions require authentication via the Supabase client.
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Create Supabase client
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ============================================================================
// Types
// ============================================================================

export interface CreateWorkspaceParams {
  name: string
  industry?: string
  size?: string
  country?: string
  city?: string
  settings?: {
    timezone?: string
    currency?: string
    language?: string
    notifications?: boolean
    autoReports?: boolean
    aiAssistant?: boolean
  }
}

export interface CreateWorkspaceResult {
  success: boolean
  workspace?: any
  settings?: any
  agents?: any[]
  message?: string
  error?: string
}

export interface CompleteOnboardingParams {
  workspaceId: string
  profile: {
    displayName?: string
    phoneNumber?: string
    company?: string
    role?: string
    industry?: string
    companySize?: string
    goals?: string[]
    targetMarkets?: string[]
  }
  workspaceData: {
    name?: string
    country?: string
    city?: string
    latitude?: number
    longitude?: number
  }
  settings: {
    timezone?: string
    currency?: string
    language?: string
    notifications?: boolean
    autoReports?: boolean
    aiAssistant?: boolean
  }
  selectedPlan: string
  integrations?: string[]
}

export interface CompleteOnboardingResult {
  success: boolean
  user?: any
  workspace?: any
  settings?: any
  integrations?: any[]
  message?: string
  error?: string
}

export interface GenerateAIContentParams {
  workspaceId: string
  contentType: 'social_post' | 'email' | 'blog' | 'ad_copy' | 'swot' | 'report'
  context: {
    topic?: string
    tone?: string
    audience?: string
    platform?: string
    length?: 'short' | 'medium' | 'long'
    industry?: string
    companyName?: string
    competitors?: string[]
    [key: string]: any
  }
  saveResult?: boolean
}

export interface GenerateAIContentResult {
  success: boolean
  content?: string
  contentType?: string
  savedId?: string
  message?: string
  error?: string
}

export interface SocialPostParams {
  action: 'create' | 'schedule' | 'publish' | 'update' | 'delete'
  workspaceId: string
  postId?: string
  postData?: {
    content: string
    platforms: string[]
    scheduledFor?: string
    imageUrl?: string
    hashtags?: string[]
    metadata?: Record<string, any>
  }
}

export interface SocialPostResult {
  success: boolean
  post?: any
  posts?: any[]
  results?: any
  message?: string
  error?: string
}

export interface SyncIntegrationsParams {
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

export interface SyncIntegrationsResult {
  success: boolean
  integration?: any
  integrations?: any[]
  available?: any[]
  syncResult?: any
  message?: string
  error?: string
}

// ============================================================================
// Edge Function Wrappers
// ============================================================================

/**
 * Create a new workspace with default settings and agents
 */
export async function createWorkspace(params: CreateWorkspaceParams): Promise<CreateWorkspaceResult> {
  const { data, error } = await supabase.functions.invoke('create-workspace', {
    body: params,
  })
  
  if (error) {
    return { success: false, error: error.message }
  }
  
  return data
}

/**
 * Complete the onboarding flow and save all user data
 */
export async function completeOnboarding(params: CompleteOnboardingParams): Promise<CompleteOnboardingResult> {
  const { data, error } = await supabase.functions.invoke('complete-onboarding', {
    body: params,
  })
  
  if (error) {
    return { success: false, error: error.message }
  }
  
  return data
}

/**
 * Generate AI content using Google Gemini
 */
export async function generateAIContent(params: GenerateAIContentParams): Promise<GenerateAIContentResult> {
  const { data, error } = await supabase.functions.invoke('generate-ai-content', {
    body: params,
  })
  
  if (error) {
    return { success: false, error: error.message }
  }
  
  return data
}

/**
 * Manage social media posts (create, schedule, publish, update, delete)
 */
export async function manageSocialPost(params: SocialPostParams): Promise<SocialPostResult> {
  const { data, error } = await supabase.functions.invoke('schedule-social-post', {
    body: params,
  })
  
  if (error) {
    return { success: false, error: error.message }
  }
  
  return data
}

/**
 * Manage third-party integrations
 */
export async function syncIntegrations(params: SyncIntegrationsParams): Promise<SyncIntegrationsResult> {
  const { data, error } = await supabase.functions.invoke('sync-integrations', {
    body: params,
  })
  
  if (error) {
    return { success: false, error: error.message }
  }
  
  return data
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * List all integrations for a workspace
 */
export async function listIntegrations(workspaceId: string): Promise<SyncIntegrationsResult> {
  return syncIntegrations({
    action: 'list',
    workspaceId,
  })
}

/**
 * Connect a new integration
 */
export async function connectIntegration(
  workspaceId: string,
  integrationName: string,
  credentials?: SyncIntegrationsParams['credentials']
): Promise<SyncIntegrationsResult> {
  return syncIntegrations({
    action: 'connect',
    workspaceId,
    integrationName,
    credentials,
  })
}

/**
 * Disconnect an integration
 */
export async function disconnectIntegration(
  workspaceId: string,
  integrationName: string
): Promise<SyncIntegrationsResult> {
  return syncIntegrations({
    action: 'disconnect',
    workspaceId,
    integrationName,
  })
}

/**
 * Create a new social media post
 */
export async function createSocialPost(
  workspaceId: string,
  content: string,
  platforms: string[],
  options?: {
    scheduledFor?: string
    imageUrl?: string
    hashtags?: string[]
  }
): Promise<SocialPostResult> {
  return manageSocialPost({
    action: 'create',
    workspaceId,
    postData: {
      content,
      platforms,
      ...options,
    },
  })
}

/**
 * Schedule a social media post
 */
export async function scheduleSocialPost(
  workspaceId: string,
  postId: string,
  scheduledFor: string
): Promise<SocialPostResult> {
  return manageSocialPost({
    action: 'schedule',
    workspaceId,
    postId,
    postData: {
      content: '',
      platforms: [],
      scheduledFor,
    },
  })
}

/**
 * Publish a social media post immediately
 */
export async function publishSocialPost(
  workspaceId: string,
  postId: string
): Promise<SocialPostResult> {
  return manageSocialPost({
    action: 'publish',
    workspaceId,
    postId,
  })
}

/**
 * Generate a social media post using AI
 */
export async function generateSocialPost(
  workspaceId: string,
  topic: string,
  platform: string,
  options?: {
    tone?: string
    audience?: string
    industry?: string
    companyName?: string
  }
): Promise<GenerateAIContentResult> {
  return generateAIContent({
    workspaceId,
    contentType: 'social_post',
    context: {
      topic,
      platform,
      ...options,
    },
    saveResult: true,
  })
}

/**
 * Generate a SWOT analysis using AI
 */
export async function generateSWOTAnalysis(
  workspaceId: string,
  companyName: string,
  industry: string,
  competitors?: string[]
): Promise<GenerateAIContentResult> {
  return generateAIContent({
    workspaceId,
    contentType: 'swot',
    context: {
      companyName,
      industry,
      competitors,
    },
    saveResult: true,
  })
}

/**
 * Generate a business report using AI
 */
export async function generateReport(
  workspaceId: string,
  topic: string,
  options?: {
    industry?: string
    companyName?: string
    length?: 'short' | 'medium' | 'long'
  }
): Promise<GenerateAIContentResult> {
  return generateAIContent({
    workspaceId,
    contentType: 'report',
    context: {
      topic,
      ...options,
    },
    saveResult: true,
  })
}
