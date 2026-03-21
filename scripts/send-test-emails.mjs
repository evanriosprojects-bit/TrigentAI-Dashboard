// Send all 5 TrigentAI email templates to test address
// Run: node scripts/send-test-emails.mjs

const SENDGRID_KEY = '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'
const TO           = 'johnny@evanriosprojects.com'
const FROM_EMAIL   = 'contact@trigentai.com'
const FROM_NAME    = 'TrigentAI'
const BASE_URL     = 'https://trigentai.com'
const FIRST_NAME   = 'Johnny'

// ─── Shared design tokens ─────────────────────────────────────────────────────

const PURPLE  = '#4F46E5'
const VIOLET  = '#7C3AED'
const INDIGO  = '#6366f1'
const DARK    = '#0f0f1a'
const BODY    = '#4a4a6a'
const GRAY    = '#6b7280'
const LIGHT   = '#faf9ff'
const BORDER  = '#ede9f7'

const shell = (content, preview = '') => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>TrigentAI</title>
  <style>
    body{margin:0;padding:0;background:#f5f4fb;font-family:Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;}
    table{border-collapse:collapse;}img{border:0;display:block;}a{color:${PURPLE};}
    @media only screen and (max-width:620px){
      .wrap{width:100%!important;padding:0 12px!important;}
      .pad{padding:32px 24px!important;}
      .hero{padding:40px 24px!important;}
      .col{display:block!important;width:100%!important;}
    }
  </style>
</head>
<body>
<div style="display:none;max-height:0;overflow:hidden;color:#f5f4fb;">${preview}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
<table width="100%" cellpadding="0" cellspacing="0">
  <tr><td align="center" style="padding:32px 16px;">
    <table class="wrap" width="600" cellpadding="0" cellspacing="0">
      ${content}
    </table>
  </td></tr>
</table>
</body></html>`

const logoBar = (dark = false) => `
<tr><td style="background:${dark ? DARK : '#fff'};border-radius:12px 12px 0 0;padding:28px 48px 24px;">
  <table cellpadding="0" cellspacing="0">
    <tr>
      <td style="background:linear-gradient(135deg,${PURPLE} 0%,${VIOLET} 100%);border-radius:7px;width:30px;height:30px;text-align:center;vertical-align:middle;">
        <span style="color:#fff;font-size:15px;font-weight:700;font-family:Arial,Helvetica,sans-serif;line-height:30px;display:block;">T</span>
      </td>
      <td style="padding-left:9px;vertical-align:middle;">
        <span style="color:${dark ? 'rgba(255,255,255,0.5)' : DARK};font-size:13px;font-weight:700;font-family:Arial,Helvetica,sans-serif;letter-spacing:1.8px;text-transform:uppercase;">TRIGENT AI</span>
      </td>
    </tr>
  </table>
</td></tr>
<tr><td style="height:1px;background:${dark ? 'rgba(255,255,255,0.08)' : BORDER};"></td></tr>`

const cta = (label, url) => `
<table cellpadding="0" cellspacing="0">
  <tr>
    <td style="border-radius:7px;background:linear-gradient(135deg,${PURPLE} 0%,${VIOLET} 100%);">
      <a href="${url}" style="display:inline-block;padding:13px 30px;color:#fff;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;text-decoration:none;letter-spacing:0.2px;">${label}</a>
    </td>
  </tr>
</table>`

const foot = () => `
<tr>
  <td style="background:#fff;border-top:1px solid ${BORDER};border-radius:0 0 12px 12px;padding:24px 48px 28px;text-align:center;">
    <p style="margin:0 0 5px;font-size:12px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;">TrigentAI &mdash; AI-Powered Business Intelligence</p>
    <p style="margin:0 0 5px;font-size:12px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;">
      <a href="${BASE_URL}" style="color:#9ca3af;text-decoration:none;">${BASE_URL}</a> &middot;
      <a href="mailto:contact@trigentai.com" style="color:#9ca3af;text-decoration:none;">contact@trigentai.com</a>
    </p>
    <p style="margin:0;font-size:11px;color:#c4bdd8;font-family:Arial,Helvetica,sans-serif;">
      You received this because you created a TrigentAI account. &middot;
      <a href="${BASE_URL}/unsubscribe" style="color:#c4bdd8;text-decoration:underline;">Unsubscribe</a>
    </p>
  </td>
</tr>`

// ─── Template 1: Welcome ──────────────────────────────────────────────────────

function tplWelcome() {
  const content = `
  <tr><td style="background:#fff;border-radius:12px;box-shadow:0 2px 20px rgba(79,70,229,0.08);overflow:hidden;">
    <table width="100%" cellpadding="0" cellspacing="0">

      <!-- Hero gradient -->
      <tr><td style="background:linear-gradient(135deg,${PURPLE} 0%,${VIOLET} 100%);padding:52px 48px 48px;" class="hero">
        <table cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:rgba(255,255,255,0.18);border-radius:7px;width:30px;height:30px;text-align:center;vertical-align:middle;">
              <span style="color:#fff;font-size:14px;font-weight:700;font-family:Arial,Helvetica,sans-serif;line-height:30px;display:block;">T</span>
            </td>
            <td style="padding-left:9px;vertical-align:middle;">
              <span style="color:rgba(255,255,255,0.8);font-size:12px;font-weight:700;font-family:Arial,Helvetica,sans-serif;letter-spacing:1.8px;text-transform:uppercase;">TRIGENT AI</span>
            </td>
          </tr>
        </table>
        <h1 style="margin:36px 0 12px;color:#fff;font-size:36px;font-weight:800;font-family:Arial,Helvetica,sans-serif;line-height:1.1;letter-spacing:-0.5px;">
          Welcome, ${FIRST_NAME}.
        </h1>
        <p style="margin:0;color:rgba(255,255,255,0.78);font-size:16px;font-family:Arial,Helvetica,sans-serif;line-height:1.65;max-width:420px;">
          Your AI-powered business intelligence suite is ready. Everything you need to understand your market, your data, and your customers — in one place.
        </p>
      </td></tr>

      <!-- Body -->
      <tr><td class="pad" style="padding:44px 48px 40px;">
        <p style="margin:0 0 28px;font-size:16px;color:${BODY};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
          You now have full access to four specialized AI agents. Each one is built to save hours of manual work and surface insights that actually move the needle.
        </p>

        <!-- Feature rows -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:36px;">
          <tr><td style="padding:16px 18px;background:${LIGHT};border-radius:9px;border-left:3px solid ${PURPLE};">
            <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">BI Agent</p>
            <p style="margin:0;font-size:13px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Query your business data in plain English. No SQL. No analyst. Just answers.</p>
          </td></tr>
          <tr><td style="height:9px;"></td></tr>
          <tr><td style="padding:16px 18px;background:${LIGHT};border-radius:9px;border-left:3px solid ${VIOLET};">
            <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Competitive Intelligence</p>
            <p style="margin:0;font-size:13px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Monitor competitors, track market shifts, and spot opportunities before they close.</p>
          </td></tr>
          <tr><td style="height:9px;"></td></tr>
          <tr><td style="padding:16px 18px;background:${LIGHT};border-radius:9px;border-left:3px solid ${INDIGO};">
            <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">AI Content</p>
            <p style="margin:0;font-size:13px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Generate on-brand content, social posts, and campaigns in seconds.</p>
          </td></tr>
          <tr><td style="height:9px;"></td></tr>
          <tr><td style="padding:16px 18px;background:${LIGHT};border-radius:9px;border-left:3px solid #8b5cf6;">
            <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">GX Agent</p>
            <p style="margin:0;font-size:13px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Deliver smarter customer experiences backed by real-time AI reasoning.</p>
          </td></tr>
        </table>

        <p style="margin:0 0 28px;font-size:15px;color:${BODY};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
          Your trial gives you complete, unrestricted access for 14 days. Start with the BI Agent — it is the fastest way to see what TrigentAI can do for your business.
        </p>

        ${cta('Open Your Dashboard', `${BASE_URL}/dashboard`)}

        <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">
          Questions? Reply to this email. We read every message personally.
        </p>
      </td></tr>

      ${foot()}
    </table>
  </td></tr>`

  return {
    subject: `Welcome to TrigentAI, ${FIRST_NAME}`,
    html: shell(content, `Your TrigentAI workspace is ready, ${FIRST_NAME}`),
    text: `Welcome to TrigentAI.\n\nYour AI-powered business intelligence suite is ready.\n\nYou now have full access to:\n- BI Agent: Query your data in plain English\n- Competitive Intelligence: Monitor your market automatically\n- AI Content: Generate on-brand content in seconds\n- GX Agent: Smarter customer experiences\n\nYour trial gives you complete access for 14 days.\n\nOpen your dashboard: ${BASE_URL}/dashboard\n\nQuestions? Reply to this email.\n\n— The TrigentAI Team`,
  }
}

// ─── Template 2: Day 1 — Get Started ─────────────────────────────────────────

function tplGetStarted() {
  const content = `
  <tr><td style="background:#fff;border-radius:12px;box-shadow:0 2px 20px rgba(79,70,229,0.08);overflow:hidden;">
    <table width="100%" cellpadding="0" cellspacing="0">
      ${logoBar()}

      <tr><td class="pad" style="padding:44px 48px 40px;">
        <h2 style="margin:0 0 8px;font-size:28px;font-weight:800;color:${DARK};font-family:Arial,Helvetica,sans-serif;letter-spacing:-0.4px;">
          Your first step takes three minutes.
        </h2>
        <p style="margin:0 0 36px;font-size:16px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.65;">
          ${FIRST_NAME}, most users see their first insight within minutes of connecting data. Here is exactly how to start.
        </p>

        <!-- Steps -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
          <tr>
            <td style="vertical-align:top;width:36px;">
              <div style="width:28px;height:28px;border-radius:50%;background:${PURPLE};text-align:center;line-height:28px;">
                <span style="color:#fff;font-size:13px;font-weight:700;font-family:Arial,Helvetica,sans-serif;">1</span>
              </div>
            </td>
            <td style="padding-left:16px;padding-bottom:28px;">
              <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Connect a data source</p>
              <p style="margin:0;font-size:13px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Google Sheets, a database, or upload a CSV. TrigentAI works with what you already have.</p>
            </td>
          </tr>
          <tr>
            <td style="vertical-align:top;width:36px;">
              <div style="width:28px;height:28px;border-radius:50%;background:${VIOLET};text-align:center;line-height:28px;">
                <span style="color:#fff;font-size:13px;font-weight:700;font-family:Arial,Helvetica,sans-serif;">2</span>
              </div>
            </td>
            <td style="padding-left:16px;padding-bottom:28px;">
              <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Ask the BI Agent a question</p>
              <p style="margin:0;font-size:13px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Type any question in plain English. "Which product had the highest revenue last month?" works perfectly.</p>
            </td>
          </tr>
          <tr>
            <td style="vertical-align:top;width:36px;">
              <div style="width:28px;height:28px;border-radius:50%;background:${INDIGO};text-align:center;line-height:28px;">
                <span style="color:#fff;font-size:13px;font-weight:700;font-family:Arial,Helvetica,sans-serif;">3</span>
              </div>
            </td>
            <td style="padding-left:16px;padding-bottom:8px;">
              <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Share or export your insight</p>
              <p style="margin:0;font-size:13px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Download as a report, copy the chart, or share with your team directly from the dashboard.</p>
            </td>
          </tr>
        </table>

        <!-- Stat strip -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 36px;background:${LIGHT};border-radius:10px;border:1px solid ${BORDER};">
          <tr>
            <td style="padding:20px;text-align:center;border-right:1px solid ${BORDER};" width="33%">
              <p style="margin:0 0 4px;font-size:22px;font-weight:800;color:${PURPLE};font-family:Arial,Helvetica,sans-serif;">4x</p>
              <p style="margin:0;font-size:11px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.5px;">Faster analysis</p>
            </td>
            <td style="padding:20px;text-align:center;border-right:1px solid ${BORDER};" width="33%">
              <p style="margin:0 0 4px;font-size:22px;font-weight:800;color:${VIOLET};font-family:Arial,Helvetica,sans-serif;">3 min</p>
              <p style="margin:0;font-size:11px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.5px;">To first insight</p>
            </td>
            <td style="padding:20px;text-align:center;" width="34%">
              <p style="margin:0 0 4px;font-size:22px;font-weight:800;color:${INDIGO};font-family:Arial,Helvetica,sans-serif;">Zero</p>
              <p style="margin:0;font-size:11px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.5px;">SQL needed</p>
            </td>
          </tr>
        </table>

        ${cta('Start with the BI Agent', `${BASE_URL}/dashboard`)}
        <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;">Need a hand? Reply for a free 20-minute onboarding call.</p>
      </td></tr>

      ${foot()}
    </table>
  </td></tr>`

  return {
    subject: 'Start here — your first insight is three minutes away',
    html: shell(content, 'Your first insight is three minutes away'),
    text: `${FIRST_NAME},\n\nMost users see their first insight within minutes of connecting data.\n\nStep 1: Connect a data source (Google Sheets, CSV, or database)\nStep 2: Ask the BI Agent a plain English question\nStep 3: Share or export your insight\n\nStart now: ${BASE_URL}/dashboard\n\nNeed a hand? Reply for a free 20-minute onboarding call.\n\n— The TrigentAI Team`,
  }
}

// ─── Template 3: Day 3 — BI Agent spotlight ──────────────────────────────────

function tplBIAgent() {
  const content = `
  <tr><td style="background:#fff;border-radius:12px;box-shadow:0 2px 20px rgba(79,70,229,0.08);overflow:hidden;">
    <table width="100%" cellpadding="0" cellspacing="0">

      <!-- Dark header -->
      <tr><td style="background:${DARK};padding:44px 48px 40px;border-radius:12px 12px 0 0;" class="hero">
        <table cellpadding="0" cellspacing="0">
          <tr>
            <td style="background:linear-gradient(135deg,${PURPLE} 0%,${VIOLET} 100%);border-radius:7px;width:30px;height:30px;text-align:center;vertical-align:middle;">
              <span style="color:#fff;font-size:14px;font-weight:700;font-family:Arial,Helvetica,sans-serif;line-height:30px;display:block;">T</span>
            </td>
            <td style="padding-left:9px;vertical-align:middle;">
              <span style="color:rgba(255,255,255,0.4);font-size:12px;font-weight:700;font-family:Arial,Helvetica,sans-serif;letter-spacing:1.8px;text-transform:uppercase;">TRIGENT AI</span>
            </td>
          </tr>
        </table>
        <h1 style="margin:34px 0 10px;color:#fff;font-size:32px;font-weight:800;font-family:Arial,Helvetica,sans-serif;line-height:1.15;letter-spacing:-0.5px;">
          Ask your data anything.
        </h1>
        <p style="margin:0;color:rgba(255,255,255,0.5);font-size:15px;font-family:Arial,Helvetica,sans-serif;line-height:1.6;">
          The BI Agent turns complex data into clear answers. No analyst required.
        </p>
      </td></tr>

      <tr><td class="pad" style="padding:44px 48px 40px;">
        <p style="margin:0 0 30px;font-size:16px;color:${BODY};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
          ${FIRST_NAME}, most business decisions still rely on spreadsheets and gut instinct. The BI Agent changes that. Connect your data once and ask every question your business needs answered — in plain English.
        </p>

        <!-- Query examples -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
          <tr><td style="background:${LIGHT};border:1px solid ${BORDER};border-radius:10px;padding:24px 26px;">
            <p style="margin:0 0 16px;font-size:11px;font-weight:700;color:${PURPLE};font-family:Arial,Helvetica,sans-serif;letter-spacing:1px;text-transform:uppercase;">Example queries</p>
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td style="padding:10px 14px;background:#fff;border:1px solid #e5e7eb;border-radius:7px;">
                <p style="margin:0;font-size:13px;color:#374151;font-family:Georgia,serif;font-style:italic;">"What were our top 5 revenue sources this quarter?"</p>
              </td></tr>
              <tr><td style="height:8px;"></td></tr>
              <tr><td style="padding:10px 14px;background:#fff;border:1px solid #e5e7eb;border-radius:7px;">
                <p style="margin:0;font-size:13px;color:#374151;font-family:Georgia,serif;font-style:italic;">"Which customer segment has the highest churn rate?"</p>
              </td></tr>
              <tr><td style="height:8px;"></td></tr>
              <tr><td style="padding:10px 14px;background:#fff;border:1px solid #e5e7eb;border-radius:7px;">
                <p style="margin:0;font-size:13px;color:#374151;font-family:Georgia,serif;font-style:italic;">"Compare month-over-month growth across all regions."</p>
              </td></tr>
            </table>
          </td></tr>
        </table>

        <!-- Two columns -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:36px;">
          <tr>
            <td style="vertical-align:top;width:50%;padding-right:8px;" class="col">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr><td style="padding:18px;background:${LIGHT};border-radius:9px;">
                  <p style="margin:0 0 5px;font-size:13px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Instant visual charts</p>
                  <p style="margin:0;font-size:12px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Answers arrive as charts ready to download or present.</p>
                </td></tr>
              </table>
            </td>
            <td style="vertical-align:top;width:50%;padding-left:8px;" class="col">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr><td style="padding:18px;background:${LIGHT};border-radius:9px;">
                  <p style="margin:0 0 5px;font-size:13px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Multiple data sources</p>
                  <p style="margin:0;font-size:12px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.6;">Combine Sheets, databases, and CSV files in one query.</p>
                </td></tr>
              </table>
            </td>
          </tr>
        </table>

        ${cta('Try the BI Agent Now', `${BASE_URL}/dashboard`)}
        <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;">No additional setup required. It works the moment you open it.</p>
      </td></tr>

      ${foot()}
    </table>
  </td></tr>`

  return {
    subject: 'Ask your data anything — no SQL required',
    html: shell(content, 'Ask your data anything — no analyst needed'),
    text: `${FIRST_NAME},\n\nMost business decisions still rely on spreadsheets and gut instinct. The TrigentAI BI Agent changes that.\n\nAsk questions like:\n- "What were our top 5 revenue sources this quarter?"\n- "Which customer segment has the highest churn rate?"\n- "Compare month-over-month growth across all regions."\n\nAnswers arrive as charts ready to present. No setup required.\n\nTry it now: ${BASE_URL}/dashboard\n\n— The TrigentAI Team`,
  }
}

// ─── Template 4: Day 7 — Competitive Intelligence ────────────────────────────

function tplCompetitiveIntel() {
  const content = `
  <tr><td style="background:#fff;border-radius:12px;box-shadow:0 2px 20px rgba(79,70,229,0.08);overflow:hidden;">
    <table width="100%" cellpadding="0" cellspacing="0">
      ${logoBar()}

      <tr><td class="pad" style="padding:44px 48px 40px;">
        <p style="margin:0 0 14px;font-size:11px;font-weight:700;color:${VIOLET};font-family:Arial,Helvetica,sans-serif;letter-spacing:1.5px;text-transform:uppercase;">Competitive Intelligence</p>
        <h2 style="margin:0 0 16px;font-size:30px;font-weight:800;color:${DARK};font-family:Arial,Helvetica,sans-serif;line-height:1.15;letter-spacing:-0.4px;">
          Know your market<br />before it moves.
        </h2>
        <p style="margin:0 0 34px;font-size:16px;color:${BODY};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
          ${FIRST_NAME}, by the time most businesses notice a competitor has changed direction, they have already lost ground. TrigentAI's Competitive Intelligence agent monitors the market for you — continuously, automatically, and without noise.
        </p>

        <!-- Feature table -->
        <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${BORDER};border-radius:10px;overflow:hidden;margin-bottom:36px;">
          <tr style="background:${LIGHT};"><td style="padding:14px 20px;border-bottom:1px solid ${BORDER};">
            <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Competitor tracking</p>
            <p style="margin:0;font-size:12px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Monitor pricing changes, product launches, and news across all your competitors in one view.</p>
          </td></tr>
          <tr><td style="padding:14px 20px;border-bottom:1px solid ${BORDER};">
            <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Market trend analysis</p>
            <p style="margin:0;font-size:12px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Surface trends before they become obvious. Act on intelligence, not hindsight.</p>
          </td></tr>
          <tr style="background:${LIGHT};"><td style="padding:14px 20px;">
            <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;">Strategic AI summaries</p>
            <p style="margin:0;font-size:12px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.55;">Receive AI-written briefs that explain what the data means for your business — not just what it shows.</p>
          </td></tr>
        </table>

        <!-- Blockquote -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:36px;">
          <tr><td style="border-left:4px solid ${VIOLET};padding:4px 0 4px 20px;">
            <p style="margin:0;font-size:15px;color:#374151;font-family:Georgia,serif;font-style:italic;line-height:1.7;">
              "Information is cheap. Intelligence that tells you what to do next is rare."
            </p>
            <p style="margin:10px 0 0;font-size:12px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;">The TrigentAI design principle</p>
          </td></tr>
        </table>

        ${cta('Explore Competitive Intelligence', `${BASE_URL}/dashboard`)}
        <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif;">Setup takes under two minutes. No data export needed.</p>
      </td></tr>

      ${foot()}
    </table>
  </td></tr>`

  return {
    subject: 'Know your market before it moves',
    html: shell(content, 'Know what your competitors are doing before your team does'),
    text: `${FIRST_NAME},\n\nBy the time most businesses notice a competitor has changed direction, they have already lost ground.\n\nTrigentAI's Competitive Intelligence agent monitors:\n- Competitor pricing, launches, and news\n- Market trends before they become obvious\n- AI-written strategic summaries that explain what to do next\n\nSetup takes under two minutes.\n\nGet started: ${BASE_URL}/dashboard\n\n— The TrigentAI Team`,
  }
}

