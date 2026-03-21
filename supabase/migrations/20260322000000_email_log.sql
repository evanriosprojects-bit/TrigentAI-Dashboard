-- Track marketing emails sent to users (prevents duplicates)
CREATE TABLE IF NOT EXISTS public.email_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL,           -- auth.users.id
  email_type  text NOT NULL,           -- 'welcome', 'trial_ending', etc.
  to_email    text NOT NULL,
  subject     text,
  sent_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, email_type)
);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;

-- Service role can read/write; users can read their own log
CREATE POLICY "users_read_own_email_log" ON public.email_log
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "service_role_full_access" ON public.email_log
  FOR ALL USING (auth.role() = 'service_role');
