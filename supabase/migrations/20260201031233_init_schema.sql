-- TrigentAI Dashboard - Complete Database Schema
-- Migration: init_schema
-- Created: 2026-02-01

-- ============================================
-- EXTENSIONS
-- ============================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;

-- ============================================
-- TABLE 1: USERS
-- Core user identity and authentication
-- ============================================
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_id UUID UNIQUE,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255),
    preferred_name VARCHAR(100),
    avatar_url TEXT,
    role VARCHAR(50) DEFAULT 'user',
    status VARCHAR(20) DEFAULT 'active',
    auth_provider VARCHAR(50),
    email_verified BOOLEAN DEFAULT FALSE,
    phone VARCHAR(20),
    phone_verified BOOLEAN DEFAULT FALSE,
    timezone VARCHAR(50) DEFAULT 'UTC',
    locale VARCHAR(10) DEFAULT 'en',
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE 2: WORKSPACES
-- Multi-tenant workspace/organization
-- ============================================
CREATE TABLE IF NOT EXISTS public.workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    business_name VARCHAR(255),
    workspace_type VARCHAR(50) DEFAULT 'personal',
    industry VARCHAR(100),
    brand_color VARCHAR(20) DEFAULT '#9CF35B',
    logo_url TEXT,
    site_url TEXT,
    plan VARCHAR(20) DEFAULT 'free',
    billing_cycle VARCHAR(20) DEFAULT 'monthly',
    plan_activated_at TIMESTAMPTZ,
    trial_started_at TIMESTAMPTZ,
    trial_ends_at TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_plan CHECK (plan IN ('free', 'pro', 'business', 'enterprise')),
    CONSTRAINT valid_billing_cycle CHECK (billing_cycle IN ('monthly', 'annual')),
    CONSTRAINT valid_workspace_type CHECK (workspace_type IN ('personal', 'startup', 'agency', 'enterprise'))
);

-- ============================================
-- TABLE 3: WORKSPACE_MEMBERS
-- Multi-user workspace access
-- ============================================
CREATE TABLE IF NOT EXISTS public.workspace_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'member',
    permissions JSONB DEFAULT '{}',
    status VARCHAR(20) DEFAULT 'active',
    invited_by UUID REFERENCES public.users(id),
    invited_at TIMESTAMPTZ,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(workspace_id, user_id),
    CONSTRAINT valid_member_role CHECK (role IN ('owner', 'admin', 'member', 'viewer'))
);

-- ============================================
-- TABLE 4: WORKSPACE_SETTINGS
-- Workspace configuration and preferences
-- ============================================
CREATE TABLE IF NOT EXISTS public.workspace_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID UNIQUE NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    country VARCHAR(100),
    city VARCHAR(100),
    region VARCHAR(100),
    location_coordinates JSONB,
    market_focus VARCHAR(50),
    business_stage VARCHAR(50),
    business_goals TEXT[],
    key_metrics TEXT[],
    timeframe VARCHAR(50),
    theme JSONB,
    notification_preferences JSONB DEFAULT '{}',
    ai_preferences JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE 5: ONBOARDING_PROGRESS
-- Track user onboarding state
-- ============================================
CREATE TABLE IF NOT EXISTS public.onboarding_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
    current_step VARCHAR(50) DEFAULT 'welcome',
    steps_completed TEXT[] DEFAULT '{}',
    step_data JSONB DEFAULT '{}',
    is_complete BOOLEAN DEFAULT FALSE,
    skipped_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, workspace_id)
);

-- ============================================
-- TABLE 6: USER_PROFILES
-- Extended user profile data
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    bio TEXT,
    company VARCHAR(255),
    job_title VARCHAR(100),
    website TEXT,
    social_links JSONB DEFAULT '{}',
    preferences JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE 7: AGENTS
-- AI Agent configurations
-- ============================================
CREATE TABLE IF NOT EXISTS public.agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    agent_type VARCHAR(20) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    model_name VARCHAR(100) DEFAULT 'gemini-2.5-flash',
    system_prompt TEXT,
    temperature DECIMAL(3,2) DEFAULT 0.7,
    max_tokens INTEGER DEFAULT 4096,
    settings JSONB DEFAULT '{}',
    is_enabled BOOLEAN DEFAULT TRUE,
    status VARCHAR(20) DEFAULT 'active',
    last_used_at TIMESTAMPTZ,
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_agent_type CHECK (agent_type IN ('bi', 'ai', 'gx', 'custom'))
);

