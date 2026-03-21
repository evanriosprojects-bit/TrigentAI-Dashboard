// Edge Function: Send marketing / welcome email via SendGrid
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const FROM_EMAIL = 'contact@trigentai.com'
const FROM_NAME = 'TrigentAI'

// ─── Email Templates ──────────────────────────────────────────────────────────

function buildWelcomeEmail(firstName: string, email: string) {
  return {
    to: email,
    subject: `Welcome to TrigentAI, ${firstName}! 🚀`,
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to TrigentAI</title>
</head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#4F46E5 0%,#7C3AED 100%);padding:40px 48px;text-align:center;">
              <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:-0.5px;">TrigentAI</h1>
              <p style="margin:8px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">Your AI-Powered Business Intelligence Platform</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:48px;">
              <h2 style="margin:0 0 16px;color:#1e1e2e;font-size:24px;font-weight:700;">Welcome aboard, ${firstName}! 🎉</h2>
              <p style="margin:0 0 24px;color:#4a4a6a;font-size:16px;line-height:1.6;">
                We're thrilled to have you join TrigentAI. You now have access to a powerful suite of AI agents designed to supercharge your business decisions.
              </p>

              <!-- Feature Grid -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 32px;">
                <tr>
                  <td width="48%" style="background:#f8f7ff;border-radius:10px;padding:20px;vertical-align:top;">
                    <div style="font-size:28px;margin-bottom:10px;">📊</div>
                    <h3 style="margin:0 0 6px;color:#1e1e2e;font-size:15px;font-weight:700;">BI Agent</h3>
                    <p style="margin:0;color:#6b7280;font-size:13px;line-height:1.5;">Query your data with natural language and get instant insights.</p>
                  </td>
                  <td width="4%"></td>
                  <td width="48%" style="background:#f8f7ff;border-radius:10px;padding:20px;vertical-align:top;">
                    <div style="font-size:28px;margin-bottom:10px;">🔍</div>
                    <h3 style="margin:0 0 6px;color:#1e1e2e;font-size:15px;font-weight:700;">Competitive Intelligence</h3>
                    <p style="margin:0;color:#6b7280;font-size:13px;line-height:1.5;">Monitor competitors and market trends automatically.</p>
                  </td>
                </tr>
                <tr><td colspan="3" style="height:12px;"></td></tr>
                <tr>
                  <td width="48%" style="background:#f8f7ff;border-radius:10px;padding:20px;vertical-align:top;">
                    <div style="font-size:28px;margin-bottom:10px;">✍️</div>
                    <h3 style="margin:0 0 6px;color:#1e1e2e;font-size:15px;font-weight:700;">AI Content</h3>
                    <p style="margin:0;color:#6b7280;font-size:13px;line-height:1.5;">Generate on-brand content and social posts in seconds.</p>
                  </td>
                  <td width="4%"></td>
                  <td width="48%" style="background:#f8f7ff;border-radius:10px;padding:20px;vertical-align:top;">
                    <div style="font-size:28px;margin-bottom:10px;">🤝</div>
                    <h3 style="margin:0 0 6px;color:#1e1e2e;font-size:15px;font-weight:700;">GX Agent</h3>
                    <p style="margin:0;color:#6b7280;font-size:13px;line-height:1.5;">Deliver exceptional customer experiences with AI assistance.</p>
                  </td>
                </tr>
              </table>

              <!-- CTA -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 32px;">
                <tr>
                  <td align="center">
                    <a href="https://trigentai.com/dashboard" style="display:inline-block;background:linear-gradient(135deg,#4F46E5 0%,#7C3AED 100%);color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:16px 40px;border-radius:8px;letter-spacing:0.2px;">
                      Go to Your Dashboard →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;color:#4a4a6a;font-size:15px;line-height:1.6;">
                Your free trial gives you full access for <strong>14 days</strong>. No credit card required to get started.
              </p>
              <p style="margin:0;color:#4a4a6a;font-size:15px;line-height:1.6;">
                Need help? Just reply to this email — we read every message.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8f7ff;padding:24px 48px;text-align:center;">
              <p style="margin:0 0 8px;color:#9ca3af;font-size:12px;">
                © 2026 TrigentAI · <a href="https://trigentai.com" style="color:#7C3AED;text-decoration:none;">trigentai.com</a>
              </p>
              <p style="margin:0;color:#9ca3af;font-size:12px;">
                You received this because you created a TrigentAI account.<br />
                <a href="https://trigentai.com/unsubscribe" style="color:#9ca3af;">Unsubscribe</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
    text: `Welcome to TrigentAI, ${firstName}!

We're thrilled to have you join us. Here's what you can do with TrigentAI:

• BI Agent — Query your data with natural language
• Competitive Intelligence — Monitor competitors automatically
• AI Content — Generate on-brand content in seconds
• GX Agent — Deliver exceptional customer experiences

Your free trial gives you full access for 14 days. No credit card required.

Go to your dashboard: https://trigentai.com/dashboard

Need help? Just reply to this email.

— The TrigentAI Team
contact@trigentai.com
`,
  }
}

// ─── SendGrid Sender ──────────────────────────────────────────────────────────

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
      { type: 'text/html', value: html },
    ],
  }

  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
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
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')

    const { emailType = 'welcome', overrideEmail } = await req.json().catch(() => ({}))

    // Fetch user profile
    const { data: dbUser } = await supabaseClient
      .from('users')
      .select('full_name, preferred_name, email')
      .eq('auth_id', user.id)
      .single()

    const toEmail = overrideEmail ?? dbUser?.email ?? user.email ?? ''
    const firstName = dbUser?.preferred_name ?? dbUser?.full_name?.split(' ')[0] ?? 'there'

    if (!toEmail) throw new Error('No recipient email address found')

    // Check if this email type was already sent (idempotency) — non-fatal if table missing
    try {
      const { data: alreadySent } = await supabaseClient
        .from('email_log')
        .select('id')
        .eq('user_id', user.id)
        .eq('email_type', emailType)
        .maybeSingle()

      if (alreadySent) {
        return new Response(
          JSON.stringify({ success: true, skipped: true, message: 'Email already sent' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
        )
      }
    } catch (_) { /* email_log table may not exist yet — proceed */ }

    // Build and send the email
    let emailContent
    if (emailType === 'welcome') {
      emailContent = buildWelcomeEmail(firstName, toEmail)
    } else {
      throw new Error(`Unknown emailType: ${emailType}`)
    }

    const result = await sendViaSendGrid(
      emailContent.to,
      emailContent.subject,
      emailContent.html,
      emailContent.text,
    )

    if (!result.ok) {
      throw new Error(`SendGrid error ${result.status}: ${result.body}`)
    }

    // Log sent email — non-fatal if email_log table hasn't been created yet
    try {
      await supabaseClient
        .from('email_log')
        .insert({
          user_id: user.id,
          email_type: emailType,
          to_email: toEmail,
          subject: emailContent.subject,
          sent_at: new Date().toISOString(),
        })
    } catch (_) { console.warn('email_log insert skipped — table may not exist') }

    return new Response(
      JSON.stringify({ success: true, message: `${emailType} email sent to ${toEmail}` }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (error) {
    console.error('send-marketing-email error:', error.message)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
