"""
TrigentAI Growth Experience (GX) Agent
Built with Google ADK pattern - mirrors BI/AI Agent architecture.

Model: gemini-3.1-flash-lite-preview (best quality for deep growth analysis)

Supports three modes:
1. Market Research - competitive analysis, market sizing, trend research
2. Growth Strategy - AARRR frameworks, growth roadmaps, OKR alignment
3. Customer Acquisition - channels, funnels, retention playbooks
"""

import logging
import os
import json
import re
from typing import Dict, Any, Optional, List
from pathlib import Path

import yaml
import google.auth
import google.auth.transport.requests

logger = logging.getLogger("gx-agent")

# Configuration paths
CONFIG_DIR = Path(__file__).parent / "config"
PROMPTS_DIR = Path(__file__).parent / "prompts"

# Environment
GOOGLE_CLOUD_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "trigentai-app")
GOOGLE_CLOUD_LOCATION = os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1")


class GXAgent:
    """
    TrigentAI Growth Experience Agent.
    Uses Gemini 3.1 Flash-Lite (global endpoint) for fast growth and growth analysis.
    """

    def __init__(self):
        """Initialize the GX Agent with config, prompt, and tools."""
        self.config = self._load_config()
        self.system_prompt = self._load_system_prompt()
        self.text_model = self.config.get("model", {}).get("text_model", "gemini-3.1-flash-lite-preview")
        self.temperature = self.config.get("model", {}).get("temperature", 0.7)
        self.max_tokens = self.config.get("model", {}).get("max_tokens", 8192)

        # Conversation memory per session
        self._sessions: Dict[str, List[Dict[str, str]]] = {}

        # Tools
        self.tools = self._init_tools()

        logger.info(
            f"✅ GX Agent initialized | model={self.text_model} | tools={list(self.tools.keys())}"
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
        return "You are TrigentAI's Growth Experience Agent."

    def _init_tools(self) -> Dict[str, Any]:
        """Initialize available tools."""
        tools = {}
        try:
            from tools.web_search_tool import web_search
            tools["web_search"] = web_search
        except ImportError:
            logger.warning("web_search_tool not available")
        try:
            from tools.market_research_tool import market_research
            tools["market_research"] = market_research
        except ImportError:
            logger.warning("market_research_tool not available")
        try:
            from tools.growth_strategy_tool import growth_strategy
            tools["growth_strategy"] = growth_strategy
        except ImportError:
            logger.warning("growth_strategy_tool not available")
        return tools

    def _get_access_token(self) -> str:
        """Get Vertex AI access token."""
        credentials, _ = google.auth.default()
        auth_req = google.auth.transport.requests.Request()
        credentials.refresh(auth_req)
        return credentials.token

    def _get_gemini_endpoint(self) -> str:
        """Get the Vertex AI Gemini endpoint.
        gemini-3.1 models require the global endpoint (v1beta1).
        """
        if "3.1" in self.text_model:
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
        mode: str = "research",
        custom_system_prompt: Optional[str] = None,
    ) -> str:
        """Call Gemini for text generation with conversation memory."""
        import httpx

        system_prompt = custom_system_prompt or self.system_prompt
        access_token = self._get_access_token()

        # Build conversation history
        contents = []
        if session_id in self._sessions:
            for turn in self._sessions[session_id][-10:]:  # last 10 turns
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

        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                self._get_gemini_endpoint(),
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json",
                },
                json=body,
            )

            if resp.status_code != 200:
                error_msg = resp.text[:300]
                logger.error(f"Gemini API error {resp.status_code}: {error_msg}")
                raise RuntimeError(f"Gemini API error: {error_msg}")

            data = resp.json()

        # Process response
        response_text = await self._process_response(data, session_id, mode, custom_system_prompt)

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
        mode: str,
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

        # Check for function calls
        for part in parts:
            if "functionCall" in part:
                func_call = part["functionCall"]
                func_name = func_call.get("name", "")
                func_args = func_call.get("args", {})

                logger.info(f"Function call: {func_name}({json.dumps(func_args)[:100]})")

                if func_name in self.tools:
                    try:
                        result = self.tools[func_name](**func_args)
                        logger.info(f"Tool result length: {len(result)}")
                        return await self._call_with_tool_result(
                            func_name, result, session_id, mode, custom_system_prompt
                        )
                    except Exception as e:
                        logger.error(f"Tool execution error: {e}")
                        return f"I encountered an error using the {func_name} tool: {str(e)}"
                else:
                    return f"Requested tool '{func_name}' is not available."

        # Regular text response
        text_parts = [p.get("text", "") for p in parts if "text" in p]
        return "\n".join(text_parts) if text_parts else "No text in response."

    async def _call_with_tool_result(
        self,
        func_name: str,
        result: str,
        session_id: str,
        mode: str,
        custom_system_prompt: Optional[str],
    ) -> str:
        """Send tool result back to Gemini for final synthesis."""
        import httpx

        system_prompt = custom_system_prompt or self.system_prompt
        access_token = self._get_access_token()

        contents = [
            {
                "role": "user",
                "parts": [{"text": f"Based on the {func_name} results, provide a comprehensive analysis."}],
            },
            {
                "role": "model",
                "parts": [{"functionCall": {"name": func_name, "args": {}}}],
            },
            {
                "role": "user",
                "parts": [{"functionResponse": {"name": func_name, "response": {"content": result}}}],
            },
        ]

        body = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "generationConfig": {
                "maxOutputTokens": self.max_tokens,
                "temperature": self.temperature,
            },
        }

        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                self._get_gemini_endpoint(),
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json",
                },
                json=body,
            )

            if resp.status_code != 200:
                logger.error(f"Follow-up Gemini error: {resp.text[:200]}")
                try:
                    parsed = json.loads(result)
                    return json.dumps(parsed, indent=2)
                except Exception:
                    return result

            data = resp.json()

        candidates = data.get("candidates", [])
        if candidates:
            parts = candidates[0].get("content", {}).get("parts", [])
            text_parts = [p.get("text", "") for p in parts if "text" in p]
            if text_parts:
                return "\n".join(text_parts)

        return result

    def _build_tool_declarations(self) -> list:
        """Build Gemini function declarations for available tools."""
        declarations = []

        if "web_search" in self.tools:
            declarations.append({
                "name": "web_search",
                "description": "Search the web for real-time market data, competitor information, industry trends, and news.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "query": {
                            "type": "STRING",
                            "description": "The search query.",
                        },
                        "max_results": {
                            "type": "INTEGER",
                            "description": "Maximum number of results (default 5).",
                        },
                    },
                    "required": ["query"],
                },
            })

        if "market_research" in self.tools:
            declarations.append({
                "name": "market_research",
                "description": "Generate a structured market research framework (TAM/SAM/SOM, PESTLE, Porter's Five Forces, or SWOT) for a company and industry.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "company": {
                            "type": "STRING",
                            "description": "The company or product name being analyzed.",
                        },
                        "industry": {
                            "type": "STRING",
                            "description": "The industry or market sector.",
                        },
                        "framework": {
                            "type": "STRING",
                            "description": "Analysis framework: 'tam_sam_som', 'pestle', 'porter_five_forces', or 'swot'.",
                        },
                    },
                    "required": ["company", "industry"],
                },
            })

        if "growth_strategy" in self.tools:
            declarations.append({
                "name": "growth_strategy",
                "description": "Generate a structured growth strategy with AARRR frameworks and prioritized initiatives for a company.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "company": {
                            "type": "STRING",
                            "description": "The company or product name.",
                        },
                        "stage": {
                            "type": "STRING",
                            "description": "Business stage: 'early', 'growth', 'scale', or 'mature'.",
                        },
                        "focus": {
                            "type": "STRING",
                            "description": "Growth focus: 'acquisition', 'retention', 'revenue', or 'all'.",
                        },
                    },
                    "required": ["company"],
                },
            })

        return declarations

    # -------------------------------------------------------------------
    # Public API methods (called by server.py)
    # -------------------------------------------------------------------

    async def chat(
        self,
        message: str,
        session_id: str,
        mode: str = "research",
        custom_system_prompt: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Handle a chat message and return a response."""
        import time

        start = time.time()
        logger.info(f"Chat | session={session_id} | mode={mode} | msg_len={len(message)}")

        try:
            response_text = await self._call_gemini(
                message, session_id, mode, custom_system_prompt
            )
            latency = int((time.time() - start) * 1000)

            return {
                "response": response_text,
                "metadata": {
                    "latency_ms": latency,
                    "model": self.text_model,
                    "mode": mode,
                },
            }
        except Exception as e:
            logger.error(f"Chat error: {e}", exc_info=True)
            return {"error": str(e)}
