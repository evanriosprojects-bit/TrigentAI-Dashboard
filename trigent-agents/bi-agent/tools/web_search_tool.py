"""
Web Search Tool for BI Agent
Handles internet search, news aggregation, and competitor research
"""

import os
from typing import Dict, Any, List, Optional
from datetime import datetime

from google.genai import types


class WebSearchTool:
    """
    Tool for searching the web and gathering business intelligence.
    
    Capabilities:
    - Web search using Google Custom Search
    - News aggregation
    - Competitor analysis
    - Market research
    """
    
    def __init__(self):
        self.google_api_key = os.getenv("GOOGLE_SEARCH_API_KEY")
        self.google_cse_id = os.getenv("GOOGLE_SEARCH_ENGINE_ID")
        self.news_api_key = os.getenv("NEWS_API_KEY")
    
    def get_declarations(self) -> List[types.FunctionDeclaration]:
        """Return function declarations for this tool."""
        return [
            types.FunctionDeclaration(
                name="web_search",
                description="Search the web for information using Google Custom Search",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "query": types.Schema(
                            type=types.Type.STRING,
                            description="The search query"
                        ),
                        "num_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of results to return (default: 10)"
                        ),
                        "site": types.Schema(
                            type=types.Type.STRING,
                            description="Limit search to a specific site (e.g., 'linkedin.com')"
                        ),
                    },
                    required=["query"]
                )
            ),
            types.FunctionDeclaration(
                name="search_news",
                description="Search for recent news articles on a topic",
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
                description="Get general information about a company",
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
    
    async def web_search(
        self,
        query: str,
        num_results: int = 10,
        site: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Search the web using Google Custom Search.
        
        In production, this would use the actual Google Custom Search API.
        For now, returns simulated results.
        """
        # Build search query
        search_query = f"site:{site} {query}" if site else query
        
        # Simulated search results
        results = [
            {
                "title": "Business Intelligence Trends 2026 - Gartner",
                "url": "https://www.gartner.com/en/insights/bi-trends-2026",
                "snippet": "The top business intelligence trends for 2026 include AI-powered analytics, real-time decision making, and embedded BI in operational workflows...",
                "source": "gartner.com"
            },
            {
                "title": "How AI is Transforming Business Analytics | Forbes",
                "url": "https://www.forbes.com/ai-business-analytics",
                "snippet": "Artificial intelligence is revolutionizing how businesses analyze data and make decisions. Learn about the latest developments...",
                "source": "forbes.com"
            },
            {
                "title": "Data Analytics Market Size & Forecast 2026 - Statista",
                "url": "https://www.statista.com/data-analytics-market-2026",
                "snippet": "The global data analytics market is projected to reach $450 billion by 2026, growing at a CAGR of 13.2%...",
                "source": "statista.com"
            },
            {
                "title": "Top 10 BI Tools Comparison 2026 | TechRadar",
                "url": "https://www.techradar.com/best-bi-tools-2026",
                "snippet": "We compare the leading business intelligence tools including Tableau, Power BI, Looker, and emerging AI-native platforms...",
                "source": "techradar.com"
            },
        ]
        
        return {
            "data": {
                "query": search_query,
                "result_count": len(results),
                "results": results[:num_results]
            }
        }
    
    async def search_news(
        self,
        query: str,
        days: int = 7,
        sources: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Search for recent news articles."""
        # Simulated news results
        articles = [
            {
                "title": "Tech Giants Report Record Q4 Earnings",
                "source": "Reuters",
                "url": "https://reuters.com/tech-q4-earnings",
                "published_at": "2026-01-30T08:00:00Z",
                "description": "Major technology companies reported better-than-expected earnings for the fourth quarter, driven by AI investments...",
                "image_url": "https://example.com/image1.jpg"
            },
            {
                "title": "AI Adoption Accelerates Across Industries",
                "source": "Bloomberg",
                "url": "https://bloomberg.com/ai-adoption-2026",
                "published_at": "2026-01-29T14:30:00Z",
                "description": "A new survey shows that 78% of enterprises have deployed AI solutions in production, up from 52% last year...",
                "image_url": "https://example.com/image2.jpg"
            },
            {
                "title": "Cloud Computing Market Reaches New Heights",
                "source": "TechCrunch",
                "url": "https://techcrunch.com/cloud-market-2026",
                "published_at": "2026-01-28T10:15:00Z",
                "description": "The cloud computing market surpassed $600 billion in annual revenue, with AWS, Azure, and Google Cloud leading...",
                "image_url": "https://example.com/image3.jpg"
            },
            {
                "title": "Startup Funding Rebounds in 2026",
                "source": "VentureBeat",
                "url": "https://venturebeat.com/startup-funding-2026",
                "published_at": "2026-01-27T16:45:00Z",
                "description": "Venture capital investment in startups has recovered strongly, with AI and climate tech leading the charge...",
                "image_url": "https://example.com/image4.jpg"
            },
        ]
        
        # Filter by sources if specified
        if sources:
            articles = [a for a in articles if a["source"].lower() in [s.lower() for s in sources]]
        
        return {
            "data": {
                "query": query,
                "period": f"Last {days} days",
                "article_count": len(articles),
                "articles": articles
            }
        }
    
    async def analyze_competitor(
        self,
        company_name: str,
        aspects: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Gather competitive intelligence about a company."""
        aspects = aspects or ["overview", "products", "news", "social"]
        
        # Simulated competitor analysis
        analysis = {
            "company": company_name,
            "analysis_date": datetime.now().isoformat(),
            "data": {}
        }
        
        if "overview" in aspects:
            analysis["data"]["overview"] = {
                "description": f"{company_name} is a leading technology company specializing in enterprise software solutions.",
                "founded": 2015,
                "headquarters": "San Francisco, CA",
                "employees": "1,000-5,000",
                "funding": "$250M Series D",
                "valuation": "$2.5B"
            }
        
        if "products" in aspects:
            analysis["data"]["products"] = [
                {"name": "Enterprise Platform", "category": "Core Product", "pricing": "Custom"},
                {"name": "Analytics Suite", "category": "Add-on", "pricing": "$500/month"},
                {"name": "API Gateway", "category": "Developer Tools", "pricing": "Usage-based"},
            ]
        
        if "news" in aspects:
            analysis["data"]["recent_news"] = [
                {"title": f"{company_name} Announces New AI Features", "date": "2026-01-28"},
                {"title": f"{company_name} Expands to European Market", "date": "2026-01-20"},
                {"title": f"{company_name} Partners with Major Cloud Provider", "date": "2026-01-15"},
            ]
        
        if "social" in aspects:
            analysis["data"]["social_presence"] = {
                "linkedin_followers": 45000,
                "twitter_followers": 28000,
                "engagement_rate": "3.2%",
                "sentiment": "Mostly positive"
            }
        
        return {"data": analysis}
    
    async def market_research(
        self,
        industry: str,
        focus_areas: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Research a market or industry."""
        focus_areas = focus_areas or ["trends", "size", "players", "forecast"]
        
        research = {
            "industry": industry,
            "research_date": datetime.now().isoformat(),
            "data": {}
        }
        
        if "size" in focus_areas:
            research["data"]["market_size"] = {
                "current_value": "$85 billion",
                "currency": "USD",
                "year": 2025,
                "growth_rate": "12.5% CAGR"
            }
        
        if "trends" in focus_areas:
            research["data"]["trends"] = [
                {"trend": "AI Integration", "impact": "High", "timeline": "Now - 2027"},
                {"trend": "Cloud Migration", "impact": "High", "timeline": "Ongoing"},
                {"trend": "Real-time Analytics", "impact": "Medium", "timeline": "2026-2028"},
                {"trend": "Self-service BI", "impact": "Medium", "timeline": "Ongoing"},
            ]
        
        if "players" in focus_areas:
            research["data"]["key_players"] = [
                {"name": "Market Leader A", "market_share": "22%", "strengths": "Brand, Scale"},
                {"name": "Market Leader B", "market_share": "18%", "strengths": "Technology, Innovation"},
                {"name": "Challenger C", "market_share": "12%", "strengths": "Price, Agility"},
            ]
        
        if "forecast" in focus_areas:
            research["data"]["forecast"] = {
                "2026": "$95 billion",
                "2027": "$107 billion",
                "2028": "$120 billion",
                "key_drivers": ["Digital transformation", "Data democratization", "AI adoption"]
            }
        
        return {"data": research}
    
    async def get_company_info(self, company_name: str) -> Dict[str, Any]:
        """Get general information about a company."""
        # Simulated company info
        return {
            "data": {
                "name": company_name,
                "description": f"{company_name} is a technology company providing innovative solutions for businesses.",
                "industry": "Technology",
                "founded": 2010,
                "headquarters": "Silicon Valley, CA",
                "website": f"https://www.{company_name.lower().replace(' ', '')}.com",
                "employees": "5,000+",
                "revenue": "$500M+ (estimated)",
                "key_products": ["Product A", "Product B", "Product C"],
                "leadership": [
                    {"name": "John Smith", "title": "CEO"},
                    {"name": "Jane Doe", "title": "CTO"},
                ],
                "recent_news": [
                    "Launched new AI-powered platform",
                    "Expanded to 15 new countries",
                    "Acquired startup for $50M"
                ]
            }
        }
