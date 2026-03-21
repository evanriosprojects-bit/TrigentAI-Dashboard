"""
Image Generation Tool for AI Agent
Uses Gemini 3.1 Flash Image Preview via Vertex AI to generate social media images.

Model: gemini-3.1-flash-image-preview
Endpoint: global (v1beta1)
API: generateContent with responseModalities: ["IMAGE"]
"""

import logging
import json
import os
import base64
from typing import List, Dict, Any, Optional

logger = logging.getLogger("ai-agent.image_generation")

GOOGLE_CLOUD_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "trigentai-app")
GOOGLE_CLOUD_LOCATION = os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1")
IMAGE_MODEL = os.getenv("IMAGE_MODEL", "gemini-3.1-flash-image-preview")

# Global endpoint for 3.1 models
GEMINI_IMAGE_ENDPOINT = (
    f"https://aiplatform.googleapis.com/v1beta1/"
    f"projects/{GOOGLE_CLOUD_PROJECT}/locations/global/"
    f"publishers/google/models/{IMAGE_MODEL}:generateContent"
)


def _create_placeholder_svg(index: int, style: str, color: str) -> str:
    """Create a placeholder SVG when image generation is unavailable."""
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs>
      <linearGradient id="g{index}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:{color};stop-opacity:1" />
        <stop offset="100%" style="stop-color:#0a0a0a;stop-opacity:1" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" fill="url(#g{index})" rx="24"/>
    <text x="256" y="230" font-family="system-ui,sans-serif" font-size="22" fill="white" text-anchor="middle" font-weight="600">Post {index + 1}</text>
    <text x="256" y="265" font-family="system-ui,sans-serif" font-size="15" fill="rgba(255,255,255,0.7)" text-anchor="middle">{style}</text>
    <circle cx="256" cy="360" r="45" fill="rgba(255,255,255,0.08)"/>
    <text x="256" y="375" font-family="system-ui,sans-serif" font-size="44" text-anchor="middle">📸</text>
    </svg>'''
    return base64.b64encode(svg.encode()).decode()


def _generate_single_image(
    prompt: str,
    access_token: str,
    aspect_ratio: str = "1:1",
) -> Optional[Dict[str, str]]:
    """
    Generate a single image using Gemini 3.1 Flash Image Preview.
    Returns dict with 'data' (base64) and 'mimeType', or None on failure.
    """
    import httpx

    # Map aspect_ratio to image size hint in the prompt
    size_hint = {
        "1:1": "square format",
        "16:9": "landscape widescreen format",
        "9:16": "portrait vertical format",
        "4:3": "standard landscape format",
        "3:4": "portrait format",
    }.get(aspect_ratio, "square format")

    full_prompt = (
        f"{prompt}. "
        f"High quality, vibrant, professional social media image. {size_hint}. "
        f"Sharp details, excellent composition, visually striking."
    )

    body = {
        "contents": [{
            "role": "user",
            "parts": [{"text": full_prompt}],
        }],
        "generationConfig": {
            "responseModalities": ["IMAGE"],
            "temperature": 1.0,
        },
    }

    # Try with safety settings off to maximize success rate
    try:
        resp = httpx.post(
            GEMINI_IMAGE_ENDPOINT,
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json",
            },
            json=body,
            timeout=90.0,
        )

        if resp.status_code != 200:
            logger.warning(f"Gemini Image API error {resp.status_code}: {resp.text[:300]}")
            return None

        data = resp.json()
        candidates = data.get("candidates", [])
        if not candidates:
            logger.warning("No candidates in Gemini image response")
            return None

        for candidate in candidates:
            parts = candidate.get("content", {}).get("parts", [])
            for part in parts:
                if "inlineData" in part:
                    inline = part["inlineData"]
                    return {
                        "data": inline.get("data", ""),
                        "mimeType": inline.get("mimeType", "image/png"),
                    }

        logger.warning("No inlineData found in Gemini image response")
        return None

    except Exception as e:
        logger.warning(f"Gemini image generation request failed: {e}")
        return None


def generate_social_images(
    prompt: str,
    captions: Optional[List[Dict[str, str]]] = None,
    count: int = 3,
    aspect_ratio: str = "1:1",
) -> str:
    """
    Generate social media post images using Gemini 3.1 Flash Image Preview.

    Args:
        prompt: The creative prompt describing desired images.
        captions: Optional list of dicts with 'style', 'caption', 'hashtags', 'visualConcept'.
        count: Number of image variations to generate (default 3).
        aspect_ratio: Image aspect ratio (default "1:1").

    Returns:
        JSON string with generated image data including base64 images, captions, and hashtags.
    """
    logger.info(f"Generating {count} images with {IMAGE_MODEL} for: '{prompt[:80]}...'")

    # Default captions if none provided
    if not captions or len(captions) < count:
        captions = [
            {
                "style": "Professional",
                "caption": f"Discover the future of {prompt}.",
                "hashtags": "#innovation #business #growth",
                "visualConcept": f"Professional, clean, modern imagery representing {prompt}",
            },
            {
                "style": "Engaging",
                "caption": f"Ready to transform your world? {prompt} 🚀",
                "hashtags": "#trending #mustsee #viral",
                "visualConcept": f"Dynamic, energetic, bold visual concept for {prompt}",
            },
            {
                "style": "Creative",
                "caption": f"Think different. Think {prompt}. ✨",
                "hashtags": "#creative #inspiration #design",
                "visualConcept": f"Artistic, abstract, creative representation of {prompt}",
            },
        ]

    colors = ["#9CF35B", "#25C6F7", "#E93841"]
    images = []

    try:
        import httpx
        import google.auth
        import google.auth.transport.requests

        # Get credentials
        credentials, _ = google.auth.default()
        auth_req = google.auth.transport.requests.Request()
        credentials.refresh(auth_req)
        access_token = credentials.token

        for i in range(min(count, len(captions))):
            content = captions[i]
            style = content.get("style", "Professional")
            visual_concept = content.get("visualConcept", prompt)

            logger.info(f"  Generating image {i+1}/{count}: {style}")

            # Build a rich visual prompt for the image
            image_prompt = (
                f"{visual_concept}. "
                f"Social media post image. "
                f"Style: {style}. "
                f"Topic: {prompt}. "
                f"Professional quality, vibrant colors, compelling composition."
            )

            result = _generate_single_image(image_prompt, access_token, aspect_ratio)

            if result:
                images.append({
                    "id": f"img_{i}",
                    "data": result["data"],
                    "mimeType": result["mimeType"],
                    "description": visual_concept,
                    "style": style,
                    "caption": content.get("caption", ""),
                    "hashtags": content.get("hashtags", ""),
                })
                logger.info(f"  ✅ Image {i+1} generated ({result['mimeType']}, {len(result['data'])} chars base64)")
            else:
                # Fallback to placeholder
                logger.warning(f"  ⚠️ Using placeholder for image {i+1}")
                images.append({
                    "id": f"img_{i}",
                    "data": _create_placeholder_svg(i, style, colors[i % len(colors)]),
                    "mimeType": "image/svg+xml",
                    "description": visual_concept,
                    "style": style,
                    "caption": content.get("caption", ""),
                    "hashtags": content.get("hashtags", ""),
                })

    except ImportError:
        logger.warning("google-auth not available, using placeholder images")
        for i in range(min(count, len(captions))):
            content = captions[i]
            images.append({
                "id": f"img_{i}",
                "data": _create_placeholder_svg(i, content.get("style", ""), colors[i % len(colors)]),
                "mimeType": "image/svg+xml",
                "description": content.get("visualConcept", ""),
                "style": content.get("style", ""),
                "caption": content.get("caption", ""),
                "hashtags": content.get("hashtags", ""),
            })
    except Exception as e:
        logger.error(f"Image generation failed: {e}", exc_info=True)
        return json.dumps({"error": str(e), "images": []})

    return json.dumps({
        "images": images,
        "description": f"Generated {len(images)} social media post(s) for: \"{prompt}\"",
        "count": len(images),
        "model": IMAGE_MODEL,
    }, ensure_ascii=False)
