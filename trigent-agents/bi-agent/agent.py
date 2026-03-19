"""
TrigentAI Business Intelligence Agent
Built with Google's Agent Development Kit (ADK)

Multi-Tenant Architecture:
- Each user has their own OAuth tokens stored in Supabase
- UserContext is passed with each request containing user's credentials
- Agent uses user's specific tokens to access their Google Workspace data
"""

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
from tools.gws_cli_tool import GWSCliTool  # New: Google Workspace CLI for workflows
from tools.web_search_tool import WebSearchTool
from tools.visualization_tool import VisualizationTool

# Import auth module for multi-tenant support
from auth.user_context import UserContext, UserCredentials, TokenRefresher

# Load environment variables
from dotenv import load_dotenv

load_dotenv()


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

        # Session storage: user_id -> conversation history
        self.sessions: Dict[str, List[types.Content]] = {}

        # Token refresher for expired tokens
        self.token_refresher = TokenRefresher(
            client_id=os.getenv("GOOGLE_CLIENT_ID", ""),
            client_secret=os.getenv("GOOGLE_CLIENT_SECRET", ""),
        )

    def _load_config(self) -> Dict[str, Any]:
        """Load agent configuration from YAML file."""
        config_path = Path(__file__).parent / "config" / "agent_config.yaml"
        with open(config_path, "r") as f:
            return yaml.safe_load(f)

    def _load_system_prompt(self) -> str:
        """Load system prompt from file."""
        prompt_path = Path(__file__).parent / "prompts" / "system_prompt.txt"
        with open(prompt_path, "r") as f:
            return f.read()

    def _get_tool_classes(self) -> Dict[str, type]:
        """Get tool classes (not instances) for lazy initialization."""
        tools = {}

        if self.config.get("tools", {}).get("document_tool", {}).get("enabled", True):
            tools["document"] = DocumentTool

        if (
            self.config.get("tools", {})
            .get("google_workspace_tool", {})
            .get("enabled", True)
        ):
            tools["google_workspace"] = GoogleWorkspaceTool

        # GWS CLI Tool for advanced workflow operations
        if self.config.get("tools", {}).get("gws_cli_tool", {}).get("enabled", True):
            tools["gws_cli"] = GWSCliTool

        if self.config.get("tools", {}).get("web_search_tool", {}).get("enabled", True):
            tools["web_search"] = WebSearchTool

        if (
            self.config.get("tools", {})
            .get("visualization_tool", {})
            .get("enabled", True)
        ):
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

        # Document Tool (no user context needed)
        if "document" in self.base_tools:
            tools.append(self.base_tools["document"]())

        # Google Workspace Tool (needs user's OAuth tokens)
        if "google_workspace" in self.base_tools:
            workspace_tool = self.base_tools["google_workspace"]()
            if user_context:
                workspace_tool.set_user_context(user_context)
            tools.append(workspace_tool)

        # GWS CLI Tool for advanced workflows (needs user's OAuth tokens)
        if "gws_cli" in self.base_tools:
            gws_cli_tool = self.base_tools["gws_cli"]()
            if user_context:
                gws_cli_tool.set_user_context(user_context)
            tools.append(gws_cli_tool)

        # Web Search Tool (no user context needed)
        if "web_search" in self.base_tools:
            tools.append(self.base_tools["web_search"]())

        # Visualization Tool (no user context needed)
        if "visualization" in self.base_tools:
            tools.append(self.base_tools["visualization"]())

        return tools

    def _get_user_session(self, user_id: str) -> List[types.Content]:
        """Get or create conversation history for a user."""
        if user_id not in self.sessions:
            self.sessions[user_id] = []
        return self.sessions[user_id]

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
        # Get user ID for session management
        user_id = user_context.user_id if user_context else "anonymous"

        # Refresh expired tokens if needed
        if user_context:
            await self._refresh_expired_tokens(user_context)

        # Initialize tools with user context
        tools = self._initialize_tools_for_user(user_context)

        # Get user's conversation history
        conversation_history = self._get_user_session(user_id)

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

        # Model name for Vertex AI - use the model directly without 'models/' prefix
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
        result = await self._process_response(response, tools)

        # Add assistant response to history
        conversation_history.append(
            types.Content(
                role="model", parts=[types.Part.from_text(text=result["text"])]
            )
        )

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
        self, response: types.GenerateContentResponse, tools: List[Any]
    ) -> Dict[str, Any]:
        """Process the model response and handle any tool calls."""
        result = {"text": "", "visualizations": [], "data": None, "tool_calls": []}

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

        return result

    async def _execute_tool(
        self, function_call: types.FunctionCall, tools: List[Any]
    ) -> Dict[str, Any]:
        """Execute a tool function call."""
        tool_name = function_call.name
        args = dict(function_call.args)

        # Find the appropriate tool
        for tool in tools:
            if tool.has_function(tool_name):
                return await tool.execute(tool_name, args)

        return {"error": f"Unknown tool function: {tool_name}"}

    def clear_user_session(self, user_id: str):
        """Clear conversation history for a specific user."""
        if user_id in self.sessions:
            del self.sessions[user_id]

    def get_connected_services(self, user_context: UserContext) -> List[str]:
        """Get list of services the user has connected."""
        return user_context.get_connected_services()

    def create_project(
        self, user_id: str, name: str, description: str = ""
    ) -> Dict[str, Any]:
        """
        Create a new analysis project.

        Args:
            name: Project name
            description: Project description

        Returns:
            Project metadata
        """
        project = {
            "id": f"proj_{hash(name) % 10000:04d}",
            "name": name,
            "description": description,
            "files": [],
            "analyses": [],
            "created_at": self._get_timestamp(),
        }
        self.current_project = project
        return project

    def add_file_to_project(self, file_path: str) -> bool:
        """Add a file to the current project."""
        if not self.current_project:
            return False

        self.current_project["files"].append(
            {"path": file_path, "added_at": self._get_timestamp()}
        )
        return True

    def clear_history(self):
        """Clear conversation history."""
        self.conversation_history = []

    @staticmethod
    def _get_timestamp() -> str:
        """Get current timestamp."""
        from datetime import datetime

        return datetime.now().isoformat()


# Synchronous wrapper for easier usage
class BIAgentSync:
    """Synchronous wrapper for BIAgent."""

    def __init__(self, *args, **kwargs):
        import asyncio

        self._agent = BIAgent(*args, **kwargs)
        self._loop = asyncio.new_event_loop()

    def query(
        self, user_message: str, files: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Synchronous query method."""
        return self._loop.run_until_complete(
            self._agent.query(user_message, files=files)
        )

    def create_project(self, name: str, description: str = "") -> Dict[str, Any]:
        return self._agent.create_project(name, description)

    def add_file_to_project(self, file_path: str) -> bool:
        return self._agent.add_file_to_project(file_path)

    def clear_history(self):
        self._agent.clear_history()


# CLI interface
if __name__ == "__main__":
    import asyncio

    async def main():
        print("🤖 TrigentAI Business Intelligence Agent")
        print("=" * 50)

        # Initialize agent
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

                # Process query
                response = await agent.query(user_input)
                print(f"\n🤖 Agent: {response['text']}\n")

                # Show visualizations if any
                if response.get("visualizations"):
                    print(
                        f"📊 Generated {len(response['visualizations'])} visualization(s)\n"
                    )

            except KeyboardInterrupt:
                print("\nGoodbye!")
                break
            except Exception as e:
                print(f"Error: {e}\n")

    asyncio.run(main())
