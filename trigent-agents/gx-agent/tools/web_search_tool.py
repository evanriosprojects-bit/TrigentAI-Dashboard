"""
Web Search Tool for AI Agent
Uses DuckDuckGo for real-time web search (no API key required).
"""

import logging
import json
from typing import List, Dict, Any

logger = logging.getLogger("ai-agent.web_search")

try:
    import httpx
except ImportError:
    httpx = None


async def _duckduckgo_search(query: str, max_results: int = 5) -> List[Dict[str, str]]:
    """Search using DuckDuckGo Instant Answer API."""
    if httpx is None:
        return [{"title": "Error", "snippet": "httpx not installed", "url": ""}]

    results = []
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            # Use DuckDuckGo HTML search
            resp = await client.get(
                "https://html.duckduckgo.com/html/",
                params={"q": query},
                headers={"User-Agent": "Mozilla/5.0 (compatible; TrigentAI/1.0)"},
                follow_redirects=True,
            )
            if resp.status_code == 200:
                from bs4 import BeautifulSoup
                soup = BeautifulSoup(resp.text, "html.parser")
                for item in soup.select(".result")[:max_results]:
                    title_el = item.select_one(".result__a")
                    snippet_el = item.select_one(".result__snippet")
                    url_el = item.select_one(".result__url")
                    if title_el:
                        results.append({
                            "title": title_el.get_text(strip=True),
                            "snippet": snippet_el.get_text(strip=True) if snippet_el else "",
                            "url": url_el.get_text(strip=True) if url_el else "",
                        })
    except Exception as e:
        logger.warning(f"DuckDuckGo search failed: {e}")
        results.append({"title": "Search Error", "snippet": str(e), "url": ""})

    return results if results else [{"title": "No results", "snippet": f"No results found for: {query}", "url": ""}]


def web_search(query: str, max_results: int = 5) -> str:
    """
    Search the web for real-time information.

    Args:
        query: The search query string.
        max_results: Maximum number of results to return (default 5).

    Returns:
        A JSON string containing search results with title, snippet, and url.
    """
    import asyncio

    logger.info(f"Web search: '{query}' (max {max_results} results)")

    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor() as pool:
                results = pool.submit(
                    asyncio.run, _duckduckgo_search(query, max_results)
                ).result()
        else:
            results = asyncio.run(_duckduckgo_search(query, max_results))
    except Exception as e:
        logger.error(f"Search error: {e}")
        results = [{"title": "Error", "snippet": str(e), "url": ""}]

    return json.dumps({"query": query, "results": results}, ensure_ascii=False)
