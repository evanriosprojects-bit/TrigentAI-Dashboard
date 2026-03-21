// TrigentAI Email Templates
// Brand: #4F46E5 → #7C3AED | Minimal | No emoji | Arial/Helvetica

const BASE_URL = 'https://trigentai.com'

// ─── Shared components ────────────────────────────────────────────────────────

const shell = (content: string, previewText = '') => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>TrigentAI</title>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
  <style>
    body { margin: 0; padding: 0; background: #f5f4fb; font-family: Arial, Helvetica, sans-serif; -webkit-font-smoothing: antialiased; }
    table { border-collapse: collapse; }
    img { border: 0; display: block; }
    a { color: #4F46E5; }
    @media only screen and (max-width: 620px) {
      .wrapper { width: 100% !important; padding: 0 16px !important; }
      .inner { padding: 32px 24px !important; }
      .hero-inner { padding: 40px 24px !important; }
      .feature-col { display: block !important; width: 100% !important; }
      .feature-col td { padding-bottom: 20px !important; }
    }
  </style>
</head>
<body>
  <!-- Preview text -->
  <div style="display:none;max-height:0;overflow:hidden;color:#f5f4fb;">${previewText}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>

  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        <table class="wrapper" width="600" cellpadding="0" cellspacing="0" role="presentation">
          ${content}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

const logo = () => `
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
    <tr>
      <td style="padding: 32px 48px 28px;">
        <table cellpadding="0" cellspacing="0" role="presentation">
          <tr>
            <td style="background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); border-radius: 8px; width: 32px; height: 32px; text-align: center; vertical-align: middle;">
              <span style="color: #ffffff; font-size: 17px; font-weight: 700; font-family: Arial, Helvetica, sans-serif; line-height: 32px; display: block;">T</span>
            </td>
            <td style="padding-left: 10px; vertical-align: middle;">
              <span style="color: #0f0f1a; font-size: 17px; font-weight: 700; font-family: Arial, Helvetica, sans-serif; letter-spacing: -0.3px;">TRIGENT AI</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`

const divider = () => `<tr><td><table width="100%" cellpadding="0" cellspacing="0" role="presentation"><tr><td style="height: 1px; background: #ede9f7;"></td></tr></table></td></tr>`

const ctaButton = (text: string, url: string) => `
  <table cellpadding="0" cellspacing="0" role="presentation">
    <tr>
      <td style="border-radius: 7px; background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%);">
        <a href="${url}" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: Arial, Helvetica, sans-serif; font-size: 14px; font-weight: 700; text-decoration: none; letter-spacing: 0.2px;">${text}</a>
      </td>
    </tr>
  </table>`

const footer = (unsubscribeUrl = '#') => `
  <tr>
    <td style="background: #ffffff; border-radius: 0 0 12px 12px; padding: 28px 48px 32px; border-top: 1px solid #ede9f7;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
        <tr>
          <td style="text-align: center;">
            <p style="margin: 0 0 6px; font-size: 12px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif;">
              TrigentAI &mdash; AI-Powered Business Intelligence
            </p>
            <p style="margin: 0 0 6px; font-size: 12px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif;">
              <a href="${BASE_URL}" style="color: #9ca3af; text-decoration: none;">${BASE_URL}</a>
              &nbsp;&middot;&nbsp;
              <a href="mailto:contact@trigentai.com" style="color: #9ca3af; text-decoration: none;">contact@trigentai.com</a>
            </p>
            <p style="margin: 0; font-size: 11px; color: #c4bdd8; font-family: Arial, Helvetica, sans-serif;">
              You received this email because you signed up for TrigentAI.
              &nbsp;&middot;&nbsp;
              <a href="${unsubscribeUrl}" style="color: #c4bdd8; text-decoration: underline;">Unsubscribe</a>
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>`

// ─── Template 1: Welcome ──────────────────────────────────────────────────────

export function templateWelcome(firstName: string, email: string) {
  const html = shell(`
  <!-- Card -->
  <tr>
    <td style="background: #ffffff; border-radius: 12px; box-shadow: 0 2px 20px rgba(79,70,229,0.08); overflow: hidden;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">

        <!-- Hero band -->
        <tr>
          <td style="background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); padding: 56px 48px 52px;" class="hero-inner">
            <table cellpadding="0" cellspacing="0" role="presentation">
              <tr>
                <td style="background: rgba(255,255,255,0.15); border-radius: 8px; width: 36px; height: 36px; text-align: center; vertical-align: middle;">
                  <span style="color: #ffffff; font-size: 18px; font-weight: 700; font-family: Arial, Helvetica, sans-serif; line-height: 36px; display: block;">T</span>
                </td>
                <td style="padding-left: 10px; vertical-align: middle;">
                  <span style="color: rgba(255,255,255,0.9); font-size: 13px; font-weight: 700; font-family: Arial, Helvetica, sans-serif; letter-spacing: 1.5px; text-transform: uppercase;">TRIGENT AI</span>
                </td>
              </tr>
            </table>
            <h1 style="margin: 36px 0 12px; color: #ffffff; font-size: 34px; font-weight: 800; font-family: Arial, Helvetica, sans-serif; line-height: 1.15; letter-spacing: -0.5px;">
              Welcome, ${firstName}.
            </h1>
            <p style="margin: 0; color: rgba(255,255,255,0.8); font-size: 16px; font-family: Arial, Helvetica, sans-serif; line-height: 1.6; max-width: 440px;">
              Your AI-powered business intelligence suite is ready. Everything you need to understand your market, your data, and your customers — in one place.
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td class="inner" style="padding: 44px 48px 36px;">
            <p style="margin: 0 0 28px; font-size: 16px; color: #4a4a6a; font-family: Arial, Helvetica, sans-serif; line-height: 1.7;">
              You now have full access to four specialized AI agents. Each one is built to save hours of manual work and surface insights that actually move the needle.
            </p>

            <!-- Feature list -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom: 36px;">
              <tr>
                <td style="padding: 18px; background: #faf9ff; border-radius: 10px; border-left: 3px solid #4F46E5; margin-bottom: 12px;">
                  <p style="margin: 0 0 4px; font-size: 14px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">BI Agent</p>
                  <p style="margin: 0; font-size: 13px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.5;">Query your business data in plain English. No SQL required.</p>
                </td>
              </tr>
              <tr><td style="height: 10px;"></td></tr>
              <tr>
                <td style="padding: 18px; background: #faf9ff; border-radius: 10px; border-left: 3px solid #7C3AED;">
                  <p style="margin: 0 0 4px; font-size: 14px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Competitive Intelligence</p>
                  <p style="margin: 0; font-size: 13px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.5;">Monitor competitors, track market shifts, and spot opportunities before they close.</p>
                </td>
              </tr>
              <tr><td style="height: 10px;"></td></tr>
              <tr>
                <td style="padding: 18px; background: #faf9ff; border-radius: 10px; border-left: 3px solid #6366f1;">
                  <p style="margin: 0 0 4px; font-size: 14px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">AI Content</p>
                  <p style="margin: 0; font-size: 13px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.5;">Generate on-brand content, social posts, and campaigns in seconds.</p>
                </td>
              </tr>
              <tr><td style="height: 10px;"></td></tr>
              <tr>
                <td style="padding: 18px; background: #faf9ff; border-radius: 10px; border-left: 3px solid #8b5cf6;">
                  <p style="margin: 0 0 4px; font-size: 14px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">GX Agent</p>
                  <p style="margin: 0; font-size: 13px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.5;">Deliver smarter customer experiences backed by real-time AI reasoning.</p>
                </td>
              </tr>
            </table>

            <p style="margin: 0 0 28px; font-size: 15px; color: #4a4a6a; font-family: Arial, Helvetica, sans-serif; line-height: 1.7;">
              Your trial gives you complete, unrestricted access for 14 days. Start with the BI Agent — it is the fastest way to see what TrigentAI can do for your business.
            </p>

            ${ctaButton('Open Your Dashboard', `${BASE_URL}/dashboard`)}

            <p style="margin: 28px 0 0; font-size: 13px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">
              Questions? Reply to this email. We read every message personally.
            </p>
          </td>
        </tr>

        ${footer()}
      </table>
    </td>
  </tr>
  `, `Your TrigentAI workspace is ready, ${firstName}`)

  return {
    subject: `Welcome to TrigentAI, ${firstName}`,
    html,
    text: `Welcome to TrigentAI, ${firstName}.\n\nYour AI-powered business intelligence suite is ready.\n\nYou now have access to:\n- BI Agent: Query your data in plain English\n- Competitive Intelligence: Monitor your market\n- AI Content: Generate on-brand content\n- GX Agent: Smarter customer experiences\n\nYour trial gives you full access for 14 days.\n\nOpen your dashboard: ${BASE_URL}/dashboard\n\nQuestions? Reply to this email.\n\n— The TrigentAI Team`,
  }
}

// ─── Template 2: Day 1 — Get Started ─────────────────────────────────────────

export function templateGetStarted(firstName: string) {
  const html = shell(`
  <tr>
    <td style="background: #ffffff; border-radius: 12px; box-shadow: 0 2px 20px rgba(79,70,229,0.08); overflow: hidden;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">

        ${logo().replace('<table width="100%"', '<tr><td style="background:#ffffff;border-radius:12px 12px 0 0;"><table width="100%"').replace('</table>\n  </table>', '</table></td></tr>')}

        ${divider()}

        <!-- Body -->
        <tr>
          <td class="inner" style="padding: 44px 48px 16px;">
            <h2 style="margin: 0 0 6px; font-size: 26px; font-weight: 800; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif; letter-spacing: -0.4px;">
              Your first step takes three minutes.
            </h2>
            <p style="margin: 0 0 32px; font-size: 16px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">
              ${firstName}, most users see their first insight within minutes of connecting data. Here is exactly how to start.
            </p>

            <!-- Steps -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
              <tr>
                <td style="vertical-align: top; width: 36px;">
                  <div style="width: 28px; height: 28px; border-radius: 50%; background: #4F46E5; text-align: center; line-height: 28px;">
                    <span style="color: #fff; font-size: 13px; font-weight: 700; font-family: Arial, Helvetica, sans-serif;">1</span>
                  </div>
                </td>
                <td style="padding-left: 16px; padding-bottom: 28px;">
                  <p style="margin: 0 0 4px; font-size: 15px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Connect a data source</p>
                  <p style="margin: 0; font-size: 13px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">Google Sheets, a database, or upload a CSV. TrigentAI works with what you already have.</p>
                </td>
              </tr>
              <tr>
                <td style="vertical-align: top; width: 36px;">
                  <div style="width: 28px; height: 28px; border-radius: 50%; background: #7C3AED; text-align: center; line-height: 28px;">
                    <span style="color: #fff; font-size: 13px; font-weight: 700; font-family: Arial, Helvetica, sans-serif;">2</span>
                  </div>
                </td>
                <td style="padding-left: 16px; padding-bottom: 28px;">
                  <p style="margin: 0 0 4px; font-size: 15px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Ask the BI Agent a question</p>
                  <p style="margin: 0; font-size: 13px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">Type any question about your data. "Which product had the highest revenue last month?" works perfectly.</p>
                </td>
              </tr>
              <tr>
                <td style="vertical-align: top; width: 36px;">
                  <div style="width: 28px; height: 28px; border-radius: 50%; background: #6366f1; text-align: center; line-height: 28px;">
                    <span style="color: #fff; font-size: 13px; font-weight: 700; font-family: Arial, Helvetica, sans-serif;">3</span>
                  </div>
                </td>
                <td style="padding-left: 16px; padding-bottom: 28px;">
                  <p style="margin: 0 0 4px; font-size: 15px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Share or export your insight</p>
                  <p style="margin: 0; font-size: 13px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">Download as a report, copy the chart, or share with your team directly from the dashboard.</p>
                </td>
              </tr>
            </table>

            <!-- Stat bar -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin: 8px 0 36px; background: #faf9ff; border-radius: 10px; border: 1px solid #ede9f7;">
              <tr>
                <td style="padding: 22px 24px; text-align: center; border-right: 1px solid #ede9f7;" width="33%">
                  <p style="margin: 0 0 4px; font-size: 22px; font-weight: 800; color: #4F46E5; font-family: Arial, Helvetica, sans-serif;">4x</p>
                  <p style="margin: 0; font-size: 11px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase; letter-spacing: 0.5px;">Faster analysis</p>
                </td>
                <td style="padding: 22px 24px; text-align: center; border-right: 1px solid #ede9f7;" width="33%">
                  <p style="margin: 0 0 4px; font-size: 22px; font-weight: 800; color: #7C3AED; font-family: Arial, Helvetica, sans-serif;">3 min</p>
                  <p style="margin: 0; font-size: 11px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase; letter-spacing: 0.5px;">To first insight</p>
                </td>
                <td style="padding: 22px 24px; text-align: center;" width="34%">
                  <p style="margin: 0 0 4px; font-size: 22px; font-weight: 800; color: #6366f1; font-family: Arial, Helvetica, sans-serif;">Zero</p>
                  <p style="margin: 0; font-size: 11px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase; letter-spacing: 0.5px;">SQL needed</p>
                </td>
              </tr>
            </table>

            ${ctaButton('Start with the BI Agent', `${BASE_URL}/dashboard`)}

            <p style="margin: 28px 0 0; font-size: 13px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">
              Need a hand getting started? We offer a free 20-minute onboarding call. Just reply to this email.
            </p>
          </td>
        </tr>

        <tr><td style="height: 44px;"></td></tr>
        ${footer()}
      </table>
    </td>
  </tr>
  `, 'Your first insight is three minutes away')

  return {
    subject: 'Start here — your first insight is three minutes away',
    html,
    text: `${firstName},\n\nMost users see their first insight within minutes of connecting data.\n\nStep 1: Connect a data source (Google Sheets, CSV, or database)\nStep 2: Ask the BI Agent a plain English question\nStep 3: Share or export your insight\n\nStart now: ${BASE_URL}/dashboard\n\nNeed a hand? Reply for a free 20-minute onboarding call.\n\n— The TrigentAI Team`,
  }
}

// ─── Template 3: Day 3 — BI Agent Feature Spotlight ──────────────────────────

export function templateBIAgent(firstName: string) {
  const html = shell(`
  <tr>
    <td style="background: #ffffff; border-radius: 12px; box-shadow: 0 2px 20px rgba(79,70,229,0.08); overflow: hidden;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">

        <!-- Accent header -->
        <tr>
          <td style="background: #0f0f1a; padding: 32px 48px 30px;" class="hero-inner">
            <table cellpadding="0" cellspacing="0" role="presentation">
              <tr>
                <td style="background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); border-radius: 6px; width: 28px; height: 28px; text-align: center; vertical-align: middle;">
                  <span style="color: #ffffff; font-size: 14px; font-weight: 700; font-family: Arial, Helvetica, sans-serif; line-height: 28px; display: block;">T</span>
                </td>
                <td style="padding-left: 9px; vertical-align: middle;">
                  <span style="color: rgba(255,255,255,0.6); font-size: 12px; font-weight: 700; font-family: Arial, Helvetica, sans-serif; letter-spacing: 1.5px; text-transform: uppercase;">TRIGENT AI</span>
                </td>
              </tr>
            </table>
            <h1 style="margin: 32px 0 10px; color: #ffffff; font-size: 30px; font-weight: 800; font-family: Arial, Helvetica, sans-serif; line-height: 1.2; letter-spacing: -0.4px;">
              Ask your data anything.
            </h1>
            <p style="margin: 0; color: rgba(255,255,255,0.55); font-size: 15px; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">
              The BI Agent turns complex data into clear answers — no analyst required.
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td class="inner" style="padding: 44px 48px 16px;">
            <p style="margin: 0 0 30px; font-size: 16px; color: #4a4a6a; font-family: Arial, Helvetica, sans-serif; line-height: 1.75;">
              ${firstName}, most business decisions still rely on spreadsheets and gut instinct. The BI Agent changes that. Connect your data once and ask every question your business needs answered — in plain English.
            </p>

            <!-- Query example box -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom: 30px;">
              <tr>
                <td style="background: #faf9ff; border: 1px solid #ede9f7; border-radius: 10px; padding: 24px 28px;">
                  <p style="margin: 0 0 16px; font-size: 11px; font-weight: 700; color: #4F46E5; font-family: Arial, Helvetica, sans-serif; letter-spacing: 1px; text-transform: uppercase;">Example queries</p>
                  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                    <tr>
                      <td style="padding: 10px 14px; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 7px; margin-bottom: 8px;">
                        <p style="margin: 0; font-size: 13px; color: #374151; font-family: Georgia, serif; font-style: italic;">"What were our top 5 revenue sources this quarter?"</p>
                      </td>
                    </tr>
                    <tr><td style="height: 8px;"></td></tr>
                    <tr>
                      <td style="padding: 10px 14px; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 7px;">
                        <p style="margin: 0; font-size: 13px; color: #374151; font-family: Georgia, serif; font-style: italic;">"Which customer segment has the highest churn rate?"</p>
                      </td>
                    </tr>
                    <tr><td style="height: 8px;"></td></tr>
                    <tr>
                      <td style="padding: 10px 14px; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 7px;">
                        <p style="margin: 0; font-size: 13px; color: #374151; font-family: Georgia, serif; font-style: italic;">"Compare month-over-month growth across all regions."</p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- Value props -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom: 36px;">
              <tr>
                <td style="vertical-align: top; width: 50%; padding-right: 10px;" class="feature-col">
                  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                    <tr>
                      <td style="padding: 20px; background: #faf9ff; border-radius: 10px;">
                        <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Instant charts</p>
                        <p style="margin: 0; font-size: 12px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">Answers arrive as visual charts ready to download or share.</p>
                      </td>
                    </tr>
                  </table>
                </td>
                <td style="vertical-align: top; width: 50%; padding-left: 10px;" class="feature-col">
                  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                    <tr>
                      <td style="padding: 20px; background: #faf9ff; border-radius: 10px;">
                        <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Multiple sources</p>
                        <p style="margin: 0; font-size: 12px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.6;">Combine data from Sheets, databases, and CSV files in one query.</p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            ${ctaButton('Try the BI Agent Now', `${BASE_URL}/dashboard`)}
            <p style="margin: 28px 0 0; font-size: 13px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif;">No setup required — it works the moment you open it.</p>
          </td>
        </tr>

        <tr><td style="height: 44px;"></td></tr>
        ${footer()}
      </table>
    </td>
  </tr>
  `, 'Ask your data anything — no SQL, no analyst needed')

  return {
    subject: 'Ask your data anything — no SQL required',
    html,
    text: `${firstName},\n\nMost business decisions still rely on spreadsheets and gut instinct. The TrigentAI BI Agent changes that.\n\nAsk questions like:\n- "What were our top 5 revenue sources this quarter?"\n- "Which customer segment has the highest churn rate?"\n- "Compare month-over-month growth across all regions."\n\nAnswers arrive as visual charts ready to share — no setup required.\n\nTry it now: ${BASE_URL}/dashboard\n\n— The TrigentAI Team`,
  }
}

// ─── Template 4: Day 7 — Competitive Intelligence ────────────────────────────

export function templateCompetitiveIntel(firstName: string) {
  const html = shell(`
  <tr>
    <td style="background: #ffffff; border-radius: 12px; box-shadow: 0 2px 20px rgba(79,70,229,0.08); overflow: hidden;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">

        ${logo().replace('<table width="100%"', '<tr><td style="border-bottom: 1px solid #ede9f7;"><table width="100%"').replace('</table>\n  </table>', '</table></td></tr>')}

        <tr>
          <td class="inner" style="padding: 44px 48px 16px;">

            <!-- Label -->
            <p style="margin: 0 0 18px; font-size: 11px; font-weight: 700; color: #7C3AED; font-family: Arial, Helvetica, sans-serif; letter-spacing: 1.5px; text-transform: uppercase;">Competitive Intelligence</p>

            <h2 style="margin: 0 0 16px; font-size: 28px; font-weight: 800; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif; line-height: 1.2; letter-spacing: -0.4px;">
              Know your market<br />before it moves.
            </h2>

            <p style="margin: 0 0 32px; font-size: 16px; color: #4a4a6a; font-family: Arial, Helvetica, sans-serif; line-height: 1.75;">
              ${firstName}, by the time most businesses notice a competitor has changed direction, they have already lost ground. TrigentAI's Competitive Intelligence agent monitors the market for you — continuously, automatically, and without noise.
            </p>

            <!-- Feature table -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border: 1px solid #ede9f7; border-radius: 10px; overflow: hidden; margin-bottom: 36px;">
              <tr style="background: #faf9ff;">
                <td style="padding: 14px 20px; border-bottom: 1px solid #ede9f7;">
                  <p style="margin: 0 0 3px; font-size: 13px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Competitor tracking</p>
                  <p style="margin: 0; font-size: 12px; color: #6b7280; font-family: Arial, Helvetica, sans-serif;">Monitor pricing changes, product launches, and news across all your competitors in one view.</p>
                </td>
              </tr>
              <tr style="background: #ffffff;">
                <td style="padding: 14px 20px; border-bottom: 1px solid #ede9f7;">
                  <p style="margin: 0 0 3px; font-size: 13px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Market trend analysis</p>
                  <p style="margin: 0; font-size: 12px; color: #6b7280; font-family: Arial, Helvetica, sans-serif;">Surface trends before they become obvious. Act on intelligence, not hindsight.</p>
                </td>
              </tr>
              <tr style="background: #faf9ff;">
                <td style="padding: 14px 20px;">
                  <p style="margin: 0 0 3px; font-size: 13px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif;">Strategic summaries</p>
                  <p style="margin: 0; font-size: 12px; color: #6b7280; font-family: Arial, Helvetica, sans-serif;">Receive AI-written briefs that explain what the data means for your business, not just what it shows.</p>
                </td>
              </tr>
            </table>

            <!-- Pull quote -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom: 36px;">
              <tr>
                <td style="border-left: 4px solid #7C3AED; padding: 4px 0 4px 20px;">
                  <p style="margin: 0; font-size: 15px; color: #374151; font-family: Georgia, serif; font-style: italic; line-height: 1.7;">
                    "Information is cheap. Intelligence that tells you what to do next is rare."
                  </p>
                  <p style="margin: 8px 0 0; font-size: 12px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif;">The TrigentAI design principle</p>
                </td>
              </tr>
            </table>

            ${ctaButton('Explore Competitive Intelligence', `${BASE_URL}/dashboard`)}
            <p style="margin: 28px 0 0; font-size: 13px; color: #9ca3af; font-family: Arial, Helvetica, sans-serif;">Set up takes under two minutes. No data export needed.</p>
          </td>
        </tr>

        <tr><td style="height: 44px;"></td></tr>
        ${footer()}
      </table>
    </td>
  </tr>
  `, 'Know what your competitors are doing before your team does')

  return {
    subject: 'Know your market before it moves',
    html,
    text: `${firstName},\n\nBy the time most businesses notice a competitor has changed direction, they have already lost ground.\n\nTrigentAI's Competitive Intelligence agent monitors:\n\n- Competitor pricing, launches, and news\n- Market trends before they become obvious\n- AI-written strategic summaries that tell you what to do next\n\nSet up takes under two minutes.\n\nGet started: ${BASE_URL}/dashboard\n\n— The TrigentAI Team`,
  }
}

// ─── Template 5: Day 12 — Trial Ending ───────────────────────────────────────

export function templateTrialEnding(firstName: string, daysLeft = 2) {
  const html = shell(`
  <tr>
    <td style="background: #ffffff; border-radius: 12px; box-shadow: 0 2px 20px rgba(79,70,229,0.08); overflow: hidden;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation">

        <!-- Quiet urgency header -->
        <tr>
          <td style="background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); padding: 10px 0; text-align: center;">
            <p style="margin: 0; font-size: 12px; font-weight: 700; color: rgba(255,255,255,0.9); font-family: Arial, Helvetica, sans-serif; letter-spacing: 0.5px;">
              Your trial ends in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}
            </p>
          </td>
        </tr>

        ${logo().replace('<table width="100%"', '<tr><td><table width="100%"').replace('</table>\n  </table>', '</table></td></tr>')}

        ${divider()}

        <tr>
          <td class="inner" style="padding: 44px 48px 16px;">
            <h2 style="margin: 0 0 16px; font-size: 28px; font-weight: 800; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif; line-height: 1.2; letter-spacing: -0.4px;">
              ${firstName}, your trial is<br />almost over.
            </h2>
            <p style="margin: 0 0 32px; font-size: 16px; color: #4a4a6a; font-family: Arial, Helvetica, sans-serif; line-height: 1.75;">
              You have had full access to every TrigentAI agent for the past 12 days. We hope it has been useful. To keep using your BI Agent, competitive monitoring, and content tools without interruption, upgrade before your trial ends.
            </p>

            <!-- What you keep -->
            <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom: 36px; background: #faf9ff; border-radius: 10px; border: 1px solid #ede9f7;">
              <tr>
                <td style="padding: 24px 28px;">
                  <p style="margin: 0 0 16px; font-size: 13px; font-weight: 700; color: #0f0f1a; font-family: Arial, Helvetica, sans-serif; text-transform: uppercase; letter-spacing: 0.8px;">What you keep on a paid plan</p>
                  <table cellpadding="0" cellspacing="0" role="presentation" width="100%">
                    <tr>
                      <td style="padding: 6px 0;">
                        <table cellpadding="0" cellspacing="0" role="presentation">
                          <tr>
                            <td style="width: 6px; height: 6px; border-radius: 50%; background: #4F46E5; vertical-align: middle;"></td>
                            <td style="padding-left: 10px; font-size: 14px; color: #374151; font-family: Arial, Helvetica, sans-serif;">Unlimited BI Agent queries</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding: 6px 0;">
                        <table cellpadding="0" cellspacing="0" role="presentation">
                          <tr>
                            <td style="width: 6px; height: 6px; border-radius: 50%; background: #7C3AED; vertical-align: middle;"></td>
                            <td style="padding-left: 10px; font-size: 14px; color: #374151; font-family: Arial, Helvetica, sans-serif;">Continuous competitor monitoring</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding: 6px 0;">
                        <table cellpadding="0" cellspacing="0" role="presentation">
                          <tr>
                            <td style="width: 6px; height: 6px; border-radius: 50%; background: #6366f1; vertical-align: middle;"></td>
                            <td style="padding-left: 10px; font-size: 14px; color: #374151; font-family: Arial, Helvetica, sans-serif;">AI content and campaign generation</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding: 6px 0;">
                        <table cellpadding="0" cellspacing="0" role="presentation">
                          <tr>
                            <td style="width: 6px; height: 6px; border-radius: 50%; background: #8b5cf6; vertical-align: middle;"></td>
                            <td style="padding-left: 10px; font-size: 14px; color: #374151; font-family: Arial, Helvetica, sans-serif;">GX Agent for customer intelligence</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding: 6px 0;">
                        <table cellpadding="0" cellspacing="0" role="presentation">
                          <tr>
                            <td style="width: 6px; height: 6px; border-radius: 50%; background: #4F46E5; vertical-align: middle;"></td>
                            <td style="padding-left: 10px; font-size: 14px; color: #374151; font-family: Arial, Helvetica, sans-serif;">Priority support and onboarding</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            ${ctaButton('Upgrade Your Plan', `${BASE_URL}/dashboard`)}

            <p style="margin: 24px 0 0; font-size: 14px; color: #6b7280; font-family: Arial, Helvetica, sans-serif; line-height: 1.7;">
              Not ready yet? That is fine. Your data and settings are preserved for 30 days after your trial ends. Reply to this email if you have questions about pricing or need more time.
            </p>
          </td>
        </tr>

        <tr><td style="height: 44px;"></td></tr>
        ${footer()}
      </table>
    </td>
  </tr>
  `, `${daysLeft} days left on your TrigentAI trial`)

  return {
    subject: `Your TrigentAI trial ends in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}`,
    html,
    text: `${firstName},\n\nYour TrigentAI trial ends in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.\n\nTo keep access to your BI Agent, competitor monitoring, AI content, and GX Agent, upgrade before your trial ends.\n\nWhat you keep on a paid plan:\n- Unlimited BI Agent queries\n- Continuous competitor monitoring\n- AI content and campaign generation\n- GX Agent for customer intelligence\n- Priority support\n\nUpgrade now: ${BASE_URL}/dashboard\n\nNot ready? Your data is preserved for 30 days after trial ends. Reply with any questions.\n\n— The TrigentAI Team`,
  }
}
