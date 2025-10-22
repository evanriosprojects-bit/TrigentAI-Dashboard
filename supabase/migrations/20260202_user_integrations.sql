-- Migration: Add user_integrations table for storing OAuth tokens
-- This table stores per-user OAuth tokens for connected services

-- Create the user_integrations table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.user_integrations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
    integration_type TEXT NOT NULL,
    status TEXT DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error', 'pending')),
    access_token TEXT,
    refresh_token TEXT,
    token_expiry TIMESTAMPTZ,
    scopes TEXT[] DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    connected_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure one integration per type per user
    UNIQUE(user_id, integration_type)
);

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_integrations_user_id ON public.user_integrations(user_id);
CREATE INDEX IF NOT EXISTS idx_user_integrations_type ON public.user_integrations(integration_type);
CREATE INDEX IF NOT EXISTS idx_user_integrations_status ON public.user_integrations(status);

-- Enable RLS
ALTER TABLE public.user_integrations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own integrations" ON public.user_integrations;
DROP POLICY IF EXISTS "Users can insert their own integrations" ON public.user_integrations;
DROP POLICY IF EXISTS "Users can update their own integrations" ON public.user_integrations;
DROP POLICY IF EXISTS "Users can delete their own integrations" ON public.user_integrations;

-- RLS Policies: Users can only access their own integrations
CREATE POLICY "Users can view their own integrations"
    ON public.user_integrations FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own integrations"
    ON public.user_integrations FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own integrations"
    ON public.user_integrations FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own integrations"
    ON public.user_integrations FOR DELETE
    USING (auth.uid() = user_id);

-- Function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_user_integrations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS trigger_user_integrations_updated_at ON public.user_integrations;
CREATE TRIGGER trigger_user_integrations_updated_at
    BEFORE UPDATE ON public.user_integrations
    FOR EACH ROW
    EXECUTE FUNCTION public.update_user_integrations_updated_at();

-- Function to get user's connected integrations with tokens
-- Used by the BI Agent API to fetch credentials
CREATE OR REPLACE FUNCTION public.get_user_integrations_with_tokens(p_user_id UUID)
RETURNS TABLE (
    integration_type TEXT,
    status TEXT,
    access_token TEXT,
    refresh_token TEXT,
    token_expiry TIMESTAMPTZ,
    scopes TEXT[]
) 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ui.integration_type,
        ui.status,
        ui.access_token,
        ui.refresh_token,
        ui.token_expiry,
        ui.scopes
    FROM public.user_integrations ui
    WHERE ui.user_id = p_user_id
    AND ui.status = 'connected'
    AND ui.access_token IS NOT NULL;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.get_user_integrations_with_tokens(UUID) TO authenticated;

-- Function to upsert integration (connect or update)
CREATE OR REPLACE FUNCTION public.upsert_user_integration(
    p_user_id UUID,
    p_integration_type TEXT,
    p_access_token TEXT,
    p_refresh_token TEXT DEFAULT NULL,
    p_token_expiry TIMESTAMPTZ DEFAULT NULL,
    p_scopes TEXT[] DEFAULT '{}'
)
RETURNS UUID
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_integration_id UUID;
BEGIN
    INSERT INTO public.user_integrations (
        user_id,
        integration_type,
        status,
        access_token,
        refresh_token,
        token_expiry,
        scopes,
        connected_at
    )
    VALUES (
        p_user_id,
        p_integration_type,
        'connected',
        p_access_token,
        p_refresh_token,
        p_token_expiry,
        p_scopes,
        NOW()
    )
    ON CONFLICT (user_id, integration_type) 
    DO UPDATE SET
        status = 'connected',
        access_token = EXCLUDED.access_token,
        refresh_token = COALESCE(EXCLUDED.refresh_token, user_integrations.refresh_token),
        token_expiry = EXCLUDED.token_expiry,
        scopes = EXCLUDED.scopes,
        connected_at = NOW(),
        updated_at = NOW()
    RETURNING id INTO v_integration_id;
    
    RETURN v_integration_id;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.upsert_user_integration(UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT[]) TO authenticated;

-- Function to disconnect an integration
CREATE OR REPLACE FUNCTION public.disconnect_user_integration(
    p_user_id UUID,
    p_integration_type TEXT
)
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.user_integrations
    SET 
        status = 'disconnected',
        access_token = NULL,
        refresh_token = NULL,
        token_expiry = NULL,
        updated_at = NOW()
    WHERE user_id = p_user_id
    AND integration_type = p_integration_type;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.disconnect_user_integration(UUID, TEXT) TO authenticated;

-- Comments
COMMENT ON TABLE public.user_integrations IS 'Stores OAuth tokens for user-connected integrations (Gmail, Drive, Sheets, etc.)';
COMMENT ON COLUMN public.user_integrations.access_token IS 'OAuth access token - encrypted in transit, stored securely';
COMMENT ON COLUMN public.user_integrations.refresh_token IS 'OAuth refresh token for obtaining new access tokens';
COMMENT ON COLUMN public.user_integrations.token_expiry IS 'When the access token expires';
COMMENT ON COLUMN public.user_integrations.scopes IS 'OAuth scopes granted by the user';
