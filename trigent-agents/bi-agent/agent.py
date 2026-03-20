"""
TrigentAI Business Intelligence Agent
Built with Google's Agent Development Kit (ADK)

Multi-Tenant Architecture:
- Each user has their own OAuth tokens stored in Supabase
- UserContext is passed with each request containing user's credentials
- Agent uses user's specific tokens to access their Google Workspace data
"""

import json
import os
import yaml
from pathlib import Path
from typing import Optional, Dict, Any, List

# Google ADK imports
from google import genai
from google.genai import types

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

        Args:
            session_key: The session identifier (typically workspace_id/session_id).

        Returns:
            List of conversation history for this session.
        """
        if session_key not in self.sessions:
            self.sessions[session_key] = []
        return self.sessions[session_key]

    def _trim_session(self, session_key: str) -> None:
        """Trim session history to the last MAX_SESSION_TURNS entries."""
        history = self.sessions.get(session_key)
        if history and len(history) > MAX_SESSION_TURNS:
            self.sessions[session_key] = history[-MAX_SESSION_TURNS:]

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

        # Create the chat with tools
        model_config = self.config.get("model", {})
        model_name = model_config.get("name", "gemini-2.0-flash")

        response = await self.client.aio.models.generate_content(
            model=model_name,
            contents=conversation_history,
            config=types.GenerateContentConfig(
                system_instruction=self.system_prompt,
                temperature=model_config.get("temperature", 0.3),
                max_output_tokens=model_config.get("max_tokens", 8192),
                tools=[
                    types.Tool(function_declarations=self._get_tool_declarations(tools))
                ],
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
                except Exception as e:
                    print(f"Failed to refresh token for {service}: {e}")

    async def _process_file(self, file_path: str, tools: List[Any]) -> Optional[str]:
        """Process an uploaded file and extract its content."""
        document_tool = next((t for t in tools if isinstance(t, DocumentTool)), None)
        if document_tool:
            return await document_tool.process_file(file_path)
        return None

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

        for candidate in response.candidates:
            for part in candidate.content.parts:
                # Handle text response
                if part.text:
                    result["text"] += part.text

                # Handle function calls
                if part.function_call:
                    tool_result = await self._execute_tool(part.function_call, tools)
                    result["tool_calls"].append(
                        {"name": part.function_call.name, "result": tool_result}
                    )

                    # Check if visualization was generated
                    if "visualization" in tool_result:
                        result["visualizations"].append(tool_result["visualization"])

                    # Store data if returned
                    if "data" in tool_result:
                        result["data"] = tool_result["data"]

                    # If we have function calls but no text, send results back to model
                    if not result["text"]:
                        # Add the model's function call to history
                        conversation_history.append(
                            types.Content(
                                role="model",
                                parts=[
                                    types.Part.from_function_call(
                                        name=part.function_call.name,
                                        args=dict(part.function_call.args),
                                    )
                                ],
                            )
                        )

                        # Add the function response
                        conversation_history.append(
                            types.Content(
                                role="user",
                                parts=[
                                    types.Part.from_function_response(
                                        name=part.function_call.name,
                                        response={
                                            "result": json.dumps(
                                                tool_result, default=str
                                            )
                                        },
                                    )
                                ],
                            )
                        )

                        # Get the model's final response
                        model_config = self.config.get("model", {})
                        model_name = model_config.get("name", "gemini-2.0-flash")

                        final_response = await self.client.aio.models.generate_content(
                            model=model_name,
                            contents=conversation_history,
                            config=types.GenerateContentConfig(
                                system_instruction=self.system_prompt,
                                temperature=model_config.get("temperature", 0.3),
                                max_output_tokens=model_config.get("max_tokens", 8192),
                            ),
                        )

                        for final_candidate in final_response.candidates:
                            for final_part in final_candidate.content.parts:
                                if final_part.text:
                                    result["text"] += final_part.text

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
        if session_key in self.sessions:
            del self.sessions[session_key]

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
