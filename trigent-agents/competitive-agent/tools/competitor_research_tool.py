"""
Structured competitor research tool — generates analysis frameworks
for competitive positioning, brand comparison, and market mapping.
"""

import json
import logging
from typing import Optional

logger = logging.getLogger("competitive-agent.research")


def competitor_research(
    company: str,
    industry: str,
    location: Optional[str] = None,
    scope: str = "local",
    analysis_type: str = "full",
) -> str:
    """
    Generate a structured competitive research framework for a company.

    Args:
        company: Company or brand name being analyzed
        industry: Industry or business type (e.g., "coffee shop", "SaaS")
        location: Primary location (e.g., "Austin, TX")
        scope: Analysis scope - 'local', 'regional', 'national', or 'global'
        analysis_type: Type of analysis - 'full', 'brand_comparison', 'location_map', 'gaps'

    Returns:
        JSON string with structured research framework and guidance
    """
    try:
        scope_descriptions = {
            "local": f"within the local city/area around {location or 'the specified location'}",
            "regional": f"across the state/region containing {location or 'the market'}",
            "national": "across the entire country",
            "global": "worldwide across all major markets",
        }

        scope_desc = scope_descriptions.get(scope, scope_descriptions["local"])

        framework = {
            "company": company,
            "industry": industry,
            "location": location,
            "scope": scope,
            "analysis_framework": {
                "brand_overview": {
                    "description": f"Profile of {company} — positioning, USP, target market, price point",
                    "dimensions": [
                        "Core product/service offering",
                        "Target customer segment",
                        "Price positioning (budget/mid/premium)",
                        "Key differentiators",
                        "Online presence & reputation",
                        "Estimated market share",
                    ],
                },
                "competitor_discovery": {
                    "description": f"Identify and profile top competitors for {company} in the {industry} space {scope_desc}",
                    "search_queries": [
                        f"{industry} companies near {location}" if location else f"top {industry} companies",
                        f"{industry} competitors of {company}",
                        f"best {industry} {scope} market",
                        f"{company} alternatives {industry}",
                    ],
                    "competitor_dimensions": [
                        "Company name & founding year",
                        "Location(s) & geographic footprint",
                        "Revenue estimate / funding",
                        "Team size",
                        "Key strengths (top 3)",
                        "Key weaknesses (top 3)",
                        "Customer rating / NPS",
                        "Pricing model",
                        "Market share estimate",
                    ],
                },
                "brand_comparison_matrix": {
                    "description": f"Side-by-side comparison of {company} vs. top competitors",
                    "dimensions": [
                        "Product/Service Quality",
                        "Pricing",
                        "Customer Service",
                        "Online Reviews (avg rating)",
                        "Brand Awareness",
                        "Digital Marketing",
                        "Geographic Coverage",
                        "Innovation / R&D",
                        "Customer Retention",
                        "Growth Rate",
                    ],
                    "scoring": "Rate each dimension 1-10 for each brand",
                },
                "location_intelligence": {
                    "description": f"Geographic distribution of competition {scope_desc}",
                    "layers": {
                        "local": "Competitors within 5-25km radius — foot traffic, local dominance",
                        "city": "All competitors in same city — urban market map",
                        "state_region": "Competitors across the state/region — regional players",
                        "national": "National brands and chains — enterprise competition",
                        "global": "International brands competing in the market",
                    },
                    "metrics": [
                        "Competitor density by area",
                        "Geographic market saturation",
                        "Underserved locations (gaps)",
                        "Competitor HQ locations",
                        "Expansion patterns",
                    ],
                },
                "strategic_gaps": {
                    "description": f"Opportunities for {company} to gain competitive advantage",
                    "gap_categories": [
                        "Geographic gaps — areas with no strong competitor",
                        "Product gaps — needs unmet by existing players",
                        "Pricing gaps — price points not served",
                        "Customer segment gaps — demographics underserved",
                        "Channel gaps — distribution methods not used",
                        "Quality gaps — quality levels not available locally",
                    ],
                },
            },
            "instructions": f"""
Using this framework, conduct a comprehensive competitive analysis for {company} ({industry}).

1. Search for real competitors using the places_search tool for location: {location or 'worldwide'}
2. Search for additional intelligence using web_search for industry and company-specific queries
3. Profile each competitor across all dimensions listed above
4. Build a brand comparison matrix with scores (1-10) for each dimension
5. Map the geographic distribution of competitors by scope level
6. Identify top 3-5 strategic gaps and opportunities

Provide specific, data-backed analysis with actual competitor names, locations, ratings, and estimates.
""",
        }

        logger.info(f"Research framework generated for {company} ({industry}, {scope})")
        return json.dumps(framework, indent=2)

    except Exception as e:
        logger.error(f"Competitor research error: {e}")
        return json.dumps({"error": str(e)})
