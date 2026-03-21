'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchNews, type NewsArticle } from '@/lib/newsdata';
import { Spinner } from '@heroui/react';
import {
  Search, ExternalLink, RefreshCw, X,
  TrendingUp, Cpu, BarChart2, Heart,
  Globe, Award, Leaf, Flame, ChevronRight,
  Bookmark, BookmarkCheck, MapPin, ChevronDown,
} from 'lucide-react';

// ─── Categories ───────────────────────────────────────────────────────────────

const CATS = [
  { key: '',             label: 'Top Stories',  Icon: Flame      },
  { key: 'business',    label: 'Business',      Icon: BarChart2  },
  { key: 'technology',  label: 'Technology',    Icon: Cpu        },
  { key: 'world',       label: 'World',         Icon: Globe      },
  { key: 'science',     label: 'Science',       Icon: TrendingUp },
  { key: 'health',      label: 'Health',        Icon: Heart      },
  { key: 'sports',      label: 'Sports',        Icon: Award      },
  { key: 'environment', label: 'Environment',   Icon: Leaf       },
] as const;

// Popular countries for the manual picker
const COUNTRIES: { code: string; name: string; flag: string }[] = [
  { code: '',   name: 'Worldwide',      flag: '🌍' },
  { code: 'us', name: 'United States',  flag: '🇺🇸' },
  { code: 'gb', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'in', name: 'India',          flag: '🇮🇳' },
  { code: 'au', name: 'Australia',      flag: '🇦🇺' },
  { code: 'ca', name: 'Canada',         flag: '🇨🇦' },
  { code: 'de', name: 'Germany',        flag: '🇩🇪' },
  { code: 'fr', name: 'France',         flag: '🇫🇷' },
  { code: 'sg', name: 'Singapore',      flag: '🇸🇬' },
  { code: 'ae', name: 'UAE',            flag: '🇦🇪' },
  { code: 'jp', name: 'Japan',          flag: '🇯🇵' },
  { code: 'br', name: 'Brazil',         flag: '🇧🇷' },
  { code: 'za', name: 'South Africa',   flag: '🇿🇦' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(d: string) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60)    return 'Just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function srcLabel(a: NewsArticle) {
  return a.source_name || a.source_id || '';
}

