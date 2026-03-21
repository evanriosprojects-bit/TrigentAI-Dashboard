"""
TrigentAI Business Intelligence Agent
Built with Google's Agent Development Kit (ADK)

Multi-Tenant Architecture:
- Each user has their own OAuth tokens stored in Supabase
- UserContext is passed with each request containing user's credentials
- Agent uses user's specific tokens to access their Google Workspace data
"""

import asyncio
import json
import logging
import os
import re
import yaml
from pathlib import Path
from typing import Optional, Dict, Any, List, Tuple

# Google ADK imports
from google import genai
from google.genai import types

logger = logging.getLogger("bi-agent")

# Import custom tools
from tools.document_tool import DocumentTool
from tools.google_workspace_tool import GoogleWorkspaceTool
from tools.gws_cli_tool import GWSCliTool
from tools.web_search_tool import WebSearchTool
from tools.visualization_tool import VisualizationTool

# Import auth module for multi-tenant support
from auth.user_context import UserContext, UserCredentials, TokenRefresher

# Load environment variables
from dotenv import load_dotenv

load_dotenv()

# Maximum number of conversation turns to keep per session
MAX_SESSION_TURNS = 20
# Maximum number of concurrent sessions in memory
MAX_SESSIONS = 500
# Session TTL in seconds (1 hour)
SESSION_TTL = 3600
# Maximum retries for Gemini API calls (429 / RESOURCE_EXHAUSTED)
MAX_GEMINI_RETRIES = 3
GEMINI_BASE_RETRY_DELAY = 2.0  # seconds


