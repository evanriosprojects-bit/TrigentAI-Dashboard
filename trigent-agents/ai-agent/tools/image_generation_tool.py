"""
Image Generation Tool for AI Agent
Uses Google Imagen 3 via Vertex AI to generate social media images.
"""

import logging
import json
import os
import base64
from typing import List, Dict, Any, Optional

logger = logging.getLogger("ai-agent.image_generation")

GOOGLE_CLOUD_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "trigentai-app")
GOOGLE_CLOUD_LOCATION = os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1")
IMAGE_MODEL = os.getenv("IMAGE_MODEL", "imagen-3.0-generate-002")


def _create_placeholder_svg(index: int, style: str, color: str) -> str:
    """Create a placeholder SVG when Imagen is unavailable."""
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


def generate_social_images(
    prompt: str,
    captions: Optional[List[Dict[str, str]]] = None,
    count: int = 3,
    aspect_ratio: str = "1:1",
) -> str:
    """
    Generate social media post images using Google Imagen 3.

    Args:
        prompt: The creative prompt describing desired images.
        captions: Optional list of dicts with 'style', 'caption', 'hashtags', 'visualConcept'.
        count: Number of image variations to generate (default 3).
        aspect_ratio: Image aspect ratio (default "1:1").

    Returns:
        JSON string with generated image data including base64 images, captions, and hashtags.
    """
    logger.info(f"Generating {count} images for: '{prompt[:80]}...'")

    # Default captions if none provided
    if not captions or len(captions) < count:
        captions = [
            {"style": "Professional", "caption": f"Discover the future of {prompt}.", "hashtags": "#innovation #business #growth", "visualConcept": "Modern professional imagery"},
            {"style": "Engaging", "caption": f"Ready to transform your world? {prompt} 🚀", "hashtags": "#trending #mustsee #viral", "visualConcept": "Dynamic engaging visuals"},
            {"style": "Creative", "caption": f"Think different. Think {prompt}. ✨", "hashtags": "#creative #inspiration #design", "visualConcept": "Creative artistic concept"},
        ]

    colors = ["#9CF35B", "#25C6F7", "#E93841"]
    images = []

    try:
        import httpx
        import google.auth
        import google.auth.transport.requests

        # Get credentials
        credentials, project = google.auth.default()
        auth_req = google.auth.transport.requests.Request()
        credentials.refresh(auth_req)
        access_token = credentials.token

        imagen_url = (
            f"https://{GOOGLE_CLOUD_LOCATION}-aiplatform.googleapis.com/v1/"
            f"projects/{GOOGLE_CLOUD_PROJECT}/locations/{GOOGLE_CLOUD_LOCATION}/"
            f"publishers/google/models/{IMAGE_MODEL}:predict"
        )

        for i in range(min(count, len(captions))):
            content = captions[i]
            logger.info(f"  Generating image {i+1}/{count}: {content.get('style', 'Default')}")

            try:
                resp = httpx.post(
                    imagen_url,
                    headers={
                        "Authorization": f"Bearer {access_token}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "instances": [{
                            "prompt": (
                                f"{content.get('visualConcept', prompt)}. "
                                f"Professional social media post about: {prompt}. "
                                f"Style: {content.get('style', 'Professional')}, high quality, vibrant."
                            ),
                        }],
                        "parameters": {
                            "sampleCount": 1,
                            "aspectRatio": aspect_ratio,
                            "safetyFilterLevel": "block_few",
                            "personGeneration": "allow_adult",
                        },
                    },
                    timeout=60.0,
                )

                if resp.status_code == 200:
                    data = resp.json()
                    predictions = data.get("predictions", [])
                    if predictions and predictions[0].get("bytesBase64Encoded"):
                        images.append({
                            "id": f"img_{i}",
                            "data": predictions[0]["bytesBase64Encoded"],
                            "mimeType": "image/png",
                            "description": content.get("visualConcept", ""),
                            "style": content.get("style", ""),
                            "caption": content.get("caption", ""),
                            "hashtags": content.get("hashtags", ""),
                        })
                        logger.info(f"  ✅ Image {i+1} generated successfully")
                        continue
                    else:
                        logger.warning(f"  No image data in response for image {i+1}")
                else:
                    logger.warning(f"  Imagen API error {resp.status_code}: {resp.text[:200]}")

            except Exception as img_err:
                logger.warning(f"  Image generation error: {img_err}")

            # Fallback to placeholder
            images.append({
                "id": f"img_{i}",
                "data": _create_placeholder_svg(i, content.get("style", ""), colors[i % len(colors)]),
                "mimeType": "image/svg+xml",
                "description": content.get("visualConcept", ""),
                "style": content.get("style", ""),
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
        logger.error(f"Image generation failed: {e}")
        return json.dumps({"error": str(e), "images": []})

    return json.dumps({
        "images": images,
        "description": f"Generated {len(images)} social media post(s) for: \"{prompt}\"",
        "count": len(images),
    }, ensure_ascii=False)
