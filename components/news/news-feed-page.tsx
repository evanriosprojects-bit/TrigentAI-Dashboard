'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchNews, type NewsArticle } from '@/lib/newsdata';
import {
  Input, Button, Chip, Spinner,
} from '@heroui/react';
import {
  Search, ExternalLink, Clock, TrendingUp, Globe,
  RefreshCw, Bookmark, BookmarkCheck, Flame,
  BarChart2, Cpu, Heart, Zap, Award, Leaf,
  ChevronDown,
} from 'lucide-react';

// ─── Category config ─────────────────────────────────────────────────────────

const CATEGORIES = [
  { key: '', label: 'Top Stories', icon: Flame, color: 'from-orange-500 to-red-500', chipColor: 'warning' as const },
  { key: 'business', label: 'Business', icon: BarChart2, color: 'from-blue-500 to-indigo-600', chipColor: 'primary' as const },
  { key: 'technology', label: 'Technology', icon: Cpu, color: 'from-purple-500 to-violet-600', chipColor: 'secondary' as const },
  { key: 'science', label: 'Science', icon: Zap, color: 'from-yellow-500 to-orange-500', chipColor: 'warning' as const },
  { key: 'health', label: 'Health', icon: Heart, color: 'from-rose-500 to-pink-600', chipColor: 'danger' as const },
  { key: 'world', label: 'World', icon: Globe, color: 'from-teal-500 to-cyan-600', chipColor: 'success' as const },
  { key: 'sports', label: 'Sports', icon: Award, color: 'from-green-500 to-emerald-600', chipColor: 'success' as const },
  { key: 'environment', label: 'Environment', icon: Leaf, color: 'from-emerald-500 to-green-600', chipColor: 'success' as const },
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const ms = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function sentimentBadge(s?: string) {
  if (s === 'positive') return { label: '↑ Positive', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' };
  if (s === 'negative') return { label: '↓ Negative', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400' };
  return null;
}

// ─── Skeleton card ────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="rounded-2xl overflow-hidden bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 animate-pulse">
      <div className="h-44 bg-gray-200 dark:bg-gray-700" />
      <div className="p-4 space-y-3">
        <div className="h-3 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded" />
        <div className="h-4 w-4/5 bg-gray-200 dark:bg-gray-700 rounded" />
        <div className="h-3 w-1/2 bg-gray-200 dark:bg-gray-700 rounded" />
      </div>
    </div>
  );
}

// ─── Hero article card ────────────────────────────────────────────────────────

function HeroCard({ article }: { article: NewsArticle }) {
  const [bookmarked, setBookmarked] = useState(false);
  const sbadge = sentimentBadge(article.sentiment);

  return (
    <div
      className="relative rounded-2xl overflow-hidden cursor-pointer group shadow-lg hover:shadow-2xl transition-all duration-300"
      onClick={() => window.open(article.link, '_blank', 'noopener')}
    >
      {/* Background image */}
      <div className="relative h-72 sm:h-96">
        {article.image_url ? (
          <img
            src={article.image_url}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-purple-600 to-indigo-700" />
        )}
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      </div>

      {/* Content */}
      <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-7">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          {article.category?.[0] && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-600 text-white uppercase tracking-wide">
              {article.category[0]}
            </span>
          )}
          {sbadge && (
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${sbadge.cls}`}>
              {sbadge.label}
            </span>
          )}
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug line-clamp-3 mb-3">
          {article.title}
        </h2>

        <p className="text-sm text-white/75 line-clamp-2 mb-4 hidden sm:block">
          {article.description}
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {article.source_icon && (
              <img src={article.source_icon} alt="" className="w-5 h-5 rounded-full bg-white/20" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            )}
            <span className="text-xs text-white/80 font-medium">{article.source_name || article.source_id}</span>
            <span className="text-white/40">·</span>
            <span className="text-xs text-white/60 flex items-center gap-1">
              <Clock size={11} /> {timeAgo(article.pubDate)}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              className="p-2 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-sm transition"
              onClick={(e) => { e.stopPropagation(); setBookmarked(b => !b); }}
            >
              {bookmarked
                ? <BookmarkCheck size={15} className="text-yellow-400 fill-yellow-400" />
                : <Bookmark size={15} className="text-white" />}
            </button>
            <button className="p-2 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-sm transition">
              <ExternalLink size={15} className="text-white" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Regular article card ─────────────────────────────────────────────────────

function ArticleCard({ article }: { article: NewsArticle }) {
  const [bookmarked, setBookmarked] = useState(false);
  const sbadge = sentimentBadge(article.sentiment);
  const cat = CATEGORIES.find(c => article.category?.includes(c.key));

  return (
    <div
      className="group flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 hover:shadow-xl hover:border-purple-200 dark:hover:border-purple-800 transition-all duration-300 cursor-pointer"
      onClick={() => window.open(article.link, '_blank', 'noopener')}
    >
      {/* Image */}
      <div className="relative h-44 overflow-hidden flex-shrink-0">
        {article.image_url ? (
          <img
            src={article.image_url}
            alt={article.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => { e.currentTarget.style.display = 'none'; (e.currentTarget.parentElement as HTMLElement).classList.add('bg-gradient-to-br', cat?.color || 'from-purple-500 to-indigo-600'); }}
          />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${cat?.color || 'from-purple-500 to-indigo-600'} flex items-center justify-center`}>
            {cat ? <cat.icon size={40} className="text-white/40" /> : <Globe size={40} className="text-white/40" />}
          </div>
        )}

        {/* Bookmark button */}
        <button
          className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/90 dark:bg-gray-900/90 shadow hover:scale-110 transition z-10"
          onClick={(e) => { e.stopPropagation(); setBookmarked(b => !b); }}
        >
          {bookmarked
            ? <BookmarkCheck size={14} className="text-yellow-500 fill-yellow-500" />
            : <Bookmark size={14} className="text-gray-500 dark:text-gray-400" />}
        </button>

        {/* Category pill */}
        {article.category?.[0] && (
          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/60 text-white backdrop-blur-sm uppercase tracking-wider">
            {article.category[0]}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-4">
        {/* Source row */}
        <div className="flex items-center gap-1.5 mb-2.5">
          {article.source_icon && (
            <img src={article.source_icon} alt="" className="w-4 h-4 rounded-full" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          )}
          <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 truncate max-w-[120px]">
            {article.source_name || article.source_id}
          </span>
          <span className="text-gray-300 dark:text-gray-600">·</span>
          <span className="text-xs text-gray-400 flex items-center gap-0.5 whitespace-nowrap">
            <Clock size={10} /> {timeAgo(article.pubDate)}
          </span>
          {sbadge && (
            <>
              <span className="text-gray-300 dark:text-gray-600 hidden sm:inline">·</span>
              <span className={`hidden sm:inline px-1.5 py-0.5 rounded text-[10px] font-semibold ${sbadge.cls}`}>
                {sbadge.label}
              </span>
            </>
          )}
        </div>

        {/* Title */}
        <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white line-clamp-2 leading-snug mb-2 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
          {article.title}
        </h3>

        {/* Description */}
        {article.description && (
          <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed flex-1 mb-3">
            {article.description}
          </p>
        )}

        {/* Keywords */}
        {article.keywords && article.keywords.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {article.keywords.slice(0, 3).map((kw, i) => (
              <span key={i} className="px-1.5 py-0.5 text-[10px] rounded bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400">
                {kw}
              </span>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-800 mt-auto">
          {article.creator?.[0] ? (
            <span className="text-xs text-gray-400 truncate max-w-[120px]">By {article.creator[0]}</span>
          ) : (
            <span className="text-xs text-gray-300 dark:text-gray-600">{article.country?.[0]?.toUpperCase() || ''}</span>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-medium text-purple-600 dark:text-purple-400 group-hover:gap-2 transition-all">
            Read more <ExternalLink size={11} />
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function NewsFeedPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [nextPage, setNextPage] = useState<string | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (opts: { reset?: boolean; page?: string; q?: string; cat?: string } = {}) => {
    const isReset = opts.reset ?? true;
    if (isReset) setLoading(true);
    else setLoadingMore(true);
    setError(null);

    try {
      const searchQ = opts.q ?? query;
      const cat = opts.cat ?? activeCategory;
      const params: any = { size: 10, language: 'en', prioritydomain: 'top' };
      if (searchQ.trim()) params.q = searchQ.trim();
      if (cat) params.category = cat;
      if (!searchQ.trim() && !cat) params.category = 'top';
      if (opts.page) params.page = opts.page;

      const res = await fetchNews(params);
      const items = res.results || [];

      if (isReset) setArticles(items);
      else setArticles(prev => [...prev, ...items]);

      setNextPage(res.nextPage || undefined);
    } catch (e: any) {
      setError(e.message || 'Failed to load news');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [query, activeCategory]);

  useEffect(() => { load({ reset: true }); }, [activeCategory]);

  const handleSearch = () => { load({ reset: true, q: query }); };
  const handleLoadMore = () => { if (nextPage) load({ reset: false, page: nextPage }); };

  const activeCat = CATEGORIES.find(c => c.key === activeCategory) || CATEGORIES[0];
  const heroArticle = articles[0];
  const gridArticles = articles.slice(1);

  return (
    <div className="w-full h-full overflow-y-auto bg-gray-50 dark:bg-[#0a0a0f]">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 md:py-6 space-y-5 md:space-y-7">

        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2.5">
              <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center flex-shrink-0">
                <TrendingUp size={18} className="text-white" />
              </span>
              News Feed
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5 ml-0.5">
              Live headlines powered by NewsData.io
            </p>
          </div>
          <Button
            isIconOnly
            variant="flat"
            size="sm"
            className="rounded-xl"
            onPress={() => load({ reset: true })}
            isLoading={loading}
          >
            <RefreshCw size={16} />
          </Button>
        </div>

        {/* ── Search bar ─────────────────────────────────────────── */}
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            placeholder="Search topics, companies, keywords…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
            startContent={<Search size={16} className="text-gray-400 flex-shrink-0" />}
            classNames={{
              inputWrapper: 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl h-11 shadow-sm',
              input: 'text-sm',
            }}
          />
          <Button
            className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold rounded-xl px-5 h-11 flex-shrink-0"
            onPress={handleSearch}
          >
            Search
          </Button>
        </div>

        {/* ── Category pills ─────────────────────────────────────── */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
          {CATEGORIES.map(cat => {
            const isActive = cat.key === activeCategory;
            return (
              <button
                key={cat.key}
                onClick={() => setActiveCategory(cat.key)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex-shrink-0 ${
                  isActive
                    ? 'bg-gradient-to-r ' + cat.color + ' text-white shadow-md'
                    : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:border-purple-300 dark:hover:border-purple-600'
                }`}
              >
                <cat.icon size={12} />
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* ── Content ────────────────────────────────────────────── */}
        {loading ? (
          <div>
            {/* Hero skeleton */}
            <div className="rounded-2xl h-72 sm:h-96 bg-gray-200 dark:bg-gray-800 animate-pulse mb-5" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
              <Globe size={28} className="text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">Couldn't load news</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5 max-w-xs">{error}</p>
            <Button
              className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl"
              onPress={() => load({ reset: true })}
            >
              Try Again
            </Button>
          </div>
        ) : articles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-4">
              <Search size={28} className="text-purple-500" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">No articles found</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs">
              Try a different search term or category
            </p>
          </div>
        ) : (
          <>
            {/* Hero card */}
            {heroArticle && <HeroCard article={heroArticle} />}

            {/* Results count */}
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Showing <span className="font-semibold text-gray-600 dark:text-gray-300">{articles.length}</span> articles
                {activeCategory && <> in <span className="font-semibold text-purple-600 dark:text-purple-400">{activeCat.label}</span></>}
              </p>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {gridArticles.map(article => (
                <ArticleCard key={article.article_id} article={article} />
              ))}
            </div>

            {/* Load more */}
            {nextPage && (
              <div className="flex justify-center pt-2 pb-4">
                <Button
                  variant="bordered"
                  className="rounded-xl border-gray-200 dark:border-gray-700 text-sm font-medium px-8 h-11"
                  endContent={<ChevronDown size={15} />}
                  onPress={handleLoadMore}
                  isLoading={loadingMore}
                >
                  {loadingMore ? 'Loading…' : 'Load more articles'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
