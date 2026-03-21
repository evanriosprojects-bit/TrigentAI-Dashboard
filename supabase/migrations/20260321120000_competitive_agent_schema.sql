-- =====================================================
-- Competitive Intelligence Agent Schema Migration
-- Created: 2026-03-21
--
-- Changes:
-- 1. Extend agent_type check to include 'COMPETITIVE'
-- 2. Add agent_type column to chat_messages
-- 3. Create competitive_analyses table for saved analyses
-- =====================================================

-- =====================================================
-- 1. Extend agent_sessions.agent_type constraint
-- =====================================================
ALTER TABLE public.agent_sessions
  DROP CONSTRAINT IF EXISTS agent_sessions_agent_type_check;

ALTER TABLE public.agent_sessions
  ADD CONSTRAINT agent_sessions_agent_type_check
  CHECK (agent_type IN ('BI', 'AI', 'GX', 'COMPETITIVE'));

-- =====================================================
-- 2. Add agent_type to chat_messages
-- =====================================================
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS agent_type TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_messages_agent_type
  ON public.chat_messages(agent_type);

-- =====================================================
-- 3. Competitive Analyses Table
--    Stores saved competitive analyses with structured data
-- =====================================================
CREATE TABLE IF NOT EXISTS public.competitive_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  session_id UUID REFERENCES public.agent_sessions(id) ON DELETE SET NULL,

  -- Analysis subject
  company TEXT NOT NULL,
  industry TEXT,
  location TEXT,
  scope TEXT DEFAULT 'local' CHECK (scope IN ('local', 'regional', 'national', 'global')),

  -- Analysis title and summary
  title TEXT NOT NULL,
  summary TEXT,

  -- Full analysis content (markdown)
  content TEXT NOT NULL,

  -- Structured data extracted from analysis (JSON)
  structured_data JSONB DEFAULT '{}',
  -- Example structure:
  -- {
  --   "competitors": [
  --     { "name": "...", "location": "...", "rating": 4.5, "strengths": [...], "weaknesses": [...] }
  --   ],
  --   "brand_scores": { "quality": 8, "pricing": 6, "service": 9 },
  --   "gaps": ["Geographic gap in North region", "Price gap in budget segment"],
  --   "locations": { "local": 5, "regional": 12, "national": 45 }
  -- }

  -- Status
  status TEXT DEFAULT 'completed' CHECK (status IN ('generating', 'completed', 'failed')),

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_competitive_analyses_user
  ON public.competitive_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_competitive_analyses_workspace
  ON public.competitive_analyses(workspace_id);
CREATE INDEX IF NOT EXISTS idx_competitive_analyses_company
  ON public.competitive_analyses(company);
CREATE INDEX IF NOT EXISTS idx_competitive_analyses_created
  ON public.competitive_analyses(created_at DESC);

-- RLS
ALTER TABLE public.competitive_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own analyses"
ON public.competitive_analyses FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can create their own analyses"
ON public.competitive_analyses FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own analyses"
ON public.competitive_analyses FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own analyses"
ON public.competitive_analyses FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Grant permissions
GRANT ALL ON public.competitive_analyses TO authenticated;
GRANT ALL ON public.competitive_analyses TO service_role;
