"""
Web Search Tool for BI Agent
Handles internet search, news aggregation, and competitor research
Uses Google Custom Search API with DuckDuckGo fallback.
"""

import os
import json
import httpx
from typing import Dict, Any, List, Optional
from datetime import datetime, timedelta

from google.genai import types


class WebSearchTool:
    """
    Tool for searching the web and gathering business intelligence.

    Capabilities:
    - Web search using Google Custom Search API
    - News aggregation
    - Competitor analysis
    - Market research
    """

    def __init__(self):
        self.google_api_key = os.getenv("GOOGLE_SEARCH_API_KEY") or os.getenv("GOOGLE_CLOUD_API_KEY")
        self.google_cse_id = os.getenv("GOOGLE_SEARCH_ENGINE_ID")
        self.news_api_key = os.getenv("NEWS_API_KEY")
        self._http_timeout = 12.0

    def get_declarations(self) -> List[types.FunctionDeclaration]:
        """Return function declarations for this tool."""
        return [
            types.FunctionDeclaration(
                name="web_search",
                description="Search the web for real-time information, financial data, company info, market data. Always call this before visualizing external data.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "query": types.Schema(
                            type=types.Type.STRING,
                            description="The search query. Be specific, e.g. 'Nvidia Q4 FY2024 revenue earnings'"
                        ),
                        "num_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of results to return (default: 8)"
                        ),
                        "site": types.Schema(
                            type=types.Type.STRING,
                            description="Limit search to a specific site (e.g., 'finance.yahoo.com')"
                        ),
                    },
                    required=["query"]
                )
            ),
            types.FunctionDeclaration(
                name="search_news",
                description="Search for recent news articles on a topic or company",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "query": types.Schema(
                            type=types.Type.STRING,
                            description="News topic to search for"
                        ),
                        "days": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of days back to search (default: 7)"
                        ),
                        "sources": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Specific news sources to search"
                        ),
                    },
                    required=["query"]
                )
            ),
            types.FunctionDeclaration(
                name="analyze_competitor",
                description="Gather intelligence about a competitor company",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "company_name": types.Schema(
                            type=types.Type.STRING,
                            description="Name of the competitor company"
                        ),
                        "aspects": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Aspects to analyze (e.g., 'products', 'pricing', 'news')"
                        ),
                    },
                    required=["company_name"]
                )
            ),
            types.FunctionDeclaration(
                name="market_research",
                description="Research a market or industry for trends and insights",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "industry": types.Schema(
                            type=types.Type.STRING,
                            description="Industry or market to research"
                        ),
                        "focus_areas": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Specific areas to focus on (e.g., 'trends', 'size', 'players')"
                        ),
                    },
                    required=["industry"]
                )
            ),
            types.FunctionDeclaration(
                name="get_company_info",
                description="Get general information about a company including revenue, products, and news",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "company_name": types.Schema(
                            type=types.Type.STRING,
                            description="Name of the company"
                        ),
                    },
                    required=["company_name"]
                )
            ),
        ]

    def has_function(self, name: str) -> bool:
        """Check if this tool has a function with the given name."""
        return name in [
            "web_search", "search_news", "analyze_competitor",
            "market_research", "get_company_info"
        ]

    async def execute(self, function_name: str, args: Dict[str, Any]) -> Dict[str, Any]:
        """Execute a tool function."""
        try:
            if function_name == "web_search":
                return await self.web_search(**args)
            elif function_name == "search_news":
                return await self.search_news(**args)
            elif function_name == "analyze_competitor":
                return await self.analyze_competitor(**args)
            elif function_name == "market_research":
                return await self.market_research(**args)
            elif function_name == "get_company_info":
                return await self.get_company_info(**args)
            else:
                return {"error": f"Unknown function: {function_name}"}
        except Exception as e:
            return {"error": str(e)}

    # ─────────────────────────────────────────────────────────────
    # Internal helpers
    # ─────────────────────────────────────────────────────────────

    async def _google_custom_search(
        self, query: str, num: int = 8, site: Optional[str] = None
    ) -> Optional[List[Dict]]:
        """Call Google Custom Search API.  Returns None if not configured."""
        if not self.google_api_key or not self.google_cse_id:
            return None

        search_q = f"site:{site} {query}" if site else query
        params = {
            "key": self.google_api_key,
            "cx": self.google_cse_id,
            "q": search_q,
            "num": min(num, 10),
        }
        try:
            async with httpx.AsyncClient(timeout=self._http_timeout) as client:
                resp = await client.get(
                    "https://www.googleapis.com/customsearch/v1", params=params
                )
                if resp.status_code != 200:
                    return None
                data = resp.json()
                results = []
                for item in data.get("items", []):
                    results.append({
                        "title": item.get("title", ""),
                        "url": item.get("link", ""),
                        "snippet": item.get("snippet", ""),
                        "source": item.get("displayLink", ""),
                    })
                return results or None
        except Exception:
            return None

    async def _duckduckgo_search(self, query: str) -> List[Dict]:
        """DuckDuckGo Instant Answer API + related topics as fallback."""
        results: List[Dict] = []
        try:
            async with httpx.AsyncClient(timeout=self._http_timeout) as client:
                resp = await client.get(
                    "https://api.duckduckgo.com/",
                    params={"q": query, "format": "json", "no_html": "1", "skip_disambig": "1"},
                    headers={"User-Agent": "TrigentAI-BI-Agent/1.0"},
                )
                if resp.status_code != 200:
                    return results
                data = resp.json()

                # Abstract (often the most useful answer)
                if data.get("AbstractText"):
                    results.append({
                        "title": data.get("Heading", query),
                        "url": data.get("AbstractURL", ""),
                        "snippet": data["AbstractText"],
                        "source": data.get("AbstractSource", "DuckDuckGo"),
                    })

                # Related topics
                for topic in data.get("RelatedTopics", [])[:6]:
                    if isinstance(topic, dict) and topic.get("Text"):
                        results.append({
                            "title": topic.get("Text", "")[:120],
                            "url": topic.get("FirstURL", ""),
                            "snippet": topic.get("Text", ""),
                            "source": "DuckDuckGo",
                        })
        except Exception:
            pass
        return results

    async def _fetch_page_snippet(self, url: str, max_chars: int = 800) -> str:
        """Fetch a URL and return a plain-text snippet."""
        try:
            from bs4 import BeautifulSoup
            async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
                resp = await client.get(
                    url,
                    headers={"User-Agent": "TrigentAI-BI-Agent/1.0 (research bot)"},
                )
                if resp.status_code != 200:
                    return ""
                soup = BeautifulSoup(resp.text, "html.parser")
                # Remove script/style
                for tag in soup(["script", "style", "nav", "footer", "header"]):
                    tag.decompose()
                text = soup.get_text(separator=" ", strip=True)
                # Collapse whitespace
                import re
                text = re.sub(r"\s+", " ", text).strip()
                return text[:max_chars]
        except Exception:
            return ""

    # ─────────────────────────────────────────────────────────────
    # Public tool methods
    # ─────────────────────────────────────────────────────────────

    async def web_search(
        self,
        query: str,
        num_results: int = 8,
        site: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Search the web using Google Custom Search with DuckDuckGo fallback."""
        search_query = f"site:{site} {query}" if site else query

        # 1. Try Google Custom Search
        results = await self._google_custom_search(query, num_results, site)

        # 2. Fallback to DuckDuckGo
        if not results:
            results = await self._duckduckgo_search(search_query)

        # 3. If still empty, return a clear error so the agent knows data is unavailable
        if not results:
            return {
                "data": {
                    "query": search_query,
                    "result_count": 0,
                    "results": [],
                    "note": (
                        "No search results found. Web search API keys may not be configured. "
                        "Set GOOGLE_SEARCH_API_KEY and GOOGLE_SEARCH_ENGINE_ID environment variables "
                        "to enable Google Custom Search. Using knowledge cutoff data instead."
                    ),
                }
            }

        return {
            "data": {
                "query": search_query,
                "result_count": len(results),
                "results": results[:num_results],
            }
        }

    async def search_news(
        self,
        query: str,
        days: int = 7,
        sources: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Search for recent news articles."""
        # Try Google Custom Search with news-specific query
        news_query = f"{query} news {datetime.now().strftime('%Y')}"
        results = await self._google_custom_search(news_query, num=8)

        if not results:
            # Fallback: DuckDuckGo news search
            results = await self._duckduckgo_search(f"{query} latest news")

        articles = []
        for r in (results or []):
            articles.append({
                "title": r.get("title", ""),
                "source": r.get("source", ""),
                "url": r.get("url", ""),
                "published_at": datetime.now().isoformat(),
                "description": r.get("snippet", ""),
            })

        if sources:
            articles = [
                a for a in articles
                if a["source"].lower() in [s.lower() for s in sources]
            ] or articles  # don't return empty if filter eliminates all

        return {
            "data": {
                "query": query,
                "period": f"Last {days} days",
                "article_count": len(articles),
                "articles": articles,
            }
        }

    async def analyze_competitor(
        self,
        company_name: str,
        aspects: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Gather competitive intelligence about a company."""
        aspects = aspects or ["overview", "products", "news"]
        analysis: Dict[str, Any] = {
            "company": company_name,
            "analysis_date": datetime.now().isoformat(),
            "data": {},
        }

        # Search for real data
        search_query = f"{company_name} company overview revenue products 2024 2025"
        results = await self._google_custom_search(search_query, num=6)
        if not results:
            results = await self._duckduckgo_search(search_query)

        if results:
            snippets = "\n".join(
                f"- {r['title']}: {r['snippet']}" for r in results[:4]
            )
            analysis["data"]["search_results"] = results[:6]
            analysis["data"]["summary"] = snippets

        if "news" in aspects:
            news_result = await self.search_news(f"{company_name} latest", days=30)
            analysis["data"]["recent_news"] = news_result["data"]["articles"][:4]

        return {"data": analysis}

    async def market_research(
        self,
        industry: str,
        focus_areas: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Research a market or industry."""
        focus_areas = focus_areas or ["trends", "size", "players", "forecast"]

        research: Dict[str, Any] = {
            "industry": industry,
            "research_date": datetime.now().isoformat(),
            "data": {},
        }

        # Search for industry data
        query = f"{industry} market size trends forecast 2024 2025 2026"
        results = await self._google_custom_search(query, num=8)
        if not results:
            results = await self._duckduckgo_search(query)

        if results:
            research["data"]["search_results"] = results[:6]
            research["data"]["summary"] = "\n".join(
                f"- {r['title']}: {r['snippet']}" for r in results[:5]
            )

        return {"data": research}

    async def get_company_info(self, company_name: str) -> Dict[str, Any]:
        """Get general information about a company."""
        query = f"{company_name} annual revenue employees products headquarters 2024"
        results = await self._google_custom_search(query, num=6)
        if not results:
            results = await self._duckduckgo_search(query)

        info: Dict[str, Any] = {
            "name": company_name,
            "search_results": results[:5] if results else [],
        }

        if results:
            # Provide a combined snippet for the agent to parse
            info["summary"] = "\n".join(
                f"- {r['title']}: {r['snippet']}" for r in results[:4]
            )

        # Also search for recent news
        news_query = f"{company_name} news 2024 2025"
        news_results = await self._google_custom_search(news_query, num=4)
        if not news_results:
            news_results = await self._duckduckgo_search(news_query)
        if news_results:
            info["recent_news"] = [r["title"] for r in news_results[:3]]

        return {"data": info}
