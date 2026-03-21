"""
TrigentAI Creative AI Agent
Built with Google ADK pattern - mirrors BI Agent architecture.

Models:
- Text: gemini-3.1-flash-lite-preview (fastest, cost-efficient, global endpoint)
- Image: gemini-2.5-flash-image (native Gemini image gen, us-central1, v1beta1)

Supports two modes:
1. Workflow Automation - create automated business workflows
2. Social Media - generate content with AI-generated images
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

logger = logging.getLogger("ai-agent")

# Configuration paths
CONFIG_DIR = Path(__file__).parent / "config"
PROMPTS_DIR = Path(__file__).parent / "prompts"

# Environment
GOOGLE_CLOUD_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "trigentai-app")
GOOGLE_CLOUD_LOCATION = os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1")


class AIAgent:
    """
    TrigentAI Creative AI Agent.
    Uses Gemini 3.1 Flash-Lite for text and Gemini 2.5 Flash Image for images.
    """

    def __init__(self):
        """Initialize the AI Agent with config, prompt, and tools."""
        self.config = self._load_config()
        self.system_prompt = self._load_system_prompt()
        self.text_model = self.config.get("model", {}).get("text_model", "gemini-3.1-flash-lite-preview")
        self.image_model = self.config.get("model", {}).get("image_model", "gemini-3.1-flash-image-preview")
        self.temperature = self.config.get("model", {}).get("temperature", 0.8)
        self.max_tokens = self.config.get("model", {}).get("max_tokens", 8192)

        # Conversation memory per session
        self._sessions: Dict[str, List[Dict[str, str]]] = {}

        # Tools
        self.tools = self._init_tools()

        logger.info(
            f"✅ AI Agent initialized | text_model={self.text_model} | "
            f"image_model={self.image_model} | tools={list(self.tools.keys())}"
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
        return "You are TrigentAI's Creative AI Agent."

    def _init_tools(self) -> Dict[str, Any]:
        """Initialize available tools."""
        tools = {}
        try:
            from tools.web_search_tool import web_search
            tools["web_search"] = web_search
        except ImportError:
            logger.warning("web_search_tool not available")
        try:
            from tools.image_generation_tool import generate_social_images
            tools["generate_social_images"] = generate_social_images
        except ImportError:
            logger.warning("image_generation_tool not available")
        try:
            from tools.content_generation_tool import generate_content
            tools["generate_content"] = generate_content
        except ImportError:
            logger.warning("content_generation_tool not available")
        return tools

    def _get_access_token(self) -> str:
        """Get Vertex AI access token from service account."""
        credentials, _ = google.auth.default()
        auth_req = google.auth.transport.requests.Request()
        credentials.refresh(auth_req)
        return credentials.token

    def _get_gemini_endpoint(self, model: str = "") -> str:
        """Get the Vertex AI Gemini endpoint.
        
        gemini-3.1-flash-lite-preview requires global endpoint.
        gemini-2.5-flash-image requires v1beta1 API on us-central1.
        """
        mdl = model or self.text_model
        if "3.1" in mdl:
            # 3.1 models are only on the global endpoint
            return (
                f"https://aiplatform.googleapis.com/v1beta1/"
                f"projects/{GOOGLE_CLOUD_PROJECT}/locations/global/"
                f"publishers/google/models/{mdl}:generateContent"
            )
        elif "flash-image" in mdl:
            # Image generation models use v1beta1 regional
            return (
                f"https://{GOOGLE_CLOUD_LOCATION}-aiplatform.googleapis.com/v1beta1/"
                f"projects/{GOOGLE_CLOUD_PROJECT}/locations/{GOOGLE_CLOUD_LOCATION}/"
                f"publishers/google/models/{mdl}:generateContent"
            )
        else:
            return (
                f"https://{GOOGLE_CLOUD_LOCATION}-aiplatform.googleapis.com/v1/"
                f"projects/{GOOGLE_CLOUD_PROJECT}/locations/{GOOGLE_CLOUD_LOCATION}/"
                f"publishers/google/models/{mdl}:generateContent"
            )

    async def _call_gemini(
        self,
        message: str,
        session_id: str,
        mode: str = "workflow",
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

        # Process response - handle function calls if any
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

                # Execute the tool
                if func_name in self.tools:
                    try:
                        result = self.tools[func_name](**func_args)
                        logger.info(f"Tool result length: {len(result)}")

                        # Send result back to Gemini for final response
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
                "parts": [{"text": f"Based on the {func_name} results, provide a comprehensive answer."}],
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
                # Return raw tool result as fallback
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
                "description": "Search the web for real-time information, trends, news, and data.",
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

        if "generate_content" in self.tools:
            declarations.append({
                "name": "generate_content",
                "description": "Get platform-specific social media content configuration and posting guidelines.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "prompt": {
                            "type": "STRING",
                            "description": "The topic for content generation.",
                        },
                        "platform": {
                            "type": "STRING",
                            "description": "Target platform: linkedin, twitter, instagram, facebook, or all.",
                        },
                        "content_type": {
                            "type": "STRING",
                            "description": "Content type: post, thread, caption, or calendar.",
                        },
                    },
                    "required": ["prompt"],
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
        mode: str = "workflow",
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

    async def generate_images(
        self,
        prompt: str,
        count: int = 3,
        aspect_ratio: str = "1:1",
    ) -> Dict[str, Any]:
        """Generate social media images with captions."""
        import time

        start = time.time()
        logger.info(f"Image generation | prompt_len={len(prompt)}")

        try:
            # Step 1: Generate captions using Gemini
            caption_prompt = (
                f'Create {count} engaging social media captions with hashtags for: "{prompt}". '
                f'Format as JSON array: [{{"style": "Professional", "caption": "...", '
                f'"hashtags": "#tag1 #tag2...", "visualConcept": "description of ideal image"}}]'
            )
            caption_result = await self._call_gemini(
                caption_prompt, "__image_gen__", "social",
                "Generate ONLY valid JSON array. No explanations."
            )

            captions = []
            try:
                match = re.search(r'\[[\s\S]*\]', caption_result)
                if match:
                    captions = json.loads(match.group(0))
            except Exception:
                logger.warning("Failed to parse captions, using defaults")

            # Step 2: Generate images via tool
            if "generate_social_images" in self.tools:
                result_str = self.tools["generate_social_images"](
                    prompt=prompt,
                    captions=captions if captions else None,
                    count=count,
                    aspect_ratio=aspect_ratio,
                )
                result = json.loads(result_str)
            else:
                result = {"images": [], "error": "Image generation tool not available"}

            latency = int((time.time() - start) * 1000)
            result["metadata"] = {
                "latency_ms": latency,
                "model": self.image_model,
            }
            return result

        except Exception as e:
            logger.error(f"Image generation error: {e}", exc_info=True)
            return {"error": str(e), "images": []}
