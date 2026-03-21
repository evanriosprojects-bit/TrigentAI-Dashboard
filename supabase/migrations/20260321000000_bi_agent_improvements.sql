-- =====================================================
-- BI Agent Improvements Migration
-- Created: 2026-03-21
--
-- Changes:
-- 1. Add session_memory to agent_sessions for persistent context
-- 2. Add file_summary to user_files for AI-generated summaries
-- 3. Increase storage bucket size limits to 100MB
-- 4. Ensure agent-files bucket exists with correct settings
-- =====================================================

-- Add session_memory column to agent_sessions
ALTER TABLE public.agent_sessions
  ADD COLUMN IF NOT EXISTS session_memory TEXT,
  ADD COLUMN IF NOT EXISTS memory_updated_at TIMESTAMPTZ;

-- Add file_summary column to user_files for AI-generated summaries
ALTER TABLE public.user_files
  ADD COLUMN IF NOT EXISTS file_summary TEXT;

-- Increase agent-files bucket to 100MB (create if not exists)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'agent-files',
  'agent-files',
  false,
  104857600, -- 100MB
  ARRAY[
    'text/plain', 'text/csv', 'text/tab-separated-values',
    'application/json', 'application/pdf',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/markdown', 'application/xml', 'text/xml'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Also update user-files bucket to 100MB
UPDATE storage.buckets SET file_size_limit = 104857600 WHERE id = 'user-files';

-- RLS policies for agent-files bucket (if not already present)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Agent files: users upload own files'
  ) THEN
    CREATE POLICY "Agent files: users upload own files"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'agent-files'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Agent files: users view own files'
  ) THEN
    CREATE POLICY "Agent files: users view own files"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
      bucket_id = 'agent-files'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Agent files: users delete own files'
  ) THEN
    CREATE POLICY "Agent files: users delete own files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'agent-files'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  END IF;
END $$;

-- Service role can access all agent-files (for server-side content fetching)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Agent files: service role full access'
  ) THEN
    CREATE POLICY "Agent files: service role full access"
    ON storage.objects FOR ALL
    TO service_role
    USING (bucket_id = 'agent-files');
  END IF;
END $$;

-- Index for session_memory lookups
CREATE INDEX IF NOT EXISTS idx_agent_sessions_memory ON public.agent_sessions(id)
  WHERE session_memory IS NOT NULL;