class BIAgent:
    """
    Business Intelligence Agent using Google's ADK.

    Multi-Tenant Architecture:
    - Each request includes UserContext with user's OAuth tokens
    - Tools use user-specific credentials to access their data
    - Supports thousands of concurrent users

    This agent helps users analyze business data through:
    - Document analysis (CSV, Excel, PDF)
    - Google Workspace integration (Gmail, Drive, Sheets, Docs, Calendar)
    - Web search for market intelligence
    - Interactive visualizations
    """

    def __init__(self, project_id: Optional[str] = None, location: str = "us-central1"):
        """
        Initialize the BI Agent.

        Args:
            project_id: Google Cloud project ID
            location: Google Cloud region
        """
        self.project_id = project_id or os.getenv("GOOGLE_CLOUD_PROJECT")
        self.location = location
        self.current_project: Optional[Dict[str, Any]] = None

        # Load configuration
        self.config = self._load_config()

        # Initialize the Gemini client
        self.client = genai.Client(
            vertexai=True, project=self.project_id, location=self.location
        )

        # Load system prompt
        self.system_prompt = self._load_system_prompt()

        # Tools are initialized per-request with user context
        self.base_tools = self._get_tool_classes()

        # Session storage: session_key -> conversation history
        self.sessions: Dict[str, List[types.Content]] = {}
        # Track last access time for TTL eviction
        self._session_last_access: Dict[str, float] = {}
        import time
        self._time = time

        # Token refresher for expired tokens
        self.token_refresher = TokenRefresher(
            client_id=os.getenv("GOOGLE_CLIENT_ID", ""),
            client_secret=os.getenv("GOOGLE_CLIENT_SECRET", ""),
        )

    def _load_config(self) -> Dict[str, Any]:
        """Load agent configuration from YAML file."""
        config_path = Path(__file__).parent / "config" / "agent_config.yaml"
        try:
            with open(config_path, "r") as f:
                return yaml.safe_load(f) or {}
        except FileNotFoundError:
            print(f"Warning: config file not found at {config_path}, using defaults")
            return {}
        except yaml.YAMLError as e:
            print(f"Warning: failed to parse config YAML: {e}, using defaults")
            return {}

    def _load_system_prompt(self) -> str:
        """Load system prompt from file."""
        prompt_path = Path(__file__).parent / "prompts" / "system_prompt.txt"
        try:
            with open(prompt_path, "r") as f:
                return f.read()
        except FileNotFoundError:
            print(f"Warning: system prompt not found at {prompt_path}, using fallback")
            return (
                "You are a Business Intelligence agent. Help users analyze data, "
                "create visualizations, and extract insights from their business information."
            )

    def _get_tool_classes(self) -> Dict[str, type]:
        """Get tool classes (not instances) for lazy initialization."""
        tools = {}
        tools_config = self.config.get("tools", {})

        if tools_config.get("document_tool", {}).get("enabled", True):
            tools["document"] = DocumentTool

        if tools_config.get("google_workspace_tool", {}).get("enabled", True):
            tools["google_workspace"] = GoogleWorkspaceTool

        if tools_config.get("gws_cli_tool", {}).get("enabled", True):
            tools["gws_cli"] = GWSCliTool

        if tools_config.get("web_search_tool", {}).get("enabled", True):
            tools["web_search"] = WebSearchTool

        if tools_config.get("visualization_tool", {}).get("enabled", True):
            tools["visualization"] = VisualizationTool

        return tools

    def _initialize_tools_for_user(
        self, user_context: Optional[UserContext] = None
    ) -> List[Any]:
        """
        Initialize tools with user-specific context.

        Args:
            user_context: User's OAuth tokens and credentials

        Returns:
            List of tool instances configured for this user
        """
        tools = []

        if "document" in self.base_tools:
            tools.append(self.base_tools["document"]())

        if "google_workspace" in self.base_tools:
            workspace_tool = self.base_tools["google_workspace"]()
            if user_context:
                workspace_tool.set_user_context(user_context)
            tools.append(workspace_tool)

        if "gws_cli" in self.base_tools:
            gws_cli_tool = self.base_tools["gws_cli"]()
            if user_context:
                gws_cli_tool.set_user_context(user_context)
            tools.append(gws_cli_tool)

        if "web_search" in self.base_tools:
            tools.append(self.base_tools["web_search"]())

        if "visualization" in self.base_tools:
            tools.append(self.base_tools["visualization"]())

        return tools

    def _get_session(self, session_key: str) -> List[types.Content]:
        """
        Get or create conversation history for a session.

        Implements LRU eviction and TTL expiration to prevent memory leaks.

        Args:
            session_key: The session identifier (typically workspace_id/session_id).

        Returns:
            List of conversation history for this session.
        """
        now = self._time.time()

        # Evict expired sessions periodically (every 50 accesses or when near limit)
        if len(self.sessions) > MAX_SESSIONS * 0.8:
            self._evict_expired_sessions(now)

        # Evict oldest sessions if still over limit (LRU)
        if len(self.sessions) >= MAX_SESSIONS and session_key not in self.sessions:
            self._evict_lru_sessions()

        if session_key not in self.sessions:
            self.sessions[session_key] = []

        # Update last access time
        self._session_last_access[session_key] = now
        return self.sessions[session_key]

    def _trim_session(self, session_key: str) -> None:
        """Trim session history to the last MAX_SESSION_TURNS entries."""
        history = self.sessions.get(session_key)
        if history and len(history) > MAX_SESSION_TURNS:
            self.sessions[session_key] = history[-MAX_SESSION_TURNS:]

    def _evict_expired_sessions(self, now: float) -> None:
        """Remove sessions that have exceeded the TTL."""
        expired = [
            key for key, last_access in self._session_last_access.items()
            if now - last_access > SESSION_TTL
        ]
        for key in expired:
            self.sessions.pop(key, None)
            self._session_last_access.pop(key, None)
        if expired:
            logger.info("Evicted %d expired sessions", len(expired))

    def _evict_lru_sessions(self) -> None:
        """Remove least recently used sessions to stay under MAX_SESSIONS."""
        if len(self.sessions) < MAX_SESSIONS:
            return

        # Sort by last access time, evict oldest 10%
        sorted_keys = sorted(
            self._session_last_access.items(), key=lambda x: x[1]
        )
        evict_count = max(1, len(sorted_keys) // 10)
        for key, _ in sorted_keys[:evict_count]:
            self.sessions.pop(key, None)
            self._session_last_access.pop(key, None)
        logger.info("LRU evicted %d sessions", evict_count)

    def _get_tool_declarations(
        self, tools: List[Any]
    ) -> List[types.FunctionDeclaration]:
        """Get all tool declarations for the model."""
        declarations = []
        for tool in tools:
            declarations.extend(tool.get_declarations())
        return declarations

    async def query(
        self,
        user_message: str,
        user_context: Optional[UserContext] = None,
        files: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Process a user query and return the agent's response.

        Args:
            user_message: The user's question or command
            user_context: User's authentication context with OAuth tokens
            files: Optional list of file paths to analyze

        Returns:
            Dictionary containing the response and any generated visualizations
        """
        # Session key for memory isolation
        if user_context:
            session_key = user_context.workspace_id or user_context.user_id
        else:
            session_key = "anonymous"

        # Refresh expired tokens if needed
        if user_context:
            await self._refresh_expired_tokens(user_context)

        # Initialize tools with user context
        tools = self._initialize_tools_for_user(user_context)

        # Get session conversation history
        conversation_history = self._get_session(session_key)

        # Build the message content
        content_parts = [types.Part.from_text(text=user_message)]

        # Add user context info to help the model understand available services
        if user_context:
            connected_services = user_context.get_connected_services()
            if connected_services:
                context_info = (
                    f"\n[User has connected: {', '.join(connected_services)}]"
                )
                content_parts.append(types.Part.from_text(text=context_info))

        # Add file content if provided
        if files:
            for file_path in files:
                file_data = await self._process_file(file_path, tools)
                if file_data:
                    content_parts.append(
                        types.Part.from_text(text=f"\n\nFile: {file_path}\n{file_data}")
                    )

        # Add to conversation history
        user_content = types.Content(role="user", parts=content_parts)
        conversation_history.append(user_content)

        # Create the chat with tools (with retry for 429 RESOURCE_EXHAUSTED)
        model_config = self.config.get("model", {})
        model_name = model_config.get("name", "gemini-2.5-flash")

        # Build tools list: custom function tools + Google Search grounding
        # NOTE: Vertex AI restriction — code_execution cannot be combined with
        # function_declarations or google_search. We keep function tools + google_search
        # since our custom web_search_tool and visualization_tool provide the core functionality.
        gemini_tools = [
            types.Tool(function_declarations=self._get_tool_declarations(tools))
        ]
        # Add Google Search grounding if enabled in config
        builtin_tools_config = model_config.get("builtin_tools", {})
        if builtin_tools_config.get("google_search", False):
            gemini_tools.append(types.Tool(google_search=types.GoogleSearch()))

        response = await self._call_gemini_with_retry(
            model_name=model_name,
            contents=conversation_history,
            config=types.GenerateContentConfig(
                system_instruction=self.system_prompt,
                temperature=model_config.get("temperature", 0.3),
                max_output_tokens=model_config.get("max_tokens", 65536),
                tools=gemini_tools,
            ),
        )

        # Process tool calls if any
        result = await self._process_response(response, tools, conversation_history)

        # Add assistant response to history
        conversation_history.append(
            types.Content(
                role="model", parts=[types.Part.from_text(text=result["text"])]
            )
        )

        # Trim session to prevent unbounded growth
        self._trim_session(session_key)

        return result

    async def _call_gemini_with_retry(
        self,
        model_name: str,
        contents: List[types.Content],
        config: types.GenerateContentConfig,
    ) -> types.GenerateContentResponse:
        """Call Gemini API with exponential backoff for 429/RESOURCE_EXHAUSTED errors."""
        import random

        last_error = None
        for attempt in range(MAX_GEMINI_RETRIES + 1):
            try:
                response = await self.client.aio.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
                return response
            except Exception as e:
                error_str = str(e)
                last_error = e

                # Check if this is a retryable error (429, RESOURCE_EXHAUSTED, or transient)
                is_retryable = any(
                    keyword in error_str
                    for keyword in ["429", "RESOURCE_EXHAUSTED", "503", "UNAVAILABLE", "DEADLINE_EXCEEDED"]
                )

                if is_retryable and attempt < MAX_GEMINI_RETRIES:
                    delay = GEMINI_BASE_RETRY_DELAY * (2 ** attempt) + random.uniform(0, 1)
                    logger.warning(
                        "Gemini API error (attempt %d/%d), retrying in %.1fs: %s",
                        attempt + 1, MAX_GEMINI_RETRIES, delay, error_str[:200],
                    )
                    await asyncio.sleep(delay)
                else:
                    logger.error("Gemini API error (non-retryable or retries exhausted): %s", error_str[:500])
                    raise

        # Should not reach here, but just in case
        raise last_error  # type: ignore[misc]

    async def _refresh_expired_tokens(self, user_context: UserContext) -> None:
        """Refresh any expired OAuth tokens for the user."""
        for service, credential in list(user_context.credentials.items()):
            if credential.is_expired() and credential.refresh_token:
                try:
                    new_credential = await self.token_refresher.refresh_token(
                        credential
                    )
                    if new_credential:
                        user_context.credentials[service] = new_credential
                        logger.info("Refreshed token for %s", service)
                except Exception as e:
                    logger.warning("Failed to refresh token for %s: %s", service, e)

    async def _process_file(self, file_path: str, tools: List[Any]) -> Optional[str]:
        """Process an uploaded file and extract its content."""
        document_tool = next((t for t in tools if isinstance(t, DocumentTool)), None)
        if document_tool:
            return await document_tool.process_file(file_path)
        return None

    def _strip_tool_code_blocks(self, text: str) -> Tuple[str, bool]:
        """
        Remove ```tool_code ... ``` blocks from text.
        Returns (clean_text, had_tool_code_blocks).
        """
        pattern = re.compile(r'```tool_code\n.*?```', re.DOTALL)
        had_blocks = bool(pattern.search(text))
        clean = pattern.sub('', text).strip()
        # Also strip orphaned backtick fences left over
        clean = re.sub(r'\n{3,}', '\n\n', clean).strip()
        return clean, had_blocks

    async def _process_response(
        self,
        response: types.GenerateContentResponse,
        tools: List[Any],
        conversation_history: List[types.Content],
    ) -> Dict[str, Any]:
        """Process the model response and handle any tool calls."""
        result: Dict[str, Any] = {
            "text": "",
            "visualizations": [],
            "data": None,
            "tool_calls": [],
        }

        function_calls_made: List[types.Part] = []

        for candidate in (response.candidates or []):
            if not candidate.content or not candidate.content.parts:
                continue
            for part in candidate.content.parts:
                # Handle text response
                if part.text:
                    result["text"] += part.text

                # Handle function calls
                if part.function_call:
                    function_calls_made.append(part)

        # Execute all function calls collected
        for part in function_calls_made:
            tool_result = await self._execute_tool(part.function_call, tools)
            result["tool_calls"].append(
                {"name": part.function_call.name, "result": tool_result}
            )

            if "visualization" in tool_result:
                result["visualizations"].append(tool_result["visualization"])
            if "data" in tool_result:
                result["data"] = tool_result["data"]

        # If function calls happened but no text response yet, get a follow-up
        if function_calls_made and not result["text"]:
            # Build history with all function calls and their results
            fc_parts = [
                types.Part.from_function_call(
                    name=p.function_call.name,
                    args=dict(p.function_call.args),
                )
                for p in function_calls_made
            ]
            conversation_history.append(
                types.Content(role="model", parts=fc_parts)
            )

            fr_parts = []
            for p, tool_result_dict in zip(
                function_calls_made, [r["result"] for r in result["tool_calls"]]
            ):
                fr_parts.append(
                    types.Part.from_function_response(
                        name=p.function_call.name,
                        response={"result": json.dumps(tool_result_dict, default=str)},
                    )
                )
            conversation_history.append(
                types.Content(role="user", parts=fr_parts)
            )

            model_config = self.config.get("model", {})
            model_name = model_config.get("name", "gemini-2.5-flash")

            final_response = await self._call_gemini_with_retry(
                model_name=model_name,
                contents=conversation_history,
                config=types.GenerateContentConfig(
                    system_instruction=self.system_prompt,
                    temperature=model_config.get("temperature", 0.3),
                    max_output_tokens=model_config.get("max_tokens", 65536),
                ),
            )

            for final_candidate in (final_response.candidates or []):
                if not final_candidate.content or not final_candidate.content.parts:
                    continue
                for final_part in final_candidate.content.parts:
                    if final_part.text:
                        result["text"] += final_part.text

        # If the model generated tool_code text blocks instead of real function calls,
        # strip the code blocks from the text and do a correction retry.
        if not function_calls_made:
            clean_text, had_tool_code = self._strip_tool_code_blocks(result["text"])
            if had_tool_code:
                logger.warning(
                    "Model generated tool_code blocks instead of function calls. "
                    "Stripping and retrying with correction prompt."
                )
                result["text"] = clean_text

                # Add the bad response and a correction instruction to history
                conversation_history.append(
                    types.Content(
                        role="model",
                        parts=[types.Part.from_text(text=result["text"] or "I need to create visualizations.")],
                    )
                )
                conversation_history.append(
                    types.Content(
                        role="user",
                        parts=[
                            types.Part.from_text(
                                text=(
                                    "You wrote tool_code blocks instead of calling the visualization functions. "
                                    "Please call create_chart(), create_kpi_card(), create_dashboard(), or create_table() "
                                    "directly as function calls — not as Python code. Call them now."
                                )
                            )
                        ],
                    )
                )

                model_config = self.config.get("model", {})
                model_name = model_config.get("name", "gemini-2.5-flash")

                retry_response = await self._call_gemini_with_retry(
                    model_name=model_name,
                    contents=conversation_history,
                    config=types.GenerateContentConfig(
                        system_instruction=self.system_prompt,
                        temperature=0.1,  # Lower temperature for reliable function calling
                        max_output_tokens=model_config.get("max_tokens", 65536),
                        tools=[
                            types.Tool(function_declarations=self._get_tool_declarations(tools))
                        ],
                    ),
                )

                # Process the retry response
                retry_function_calls: List[types.Part] = []
                retry_text = ""

                for candidate in (retry_response.candidates or []):
                    if not candidate.content or not candidate.content.parts:
                        continue
                    for part in candidate.content.parts:
                        if part.text:
                            retry_text += part.text
                        if part.function_call:
                            retry_function_calls.append(part)

                if retry_function_calls:
                    # Got real function calls on retry
                    result["text"] = clean_text  # Keep original clean text
                    for part in retry_function_calls:
                        tool_result = await self._execute_tool(part.function_call, tools)
                        result["tool_calls"].append(
                            {"name": part.function_call.name, "result": tool_result}
                        )
                        if "visualization" in tool_result:
                            result["visualizations"].append(tool_result["visualization"])
                        if "data" in tool_result:
                            result["data"] = tool_result["data"]

                    # Get text follow-up if still no text
                    if not result["text"] and not retry_text:
                        logger.info("Visualizations created on retry, getting summary text")
                elif retry_text:
                    # Retry also returned text only - use cleaner of the two
                    retry_clean, _ = self._strip_tool_code_blocks(retry_text)
                    if retry_clean:
                        result["text"] = retry_clean

        return result

    async def _execute_tool(
        self, function_call: types.FunctionCall, tools: List[Any]
    ) -> Dict[str, Any]:
        """Execute a tool function call."""
        tool_name = function_call.name
        args = dict(function_call.args)

        for tool in tools:
            if tool.has_function(tool_name):
                return await tool.execute(tool_name, args)

        return {"error": f"Unknown tool function: {tool_name}"}

    def clear_session(self, session_key: str):
        """
        Clear conversation history for a specific session.

        Args:
            session_key: The session identifier to clear.
        """
        self.sessions.pop(session_key, None)
        self._session_last_access.pop(session_key, None)
        logger.info("Cleared session: %s", session_key)

    # Keep backward compatibility
    def clear_user_session(self, user_id: str):
        """Clear conversation history for a specific user (deprecated, use clear_session)."""
        self.clear_session(user_id)

    def clear_history(self):
        """Clear all conversation sessions."""
        self.sessions.clear()

    def get_connected_services(self, user_context: UserContext) -> List[str]:
        """Get list of services the user has connected."""
        return user_context.get_connected_services()


# CLI interface
if __name__ == "__main__":
    import asyncio

    async def main():
        print("TrigentAI Business Intelligence Agent")
        print("=" * 50)

        agent = BIAgent()

        print("\nAgent initialized. Type 'quit' to exit, 'clear' to clear history.\n")

        while True:
            try:
                user_input = input("You: ").strip()

                if not user_input:
                    continue

                if user_input.lower() == "quit":
                    print("Goodbye!")
                    break

                if user_input.lower() == "clear":
                    agent.clear_history()
                    print("Conversation history cleared.\n")
                    continue

                response = await agent.query(user_input)
                print(f"\nAgent: {response['text']}\n")

                if response.get("visualizations"):
                    print(
                        f"Generated {len(response['visualizations'])} visualization(s)\n"
                    )

            except KeyboardInterrupt:
                print("\nGoodbye!")
                break
            except Exception as e:
                print(f"Error: {e}\n")

    asyncio.run(main())
