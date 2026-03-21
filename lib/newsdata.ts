// NewsData.io — all requests proxied through Supabase Edge Function (keeps API key server-side)

export interface NewsArticle {
  article_id: string
  title: string
  link: string
  keywords?: string[]
  creator?: string[]
  video_url?: string | null
  description?: string
  content?: string
  pubDate: string
  pubDateTZ?: string
  image_url?: string | null
  source_id: string
  source_priority: number
  source_name?: string
  source_url?: string
  source_icon?: string | null
  language: string
  country: string[]
  category: string[]
  ai_tag?: string
  sentiment?: 'positive' | 'negative' | 'neutral'
  sentiment_color?: 'success' | 'danger' | 'default'
  ai_region?: string
  ai_org?: string
  duplicate?: boolean
}

export interface NewsResponse {
  status: string
  totalResults: number
  results: NewsArticle[]
  nextPage?: string
}

export interface NewsFetchParams {
  q?: string
  qInTitle?: string
  category?: string
  language?: string
  country?: string
  size?: number
  page?: string
  timeframe?: string
  prioritydomain?: 'top' | 'medium' | 'low'
  image?: '1' | '0'
  endpoint?: 'latest' | 'news' | 'archive'
}

const EDGE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/fetch-news`
    : 'https://emiezzncbvmjiyadogng.supabase.co/functions/v1/fetch-news'

const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export async function fetchNews(params: NewsFetchParams = {}): Promise<NewsResponse> {
  const qs = new URLSearchParams()

  if (params.q) qs.set('q', params.q)
  if (params.qInTitle) qs.set('qInTitle', params.qInTitle)
  if (params.category) qs.set('category', params.category)
  if (params.language) qs.set('language', params.language)
  if (params.country) qs.set('country', params.country)
  if (params.size) qs.set('size', String(params.size))
  if (params.page) qs.set('page', params.page)
  if (params.timeframe) qs.set('timeframe', params.timeframe)
  if (params.prioritydomain) qs.set('prioritydomain', params.prioritydomain)
  if (params.image) qs.set('image', params.image)
  if (params.endpoint) qs.set('endpoint', params.endpoint)

  const res = await fetch(`${EDGE_URL}?${qs.toString()}`, {
    headers: {
      apikey: ANON_KEY,
      'Content-Type': 'application/json',
    },
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`fetch-news edge function error ${res.status}: ${err}`)
  }

  return res.json()
}
