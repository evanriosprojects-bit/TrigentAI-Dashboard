-- =====================================================
-- TrigentAI Agent Schema Migration
-- Created: 2026-02-02
-- 
-- This migration creates:
-- 1. Storage bucket for user files
-- 2. Chat messages table
-- 3. Generated images table
-- 4. Agent sessions table
-- 5. User files table
-- =====================================================

-- =====================================================
-- STORAGE BUCKETS
-- =====================================================

-- Create storage bucket for user file uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'user-files',
  'user-files',
  false,
  52428800, -- 50MB max file size
  ARRAY['application/pdf', 'text/plain', 'text/csv', 'application/json', 
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'image/png', 'image/jpeg', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Create storage bucket for generated images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'generated-images',
  'generated-images',
  true, -- Public so images can be displayed
  10485760, -- 10MB max
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- =====================================================
-- RLS POLICIES FOR STORAGE
-- =====================================================

-- User files bucket policies
CREATE POLICY "Users can upload their own files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user-files' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can view their own files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'user-files' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-files' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Generated images bucket policies (public read, authenticated write)
CREATE POLICY "Anyone can view generated images"
ON storage.objects FOR SELECT
USING (bucket_id = 'generated-images');

CREATE POLICY "Authenticated users can upload generated images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'generated-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- =====================================================
-- AGENT SESSIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.agent_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  
  -- Session metadata
  agent_type TEXT NOT NULL CHECK (agent_type IN ('BI', 'AI', 'GX')),
  title TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'deleted')),
  
  -- Counters
  message_count INTEGER DEFAULT 0,
  file_count INTEGER DEFAULT 0,
  image_count INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_agent_sessions_user ON public.agent_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_agent_sessions_workspace ON public.agent_sessions(workspace_id);
CREATE INDEX IF NOT EXISTS idx_agent_sessions_type ON public.agent_sessions(agent_type);
CREATE INDEX IF NOT EXISTS idx_agent_sessions_status ON public.agent_sessions(status);

-- RLS
ALTER TABLE public.agent_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own sessions"
ON public.agent_sessions FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can create their own sessions"
ON public.agent_sessions FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own sessions"
ON public.agent_sessions FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own sessions"
ON public.agent_sessions FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- =====================================================
-- CHAT MESSAGES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.agent_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Message content
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  -- Example metadata:
  -- {
  --   "model": "gemini-2.0-flash",
  --   "tokens_used": 150,
  --   "latency_ms": 1200,
  --   "referenced_files": ["file_id_1", "file_id_2"],
  --   "generated_images": ["image_id_1"]
  -- }
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON public.chat_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_user ON public.chat_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON public.chat_messages(created_at DESC);

-- RLS
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own messages"
ON public.chat_messages FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can create their own messages"
ON public.chat_messages FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- =====================================================
-- USER FILES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.user_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.agent_sessions(id) ON DELETE SET NULL,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  
  -- File information
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL, -- MIME type
  file_size INTEGER NOT NULL, -- bytes
  storage_path TEXT NOT NULL, -- Path in storage bucket
  
  -- Processing status
  processing_status TEXT DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')),
  extracted_text TEXT, -- For document indexing
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  -- Example: { "pages": 5, "word_count": 1500, "language": "en" }
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_files_user ON public.user_files(user_id);
CREATE INDEX IF NOT EXISTS idx_user_files_session ON public.user_files(session_id);
CREATE INDEX IF NOT EXISTS idx_user_files_workspace ON public.user_files(workspace_id);
CREATE INDEX IF NOT EXISTS idx_user_files_status ON public.user_files(processing_status);

-- RLS
ALTER TABLE public.user_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own files"
ON public.user_files FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can upload their own files"
ON public.user_files FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own files"
ON public.user_files FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own files"
ON public.user_files FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- =====================================================
-- GENERATED IMAGES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.generated_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.agent_sessions(id) ON DELETE SET NULL,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  message_id UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL,
  
  -- Image information
  prompt TEXT NOT NULL, -- The prompt used to generate
  storage_path TEXT NOT NULL, -- Path in storage bucket
  public_url TEXT, -- Public URL for display
  
  -- Generation metadata
  model TEXT NOT NULL, -- e.g., 'imagen-3', 'nano-banana'
  width INTEGER,
  height INTEGER,
  aspect_ratio TEXT,
  generation_params JSONB DEFAULT '{}',
  -- Example: { "seed": 12345, "guidance_scale": 7.5, "steps": 50 }
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_generated_images_user ON public.generated_images(user_id);
CREATE INDEX IF NOT EXISTS idx_generated_images_session ON public.generated_images(session_id);
CREATE INDEX IF NOT EXISTS idx_generated_images_workspace ON public.generated_images(workspace_id);
CREATE INDEX IF NOT EXISTS idx_generated_images_created ON public.generated_images(created_at DESC);

-- RLS
ALTER TABLE public.generated_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own images"
ON public.generated_images FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can create their own images"
ON public.generated_images FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own images"
ON public.generated_images FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- =====================================================
-- TRIGGER TO UPDATE SESSION COUNTERS
-- =====================================================

CREATE OR REPLACE FUNCTION update_session_message_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.agent_sessions 
    SET message_count = message_count + 1,
        last_activity_at = NOW(),
        updated_at = NOW()
    WHERE id = NEW.session_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_update_message_count
AFTER INSERT ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION update_session_message_count();

CREATE OR REPLACE FUNCTION update_session_file_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.agent_sessions 
    SET file_count = file_count + 1,
        last_activity_at = NOW(),
        updated_at = NOW()
    WHERE id = NEW.session_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.agent_sessions 
    SET file_count = GREATEST(file_count - 1, 0),
        updated_at = NOW()
    WHERE id = OLD.session_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_update_file_count
AFTER INSERT OR DELETE ON public.user_files
FOR EACH ROW
EXECUTE FUNCTION update_session_file_count();

CREATE OR REPLACE FUNCTION update_session_image_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.agent_sessions 
    SET image_count = image_count + 1,
        last_activity_at = NOW(),
        updated_at = NOW()
    WHERE id = NEW.session_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.agent_sessions 
    SET image_count = GREATEST(image_count - 1, 0),
        updated_at = NOW()
    WHERE id = OLD.session_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_update_image_count
AFTER INSERT OR DELETE ON public.generated_images
FOR EACH ROW
EXECUTE FUNCTION update_session_image_count();

-- =====================================================
-- GRANT PERMISSIONS
-- =====================================================

GRANT ALL ON public.agent_sessions TO authenticated;
GRANT ALL ON public.chat_messages TO authenticated;
GRANT ALL ON public.user_files TO authenticated;
GRANT ALL ON public.generated_images TO authenticated;