-- ============================================
-- TABLE 8: AUTOMATIONS
-- Workflow automations
-- ============================================
CREATE TABLE IF NOT EXISTS public.automations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    trigger_type VARCHAR(50) NOT NULL,
    trigger_config JSONB DEFAULT '{}',
    actions JSONB DEFAULT '[]',
    conditions JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    status VARCHAR(20) DEFAULT 'draft',
    last_run_at TIMESTAMPTZ,
    next_run_at TIMESTAMPTZ,
    run_count INTEGER DEFAULT 0,
    success_count INTEGER DEFAULT 0,
    failure_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_automation_status CHECK (status IN ('draft', 'active', 'paused', 'error', 'archived'))
);

-- ============================================
-- TABLE 9: SOCIAL_POSTS
-- Social media content management
-- ============================================
CREATE TABLE IF NOT EXISTS public.social_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    platforms TEXT[] DEFAULT '{}',
    media_urls TEXT[] DEFAULT '{}',
    hashtags TEXT[] DEFAULT '{}',
    scheduled_for TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'draft',
    ai_generated BOOLEAN DEFAULT FALSE,
    ai_prompt TEXT,
    engagement_metrics JSONB DEFAULT '{}',
    platform_post_ids JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_post_status CHECK (status IN ('draft', 'scheduled', 'publishing', 'published', 'failed', 'archived'))
);

-- ============================================
-- TABLE 10: REPORTS
-- Analytics and reports
-- ============================================
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    report_type VARCHAR(50) NOT NULL,
    content JSONB DEFAULT '{}',
    data_sources TEXT[] DEFAULT '{}',
    date_range_start DATE,
    date_range_end DATE,
    filters JSONB DEFAULT '{}',
    is_scheduled BOOLEAN DEFAULT FALSE,
    schedule_config JSONB,
    shared_with UUID[] DEFAULT '{}',
    is_public BOOLEAN DEFAULT FALSE,
    public_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE 11: COMPETITIVE_ANALYSIS
-- Market and competitor analysis
-- ============================================
CREATE TABLE IF NOT EXISTS public.competitive_analysis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(255),
    competitors JSONB DEFAULT '[]',
    market_data JSONB DEFAULT '{}',
    swot_analysis JSONB DEFAULT '{}',
    insights TEXT,
    ai_recommendations JSONB DEFAULT '[]',
    data_sources TEXT[] DEFAULT '{}',
    last_updated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE 12: SWOT_ANALYSIS
-- SWOT analysis data
-- ============================================
CREATE TABLE IF NOT EXISTS public.swot_analysis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(255),
    strengths TEXT[] DEFAULT '{}',
    weaknesses TEXT[] DEFAULT '{}',
    opportunities TEXT[] DEFAULT '{}',
    threats TEXT[] DEFAULT '{}',
    notes TEXT,
    ai_generated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE 13: GROWTH_DATA
-- Business growth metrics
-- ============================================
CREATE TABLE IF NOT EXISTS public.growth_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    month INTEGER,
    year INTEGER,
    targets JSONB DEFAULT '{}',
    strategies JSONB DEFAULT '[]',
    metrics JSONB DEFAULT '{}',
    kpis JSONB DEFAULT '{}',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(workspace_id, user_id, month, year)
);

-- ============================================
-- TABLE 14: INTEGRATIONS
-- Third-party service connections
-- ============================================
CREATE TABLE IF NOT EXISTS public.integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    integration_name VARCHAR(100) NOT NULL,
    integration_type VARCHAR(50),
    provider VARCHAR(50),
    status VARCHAR(20) DEFAULT 'disconnected',
    is_active BOOLEAN DEFAULT FALSE,
    settings JSONB DEFAULT '{}',
    scopes TEXT[] DEFAULT '{}',
    last_sync_at TIMESTAMPTZ,
    sync_frequency VARCHAR(20),
    error_message TEXT,
    error_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(workspace_id, integration_name),
    CONSTRAINT valid_integration_status CHECK (status IN ('connected', 'disconnected', 'error', 'pending', 'expired'))
);

