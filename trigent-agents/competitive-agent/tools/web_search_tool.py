"""
Web search tool for competitive intelligence — DuckDuckGo based.
"""

import json
import logging
import urllib.parse
import urllib.request

logger = logging.getLogger("competitive-agent.web_search")


def web_search(query: str, max_results: int = 8) -> str:
    """
    Search the web for competitive intelligence and market data.

    Args:
        query: Search query string
        max_results: Maximum number of results (default 8)

    Returns:
        JSON string with search results
    """
    try:
        encoded = urllib.parse.quote_plus(query)
        url = f"https://html.duckduckgo.com/html/?q={encoded}"

        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (compatible; TrigentAI/1.0)",
                "Accept": "text/html",
            },
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            html = response.read().decode("utf-8", errors="ignore")

        results = []
        import re
        # Extract result snippets from DuckDuckGo HTML
        pattern = r'<a class="result__a"[^>]*href="([^"]*)"[^>]*>([^<]+)</a>.*?<a class="result__snippet"[^>]*>([^<]*)</a>'
        matches = re.findall(pattern, html, re.DOTALL)

        for url_raw, title, snippet in matches[:max_results]:
            # Clean up DuckDuckGo redirect URLs
            actual_url = url_raw
            if "uddg=" in url_raw:
                try:
                    actual_url = urllib.parse.unquote(url_raw.split("uddg=")[1].split("&")[0])
                except Exception:
                    pass
            results.append({
                "title": title.strip(),
                "url": actual_url,
                "snippet": snippet.strip(),
            })

        if not results:
            # Fallback: try simpler extraction
            title_pattern = r'<a class="result__a"[^>]*>([^<]+)</a>'
            titles = re.findall(title_pattern, html)[:max_results]
            for t in titles:
                results.append({"title": t.strip(), "url": "", "snippet": ""})

        logger.info(f"Web search '{query}': {len(results)} results")
        return json.dumps({
            "query": query,
            "total_found": len(results),
            "results": results,
        }, indent=2)

    except Exception as e:
        logger.error(f"Web search error: {e}")
        return json.dumps({"error": str(e), "results": []})