// ─── Template 5: Day 12 — Trial Ending ───────────────────────────────────────

function tplTrialEnding() {
  const daysLeft = 2
  const content = `
  <tr><td style="background:#fff;border-radius:12px;box-shadow:0 2px 20px rgba(79,70,229,0.08);overflow:hidden;">
    <table width="100%" cellpadding="0" cellspacing="0">

      <!-- Urgency bar -->
      <tr><td style="background:linear-gradient(135deg,${PURPLE} 0%,${VIOLET} 100%);padding:10px;text-align:center;border-radius:12px 12px 0 0;">
        <p style="margin:0;font-size:12px;font-weight:700;color:rgba(255,255,255,0.9);font-family:Arial,Helvetica,sans-serif;letter-spacing:0.3px;">
          Your trial ends in ${daysLeft} days
        </p>
      </td></tr>

      ${logoBar()}

      <tr><td class="pad" style="padding:44px 48px 40px;">
        <h2 style="margin:0 0 16px;font-size:28px;font-weight:800;color:${DARK};font-family:Arial,Helvetica,sans-serif;line-height:1.2;letter-spacing:-0.4px;">
          ${FIRST_NAME}, your trial is<br />almost over.
        </h2>
        <p style="margin:0 0 32px;font-size:16px;color:${BODY};font-family:Arial,Helvetica,sans-serif;line-height:1.75;">
          You have had full access to every TrigentAI agent for the past 12 days. To keep your BI Agent, competitive monitoring, and content tools running without interruption, upgrade before your trial ends.
        </p>

        <!-- Keep list -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:36px;background:${LIGHT};border:1px solid ${BORDER};border-radius:10px;">
          <tr><td style="padding:24px 26px;">
            <p style="margin:0 0 16px;font-size:12px;font-weight:700;color:${DARK};font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.8px;">What you keep on a paid plan</p>
            <table cellpadding="0" cellspacing="0" width="100%">
              ${[
                'Unlimited BI Agent queries',
                'Continuous competitor monitoring',
                'AI content and campaign generation',
                'GX Agent for customer intelligence',
                'Priority support and onboarding',
              ].map((item, i) => {
                const colors = [PURPLE, VIOLET, INDIGO, '#8b5cf6', PURPLE]
                return `<tr><td style="padding:7px 0;">
                  <table cellpadding="0" cellspacing="0"><tr>
                    <td style="width:7px;height:7px;border-radius:50%;background:${colors[i]};vertical-align:middle;"></td>
                    <td style="padding-left:10px;font-size:14px;color:#374151;font-family:Arial,Helvetica,sans-serif;">${item}</td>
                  </tr></table>
                </td></tr>`
              }).join('')}
            </table>
          </td></tr>
        </table>

        ${cta('Upgrade Your Plan', `${BASE_URL}/dashboard`)}

        <p style="margin:24px 0 0;font-size:14px;color:${GRAY};font-family:Arial,Helvetica,sans-serif;line-height:1.7;">
          Not ready yet? Your data and settings are preserved for 30 days after your trial ends. Reply to this email if you have questions about pricing or need more time.
        </p>
      </td></tr>

      ${foot()}
    </table>
  </td></tr>`

  return {
    subject: `Your TrigentAI trial ends in ${daysLeft} days`,
    html: shell(content, `${daysLeft} days left on your TrigentAI trial`),
    text: `${FIRST_NAME},\n\nYour TrigentAI trial ends in ${daysLeft} days.\n\nTo keep access, upgrade before your trial ends.\n\nWhat you keep:\n- Unlimited BI Agent queries\n- Continuous competitor monitoring\n- AI content and campaign generation\n- GX Agent for customer intelligence\n- Priority support\n\nUpgrade now: ${BASE_URL}/dashboard\n\nNot ready? Your data is preserved for 30 days after trial ends. Reply with any questions.\n\n— The TrigentAI Team`,
  }
}