// Reverse geocode lat/lng → ISO country code (lowercase)
async function reverseGeocode(lat: number, lng: number): Promise<{ code: string; name: string } | null> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
    );
    const data = await res.json();
    if (data.countryCode) {
      return { code: data.countryCode.toLowerCase(), name: data.countryName || data.countryCode };
    }
  } catch (_) {}
  return null;
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-white/[0.05] ${className ?? ''}`} />;
}

function HeroSkeleton() {
  return (
    <div className="relative w-full h-[300px] md:h-[400px] rounded-2xl overflow-hidden bg-white/[0.04]">
      <Skeleton className="absolute inset-0 rounded-none" />
      <div className="absolute bottom-0 left-0 right-0 p-6 space-y-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-7 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-28" />
      </div>
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="flex flex-col bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden">
      <Skeleton className="h-[136px] rounded-none" />
      <div className="p-4 space-y-2.5">
        <Skeleton className="h-2.5 w-20" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-2.5 w-16" />
      </div>
    </div>
  );
}

// ─── Location picker ──────────────────────────────────────────────────────────

interface LocationState {
  code: string;
  name: string;
  flag: string;
  auto: boolean;
}

function LocationPicker({
  location, onChange
}: {
  location: LocationState | null;
  onChange: (c: { code: string; name: string; flag: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const current = location
    ? COUNTRIES.find(c => c.code === location.code) ?? COUNTRIES[0]
    : COUNTRIES[0];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all border ${
          open
            ? 'border-violet-500/40 bg-violet-600/10 text-violet-300'
            : 'border-white/[0.08] bg-white/[0.04] text-white/50 hover:text-white/70 hover:border-white/20'
        }`}
      >
        <MapPin size={10} className="flex-shrink-0" />
        <span className="max-w-[90px] truncate">
          {location ? (
            <>{current.flag} {location.name}{location.auto && <span className="text-violet-400 ml-1">(auto)</span>}</>
          ) : 'Worldwide'}
        </span>
        <ChevronDown size={9} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 w-52 bg-[#13121F] border border-white/[0.10] rounded-xl shadow-2xl overflow-hidden">
          <div className="px-3 py-2 border-b border-white/[0.06]">
            <p className="text-[10px] text-white/30 font-medium uppercase tracking-widest">Choose location</p>
          </div>
          <div className="overflow-y-auto max-h-64">
            {COUNTRIES.map(c => (
              <button
                key={c.code}
                onClick={() => { onChange(c); setOpen(false); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.05] transition ${
                  current.code === c.code ? 'bg-violet-600/10 text-violet-300' : 'text-white/60'
                }`}
              >
                <span className="text-base leading-none">{c.flag}</span>
                <span className="text-[12px] font-medium">{c.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Hero Card ────────────────────────────────────────────────────────────────

function HeroCard({ article }: { article: NewsArticle }) {
  const [saved, setSaved] = useState(false);

  return (
    <div
      className="relative w-full h-[300px] md:h-[400px] rounded-2xl overflow-hidden cursor-pointer group"
      onClick={() => window.open(article.link, '_blank', 'noopener')}
    >
      {article.image_url ? (
        <img
          src={article.image_url}
          alt={article.title}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 to-violet-950" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

      <button
        className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center hover:bg-black/60 transition"
        onClick={e => { e.stopPropagation(); setSaved(s => !s); }}
      >
        {saved
          ? <BookmarkCheck size={13} className="text-violet-400 fill-violet-400" />
          : <Bookmark size={13} className="text-white/60" />}
      </button>

      <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8">
        {article.category?.[0] && (
          <span className="inline-block mb-3 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded-full bg-violet-600/80 text-white backdrop-blur-sm">
            {article.category[0]}
          </span>
        )}
        <h2 className="text-xl md:text-2xl font-bold text-white leading-snug mb-3 line-clamp-3">
          {article.title}
        </h2>
        {article.description && (
          <p className="hidden md:block text-sm text-white/55 mb-4 line-clamp-2 leading-relaxed">
            {article.description}
          </p>
        )}
        <div className="flex items-center gap-2 text-[11px] text-white/45">
          {article.source_icon && (
            <img src={article.source_icon} alt="" className="w-3.5 h-3.5 rounded-full"
              onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
          )}
          <span className="text-white/65 font-medium">{srcLabel(article)}</span>
          <span className="opacity-40">&middot;</span>
          <span>{timeAgo(article.pubDate)}</span>
          <span className="hidden sm:flex items-center gap-1 text-violet-400/80 font-medium ml-1">
            Read <ChevronRight size={11} />
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Article Card ─────────────────────────────────────────────────────────────

function ArticleCard({ article }: { article: NewsArticle }) {
  const [saved, setSaved] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  return (
    <div
      className="group flex flex-col bg-white/[0.03] hover:bg-white/[0.055] border border-white/[0.06] hover:border-violet-500/25 rounded-xl overflow-hidden cursor-pointer transition-all duration-200"
      onClick={() => window.open(article.link, '_blank', 'noopener')}
    >
      <div className="relative h-[136px] flex-shrink-0 bg-white/[0.04] overflow-hidden">
        {article.image_url && !imgErr ? (
          <img
            src={article.image_url}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={() => setImgErr(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Globe size={24} className="text-white/[0.07]" />
          </div>
        )}
        <button
          className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
          onClick={e => { e.stopPropagation(); setSaved(s => !s); }}
        >
          {saved
            ? <BookmarkCheck size={11} className="text-violet-400 fill-violet-400" />
            : <Bookmark size={11} className="text-white/60" />}
        </button>
        {article.category?.[0] && (
          <span className="absolute bottom-2 left-2 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-black/60 text-white/65 rounded-full backdrop-blur-sm">
            {article.category[0]}
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-3.5">
        <div className="flex items-center gap-1.5 mb-2">
          {article.source_icon && (
            <img src={article.source_icon} alt="" className="w-3 h-3 rounded-full opacity-60"
              onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
          )}
          <span className="text-[10px] font-semibold text-violet-400/75 truncate max-w-[90px]">
            {srcLabel(article)}
          </span>
          <span className="text-white/15 text-[10px]">&middot;</span>
          <span className="text-[10px] text-white/25 whitespace-nowrap">{timeAgo(article.pubDate)}</span>
        </div>

        <h3 className="text-[13px] font-semibold text-white/80 leading-snug line-clamp-3 mb-2 group-hover:text-white transition-colors flex-1">
          {article.title}
        </h3>

        <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/[0.05]">
          <div className="flex gap-1">
            {article.keywords?.slice(0, 2).map((k, i) => (
              <span key={i} className="text-[9px] px-1.5 py-0.5 rounded bg-white/[0.05] text-white/25">
                {k}
              </span>
            ))}
          </div>
          <span className="text-[10px] text-violet-500/50 group-hover:text-violet-400 transition flex items-center gap-0.5">
            Read <ExternalLink size={9} />
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function NewsFeedPage() {
  const [articles, setArticles]       = useState<NewsArticle[]>([]);
  const [loading, setLoading]         = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [query, setQuery]             = useState('');
  const [activeCat, setActiveCat]     = useState('');
  const [nextPage, setNextPage]       = useState<string | undefined>();
  const [location, setLocation]       = useState<LocationState | null>(null);
  const [locLoading, setLocLoading]   = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-detect location on mount
  useEffect(() => {
    if (!navigator.geolocation) return;
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const result = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        if (result) {
          const flag = COUNTRIES.find(c => c.code === result.code)?.flag ?? '🌍';
          setLocation({ code: result.code, name: result.name, flag, auto: true });
        }
        setLocLoading(false);
      },
      () => setLocLoading(false),
      { timeout: 6000 }
    );
  }, []);

  const load = useCallback(async (opts: {
    reset?: boolean; page?: string; q?: string; cat?: string; loc?: string;
  } = {}) => {
    const isReset = opts.reset !== false;
    if (isReset) { setLoading(true); setError(null); }
    else setLoadingMore(true);

    try {
      const q   = opts.q   !== undefined ? opts.q   : query;
      const cat = opts.cat !== undefined ? opts.cat : activeCat;
      const loc = opts.loc !== undefined ? opts.loc : (location?.code ?? '');

      const params: any = { size: 10, language: 'en', prioritydomain: 'top' };
      if (q.trim())   params.q        = q.trim();
      if (cat)        params.category = cat;
      if (loc)        params.country  = loc;
      if (!q && !cat) params.category = 'top';
      if (opts.page)  params.page     = opts.page;

      const res   = await fetchNews(params);
      const items = res.results || [];

      if (isReset) setArticles(items);
      else         setArticles(prev => [...prev, ...items]);

      setNextPage(res.nextPage || undefined);
    } catch (e: any) {
      setError(e.message || 'Failed to load news');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [query, activeCat, location]);

  // Reload when category or location changes
  useEffect(() => { load({ reset: true }); }, [activeCat, location]); // eslint-disable-line

  const handleSearch = () => load({ reset: true, q: query });

  const clearSearch = () => {
    setQuery('');
    load({ reset: true, q: '' });
  };

  const handleLocationChange = (c: { code: string; name: string; flag: string }) => {
    setLocation({ ...c, auto: false });
  };

  const hero = articles[0];
  const rest = articles.slice(1);

  return (
    <div className="h-full flex flex-col bg-[#060703] text-white">

      {/* ── Top bar ──────────────────────────────────────────────── */}
      <div className="flex-shrink-0 border-b border-white/[0.06]">

        {/* Title + location row */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center flex-shrink-0">
              <TrendingUp size={13} className="text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white leading-none">News Feed</h1>
              <p className="text-[10px] text-white/25 mt-0.5">
                {locLoading ? 'Detecting location…' : location ? `Local news for ${location.name}` : 'Worldwide headlines'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LocationPicker location={location} onChange={handleLocationChange} />
            <button
              onClick={() => load({ reset: true })}
              disabled={loading}
              className="w-7 h-7 rounded-lg border border-white/[0.08] flex items-center justify-center text-white/35 hover:text-white/60 hover:border-white/20 transition disabled:opacity-30"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="px-5 pb-3">
          <div className="relative">
            <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25 pointer-events-none" />
            <input
              ref={inputRef}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="Search topics, companies, keywords…"
              className="w-full bg-white/[0.04] border border-white/[0.07] rounded-lg pl-8 pr-8 py-2 text-[13px] text-white placeholder-white/20 outline-none focus:border-violet-500/40 focus:bg-white/[0.06] transition"
            />
            {query && (
              <button onClick={clearSearch} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/50 transition">
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Category pills */}
        <div className="flex gap-1.5 px-5 pb-3 overflow-x-auto scrollbar-hide">
          {CATS.map(({ key, label, Icon }) => {
            const active = key === activeCat;
            return (
              <button
                key={key}
                onClick={() => { setActiveCat(key); setQuery(''); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all flex-shrink-0 ${
                  active
                    ? 'bg-violet-600 text-white shadow-lg shadow-violet-900/40'
                    : 'bg-white/[0.04] text-white/35 hover:bg-white/[0.08] hover:text-white/60 border border-white/[0.06]'
                }`}
              >
                <Icon size={10} />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Scrollable content ──────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-5 space-y-4">
            <HeroSkeleton />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-64 px-6 text-center">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center mb-3">
              <Globe size={18} className="text-red-400" />
            </div>
            <p className="text-sm font-semibold text-white/60 mb-1">Could not load news</p>
            <p className="text-xs text-white/25 mb-4 max-w-xs">{error}</p>
            <button
              onClick={() => load({ reset: true })}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition"
            >
              Try again
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center mb-3">
              <Search size={18} className="text-white/15" />
            </div>
            <p className="text-sm text-white/40">No articles found</p>
            <p className="text-xs text-white/20 mt-1">Try a different search or category</p>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            {/* Context label */}
            <div className="flex items-center gap-2 text-[11px] text-white/25">
              {location && (
                <span className="flex items-center gap-1 text-violet-400/60">
                  <MapPin size={10} />
                  {location.name}
                  {location.auto && <span className="text-white/20">(auto)</span>}
                  <span className="text-white/10 ml-1">&middot;</span>
                </span>
              )}
              <span>{articles.length} articles</span>
              {query && <span>&middot; "{query}"</span>}
            </div>

            {hero && <HeroCard article={hero} />}

            {rest.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {rest.map(a => <ArticleCard key={a.article_id} article={a} />)}
              </div>
            )}

            {nextPage && (
              <div className="flex justify-center pb-4 pt-1">
                <button
                  onClick={() => load({ reset: false, page: nextPage })}
                  disabled={loadingMore}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06] text-white/40 hover:text-white/70 text-[12px] font-medium transition disabled:opacity-30"
                >
                  {loadingMore
                    ? <><Spinner size="sm" color="white" /> Loading…</>
                    : <>Load more <ChevronRight size={12} /></>}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
