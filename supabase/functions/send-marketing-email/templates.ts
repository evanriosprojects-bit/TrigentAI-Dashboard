// TrigentAI Email Templates
// Brand: Indigo #4F46E5 → Violet #7C3AED | Minimal | No emoji | Arial/Helvetica
// Logo: https://trigentai.com/Trigent%20AI%20Logo.svg

const SITE   = 'https://trigentai.com'
const LOGO   = 'https://trigentai.com/Trigent%20AI%20Logo.svg'

// ─── Brand tokens ─────────────────────────────────────────────────────────────
const P = '#4F46E5'  // indigo
const V = '#7C3AED'  // violet
const D = '#0A0A14'  // near-black
const B = '#3D3D50'  // body text
const G = '#6B7280'  // muted

// ─── Shared shell ─────────────────────────────────────────────────────────────

function shell(body: string, preview = ''): string {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<title>TrigentAI</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
*{box-sizing:border-box;}
body,html{margin:0;padding:0;width:100%;background:#F0EFF8;}
body{font-family:Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}
table{border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;}
img{border:0;display:block;max-width:100%;-ms-interpolation-mode:bicubic;}
a{color:${P};text-decoration:none;}
.card{background:#FFFFFF;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.04),0 8px 24px rgba(79,70,229,0.06);}
@media(max-width:620px){
  .card{border-radius:12px!important;}
  .body-pad{padding:36px 28px!important;}
  .hero-pad{padding:44px 28px!important;}
  .hide-sm{display:none!important;}
  h1{font-size:28px!important;}
  h2{font-size:22px!important;}
}
</style>
</head>
<body>
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;color:#F0EFF8;line-height:1px;">${preview}&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;&#8203;</div>
<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#F0EFF8;">
<tr><td align="center" style="padding:32px 16px 48px;">
<table class="card" width="580" cellpadding="0" cellspacing="0" role="presentation" style="max-width:580px;width:100%;">
${body}
</table>
</td></tr>
</table>
</body>
</html>`
}

// ─── Logo header block ────────────────────────────────────────────────────────

function logoHeader(): string {
  return `<tr>
  <td style="padding:32px 48px 28px;border-bottom:1px solid #EEECF8;" class="body-pad">
    <table cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td>
          <!--[if mso]><table cellpadding="0" cellspacing="0"><tr><td style="width:36px;height:36px;background:linear-gradient(135deg,#4F46E5,#7C3AED);border-radius:8px;text-align:center;vertical-align:middle;"><span style="color:#fff;font-size:18px;font-weight:700;font-family:Arial,Helvetica,sans-serif;">T</span></td></tr></table><![endif]-->
          <!--[if !mso]><!-->
          <img src="${LOGO}" alt="TrigentAI" width="36" height="36" style="width:36px;height:36px;border-radius:8px;display:block;" />
          <!--<![endif]-->
        </td>
        <td style="padding-left:10px;vertical-align:middle;">
          <span style="font-size:15px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;letter-spacing:-0.2px;">TrigentAI</span>
        </td>
      </tr>
    </table>
  </td>
</tr>`
}

// ─── CTA button ───────────────────────────────────────────────────────────────

function btn(label: string, url: string): string {
  return `<table cellpadding="0" cellspacing="0" role="presentation">
  <tr>
    <td style="border-radius:8px;background:${P};">
      <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${url}" style="height:44px;v-text-anchor:middle;width:180px;" arcsize="18%" strokecolor="${P}" fillcolor="${P}"><w:anchorlock/><center style="color:#fff;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;">${label}</center></v:roundrect><![endif]-->
      <!--[if !mso]><!-->
      <a href="${url}" style="display:inline-block;padding:13px 28px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;text-decoration:none;border-radius:8px;background:${P};mso-hide:all;">${label}</a>
      <!--<![endif]-->
    </td>
  </tr>
</table>`
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function foot(unsub = `${SITE}/unsubscribe`): string {
  return `<tr>
  <td style="padding:28px 48px 36px;border-top:1px solid #EEECF8;text-align:center;" class="body-pad">
    <p style="margin:0 0 6px;font-size:12px;color:#B0ABCC;font-family:Arial,Helvetica,sans-serif;">TrigentAI &mdash; AI-Powered Business Intelligence</p>
    <p style="margin:0 0 6px;font-size:12px;font-family:Arial,Helvetica,sans-serif;">
      <a href="${SITE}" style="color:#B0ABCC;text-decoration:none;">${SITE}</a>
      <span style="color:#D0CBEA;"> &middot; </span>
      <a href="mailto:contact@trigentai.com" style="color:#B0ABCC;text-decoration:none;">contact@trigentai.com</a>
    </p>
    <p style="margin:0;font-size:11px;color:#C8C3E0;font-family:Arial,Helvetica,sans-serif;">
      You received this because you created a TrigentAI account &middot;
      <a href="${unsub}" style="color:#C8C3E0;text-decoration:underline;">Unsubscribe</a>
    </p>
  </td>
</tr>`
}

// ─── Template 1: Welcome ──────────────────────────────────────────────────────

export function templateWelcome(firstName: string, email: string) {
  const subject = `Welcome to TrigentAI, ${firstName}`
  const preview = `Your AI business intelligence suite is live and ready.`

  const html = shell(`
${logoHeader()}

<!-- Hero gradient band -->
<tr>
  <td style="background:linear-gradient(145deg,#3730A3 0%,${P} 40%,${V} 100%);padding:52px 48px 48px;" class="hero-pad">
    <h1 style="margin:0 0 16px;font-size:34px;font-weight:800;color:#ffffff;font-family:Arial,Helvetica,sans-serif;line-height:1.15;letter-spacing:-0.5px;">
      Welcome, ${firstName}.
    </h1>
    <p style="margin:0;font-size:16px;color:rgba(255,255,255,0.78);font-family:Arial,Helvetica,sans-serif;line-height:1.65;max-width:430px;">
      Your workspace is live. Four AI agents are standing by to turn your raw data into decisions that matter.
    </p>
  </td>
</tr>

<!-- Body -->
<tr>
  <td style="padding:44px 48px 0;" class="body-pad">
    <p style="margin:0 0 32px;font-size:15px;color:${B};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
      Most teams spend more time collecting data than acting on it. TrigentAI flips that. Each agent is purpose-built for a specific job, and they work the moment you open them.
    </p>

    <!-- Four agents -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:36px;">
      <tr>
        <td style="padding:0 0 10px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td width="3" style="background:${P};border-radius:2px;">&nbsp;</td>
              <td style="padding:14px 18px;background:#F7F6FD;border-radius:0 9px 9px 0;">
                <p style="margin:0 0 3px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">BI Agent</p>
                <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Ask anything about your data in plain English. Get answers as charts instantly.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:0 0 10px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td width="3" style="background:${V};border-radius:2px;">&nbsp;</td>
              <td style="padding:14px 18px;background:#F7F6FD;border-radius:0 9px 9px 0;">
                <p style="margin:0 0 3px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Competitive Intelligence</p>
                <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Track competitors, market shifts, and opportunities automatically.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:0 0 10px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td width="3" style="background:#6366F1;border-radius:2px;">&nbsp;</td>
              <td style="padding:14px 18px;background:#F7F6FD;border-radius:0 9px 9px 0;">
                <p style="margin:0 0 3px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">AI Content</p>
                <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Generate on-brand content, posts, and campaigns in seconds.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td width="3" style="background:#8B5CF6;border-radius:2px;">&nbsp;</td>
              <td style="padding:14px 18px;background:#F7F6FD;border-radius:0 9px 9px 0;">
                <p style="margin:0 0 3px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">GX Agent</p>
                <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Deliver smarter customer experiences with real-time AI reasoning.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <p style="margin:0 0 28px;font-size:15px;color:${B};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
      You have 14 days of full, unrestricted access. The fastest way to see what TrigentAI can do is to open the BI Agent and ask it a real question about your business.
    </p>

    ${btn('Open Your Dashboard', `${SITE}/dashboard`)}

    <p style="margin:28px 0 44px;font-size:13px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">
      Questions before you start? Reply directly to this email. We read every message.
    </p>
  </td>
</tr>

${foot()}
`, preview)

  const text = `Welcome to TrigentAI, ${firstName}.\n\nYour workspace is live.\n\nFour AI agents are ready:\n- BI Agent: Ask anything about your data in plain English\n- Competitive Intelligence: Track competitors automatically\n- AI Content: Generate on-brand content in seconds\n- GX Agent: Smarter customer experiences\n\nYou have 14 days of full access.\n\nOpen your dashboard: ${SITE}/dashboard\n\nReply to this email with any questions.\n\n— The TrigentAI Team\ncontact@trigentai.com`

  return { subject, html, text }
}

// ─── Template 2: Day 1 — Get Started ─────────────────────────────────────────

export function templateGetStarted(firstName: string) {
  const subject = `Start here — your first insight is three minutes away`
  const preview = `Connect data, ask a question, get an answer. That is it.`

  const html = shell(`
${logoHeader()}

<tr>
  <td style="padding:44px 48px 0;" class="body-pad">
    <p style="margin:0 0 8px;font-size:11px;font-weight:700;color:${P};font-family:Arial,Helvetica,sans-serif;letter-spacing:1.5px;text-transform:uppercase;">Getting Started</p>
    <h2 style="margin:0 0 16px;font-size:28px;font-weight:800;color:${D};font-family:Arial,Helvetica,sans-serif;line-height:1.2;letter-spacing:-0.4px;">
      Three steps to your first insight.
    </h2>
    <p style="margin:0 0 36px;font-size:15px;color:${B};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
      ${firstName}, most users see a meaningful result within minutes of signing in. Here is the exact path.
    </p>

    <!-- Steps -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:36px;">
      <tr>
        <td style="padding-bottom:24px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td style="vertical-align:top;width:40px;">
                <div style="width:32px;height:32px;border-radius:50%;background:${P};text-align:center;line-height:32px;font-size:13px;font-weight:700;color:#fff;font-family:Arial,Helvetica,sans-serif;">1</div>
              </td>
              <td style="padding-left:14px;vertical-align:top;">
                <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Connect a data source</p>
                <p style="margin:0;font-size:13px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Google Sheets, a SQL database, or a CSV file. TrigentAI works with data you already have.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding-bottom:24px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td style="vertical-align:top;width:40px;">
                <div style="width:32px;height:32px;border-radius:50%;background:${V};text-align:center;line-height:32px;font-size:13px;font-weight:700;color:#fff;font-family:Arial,Helvetica,sans-serif;">2</div>
              </td>
              <td style="padding-left:14px;vertical-align:top;">
                <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Ask the BI Agent a question</p>
                <p style="margin:0;font-size:13px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Type it in plain English. "What were my top revenue sources last month?" works perfectly.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td style="vertical-align:top;width:40px;">
                <div style="width:32px;height:32px;border-radius:50%;background:#6366F1;text-align:center;line-height:32px;font-size:13px;font-weight:700;color:#fff;font-family:Arial,Helvetica,sans-serif;">3</div>
              </td>
              <td style="padding-left:14px;vertical-align:top;">
                <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Share or export the insight</p>
                <p style="margin:0;font-size:13px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Download the chart, copy it, or share directly from the dashboard. No reformatting needed.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Numbers strip -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:36px;border:1px solid #EEECF8;border-radius:10px;background:#F7F6FD;">
      <tr>
        <td width="33%" style="padding:20px 16px;text-align:center;border-right:1px solid #EEECF8;">
          <p style="margin:0 0 4px;font-size:24px;font-weight:800;color:${P};font-family:Arial,Helvetica,sans-serif;letter-spacing:-0.5px;">4x</p>
          <p style="margin:0;font-size:10px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.6px;">Faster analysis</p>
        </td>
        <td width="33%" style="padding:20px 16px;text-align:center;border-right:1px solid #EEECF8;">
          <p style="margin:0 0 4px;font-size:24px;font-weight:800;color:${V};font-family:Arial,Helvetica,sans-serif;letter-spacing:-0.5px;">3 min</p>
          <p style="margin:0;font-size:10px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.6px;">To first insight</p>
        </td>
        <td width="34%" style="padding:20px 16px;text-align:center;">
          <p style="margin:0 0 4px;font-size:24px;font-weight:800;color:#6366F1;font-family:Arial,Helvetica,sans-serif;letter-spacing:-0.5px;">Zero</p>
          <p style="margin:0;font-size:10px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.6px;">SQL needed</p>
        </td>
      </tr>
    </table>

    ${btn('Open the BI Agent', `${SITE}/dashboard`)}
    <p style="margin:28px 0 44px;font-size:13px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Stuck on setup? Reply to this email and we will walk you through it.</p>
  </td>
</tr>

${foot()}
`, preview)

  const text = `${firstName},\n\nThree steps to your first insight:\n\n1. Connect a data source (Google Sheets, CSV, or SQL)\n2. Ask the BI Agent a question in plain English\n3. Share or export the result\n\nMost users see a meaningful result within minutes.\n\nOpen the BI Agent: ${SITE}/dashboard\n\nStuck on setup? Reply to this email.\n\n— The TrigentAI Team`

  return { subject, html, text }
}

// ─── Template 3: Day 3 — BI Agent Spotlight ──────────────────────────────────

export function templateBIAgent(firstName: string) {
  const subject = `Ask your data anything — no SQL required`
  const preview = `The BI Agent turns raw data into answers. No analyst. No SQL. No waiting.`

  const html = shell(`
${logoHeader()}

<tr>
  <td style="padding:44px 48px 0;" class="body-pad">
    <p style="margin:0 0 8px;font-size:11px;font-weight:700;color:${P};font-family:Arial,Helvetica,sans-serif;letter-spacing:1.5px;text-transform:uppercase;">BI Agent</p>
    <h2 style="margin:0 0 16px;font-size:30px;font-weight:800;color:${D};font-family:Arial,Helvetica,sans-serif;line-height:1.15;letter-spacing:-0.5px;">
      Your data should answer<br/>questions, not create them.
    </h2>
    <p style="margin:0 0 32px;font-size:15px;color:${B};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
      ${firstName}, the average analyst takes days to answer a question that the BI Agent answers in seconds. Connect your data once. Ask everything you need to know. Get charts you can act on immediately.
    </p>

    <!-- Example queries block -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:32px;border-radius:10px;overflow:hidden;border:1px solid #EEECF8;">
      <tr>
        <td style="padding:20px 22px;background:#F7F6FD;border-bottom:1px solid #EEECF8;">
          <p style="margin:0;font-size:10px;font-weight:700;color:${P};font-family:Arial,Helvetica,sans-serif;letter-spacing:1.2px;text-transform:uppercase;">Questions the BI Agent answers instantly</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 22px;background:#FFFFFF;border-bottom:1px solid #EEECF8;">
          <p style="margin:0;font-size:13px;color:#374151;font-family:Georgia,'Times New Roman',serif;font-style:italic;line-height:1.5;">"What were our top 5 revenue sources this quarter?"</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 22px;background:#FFFFFF;border-bottom:1px solid #EEECF8;">
          <p style="margin:0;font-size:13px;color:#374151;font-family:Georgia,'Times New Roman',serif;font-style:italic;line-height:1.5;">"Which customer segment has the highest churn rate?"</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 22px;background:#FFFFFF;">
          <p style="margin:0;font-size:13px;color:#374151;font-family:Georgia,'Times New Roman',serif;font-style:italic;line-height:1.5;">"Compare month-over-month growth across all regions."</p>
        </td>
      </tr>
    </table>

    <p style="margin:0 0 32px;font-size:15px;color:${B};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
      Answers arrive as visual charts ready to download or share. No reformatting. No waiting for the data team.
    </p>

    <!-- Two-column value props -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:36px;">
      <tr>
        <td width="50%" style="padding:16px 18px;background:#F7F6FD;border-radius:9px;vertical-align:top;padding-right:8px;">
          <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Multiple data sources</p>
          <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Combine Sheets, databases, and CSV files in a single query.</p>
        </td>
        <td width="4%" style="font-size:0;"> </td>
        <td width="46%" style="padding:16px 18px;background:#F7F6FD;border-radius:9px;vertical-align:top;">
          <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Export-ready charts</p>
          <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Download, share, or embed results directly from the dashboard.</p>
        </td>
      </tr>
    </table>

    ${btn('Try the BI Agent', `${SITE}/dashboard`)}
    <p style="margin:28px 0 44px;font-size:13px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">No additional setup required. It works the moment you open it.</p>
  </td>
</tr>

${foot()}
`, preview)

  const text = `${firstName},\n\nThe BI Agent answers questions your data team takes days to answer — in seconds.\n\nExamples:\n- "What were our top 5 revenue sources this quarter?"\n- "Which customer segment has the highest churn rate?"\n- "Compare month-over-month growth across all regions."\n\nAnswers arrive as charts, ready to share. No reformatting. No SQL.\n\nTry it now: ${SITE}/dashboard\n\n— The TrigentAI Team`

  return { subject, html, text }
}

// ─── Template 4: Day 7 — Competitive Intelligence ────────────────────────────

export function templateCompetitiveIntel(firstName: string) {
  const subject = `Know your market before it moves`
  const preview = `By the time you notice a competitor has changed direction, you have already lost ground.`

  const html = shell(`
${logoHeader()}

<tr>
  <td style="padding:44px 48px 0;" class="body-pad">
    <p style="margin:0 0 8px;font-size:11px;font-weight:700;color:${V};font-family:Arial,Helvetica,sans-serif;letter-spacing:1.5px;text-transform:uppercase;">Competitive Intelligence</p>
    <h2 style="margin:0 0 16px;font-size:30px;font-weight:800;color:${D};font-family:Arial,Helvetica,sans-serif;line-height:1.15;letter-spacing:-0.5px;">
      Know your market<br/>before it moves.
    </h2>
    <p style="margin:0 0 32px;font-size:15px;color:${B};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
      ${firstName}, by the time most businesses notice a competitor has changed direction, they have already lost ground. TrigentAI monitors your market continuously so you never have to.
    </p>

    <!-- Feature rows -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:32px;border:1px solid #EEECF8;border-radius:10px;overflow:hidden;">
      <tr>
        <td style="padding:16px 20px;background:#F7F6FD;border-bottom:1px solid #EEECF8;">
          <p style="margin:0 0 3px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Competitor tracking</p>
          <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Pricing changes, product launches, and news — all in one feed, updated automatically.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 20px;background:#FFFFFF;border-bottom:1px solid #EEECF8;">
          <p style="margin:0 0 3px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Market trend analysis</p>
          <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Surface trends before they become obvious. Move first, not second.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 20px;background:#F7F6FD;">
          <p style="margin:0 0 3px;font-size:13px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;">Strategic AI summaries</p>
          <p style="margin:0;font-size:12px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">AI-written briefs that tell you what the data means for your business, not just what it shows.</p>
        </td>
      </tr>
    </table>

    <!-- Blockquote -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:36px;">
      <tr>
        <td width="3" style="background:${V};border-radius:2px;">&nbsp;</td>
        <td style="padding:8px 0 8px 20px;">
          <p style="margin:0 0 8px;font-size:15px;color:#374151;font-family:Georgia,'Times New Roman',serif;font-style:italic;line-height:1.7;">"Information is cheap. Intelligence that tells you what to do next is rare."</p>
          <p style="margin:0;font-size:11px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;letter-spacing:0.3px;">The TrigentAI design principle</p>
        </td>
      </tr>
    </table>

    ${btn('Explore Competitive Intelligence', `${SITE}/dashboard`)}
    <p style="margin:28px 0 44px;font-size:13px;color:#9CA3AF;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Setup takes under two minutes. No data export or integrations required to start.</p>
  </td>
</tr>

${foot()}
`, preview)

  const text = `${firstName},\n\nBy the time most businesses notice a competitor has changed direction, they have already lost ground.\n\nTrigentAI's Competitive Intelligence agent monitors:\n- Competitor pricing, launches, and news automatically\n- Market trends before they become obvious\n- And delivers AI-written briefs that explain what to do next\n\nSetup takes under two minutes.\n\nGet started: ${SITE}/dashboard\n\n— The TrigentAI Team`

  return { subject, html, text }
}

// ─── Template 5: Day 12 — Trial Ending ───────────────────────────────────────

export function templateTrialEnding(firstName: string, daysLeft = 2) {
  const subject = `Your TrigentAI trial ends in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}`
  const preview = `Keep everything you built. Upgrade before your trial ends.`

  const html = shell(`
<!-- Urgency strip -->
<tr>
  <td style="background:${P};padding:11px;text-align:center;border-radius:16px 16px 0 0;">
    <p style="margin:0;font-size:12px;font-weight:700;color:rgba(255,255,255,0.92);font-family:Arial,Helvetica,sans-serif;letter-spacing:0.3px;">
      Your trial ends in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}
    </p>
  </td>
</tr>

${logoHeader()}

<tr>
  <td style="padding:44px 48px 0;" class="body-pad">
    <h2 style="margin:0 0 16px;font-size:28px;font-weight:800;color:${D};font-family:Arial,Helvetica,sans-serif;line-height:1.2;letter-spacing:-0.4px;">
      ${firstName}, your trial is<br/>almost over.
    </h2>
    <p style="margin:0 0 32px;font-size:15px;color:${B};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
      You have had full access to every TrigentAI agent. To keep your BI Agent, competitive monitoring, AI content tools, and GX Agent running without interruption, upgrade before your trial closes.
    </p>

    <!-- What you keep -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:36px;border:1px solid #EEECF8;border-radius:10px;background:#F7F6FD;">
      <tr>
        <td style="padding:22px 24px;">
          <p style="margin:0 0 16px;font-size:10px;font-weight:700;color:${D};font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:1px;">What you keep on a paid plan</p>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            ${[
              ['Unlimited BI Agent queries', P],
              ['Continuous competitor monitoring', V],
              ['AI content and campaign generation', '#6366F1'],
              ['GX Agent for customer intelligence', '#8B5CF6'],
              ['Priority support and onboarding', P],
            ].map(([label, color]) => `<tr>
              <td style="padding:6px 0;">
                <table cellpadding="0" cellspacing="0" role="presentation">
                  <tr>
                    <td style="width:7px;height:7px;background:${color};border-radius:50%;vertical-align:middle;">&nbsp;</td>
                    <td style="padding-left:10px;font-size:13px;color:#374151;font-family:Arial,Helvetica,sans-serif;">${label}</td>
                  </tr>
                </table>
              </td>
            </tr>`).join('')}
          </table>
        </td>
      </tr>
    </table>

    ${btn('Upgrade Your Plan', `${SITE}/dashboard`)}

    <p style="margin:24px 0 44px;font-size:14px;color:${G};font-family:Arial,Helvetica,sans-serif;line-height:1.7;">
      Not ready yet? Your data and settings are preserved for 30 days after your trial ends. Reply to this email if you have questions about pricing or need more time.
    </p>
  </td>
</tr>

${foot()}
`, preview)

  const text = `${firstName},\n\nYour TrigentAI trial ends in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.\n\nTo keep access without interruption, upgrade before your trial ends.\n\nWhat you keep:\n- Unlimited BI Agent queries\n- Continuous competitor monitoring\n- AI content and campaign generation\n- GX Agent for customer intelligence\n- Priority support\n\nUpgrade now: ${SITE}/dashboard\n\nNot ready? Your data is preserved for 30 days after trial ends.\nReply with any questions about pricing.\n\n— The TrigentAI Team\ncontact@trigentai.com`

  return { subject, html, text }
}