// ─── Send all templates ───────────────────────────────────────────────────────

async function send(template, delay = 0) {
  if (delay) await new Promise(r => setTimeout(r, delay))

  const payload = {
    personalizations: [{ to: [{ email: TO, name: 'Johnny' }] }],
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: template.subject,
    content: [
      { type: 'text/plain', value: template.text },
      { type: 'text/html',  value: template.html  },
    ],
  }

  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SENDGRID_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  return res.status
}

const templates = [
  { name: 'Welcome',                fn: tplWelcome            },
  { name: 'Day 1 — Get Started',    fn: tplGetStarted         },
  { name: 'Day 3 — BI Agent',       fn: tplBIAgent            },
  { name: 'Day 7 — Competitive CI', fn: tplCompetitiveIntel   },
  { name: 'Day 12 — Trial Ending',  fn: tplTrialEnding        },
]

console.log(`Sending ${templates.length} TrigentAI email templates to ${TO}\n`)

for (const [i, { name, fn }] of templates.entries()) {
  process.stdout.write(`  [${i+1}/${templates.length}] ${name}...`)
  const status = await send(fn(), i * 1200)   // 1.2s between sends
  console.log(` ${status === 202 ? 'SENT (202)' : `ERROR ${status}`}`)
}

console.log('\nAll templates sent.')
