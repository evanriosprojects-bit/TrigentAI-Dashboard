"""
Market Research Tool for GX Agent
Provides structured market analysis frameworks and templates.
"""

import json
import logging

logger = logging.getLogger("gx-agent.market_research")


def market_research(
    company: str,
    industry: str,
    framework: str = "tam_sam_som",
) -> str:
    """
    Generate a structured market research analysis template.

    Args:
        company: The company or product name being analyzed.
        industry: The industry or market sector.
        framework: Analysis framework: 'tam_sam_som', 'pestle', 'porter_five_forces', 'swot'.

    Returns:
        JSON string with a structured research template and guiding questions.
    """
    logger.info(f"Market research | company={company} | industry={industry} | framework={framework}")

    frameworks = {
        "tam_sam_som": {
            "name": "TAM / SAM / SOM Analysis",
            "description": "Total Addressable Market, Serviceable Addressable Market, Serviceable Obtainable Market",
            "sections": [
                {
                    "label": "TAM (Total Addressable Market)",
                    "questions": [
                        f"What is the total global market size for {industry}?",
                        "What is the annual growth rate (CAGR)?",
                        "What are the major market drivers?",
                    ],
                },
                {
                    "label": "SAM (Serviceable Addressable Market)",
                    "questions": [
                        f"What is the subset of TAM that {company} can realistically serve?",
                        "What geographic/demographic segments are targetable?",
                        "What constraints limit the serviceable market?",
                    ],
                },
                {
                    "label": "SOM (Serviceable Obtainable Market)",
                    "questions": [
                        f"What share of SAM can {company} realistically capture in 3 years?",
                        "What is the realistic market share percentage?",
                        "What are the key assumptions?",
                    ],
                },
            ],
        },
        "pestle": {
            "name": "PESTLE Analysis",
            "description": "Political, Economic, Social, Technological, Legal, Environmental factors",
            "sections": [
                {"label": "Political", "questions": [f"What political factors affect {industry}?", "Regulatory risks?", "Government support/incentives?"]},
                {"label": "Economic", "questions": ["Macroeconomic trends impacting demand?", "Currency/inflation risks?", "Recession sensitivity?"]},
                {"label": "Social", "questions": ["Demographic shifts driving demand?", "Consumer behavior changes?", "Cultural trends?"]},
                {"label": "Technological", "questions": [f"Emerging tech disrupting {industry}?", "Digital transformation pace?", "AI/automation impact?"]},
                {"label": "Legal", "questions": ["Compliance requirements?", "IP landscape?", "Data privacy regulations?"]},
                {"label": "Environmental", "questions": ["Sustainability pressures?", "ESG considerations?", "Climate risks?"]},
            ],
        },
        "porter_five_forces": {
            "name": "Porter's Five Forces",
            "description": "Competitive intensity and industry attractiveness analysis",
            "sections": [
                {"label": "Threat of New Entrants", "questions": ["How high are entry barriers?", "Capital requirements?", "Incumbent advantages?"]},
                {"label": "Bargaining Power of Suppliers", "questions": ["How concentrated are key suppliers?", "Switching costs?", "Forward integration risk?"]},
                {"label": "Bargaining Power of Buyers", "questions": ["How price-sensitive are customers?", "Switching costs for buyers?", "Concentration of buyer base?"]},
                {"label": "Threat of Substitutes", "questions": [f"What alternatives exist to {company}'s offering?", "How easily can customers switch?", "Price-performance of substitutes?"]},
                {"label": "Competitive Rivalry", "questions": [f"Who are {company}'s top competitors?", "Industry growth rate?", "Differentiation levels?"]},
            ],
        },
        "swot": {
            "name": "SWOT Analysis",
            "description": "Strengths, Weaknesses, Opportunities, Threats",
            "sections": [
                {"label": "Strengths", "questions": [f"What does {company} do better than competitors?", "Unique assets or capabilities?", "Customer loyalty metrics?"]},
                {"label": "Weaknesses", "questions": ["Gaps vs. competitors?", "Resource constraints?", "Operational inefficiencies?"]},
                {"label": "Opportunities", "questions": [f"Underserved segments in {industry}?", "Emerging trends to capitalize on?", "M&A or partnership opportunities?"]},
                {"label": "Threats", "questions": ["Competitive threats?", "Market disruption risks?", "Regulatory headwinds?"]},
            ],
        },
    }

    selected = frameworks.get(framework, frameworks["tam_sam_som"])

    return json.dumps({
        "company": company,
        "industry": industry,
        "framework": selected["name"],
        "description": selected["description"],
        "sections": selected["sections"],
        "instructions": f"Use this framework to guide your {selected['name']} analysis for {company} in the {industry} industry. Answer each question with specific data and insights.",
    }, ensure_ascii=False)
