"""
TrigentAI Competitive Intelligence Agent
Built with Google ADK pattern — mirrors BI/AI/GX Agent architecture.

Model: gemini-2.5-flash (strongest reasoning model, best for deep analysis)

Supports competitive intelligence across:
1. Local — city/neighborhood level competitor mapping via Google Places
2. Regional — state/province competitive landscape
3. National — country-wide market analysis
4. Global — worldwide competitive intelligence
"""

import logging
import os
import json
from typing import Dict, Any, Optional, List
from pathlib import Path

import yaml
import google.auth
import google.auth.transport.requests

logger = logging.getLogger("competitive-agent")

# Configuration paths
CONFIG_DIR = Path(__file__).parent / "config"
PROMPTS_DIR = Path(__file__).parent / "prompts"

# Environment
GOOGLE_CLOUD_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "trigentai-app")
GOOGLE_CLOUD_LOCATION = os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1")


class CompetitiveAgent:
    """
    TrigentAI Competitive Intelligence Agent.
    Uses Gemini 2.5 Flash for deep competitive analysis with Places API grounding.
    """

    def __init__(self):
        """Initialize the Competitive Agent with config, prompt, and tools."""
        self.config = self._load_config()
        self.system_prompt = self._load_system_prompt()
        self.text_model = self.config.get("model", {}).get("text_model", "gemini-2.5-flash")
        self.temperature = self.config.get("model", {}).get("temperature", 0.4)
        self.max_tokens = self.config.get("model", {}).get("max_tokens", 16384)

        # Conversation memory per session
        self._sessions: Dict[str, List[Dict[str, str]]] = {}

        # Tools
        self.tools = self._init_tools()

        logger.info(
            f"✅ Competitive Agent initialized | model={self.text_model} | tools={list(self.tools.keys())}"
        )

    def _load_config(self) -> dict:
        config_path = CONFIG_DIR / "agent_config.yaml"
        if config_path.exists():
            with open(config_path) as f:
                return yaml.safe_load(f)
        logger.warning("Config not found, using defaults")
        return {}

    def _load_system_prompt(self) -> str:
        prompt_path = PROMPTS_DIR / "system_prompt.txt"
        if prompt_path.exists():
            with open(prompt_path) as f:
                return f.read().strip()
        return "You are TrigentAI's Competitive Intelligence Agent."

    def _init_tools(self) -> Dict[str, Any]:
        """Initialize available tools."""
        tools = {}
        try:
            from tools.places_search_tool import places_search, places_details
            tools["places_search"] = places_search
            tools["places_details"] = places_details
        except ImportError:
            logger.warning("places_search_tool not available")
        try:
            from tools.web_search_tool import web_search
            tools["web_search"] = web_search
        except ImportError:
            logger.warning("web_search_tool not available")
        try:
            from tools.competitor_research_tool import competitor_research
            tools["competitor_research"] = competitor_research
        except ImportError:
            logger.warning("competitor_research_tool not available")
        return tools

    def _get_access_token(self) -> str:
        """Get Vertex AI access token."""
        credentials, _ = google.auth.default()
        auth_req = google.auth.transport.requests.Request()
        credentials.refresh(auth_req)
        return credentials.token

    def _get_gemini_endpoint(self) -> str:
        """Get the Vertex AI Gemini endpoint.
        gemini-3.x and gemini-3.1.x models require the global v1beta1 endpoint.
        gemini-2.5 uses the regional v1 endpoint.
        """
        if "3" in self.text_model and "2.5" not in self.text_model:
            # gemini-3-flash-preview, gemini-3.1-flash-*, etc. -> global endpoint
            return (
                f"https://aiplatform.googleapis.com/v1beta1/"
                f"projects/{GOOGLE_CLOUD_PROJECT}/locations/global/"
                f"publishers/google/models/{self.text_model}:generateContent"
            )
        return (
            f"https://{GOOGLE_CLOUD_LOCATION}-aiplatform.googleapis.com/v1/"
            f"projects/{GOOGLE_CLOUD_PROJECT}/locations/{GOOGLE_CLOUD_LOCATION}/"
            f"publishers/google/models/{self.text_model}:generateContent"
        )

    async def _call_gemini(
        self,
        message: str,
        session_id: str,
        scope: str = "local",
        custom_system_prompt: Optional[str] = None,
    ) -> str:
        """Call Gemini for competitive analysis with conversation memory."""
        import httpx

        system_prompt = custom_system_prompt or self.system_prompt
        access_token = self._get_access_token()

        # Build conversation history (last 6 turns for context efficiency)
        contents = []
        if session_id in self._sessions:
            for turn in self._sessions[session_id][-6:]:
                contents.append({
                    "role": turn["role"],
                    "parts": [{"text": turn["content"]}],
                })

        contents.append({
            "role": "user",
            "parts": [{"text": message}],
        })

        body = {
            "contents": contents,
            "systemInstruction": {
                "parts": [{"text": system_prompt}],
            },
            "generationConfig": {
                "maxOutputTokens": self.max_tokens,
                "temperature": self.temperature,
            },
        }

        # Add function declarations for tools
        tool_declarations = self._build_tool_declarations()
        if tool_declarations:
            body["tools"] = [{"functionDeclarations": tool_declarations}]

        async with httpx.AsyncClient(timeout=180.0) as client:
            resp = await client.post(
                self._get_gemini_endpoint(),
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json",
                },
                json=body,
            )

            if resp.status_code != 200:
                error_msg = resp.text[:400]
                logger.error(f"Gemini API error {resp.status_code}: {error_msg}")
                raise RuntimeError(f"Gemini API error: {error_msg}")

            data = resp.json()

        # Process response (may include tool calls)
        response_text = await self._process_response(data, session_id, scope, custom_system_prompt)

        # Save to memory
        if session_id not in self._sessions:
            self._sessions[session_id] = []
        self._sessions[session_id].append({"role": "user", "content": message})
        self._sessions[session_id].append({"role": "model", "content": response_text})

        return response_text

    async def _process_response(
        self,
        data: dict,
        session_id: str,
        scope: str,
        custom_system_prompt: Optional[str],
    ) -> str:
        """Process Gemini response, handling function calls."""
        candidates = data.get("candidates", [])
        if not candidates:
            return "I couldn't generate a response. Please try again."

        candidate = candidates[0]
        content = candidate.get("content", {})
        parts = content.get("parts", [])

        if not parts:
            return "I received an empty response. Please try rephrasing your question."

        # Handle function calls — may be multiple sequential calls
        tool_results = []
        for part in parts:
            if "functionCall" in part:
                func_call = part["functionCall"]
                func_name = func_call.get("name", "")
                func_args = func_call.get("args", {})

                logger.info(f"Tool call: {func_name}({json.dumps(func_args)[:200]})")

                if func_name in self.tools:
                    try:
                        result = self.tools[func_name](**func_args)
                        tool_results.append((func_name, func_args, result))
                        logger.info(f"Tool {func_name} result length: {len(result)}")
                    except Exception as e:
                        logger.error(f"Tool {func_name} error: {e}")
                        tool_results.append((func_name, func_args, json.dumps({"error": str(e)})))

        if tool_results:
            return await self._call_with_tool_results(
                tool_results, session_id, scope, custom_system_prompt
            )

        # Regular text response
        text_parts = [p.get("text", "") for p in parts if "text" in p]
        return "\n".join(text_parts) if text_parts else "No text in response."

    async def _call_with_tool_results(
        self,
        tool_results: list,
        session_id: str,
        scope: str,
        custom_system_prompt: Optional[str],
    ) -> str:
        """Send tool results back to Gemini for final synthesis.

        Key design choices:
        - Tools are NOT re-passed to prevent Gemini from looping into more tool calls
        - Empty tool results trigger explicit knowledge-fallback instruction
        - Synthesis failure falls back to a direct knowledge-based Gemini call (no tools)
        """
        import httpx

        system_prompt = custom_system_prompt or self.system_prompt
        access_token = self._get_access_token()

        # Check if all tool results came back empty
        all_empty = True
        for _, _, result in tool_results:
            try:
                parsed = json.loads(result)
                if parsed.get("total_found", 0) > 0 or parsed.get("results"):
                    all_empty = False
                    break
                if parsed.get("error"):
                    continue
                # competitor_research tool returns a framework (not empty)
                if "analysis_framework" in parsed or "instructions" in parsed:
                    all_empty = False
                    break
            except Exception:
                all_empty = False

        # Build synthesis instruction based on tool results quality
        if all_empty:
            synthesis_note = (
                "\n\n**IMPORTANT:** The real-time search tools returned no results "
                "(likely due to API limitations or the company not being publicly indexed). "
                "You MUST still provide a comprehensive, structured competitive analysis "
                "using your built-in training knowledge. Do NOT mention the empty results — "
                "just deliver the full analysis based on what you know about this industry, "
                "market, and company type."
            )
        else:
            synthesis_note = (
                "\n\nUsing the tool data above plus your own knowledge, provide a "
                "comprehensive competitive analysis. Fill in any gaps with your training knowledge."
            )

        # Build contents: prior context → tool exchange → synthesis request
        contents = []

        # Prior conversation context (last 4 turns)
        if session_id in self._sessions:
            for turn in self._sessions[session_id][-4:]:
                contents.append({
                    "role": turn["role"],
                    "parts": [{"text": turn["content"]}],
                })

        # Tool invocations (model called tools)
        func_call_parts = [
            {"functionCall": {"name": func_name, "args": func_args}}
            for func_name, func_args, _ in tool_results
        ]
        contents.append({"role": "model", "parts": func_call_parts})

        # Tool responses (results returned)
        func_response_parts = [
            {
                "functionResponse": {
                    "name": func_name,
                    "response": {"content": result},
                }
            }
            for func_name, _, result in tool_results
        ]
        contents.append({"role": "user", "parts": func_response_parts + [{"text": synthesis_note}]})

        body = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "generationConfig": {
                "maxOutputTokens": self.max_tokens,
                "temperature": self.temperature,
            },
            # NO tools here — prevents Gemini from calling tools again in synthesis
        }

        async with httpx.AsyncClient(timeout=180.0) as client:
            resp = await client.post(
                self._get_gemini_endpoint(),
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json",
                },
                json=body,
            )

            if resp.status_code != 200:
                logger.error(f"Synthesis call failed ({resp.status_code}): {resp.text[:300]}")
                # Fallback: direct Gemini call without any tools, pure knowledge
                return await self._knowledge_fallback(
                    session_id, scope, custom_system_prompt, access_token
                )

            data = resp.json()

        candidates = data.get("candidates", [])
        if candidates:
            parts = candidates[0].get("content", {}).get("parts", [])
            # If Gemini tried to call tools again (shouldn't happen), extract text anyway
            text_parts = [p.get("text", "") for p in parts if "text" in p]
            if text_parts:
                return "\n".join(text_parts)

        # Final fallback: generate from knowledge
        return await self._knowledge_fallback(
            session_id, scope, custom_system_prompt, access_token
        )

    async def _knowledge_fallback(
        self,
        session_id: str,
        scope: str,
        custom_system_prompt: Optional[str],
        access_token: str,
    ) -> str:
        """Generate analysis from Gemini's training knowledge when tools fail."""
        import httpx

        system_prompt = custom_system_prompt or self.system_prompt

        # Get the original user message from session
        original_message = "Provide a comprehensive competitive analysis."
        if session_id in self._sessions and self._sessions[session_id]:
            last_user = next(
                (t["content"] for t in reversed(self._sessions[session_id]) if t["role"] == "user"),
                None
            )
            if last_user:
                original_message = last_user

        contents = [
            {
                "role": "user",
                "parts": [{
                    "text": (
                        f"{original_message}\n\n"
                        "Note: Real-time search tools are unavailable. "
                        "Use your comprehensive training knowledge to provide a detailed, "
                        "structured analysis with real competitor names, market data, and "
                        "specific actionable recommendations."
                    )
                }],
            }
        ]

        body = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "generationConfig": {
                "maxOutputTokens": self.max_tokens,
                "temperature": 0.5,
            },
        }

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                resp = await client.post(
                    self._get_gemini_endpoint(),
                    headers={
                        "Authorization": f"Bearer {access_token}",
                        "Content-Type": "application/json",
                    },
                    json=body,
                )

                if resp.status_code == 200:
                    data = resp.json()
                    candidates = data.get("candidates", [])
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        text_parts = [p.get("text", "") for p in parts if "text" in p]
                        if text_parts:
                            return "\n".join(text_parts)
        except Exception as e:
            logger.error(f"Knowledge fallback failed: {e}")

        return "I apologize, but I'm unable to generate the analysis at this time. Please try again."

    def _build_tool_declarations(self) -> list:
        """Build Gemini function declarations for available tools."""
        declarations = []

        if "places_search" in self.tools:
            declarations.append({
                "name": "places_search",
                "description": "Search Google Places API for real businesses and competitors by location. Use this to find actual competitors near a location with their addresses, ratings, and reviews.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "query": {
                            "type": "STRING",
                            "description": "Business type or competitor name to search for (e.g., 'digital marketing agencies', 'coffee shops', 'SaaS companies').",
                        },
                        "location": {
                            "type": "STRING",
                            "description": "Location to search near (e.g., 'Austin, TX', 'London, UK', 'Mumbai, India').",
                        },
                        "radius_km": {
                            "type": "NUMBER",
                            "description": "Search radius in kilometers. Use 5-25 for local, 100-200 for regional, 500+ for national.",
                        },
                        "max_results": {
                            "type": "INTEGER",
                            "description": "Maximum results to return (default 10, max 20).",
                        },
                    },
                    "required": ["query"],
                },
            })

        if "places_details" in self.tools:
            declarations.append({
                "name": "places_details",
                "description": "Get detailed information about a specific business including website, phone, hours, and customer reviews.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "place_id": {
                            "type": "STRING",
                            "description": "Google Places place_id from a places_search result.",
                        },
                    },
                    "required": ["place_id"],
                },
            })

        if "web_search" in self.tools:
            declarations.append({
                "name": "web_search",
                "description": "Search the web for competitive intelligence, company profiles, market data, funding information, and industry news.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "query": {
                            "type": "STRING",
                            "description": "Search query for competitive research.",
                        },
                        "max_results": {
                            "type": "INTEGER",
                            "description": "Maximum number of results (default 8).",
                        },
                    },
                    "required": ["query"],
                },
            })

        if "competitor_research" in self.tools:
            declarations.append({
                "name": "competitor_research",
                "description": "Generate a structured competitive research framework with analysis dimensions, comparison matrices, and gap analysis guidance for a specific company and industry.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "company": {
                            "type": "STRING",
                            "description": "Company or brand name being analyzed.",
                        },
                        "industry": {
                            "type": "STRING",
                            "description": "Industry or business type (e.g., 'coffee shop', 'B2B SaaS', 'e-commerce').",
                        },
                        "location": {
                            "type": "STRING",
                            "description": "Primary market location.",
                        },
                        "scope": {
                            "type": "STRING",
                            "description": "Analysis scope: 'local', 'regional', 'national', or 'global'.",
                        },
                        "analysis_type": {
                            "type": "STRING",
                            "description": "Analysis type: 'full', 'brand_comparison', 'location_map', or 'gaps'.",
                        },
                    },
                    "required": ["company", "industry"],
                },
            })

        return declarations

    # -------------------------------------------------------------------
    # Public API methods (called by server.py)
    # -------------------------------------------------------------------

    async def analyze(
        self,
        message: str,
        session_id: str,
        scope: str = "local",
        company: Optional[str] = None,
        location: Optional[str] = None,
        industry: Optional[str] = None,
        custom_system_prompt: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Run a competitive analysis and return results."""
        import time

        start = time.time()
        logger.info(f"Analysis | session={session_id} | scope={scope} | company={company}")

        # Enrich message with context if provided
        enriched_message = message
        if company or location or industry:
            context_parts = []
            if company:
                context_parts.append(f"Company: {company}")
            if industry:
                context_parts.append(f"Industry: {industry}")
            if location:
                context_parts.append(f"Location: {location}")
            if scope:
                context_parts.append(f"Analysis scope: {scope}")
            context = "\n".join(context_parts)
            enriched_message = f"{context}\n\n{message}"

        try:
            response_text = await self._call_gemini(
                enriched_message, session_id, scope, custom_system_prompt
            )
            latency = int((time.time() - start) * 1000)

            return {
                "response": response_text,
                "metadata": {
                    "latency_ms": latency,
                    "model": self.text_model,
                    "scope": scope,
                    "company": company,
                    "location": location,
                },
            }
        except Exception as e:
            logger.error(f"Analysis error: {e}", exc_info=True)
            return {"error": str(e)}

    async def chat(
        self,
        message: str,
        session_id: str,
        scope: str = "local",
        custom_system_prompt: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Handle a follow-up chat message."""
        return await self.analyze(
            message=message,
            session_id=session_id,
            scope=scope,
            custom_system_prompt=custom_system_prompt,
        )
