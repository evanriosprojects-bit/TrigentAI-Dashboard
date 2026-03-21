// Edge Function: TrigentAI Marketing Email System (SendGrid)
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  templateWelcome,
  templateGetStarted,
  templateBIAgent,
  templateCompetitiveIntel,
  templateTrialEnding,
} from './templates.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const FROM_EMAIL = 'contact@trigentai.com'
const FROM_NAME  = 'TrigentAI'

// ─── Email type registry ──────────────────────────────────────────────────────

type EmailType = 'welcome' | 'get-started' | 'bi-agent' | 'competitive-intel' | 'trial-ending'

function buildEmail(type: EmailType, firstName: string, email: string, meta: Record<string, any> = {}) {
  switch (type) {
    case 'welcome':           return templateWelcome(firstName, email)
    case 'get-started':       return templateGetStarted(firstName)
    case 'bi-agent':          return templateBIAgent(firstName)
    case 'competitive-intel': return templateCompetitiveIntel(firstName)
    case 'trial-ending':      return templateTrialEnding(firstName, meta.daysLeft ?? 2)
    default: throw new Error(`Unknown emailType: ${type}`)
  }
}

// ─── SendGrid sender ──────────────────────────────────────────────────────────

async function sendViaSendGrid(
  toEmail: string,
  subject: string,
  html: string,
  text: string,
): Promise<{ ok: boolean; status: number; body: string }> {
  const apiKey = Deno.env.get('SENDGRID_API_KEY')
  if (!apiKey) throw new Error('SENDGRID_API_KEY secret is not set')

  const payload = {
    personalizations: [{ to: [{ email: toEmail }] }],
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject,
    content: [
      { type: 'text/plain', value: text },
      { type: 'text/html',  value: html  },
    ],
  }

  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const body = res.ok ? '' : await res.text()
  return { ok: res.ok, status: res.status, body }
}

// ─── Handler ──────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Missing authorization header')

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL')      ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')

    const body = await req.json().catch(() => ({}))
    const emailType: EmailType = body.emailType ?? 'welcome'
    const overrideEmail: string | undefined = body.overrideEmail
    const meta: Record<string, any> = body.meta ?? {}

    // Resolve recipient and name
    const { data: dbUser } = await supabaseClient
      .from('users')
      .select('full_name, preferred_name, email')
      .eq('auth_id', user.id)
      .single()

    const toEmail    = overrideEmail ?? dbUser?.email ?? user.email ?? ''
    const firstName  = dbUser?.preferred_name ?? dbUser?.full_name?.split(' ')[0] ?? 'there'

    if (!toEmail) throw new Error('No recipient email address found')

    // Idempotency check (non-fatal if email_log table not yet created)
    try {
      const { data: already } = await supabaseClient
        .from('email_log')
        .select('id')
        .eq('user_id', user.id)
        .eq('email_type', emailType)
        .maybeSingle()

      if (already) {
        return new Response(
          JSON.stringify({ success: true, skipped: true, message: 'Email already sent' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
        )
      }
    } catch (_) { /* table may not exist yet */ }

    // Build and send
    const { subject, html, text } = buildEmail(emailType, firstName, toEmail, meta)
    const result = await sendViaSendGrid(toEmail, subject, html, text)

    if (!result.ok) {
      throw new Error(`SendGrid error ${result.status}: ${result.body}`)
    }

    // Log (non-fatal)
    try {
      await supabaseClient.from('email_log').insert({
        user_id:    user.id,
        email_type: emailType,
        to_email:   toEmail,
        subject,
        sent_at:    new Date().toISOString(),
      })
    } catch (_) { console.warn('email_log insert skipped') }

    return new Response(
      JSON.stringify({ success: true, message: `${emailType} email sent to ${toEmail}` }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (err) {
    console.error('send-marketing-email error:', err.message)
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
