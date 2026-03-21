"""
Content Generation Tool for AI Agent
Generates platform-specific social media content using Gemini.
"""

import logging
import json

logger = logging.getLogger("ai-agent.content_generation")


def generate_content(
    prompt: str,
    platform: str = "all",
    content_type: str = "post",
) -> str:
    """
    Generate social media content tailored to a specific platform.

    Args:
        prompt: The topic or request for content generation.
        platform: Target platform - 'linkedin', 'twitter', 'instagram', 'facebook', or 'all'.
        content_type: Type of content - 'post', 'thread', 'caption', 'calendar'.

    Returns:
        JSON string with generated content including caption, hashtags, and platform tips.
    """
    logger.info(f"Content generation: platform={platform}, type={content_type}")

    platform_configs = {
        "linkedin": {
            "max_chars": 3000,
            "hashtag_count": 5,
            "tone": "professional and thought-provoking",
            "emoji_level": "moderate",
            "tips": "Use line breaks for readability. Start with a hook. End with a question.",
        },
        "twitter": {
            "max_chars": 280,
            "hashtag_count": 3,
            "tone": "concise, witty, and engaging",
            "emoji_level": "moderate",
            "tips": "Keep it punchy. Use threads for longer content. Engage with trending topics.",
        },
        "instagram": {
            "max_chars": 2200,
            "hashtag_count": 10,
            "tone": "visual, inspiring, and authentic",
            "emoji_level": "high",
            "tips": "First line is crucial - it shows in feed. Use storytelling. Add CTA.",
        },
        "facebook": {
            "max_chars": 63206,
            "hashtag_count": 3,
            "tone": "conversational and community-focused",
            "emoji_level": "moderate",
            "tips": "Ask questions to boost engagement. Use images/videos. Keep paragraphs short.",
        },
    }

    result = {
        "prompt": prompt,
        "platform": platform,
        "content_type": content_type,
        "platforms": {},
    }

    platforms_to_generate = (
        list(platform_configs.keys()) if platform == "all"
        else [platform] if platform in platform_configs
        else ["linkedin"]
    )

    for p in platforms_to_generate:
        config = platform_configs[p]
        result["platforms"][p] = {
            "config": config,
            "suggested_posting_times": _get_posting_times(p),
        }

    return json.dumps(result, ensure_ascii=False)


def _get_posting_times(platform: str) -> list:
    """Get suggested posting times for a platform."""
    times = {
        "linkedin": ["Tuesday 10:00 AM", "Wednesday 12:00 PM", "Thursday 9:00 AM"],
        "twitter": ["Monday 8:00 AM", "Wednesday 12:00 PM", "Friday 3:00 PM"],
        "instagram": ["Monday 11:00 AM", "Wednesday 7:00 PM", "Friday 10:00 AM"],
        "facebook": ["Tuesday 1:00 PM", "Thursday 9:00 AM", "Saturday 12:00 PM"],
    }
    return times.get(platform, ["Weekdays 9:00 AM - 5:00 PM"])
