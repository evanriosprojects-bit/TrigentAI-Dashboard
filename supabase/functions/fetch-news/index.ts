// Edge Function: Fetch news from NewsData.io (keeps API key server-side)
import "jsr:@supabase/functions-js/edge-runtime.d.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const NEWSDATA_BASE = 'https://newsdata.io/api/1'

// Allowed categories on NewsData.io free/basic plan
const VALID_CATEGORIES = new Set([
  'business', 'technology', 'science', 'health', 'sports',
  'entertainment', 'world', 'top', 'politics', 'environment', 'food',
])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const apiKey = Deno.env.get('NEWSDATA_API_KEY')
    if (!apiKey) throw new Error('NEWSDATA_API_KEY secret not configured')

    const url = new URL(req.url)
    const params = url.searchParams

    // ── Build query to NewsData.io ────────────────────────────────────────────
    const query = new URLSearchParams({ apikey: apiKey })

    // keyword search
    const q = params.get('q')
    if (q) query.set('q', q.slice(0, 512))

    const qInTitle = params.get('qInTitle')
    if (qInTitle && !q) query.set('qInTitle', qInTitle.slice(0, 512))

    // category (validate against allowed list)
    const category = params.get('category')
    if (category) {
      const cats = category.split(',').filter(c => VALID_CATEGORIES.has(c.trim())).join(',')
      if (cats) query.set('category', cats)
    }

    // language – default English
    const language = params.get('language') || 'en'
    query.set('language', language)

    // country
    const country = params.get('country')
    if (country) query.set('country', country)

    // pagination
    const page = params.get('page')
    if (page) query.set('page', page)

    // size (max 10 on free plan)
    const size = Math.min(Number(params.get('size') || 10), 10)
    query.set('size', String(size))

    // quality controls
    query.set('prioritydomain', params.get('prioritydomain') || 'top')
    query.set('removeduplicate', '1')

    // only articles with images when requested
    if (params.get('image') === '1') query.set('image', '1')

    // timeframe (hours, e.g. "24")
    const timeframe = params.get('timeframe')
    if (timeframe) query.set('timeframe', timeframe)

    // ── Call NewsData.io ──────────────────────────────────────────────────────
    const endpoint = params.get('endpoint') || 'latest'
    const ndUrl = `${NEWSDATA_BASE}/${endpoint}?${query.toString()}`

    const ndRes = await fetch(ndUrl, {
      headers: { 'User-Agent': 'TrigentAI/1.0' },
    })

    if (!ndRes.ok) {
      const errText = await ndRes.text()
      console.error('NewsData error:', ndRes.status, errText)
      throw new Error(`NewsData.io error ${ndRes.status}`)
    }

    const data = await ndRes.json()

    // ── Enrich: add sentiment label colours, filter nulls ────────────────────
    if (data.results && Array.isArray(data.results)) {
      data.results = data.results
        .filter((a: any) => a.title && a.link)
        .map((a: any) => ({
          ...a,
          // normalise description
          description: a.description || a.content?.slice(0, 200) || '',
          // sentiment colour hint for UI
          sentiment_color:
            a.sentiment === 'positive' ? 'success'
            : a.sentiment === 'negative' ? 'danger'
            : 'default',
        }))
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (err) {
    console.error('fetch-news error:', err.message)
    return new Response(
      JSON.stringify({ status: 'error', message: err.message, results: [] }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
