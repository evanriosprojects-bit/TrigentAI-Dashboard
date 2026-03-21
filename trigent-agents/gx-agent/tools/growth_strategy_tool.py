"""
Growth Strategy Tool for GX Agent
Provides structured growth frameworks and playbooks.
"""

import json
import logging

logger = logging.getLogger("gx-agent.growth_strategy")


def growth_strategy(
    company: str,
    stage: str = "growth",
    focus: str = "acquisition",
) -> str:
    """
    Generate a growth strategy framework for a company.

    Args:
        company: The company or product name.
        stage: Business stage: 'early', 'growth', 'scale', 'mature'.
        focus: Growth focus: 'acquisition', 'retention', 'revenue', 'all'.

    Returns:
        JSON string with growth strategy frameworks and prioritized initiatives.
    """
    logger.info(f"Growth strategy | company={company} | stage={stage} | focus={focus}")

    stage_context = {
        "early": {
            "priority": "Finding product-market fit and first 100 customers",
            "key_metrics": ["Activation rate", "D7 retention", "NPS", "CAC payback period"],
            "top_channels": ["Founder-led sales", "Content marketing", "Community building", "Referrals"],
        },
        "growth": {
            "priority": "Scaling proven channels and optimizing unit economics",
            "key_metrics": ["MoM growth rate", "LTV:CAC ratio", "Churn rate", "Revenue per user"],
            "top_channels": ["Paid acquisition", "SEO/content", "Partnerships", "Product-led growth"],
        },
        "scale": {
            "priority": "Expanding to new markets and building moats",
            "key_metrics": ["Market share", "NRR (Net Revenue Retention)", "Payback period", "Gross margin"],
            "top_channels": ["Enterprise sales", "International expansion", "Platform/ecosystem", "M&A"],
        },
        "mature": {
            "priority": "Defending position and finding new growth vectors",
            "key_metrics": ["Market share", "Customer lifetime value", "Brand NPS", "Adjacent revenue"],
            "top_channels": ["Brand marketing", "Product expansion", "Geographic expansion", "Acquisitions"],
        },
    }.get(stage, {"priority": "Growth optimization", "key_metrics": ["Growth rate", "Retention", "Revenue"], "top_channels": ["Multiple channels"]})

    aarrr = {
        "framework": "AARRR Pirate Metrics",
        "stages": [
            {
                "stage": "Acquisition",
                "question": f"How do people find {company}?",
                "metrics": ["Traffic by channel", "CAC by channel", "Lead volume", "Conversion rate"],
                "tactics": ["SEO & content", "Paid ads (search, social)", "Partnerships & referrals", "Outbound sales", "Product-led virality"],
            },
            {
                "stage": "Activation",
                "question": "Do users have a great first experience?",
                "metrics": ["Time to first value", "Onboarding completion rate", "D1/D7 activation"],
                "tactics": ["Onboarding flow optimization", "In-app guidance", "Personalized welcome", "Quick win features"],
            },
            {
                "stage": "Retention",
                "question": "Do users keep coming back?",
                "metrics": ["D30/D90 retention", "DAU/MAU ratio", "Churn rate", "Engagement frequency"],
                "tactics": ["Email/push re-engagement", "Feature depth unlocking", "Community building", "Loyalty programs"],
            },
            {
                "stage": "Revenue",
                "question": "How do you make money?",
                "metrics": ["ARPU", "LTV", "Expansion MRR", "Conversion to paid"],
                "tactics": ["Pricing optimization", "Upsell/cross-sell triggers", "Usage-based pricing", "Annual plan incentives"],
            },
            {
                "stage": "Referral",
                "question": "Do users tell others?",
                "metrics": ["NPS", "Viral coefficient", "Referral rate", "Invite conversion"],
                "tactics": ["Referral program", "Social sharing features", "Review generation", "Case studies & testimonials"],
            },
        ],
    }

    prioritized_initiatives = []

    if focus in ("acquisition", "all"):
        prioritized_initiatives.append({
            "initiative": "Build a scalable acquisition engine",
            "impact": "High",
            "effort": "Medium",
            "timeline": "3-6 months",
            "steps": [
                "Identify top 2-3 acquisition channels from data",
                "Build tracking and attribution infrastructure",
                "Run 4-week channel experiments with defined success criteria",
                "Double down on winning channels, kill losers",
                "Automate and optimize winning channels",
            ],
        })

    if focus in ("retention", "all"):
        prioritized_initiatives.append({
            "initiative": "Reduce churn by improving activation",
            "impact": "High",
            "effort": "Medium",
            "timeline": "1-3 months",
            "steps": [
                "Map the critical path to first value",
                "Instrument activation funnel with event tracking",
                "Identify biggest drop-off points",
                "A/B test interventions at each drop-off",
                "Build automated re-engagement for stuck users",
            ],
        })

    if focus in ("revenue", "all"):
        prioritized_initiatives.append({
            "initiative": "Optimize pricing and expansion revenue",
            "impact": "High",
            "effort": "Low",
            "timeline": "1-2 months",
            "steps": [
                "Analyze willingness-to-pay by customer segment",
                "Test 3 pricing models/tiers",
                "Implement expansion revenue triggers (usage limits, feature gates)",
                "Launch annual plan with discount incentive",
                "Build upsell email sequences based on usage signals",
            ],
        })

    return json.dumps({
        "company": company,
        "stage": stage,
        "stage_context": stage_context,
        "focus": focus,
        "aarrr_framework": aarrr,
        "prioritized_initiatives": prioritized_initiatives,
        "north_star_question": f"What single metric, if improved, would best indicate {company} is delivering value and growing?",
    }, ensure_ascii=False)