-- ============================================
-- TABLE 15: INTEGRATION_CREDENTIALS
-- Encrypted credentials for integrations
-- ============================================
CREATE TABLE IF NOT EXISTS public.integration_credentials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id UUID UNIQUE NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
    encrypted_credentials TEXT,
    token_type VARCHAR(50),
    expires_at TIMESTAMPTZ,
    refresh_token_encrypted TEXT,
    scopes TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- TABLE 16: UPLOADS
-- File upload management
-- ============================================
CREATE TABLE IF NOT EXISTS public.uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    original_name VARCHAR(255),
    file_type VARCHAR(100),
    file_size BIGINT,
    mime_type VARCHAR(100),
    storage_path TEXT NOT NULL,
    public_url TEXT,
    thumbnail_url TEXT,
    status VARCHAR(20) DEFAULT 'pending',
    processing_metadata JSONB DEFAULT '{}',
    tags TEXT[] DEFAULT '{}',
    uploaded_at TIMESTAMPTZ DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT valid_upload_status CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'deleted'))
);

-- ============================================
-- TABLE 17: AUDIT_LOGS
-- Activity and change tracking
-- ============================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action_type VARCHAR(50) NOT NULL,
    resource_type VARCHAR(50) NOT NULL,
    resource_id UUID,
    changes JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

