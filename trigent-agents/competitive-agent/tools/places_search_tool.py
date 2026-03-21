"""
Google Places API tool for finding competitors by location.
Uses Places API (New) for real-time location-based business discovery.
"""

import os
import json
import logging
import requests
from typing import Optional

logger = logging.getLogger("competitive-agent.places")

GOOGLE_MAPS_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY", "")
PLACES_BASE_URL = "https://maps.googleapis.com/maps/api/place"


def places_search(
    query: str,
    location: Optional[str] = None,
    radius_km: Optional[float] = 10.0,
    max_results: int = 10,
) -> str:
    """
    Search Google Places for businesses matching a query near a location.

    Args:
        query: Business type or name to search for (e.g., "coffee shops", "digital marketing agency")
        location: Location string (e.g., "Austin, TX", "New York, NY", "London, UK")
        radius_km: Search radius in kilometers (default 10)
        max_results: Maximum results to return (default 10)

    Returns:
        JSON string with list of businesses and their details
    """
    if not GOOGLE_MAPS_API_KEY:
        return json.dumps({"error": "Google Maps API key not configured", "results": []})

    try:
        results = []

        # Step 1: Geocode location to get lat/lng
        lat, lng = None, None
        if location:
            geo_url = f"{PLACES_BASE_URL}/findplacefromtext/json"
            geo_resp = requests.get(
                geo_url,
                params={
                    "input": location,
                    "inputtype": "textquery",
                    "fields": "geometry",
                    "key": GOOGLE_MAPS_API_KEY,
                },
                timeout=10,
            )
            geo_data = geo_resp.json()
            candidates = geo_data.get("candidates", [])
            if candidates:
                loc = candidates[0].get("geometry", {}).get("location", {})
                lat = loc.get("lat")
                lng = loc.get("lng")

        # Step 2: Text search for businesses
        search_url = f"{PLACES_BASE_URL}/textsearch/json"
        params = {
            "query": query,
            "key": GOOGLE_MAPS_API_KEY,
        }
        if lat and lng:
            params["location"] = f"{lat},{lng}"
            params["radius"] = int(radius_km * 1000) if radius_km else 50000

        resp = requests.get(search_url, params=params, timeout=15)
        data = resp.json()

        places = data.get("results", [])[:max_results]

        for place in places:
            result = {
                "name": place.get("name", ""),
                "address": place.get("formatted_address", ""),
                "rating": place.get("rating"),
                "review_count": place.get("user_ratings_total", 0),
                "price_level": place.get("price_level"),
                "business_status": place.get("business_status", "OPERATIONAL"),
                "types": place.get("types", [])[:5],
                "place_id": place.get("place_id", ""),
            }

            # Get distance if we have a reference point
            if lat and lng:
                loc = place.get("geometry", {}).get("location", {})
                if loc.get("lat") and loc.get("lng"):
                    result["lat"] = loc["lat"]
                    result["lng"] = loc["lng"]

            results.append(result)

        logger.info(f"Places search '{query}' near '{location}': {len(results)} results")

        return json.dumps({
            "query": query,
            "location": location,
            "total_found": len(results),
            "results": results,
        }, indent=2)

    except Exception as e:
        logger.error(f"Places search error: {e}")
        return json.dumps({"error": str(e), "results": []})


def places_details(place_id: str) -> str:
    """
    Get detailed info about a specific place.

    Args:
        place_id: Google Places place_id

    Returns:
        JSON string with detailed place information
    """
    if not GOOGLE_MAPS_API_KEY:
        return json.dumps({"error": "Google Maps API key not configured"})

    try:
        url = f"{PLACES_BASE_URL}/details/json"
        resp = requests.get(
            url,
            params={
                "place_id": place_id,
                "fields": "name,formatted_address,website,formatted_phone_number,opening_hours,rating,user_ratings_total,reviews,price_level,business_status",
                "key": GOOGLE_MAPS_API_KEY,
            },
            timeout=10,
        )
        data = resp.json()
        result = data.get("result", {})

        return json.dumps({
            "name": result.get("name"),
            "address": result.get("formatted_address"),
            "website": result.get("website"),
            "phone": result.get("formatted_phone_number"),
            "rating": result.get("rating"),
            "review_count": result.get("user_ratings_total"),
            "price_level": result.get("price_level"),
            "status": result.get("business_status"),
            "hours": result.get("opening_hours", {}).get("weekday_text", []),
            "top_reviews": [
                {
                    "author": r.get("author_name"),
                    "rating": r.get("rating"),
                    "text": r.get("text", "")[:300],
                }
                for r in result.get("reviews", [])[:3]
            ],
        }, indent=2)

    except Exception as e:
        logger.error(f"Places details error: {e}")
        return json.dumps({"error": str(e)})
