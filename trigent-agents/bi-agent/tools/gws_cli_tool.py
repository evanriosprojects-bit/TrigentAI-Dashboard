"""
Google Workspace CLI Integration Tool for BI Agent
Uses the @googleworkspace/cli (gws) for complex workflow operations

This tool is a HYBRID addition that complements the existing GoogleWorkspaceTool:
- GoogleWorkspaceTool: Simple operations (list files, read emails, read sheets)
- GWSCliTool: Complex workflows (standup-report, meeting-prep, weekly-digest, triage)

The GWS CLI provides:
- 100+ Agent Skills with structured JSON output
- Auto-pagination with NDJSON streaming
- Helper commands (+send, +reply, +triage, +agenda, +standup-report, etc.)
- Model Armor integration for response sanitization

Multi-Tenant Support:
- Accepts user-specific OAuth access tokens via environment variable
- Each subprocess call uses GOOGLE_WORKSPACE_CLI_TOKEN for auth
"""

import os
import json
import asyncio
import subprocess
from typing import Dict, Any, List, Optional, TYPE_CHECKING

from google.genai import types

# Import UserContext for type hints (avoid circular imports)
if TYPE_CHECKING:
    from auth.user_context import UserContext


class GWSCliTool:
    """
    Tool for advanced Google Workspace operations using the gws CLI.

    This provides high-level workflow commands that combine multiple API calls:
    - Standup reports
    - Meeting preparation
    - Email triage
    - Weekly digests
    - Calendar agenda
    """

    def __init__(self):
        # User context with OAuth tokens (set per-request)
        self.user_context: Optional["UserContext"] = None

        # Check if gws CLI is available
        self._gws_available = self._check_gws_installed()

    def _check_gws_installed(self) -> bool:
        """Check if gws CLI is installed and available."""
        try:
            result = subprocess.run(
                ["gws", "--version"], capture_output=True, text=True, timeout=5
            )
            return result.returncode == 0
        except (FileNotFoundError, subprocess.TimeoutExpired):
            return False

    def set_user_context(self, user_context: "UserContext") -> None:
        """
        Set the user context with OAuth tokens.

        Args:
            user_context: User context containing OAuth tokens
        """
        self.user_context = user_context

    def _get_access_token(self) -> Optional[str]:
        """Get access token for Google services."""
        if not self.user_context:
            return None

        # Try to get a Google credential (check both prefixed and non-prefixed keys)
        credential = self.user_context.get_credential("google")
        if credential:
            return credential.access_token

        # Try prefixed keys (google_gmail, google_drive, etc.)
        for service in [
            "google_gmail",
            "google_drive",
            "google_calendar",
            "google_sheets",
            "google_docs",
        ]:
            credential = self.user_context.get_credential(service)
            if credential:
                return credential.access_token

        # Fall back to non-prefixed keys
        for service in ["gmail", "drive", "calendar", "sheets", "docs"]:
            credential = self.user_context.get_credential(service)
            if credential:
                return credential.access_token

        return None

    async def _run_gws_command(
        self, args: List[str], timeout: int = 30
    ) -> Dict[str, Any]:
        """
        Run a gws CLI command asynchronously.

        Args:
            args: Command arguments (without 'gws' prefix)
            timeout: Command timeout in seconds

        Returns:
            Parsed JSON response or error dict
        """
        if not self._gws_available:
            return {
                "error": "gws CLI not installed",
                "message": "The Google Workspace CLI is not available. Install with: npm install -g @googleworkspace/cli",
                "requires_install": True,
            }

        access_token = self._get_access_token()
        if not access_token:
            return {
                "error": "Not authenticated",
                "message": "Please connect your Google account in the Connections page.",
                "requires_auth": True,
            }

        # Set up environment with access token
        env = os.environ.copy()
        env["GOOGLE_WORKSPACE_CLI_TOKEN"] = access_token

        try:
            # Run gws command
            full_command = ["gws"] + args

            # Use asyncio subprocess for non-blocking execution
            process = await asyncio.create_subprocess_exec(
                *full_command,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env=env,
            )

            stdout, stderr = await asyncio.wait_for(
                process.communicate(), timeout=timeout
            )

            if process.returncode != 0:
                error_msg = stderr.decode("utf-8", errors="ignore")

                # Check for common error codes
                if process.returncode == 2:
                    return {
                        "error": "Authentication error",
                        "message": "Your Google access has expired. Please reconnect your account.",
                        "requires_auth": True,
                        "details": error_msg,
                    }
                elif process.returncode == 3:
                    return {
                        "error": "Validation error",
                        "message": "Invalid command or parameters.",
                        "details": error_msg,
                    }
                else:
                    return {
                        "error": f"Command failed (code {process.returncode})",
                        "details": error_msg,
                    }

            # Parse JSON output
            output = stdout.decode("utf-8", errors="ignore")

            # Handle NDJSON (multiple JSON objects per line)
            if args and "--page-all" in args:
                results = []
                for line in output.strip().split("\n"):
                    if line:
                        try:
                            results.append(json.loads(line))
                        except json.JSONDecodeError:
                            pass
                return {"data": results, "format": "ndjson"}
            else:
                try:
                    return {"data": json.loads(output)}
                except json.JSONDecodeError:
                    # Return as text if not valid JSON
                    return {"data": {"text": output}}

        except asyncio.TimeoutError:
            return {
                "error": "Command timed out",
                "message": f"The operation took longer than {timeout} seconds.",
            }
        except Exception as e:
            return {"error": f"Command execution failed", "details": str(e)}

    def get_declarations(self) -> List[types.FunctionDeclaration]:
        """Return function declarations for this tool."""
        return [
            # Workflow helpers
            types.FunctionDeclaration(
                name="get_standup_report",
                description="Generate a standup report with today's meetings, open tasks, and recent activity. Perfect for daily standups.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "include_yesterday": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Include yesterday's summary (default: true)",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="get_meeting_prep",
                description="Prepare for your next meeting with agenda, attendees, and linked documents.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "meeting_id": types.Schema(
                            type=types.Type.STRING,
                            description="Specific meeting/event ID to prepare for (optional - uses next meeting if not specified)",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="get_weekly_digest",
                description="Get a weekly summary: meetings, unread email count, and key activities.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "include_next_week": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Include preview of next week (default: false)",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="triage_inbox",
                description="Show unread inbox summary organized by sender, subject, and importance. Great for email triage.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "max_emails": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum emails to show (default: 20)",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="get_calendar_agenda",
                description="Show upcoming calendar events for today or a specific date range.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "days": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of days to show (default: 1 for today only)",
                        ),
                        "include_today": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Start from today (default: true)",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="send_email",
                description="Send an email using Gmail.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "to": types.Schema(
                            type=types.Type.STRING,
                            description="Recipient email address",
                        ),
                        "subject": types.Schema(
                            type=types.Type.STRING, description="Email subject"
                        ),
                        "body": types.Schema(
                            type=types.Type.STRING, description="Email body content"
                        ),
                        "cc": types.Schema(
                            type=types.Type.STRING,
                            description="CC recipients (comma-separated)",
                        ),
                    },
                    required=["to", "subject", "body"],
                ),
            ),
            types.FunctionDeclaration(
                name="reply_to_email",
                description="Reply to an existing email thread.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "message_id": types.Schema(
                            type=types.Type.STRING,
                            description="The Gmail message ID to reply to",
                        ),
                        "body": types.Schema(
                            type=types.Type.STRING, description="Reply body content"
                        ),
                        "reply_all": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Reply to all recipients (default: false)",
                        ),
                    },
                    required=["message_id", "body"],
                ),
            ),
            types.FunctionDeclaration(
                name="create_calendar_event",
                description="Create a new calendar event.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(
                            type=types.Type.STRING, description="Event title/summary"
                        ),
                        "start_time": types.Schema(
                            type=types.Type.STRING,
                            description="Start time (ISO 8601 format or natural language like '3pm tomorrow')",
                        ),
                        "end_time": types.Schema(
                            type=types.Type.STRING,
                            description="End time (ISO 8601 format or natural language)",
                        ),
                        "description": types.Schema(
                            type=types.Type.STRING, description="Event description"
                        ),
                        "attendees": types.Schema(
                            type=types.Type.STRING,
                            description="Attendee emails (comma-separated)",
                        ),
                        "location": types.Schema(
                            type=types.Type.STRING, description="Event location"
                        ),
                    },
                    required=["title", "start_time", "end_time"],
                ),
            ),
            types.FunctionDeclaration(
                name="upload_to_drive",
                description="Upload a file to Google Drive (requires file path on server).",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "file_path": types.Schema(
                            type=types.Type.STRING,
                            description="Local path to the file to upload",
                        ),
                        "name": types.Schema(
                            type=types.Type.STRING,
                            description="Name for the file in Drive (optional - uses filename if not specified)",
                        ),
                        "folder_id": types.Schema(
                            type=types.Type.STRING,
                            description="Parent folder ID in Drive (optional - uploads to root if not specified)",
                        ),
                    },
                    required=["file_path"],
                ),
            ),
            types.FunctionDeclaration(
                name="append_to_sheet",
                description="Append a row to a Google Spreadsheet.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "spreadsheet_id": types.Schema(
                            type=types.Type.STRING,
                            description="The Google Spreadsheet ID",
                        ),
                        "values": types.Schema(
                            type=types.Type.STRING,
                            description="Comma-separated values to append as a row",
                        ),
                        "sheet_name": types.Schema(
                            type=types.Type.STRING,
                            description="Sheet name (default: first sheet)",
                        ),
                    },
                    required=["spreadsheet_id", "values"],
                ),
            ),
            types.FunctionDeclaration(
                name="append_to_doc",
                description="Append text to a Google Doc.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "document_id": types.Schema(
                            type=types.Type.STRING, description="The Google Document ID"
                        ),
                        "text": types.Schema(
                            type=types.Type.STRING,
                            description="Text to append to the document",
                        ),
                    },
                    required=["document_id", "text"],
                ),
            ),
            types.FunctionDeclaration(
                name="send_chat_message",
                description="Send a message to a Google Chat space.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "space_id": types.Schema(
                            type=types.Type.STRING,
                            description="The Google Chat space ID",
                        ),
                        "message": types.Schema(
                            type=types.Type.STRING, description="Message text to send"
                        ),
                    },
                    required=["space_id", "message"],
                ),
            ),
        ]

    def has_function(self, name: str) -> bool:
        """Check if this tool has a function with the given name."""
        functions = [
            "get_standup_report",
            "get_meeting_prep",
            "get_weekly_digest",
            "triage_inbox",
            "get_calendar_agenda",
            "send_email",
            "reply_to_email",
            "create_calendar_event",
            "upload_to_drive",
            "append_to_sheet",
            "append_to_doc",
            "send_chat_message",
        ]
        return name in functions

    async def execute(self, function_name: str, args: Dict[str, Any]) -> Dict[str, Any]:
        """Execute a tool function."""
        try:
            if function_name == "get_standup_report":
                return await self.get_standup_report(**args)
            elif function_name == "get_meeting_prep":
                return await self.get_meeting_prep(**args)
            elif function_name == "get_weekly_digest":
                return await self.get_weekly_digest(**args)
            elif function_name == "triage_inbox":
                return await self.triage_inbox(**args)
            elif function_name == "get_calendar_agenda":
                return await self.get_calendar_agenda(**args)
            elif function_name == "send_email":
                return await self.send_email(**args)
            elif function_name == "reply_to_email":
                return await self.reply_to_email(**args)
            elif function_name == "create_calendar_event":
                return await self.create_calendar_event(**args)
            elif function_name == "upload_to_drive":
                return await self.upload_to_drive(**args)
            elif function_name == "append_to_sheet":
                return await self.append_to_sheet(**args)
            elif function_name == "append_to_doc":
                return await self.append_to_doc(**args)
            elif function_name == "send_chat_message":
                return await self.send_chat_message(**args)
            else:
                return {"error": f"Unknown function: {function_name}"}
        except Exception as e:
            return {"error": str(e)}

    # =========================================
    # Workflow Functions
    # =========================================

    async def get_standup_report(
        self, include_yesterday: bool = True
    ) -> Dict[str, Any]:
        """Generate a standup report."""
        result = await self._run_gws_command(
            ["workflow", "+standup-report"], timeout=60
        )

        if "error" not in result:
            # Add visualization hint
            result["visualization"] = {
                "type": "report",
                "title": "Daily Standup Report",
            }

        return result

    async def get_meeting_prep(
        self, meeting_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Prepare for a meeting."""
        args = ["workflow", "+meeting-prep"]
        if meeting_id:
            args.extend(["--event-id", meeting_id])

        result = await self._run_gws_command(args, timeout=60)

        if "error" not in result:
            result["visualization"] = {"type": "report", "title": "Meeting Preparation"}

        return result

    async def get_weekly_digest(
        self, include_next_week: bool = False
    ) -> Dict[str, Any]:
        """Get weekly digest."""
        result = await self._run_gws_command(["workflow", "+weekly-digest"], timeout=60)

        if "error" not in result:
            result["visualization"] = {"type": "report", "title": "Weekly Digest"}

        return result

    async def triage_inbox(self, max_emails: int = 20) -> Dict[str, Any]:
        """Triage inbox showing unread emails."""
        result = await self._run_gws_command(["gmail", "+triage"], timeout=30)

        if "error" not in result:
            result["visualization"] = {"type": "email_list", "title": "Inbox Triage"}

        return result

    async def get_calendar_agenda(
        self, days: int = 1, include_today: bool = True
    ) -> Dict[str, Any]:
        """Show calendar agenda."""
        args = ["calendar", "+agenda"]
        if days == 1 and include_today:
            args.append("--today")

        result = await self._run_gws_command(args, timeout=30)

        if "error" not in result:
            result["visualization"] = {"type": "calendar", "title": "Calendar Agenda"}

        return result

    # =========================================
    # Action Functions
    # =========================================

    async def send_email(
        self, to: str, subject: str, body: str, cc: Optional[str] = None
    ) -> Dict[str, Any]:
        """Send an email."""
        args = ["gmail", "+send", "--to", to, "--subject", subject, "--body", body]
        if cc:
            args.extend(["--cc", cc])

        return await self._run_gws_command(args, timeout=30)

    async def reply_to_email(
        self, message_id: str, body: str, reply_all: bool = False
    ) -> Dict[str, Any]:
        """Reply to an email."""
        command = "+reply-all" if reply_all else "+reply"
        args = ["gmail", command, "--message-id", message_id, "--body", body]

        return await self._run_gws_command(args, timeout=30)

    async def create_calendar_event(
        self,
        title: str,
        start_time: str,
        end_time: str,
        description: Optional[str] = None,
        attendees: Optional[str] = None,
        location: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Create a calendar event."""
        args = [
            "calendar",
            "+insert",
            "--summary",
            title,
            "--start",
            start_time,
            "--end",
            end_time,
        ]

        if description:
            args.extend(["--description", description])
        if attendees:
            args.extend(["--attendees", attendees])
        if location:
            args.extend(["--location", location])

        return await self._run_gws_command(args, timeout=30)

    async def upload_to_drive(
        self,
        file_path: str,
        name: Optional[str] = None,
        folder_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Upload a file to Google Drive."""
        args = ["drive", "+upload", file_path]

        if name:
            args.extend(["--name", name])
        if folder_id:
            args.extend(["--parent", folder_id])

        return await self._run_gws_command(args, timeout=120)

    async def append_to_sheet(
        self, spreadsheet_id: str, values: str, sheet_name: Optional[str] = None
    ) -> Dict[str, Any]:
        """Append a row to a spreadsheet."""
        args = [
            "sheets",
            "+append",
            "--spreadsheet",
            spreadsheet_id,
            "--values",
            values,
        ]

        if sheet_name:
            args.extend(["--range", f"{sheet_name}!A1"])

        return await self._run_gws_command(args, timeout=30)

    async def append_to_doc(self, document_id: str, text: str) -> Dict[str, Any]:
        """Append text to a document."""
        args = ["docs", "+write", "--document", document_id, "--text", text]

        return await self._run_gws_command(args, timeout=30)

    async def send_chat_message(self, space_id: str, message: str) -> Dict[str, Any]:
        """Send a message to Google Chat."""
        args = ["chat", "+send", "--space", space_id, "--text", message]

        return await self._run_gws_command(args, timeout=30)