-- Users indexes
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON public.users(auth_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_status ON public.users(status);

-- Workspaces indexes
CREATE INDEX IF NOT EXISTS idx_workspaces_owner_id ON public.workspaces(owner_id);
CREATE INDEX IF NOT EXISTS idx_workspaces_slug ON public.workspaces(slug);
CREATE INDEX IF NOT EXISTS idx_workspaces_status ON public.workspaces(status);
CREATE INDEX IF NOT EXISTS idx_workspaces_plan ON public.workspaces(plan);

-- Workspace members indexes
CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace_id ON public.workspace_members(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON public.workspace_members(user_id);

-- Onboarding indexes
CREATE INDEX IF NOT EXISTS idx_onboarding_user_id ON public.onboarding_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_workspace_id ON public.onboarding_progress(workspace_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_is_complete ON public.onboarding_progress(is_complete);

-- Agents indexes
CREATE INDEX IF NOT EXISTS idx_agents_workspace_id ON public.agents(workspace_id);
CREATE INDEX IF NOT EXISTS idx_agents_user_id ON public.agents(user_id);
CREATE INDEX IF NOT EXISTS idx_agents_type ON public.agents(agent_type);

-- Automations indexes
CREATE INDEX IF NOT EXISTS idx_automations_workspace_id ON public.automations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_automations_user_id ON public.automations(user_id);
CREATE INDEX IF NOT EXISTS idx_automations_status ON public.automations(status);
CREATE INDEX IF NOT EXISTS idx_automations_is_active ON public.automations(is_active);
CREATE INDEX IF NOT EXISTS idx_automations_next_run ON public.automations(next_run_at);

-- Social posts indexes
CREATE INDEX IF NOT EXISTS idx_social_posts_workspace_id ON public.social_posts(workspace_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_user_id ON public.social_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_status ON public.social_posts(status);
CREATE INDEX IF NOT EXISTS idx_social_posts_scheduled ON public.social_posts(scheduled_for);
CREATE INDEX IF NOT EXISTS idx_social_posts_platforms ON public.social_posts USING GIN(platforms);

-- Reports indexes
CREATE INDEX IF NOT EXISTS idx_reports_workspace_id ON public.reports(workspace_id);
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON public.reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_type ON public.reports(report_type);
CREATE INDEX IF NOT EXISTS idx_reports_date_range ON public.reports(date_range_start, date_range_end);

-- Integrations indexes
CREATE INDEX IF NOT EXISTS idx_integrations_workspace_id ON public.integrations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_integrations_name ON public.integrations(integration_name);
CREATE INDEX IF NOT EXISTS idx_integrations_status ON public.integrations(status);

-- Uploads indexes
CREATE INDEX IF NOT EXISTS idx_uploads_workspace_id ON public.uploads(workspace_id);
CREATE INDEX IF NOT EXISTS idx_uploads_user_id ON public.uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_uploads_status ON public.uploads(status);
CREATE INDEX IF NOT EXISTS idx_uploads_tags ON public.uploads USING GIN(tags);

-- Audit logs indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace_id ON public.audit_logs(workspace_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON public.audit_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_type ON public.audit_logs(resource_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swot_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.growth_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES
-- ============================================

-- Users policies
CREATE POLICY "Users can view their own data" ON public.users
    FOR SELECT USING (auth.uid() = auth_id);

CREATE POLICY "Users can update their own data" ON public.users
    FOR UPDATE USING (auth.uid() = auth_id);

CREATE POLICY "Users can insert their own data" ON public.users
    FOR INSERT WITH CHECK (auth.uid() = auth_id);

-- Workspaces policies
CREATE POLICY "Users can view workspaces they own" ON public.workspaces
    FOR SELECT USING (
        owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR id IN (
            SELECT workspace_id FROM public.workspace_members 
            WHERE user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    );

CREATE POLICY "Users can create workspaces" ON public.workspaces
    FOR INSERT WITH CHECK (
        owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

CREATE POLICY "Owners can update workspaces" ON public.workspaces
    FOR UPDATE USING (
        owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

CREATE POLICY "Owners can delete workspaces" ON public.workspaces
    FOR DELETE USING (
        owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Workspace members policies
CREATE POLICY "Members can view workspace members" ON public.workspace_members
    FOR SELECT USING (
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
        OR user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Workspace settings policies
CREATE POLICY "Users can view workspace settings" ON public.workspace_settings
    FOR SELECT USING (
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    );

CREATE POLICY "Owners can manage workspace settings" ON public.workspace_settings
    FOR ALL USING (
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    );

-- Onboarding progress policies
CREATE POLICY "Users can manage their onboarding" ON public.onboarding_progress
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- User profiles policies
CREATE POLICY "Users can manage their profile" ON public.user_profiles
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Agents policies
CREATE POLICY "Users can view workspace agents" ON public.agents
    FOR SELECT USING (
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    );

CREATE POLICY "Users can manage their agents" ON public.agents
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Automations policies
CREATE POLICY "Users can manage their automations" ON public.automations
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Social posts policies
CREATE POLICY "Users can manage their social posts" ON public.social_posts
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Reports policies
CREATE POLICY "Users can manage their reports" ON public.reports
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Competitive analysis policies
CREATE POLICY "Users can manage their competitive analysis" ON public.competitive_analysis
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- SWOT analysis policies
CREATE POLICY "Users can manage their SWOT analysis" ON public.swot_analysis
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Growth data policies
CREATE POLICY "Users can manage their growth data" ON public.growth_data
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Integrations policies
CREATE POLICY "Users can view workspace integrations" ON public.integrations
    FOR SELECT USING (
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    );

CREATE POLICY "Owners can manage integrations" ON public.integrations
    FOR ALL USING (
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    );

-- Integration credentials policies
CREATE POLICY "Users can view integration credentials" ON public.integration_credentials
    FOR SELECT USING (
        integration_id IN (
            SELECT id FROM public.integrations 
            WHERE workspace_id IN (
                SELECT id FROM public.workspaces 
                WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
            )
        )
    );

-- Uploads policies
CREATE POLICY "Users can manage their uploads" ON public.uploads
    FOR ALL USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
    );

-- Audit logs policies
CREATE POLICY "Users can view their audit logs" ON public.audit_logs
    FOR SELECT USING (
        user_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE owner_id IN (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    );

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to all tables
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_workspaces_updated_at
    BEFORE UPDATE ON public.workspaces
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_workspace_members_updated_at
    BEFORE UPDATE ON public.workspace_members
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_workspace_settings_updated_at
    BEFORE UPDATE ON public.workspace_settings
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_onboarding_progress_updated_at
    BEFORE UPDATE ON public.onboarding_progress
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_profiles_updated_at
    BEFORE UPDATE ON public.user_profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_agents_updated_at
    BEFORE UPDATE ON public.agents
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_automations_updated_at
    BEFORE UPDATE ON public.automations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_social_posts_updated_at
    BEFORE UPDATE ON public.social_posts
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_reports_updated_at
    BEFORE UPDATE ON public.reports
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_competitive_analysis_updated_at
    BEFORE UPDATE ON public.competitive_analysis
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_swot_analysis_updated_at
    BEFORE UPDATE ON public.swot_analysis
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_growth_data_updated_at
    BEFORE UPDATE ON public.growth_data
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_integrations_updated_at
    BEFORE UPDATE ON public.integrations
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_integration_credentials_updated_at
    BEFORE UPDATE ON public.integration_credentials
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_uploads_updated_at
    BEFORE UPDATE ON public.uploads
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to create user on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.users (auth_id, email, full_name, avatar_url, auth_provider)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture'),
        NEW.raw_app_meta_data->>'provider'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create user on auth signup
CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to log audit events
CREATE OR REPLACE FUNCTION public.log_audit_event(
    p_workspace_id UUID,
    p_user_id UUID,
    p_action_type VARCHAR(50),
    p_resource_type VARCHAR(50),
    p_resource_id UUID,
    p_changes JSONB DEFAULT '{}',
    p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID AS $$
DECLARE
    v_audit_id UUID;
BEGIN
    INSERT INTO public.audit_logs (
        workspace_id,
        user_id,
        action_type,
        resource_type,
        resource_id,
        changes,
        metadata
    ) VALUES (
        p_workspace_id,
        p_user_id,
        p_action_type,
        p_resource_type,
        p_resource_id,
        p_changes,
        p_metadata
    )
    RETURNING id INTO v_audit_id;
    
    RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user by auth_id
CREATE OR REPLACE FUNCTION public.get_user_by_auth_id(p_auth_id UUID)
RETURNS TABLE (
    id UUID,
    email VARCHAR(255),
    full_name VARCHAR(255),
    preferred_name VARCHAR(100),
    avatar_url TEXT,
    role VARCHAR(50),
    status VARCHAR(20)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id,
        u.email,
        u.full_name,
        u.preferred_name,
        u.avatar_url,
        u.role,
        u.status
    FROM public.users u
    WHERE u.auth_id = p_auth_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user's workspaces
CREATE OR REPLACE FUNCTION public.get_user_workspaces(p_user_id UUID)
RETURNS TABLE (
    id UUID,
    name VARCHAR(255),
    slug VARCHAR(100),
    business_name VARCHAR(255),
    workspace_type VARCHAR(50),
    industry VARCHAR(100),
    brand_color VARCHAR(20),
    logo_url TEXT,
    plan VARCHAR(20),
    role VARCHAR(50)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        w.id,
        w.name,
        w.slug,
        w.business_name,
        w.workspace_type,
        w.industry,
        w.brand_color,
        w.logo_url,
        w.plan,
        CASE 
            WHEN w.owner_id = p_user_id THEN 'owner'::VARCHAR(50)
            ELSE COALESCE(wm.role, 'member'::VARCHAR(50))
        END as role
    FROM public.workspaces w
    LEFT JOIN public.workspace_members wm ON w.id = wm.workspace_id AND wm.user_id = p_user_id
    WHERE w.owner_id = p_user_id 
       OR wm.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- COMMENTS
-- ============================================
COMMENT ON TABLE public.users IS 'Core user identity and authentication data';
COMMENT ON TABLE public.workspaces IS 'Multi-tenant workspace/organization containers';
COMMENT ON TABLE public.workspace_members IS 'Workspace member associations with roles';
COMMENT ON TABLE public.workspace_settings IS 'Workspace configuration and preferences';
COMMENT ON TABLE public.onboarding_progress IS 'User onboarding state tracking';
COMMENT ON TABLE public.user_profiles IS 'Extended user profile information';
COMMENT ON TABLE public.agents IS 'AI Agent configurations (BI, AI, GX)';
COMMENT ON TABLE public.automations IS 'Workflow automation definitions';
COMMENT ON TABLE public.social_posts IS 'Social media content management';
COMMENT ON TABLE public.reports IS 'Analytics and generated reports';
COMMENT ON TABLE public.competitive_analysis IS 'Market and competitor analysis data';
COMMENT ON TABLE public.swot_analysis IS 'SWOT analysis records';
COMMENT ON TABLE public.growth_data IS 'Business growth metrics and KPIs';
COMMENT ON TABLE public.integrations IS 'Third-party service connections';
COMMENT ON TABLE public.integration_credentials IS 'Encrypted credentials for integrations';
COMMENT ON TABLE public.uploads IS 'File upload tracking and metadata';
COMMENT ON TABLE public.audit_logs IS 'Activity and change audit trail';
