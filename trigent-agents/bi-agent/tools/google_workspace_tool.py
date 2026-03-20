"""
Google Workspace Integration Tool for BI Agent
Handles Gmail, Drive, Sheets, Docs, and Calendar APIs

Multi-Tenant Support:
- Accepts user-specific OAuth tokens via set_user_context()
- Each user's requests use their own credentials
- Supports thousands of concurrent users

Production-Ready:
- Real API integrations with proper error handling
- Token validation and refresh
- Rate limiting awareness
- Comprehensive logging
"""

import logging
import os
import random
import sys
import base64
import json
from typing import Dict, Any, List, Optional, TYPE_CHECKING
from datetime import datetime, timedelta
import asyncio

from google.genai import types

logger = logging.getLogger("bi-agent.gws")

# Import UserContext for type hints (avoid circular imports)
if TYPE_CHECKING:
    from auth.user_context import UserContext


class GoogleWorkspaceTool:
    """
    Tool for integrating with Google Workspace services.

    Multi-Tenant Architecture:
    - Each request uses the user's specific OAuth tokens
    - Tokens are passed via set_user_context() before executing functions
    - Services are initialized lazily with user credentials

    Supports:
    - Gmail: Read emails, search, analyze patterns
    - Google Drive: List files, read content, download files
    - Google Sheets: Query spreadsheet data, analyze
    - Google Docs: Read document content
    - Google Calendar: Get events, analyze schedules
    """

    # API Base URLs
    GMAIL_API = "https://gmail.googleapis.com/gmail/v1"
    DRIVE_API = "https://www.googleapis.com/drive/v3"
    SHEETS_API = "https://sheets.googleapis.com/v4"
    DOCS_API = "https://docs.googleapis.com/v1"
    CALENDAR_API = "https://www.googleapis.com/calendar/v3"

    # MIME type mappings for Drive
    MIME_TYPES = {
        "spreadsheet": "application/vnd.google-apps.spreadsheet",
        "document": "application/vnd.google-apps.document",
        "presentation": "application/vnd.google-apps.presentation",
        "pdf": "application/pdf",
        "folder": "application/vnd.google-apps.folder",
    }

    def __init__(self):
        # User context with OAuth tokens (set per-request)
        self.user_context: Optional["UserContext"] = None

        # HTTP session for reuse
        self._session = None

    def set_user_context(self, user_context: "UserContext") -> None:
        """
        Set the user context with OAuth tokens.

        This must be called before executing any functions to ensure
        the correct user's credentials are used.

        Args:
            user_context: User context containing OAuth tokens
        """
        self.user_context = user_context

    def _get_access_token(self, service: str) -> Optional[str]:
        """Get access token for a specific service."""
        if not self.user_context:
            return None

        # Build list of keys to check (prefixed and non-prefixed)
        keys_to_check = [
            service,  # e.g., "gmail"
            f"google_{service}",  # e.g., "google_gmail"
        ]

        # Map service names to alternate forms
        service_variants = {
            "gmail": ["gmail", "google_gmail"],
            "drive": ["drive", "google_drive", "googledrive"],
            "sheets": ["sheets", "google_sheets", "googlesheets"],
            "docs": ["docs", "google_docs", "googledocs"],
            "calendar": ["calendar", "google_calendar", "googlecalendar"],
        }

        # Add all variants for this service
        if service in service_variants:
            keys_to_check.extend(service_variants[service])

        # Also check if the service itself is a prefixed key (e.g., "google_drive")
        if service.startswith("google_"):
            base_service = service[7:]  # Remove "google_" prefix
            keys_to_check.append(base_service)
            if base_service in service_variants:
                keys_to_check.extend(service_variants[base_service])

        # Remove duplicates while preserving order
        seen = set()
        unique_keys = []
        for k in keys_to_check:
            if k not in seen:
                seen.add(k)
                unique_keys.append(k)

        # Try each key
        for key in unique_keys:
            credential = self.user_context.get_credential(key)
            if credential:
                return credential.access_token

        # Fall back to generic Google credential
        google_cred = self.user_context.get_credential("google")
        if google_cred:
            return google_cred.access_token

        return None

    def _check_service_connected(self, service: str) -> bool:
        """Check if user has connected a specific service."""
        if not self.user_context:
            return False

        # Build list of keys to check (prefixed and non-prefixed)
        service_variants = {
            "gmail": ["gmail", "google_gmail"],
            "drive": ["drive", "google_drive", "googledrive"],
            "sheets": ["sheets", "google_sheets", "googlesheets"],
            "docs": ["docs", "google_docs", "googledocs"],
            "calendar": ["calendar", "google_calendar", "googlecalendar"],
        }

        keys_to_check = [service, f"google_{service}"]

        if service in service_variants:
            keys_to_check.extend(service_variants[service])

        # Also check if the service itself is a prefixed key
        if service.startswith("google_"):
            base_service = service[7:]
            keys_to_check.append(base_service)
            if base_service in service_variants:
                keys_to_check.extend(service_variants[base_service])

        # Check if any variant is connected
        for key in keys_to_check:
            if self.user_context.has_service(key):
                return True

        # Fall back to generic Google
        return self.user_context.has_service("google")

    # Maximum retries for transient errors (429, 500, 503)
    MAX_RETRIES = 3
    BASE_RETRY_DELAY = 1.0  # seconds

    async def _make_request(
        self,
        url: str,
        service: str,
        method: str = "GET",
        data: Optional[Dict] = None,
        params: Optional[Dict] = None,
    ) -> Dict[str, Any]:
        """Make an authenticated API request with retry logic."""
        import aiohttp

        access_token = self._get_access_token(service)
        if not access_token:
            return {
                "error": f"{service} not connected",
                "message": f"Please connect your {service} account in the Connections page.",
                "requires_auth": True,
            }

        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }

        last_error: Optional[Dict[str, Any]] = None

        for attempt in range(self.MAX_RETRIES + 1):
            try:
                async with aiohttp.ClientSession() as session:
                    if method == "GET":
                        async with session.get(
                            url, headers=headers, params=params
                        ) as response:
                            result = await self._handle_response(response, service)
                    elif method == "POST":
                        async with session.post(
                            url, headers=headers, json=data, params=params
                        ) as response:
                            result = await self._handle_response(response, service)
                    elif method == "PUT":
                        async with session.put(
                            url, headers=headers, json=data, params=params
                        ) as response:
                            result = await self._handle_response(response, service)
                    else:
                        return {"error": f"Unsupported method: {method}"}

                    # If response is not a retryable error, return immediately
                    if not result.get("_retryable"):
                        return result

                    # Retryable error - backoff and retry
                    last_error = result
                    if attempt < self.MAX_RETRIES:
                        delay = self.BASE_RETRY_DELAY * (2 ** attempt) + random.uniform(0, 1)
                        retry_after = result.get("_retry_after")
                        if retry_after:
                            delay = max(delay, retry_after)
                        logger.warning(
                            "Retryable error from %s (attempt %d/%d), retrying in %.1fs: %s",
                            service, attempt + 1, self.MAX_RETRIES, delay, result.get("error"),
                        )
                        await asyncio.sleep(delay)

            except aiohttp.ClientError as e:
                last_error = {"error": f"Network error: {str(e)}"}
                if attempt < self.MAX_RETRIES:
                    delay = self.BASE_RETRY_DELAY * (2 ** attempt) + random.uniform(0, 1)
                    logger.warning(
                        "Network error for %s (attempt %d/%d), retrying in %.1fs: %s",
                        service, attempt + 1, self.MAX_RETRIES, delay, str(e),
                    )
                    await asyncio.sleep(delay)
            except Exception as e:
                logger.error("Unexpected error calling %s: %s", service, e, exc_info=True)
                return {"error": f"Request failed: {str(e)}"}

        # All retries exhausted
        if last_error:
            last_error.pop("_retryable", None)
            last_error.pop("_retry_after", None)
        return last_error or {"error": "Request failed after retries"}

    async def _handle_response(self, response, service: str) -> Dict[str, Any]:
        """Handle API response with proper error handling."""
        if response.status == 200:
            return await response.json()
        elif response.status == 401:
            return {
                "error": "Token expired",
                "message": f"Your {service} access has expired. Please reconnect your account.",
                "requires_auth": True,
            }
        elif response.status == 403:
            return {
                "error": "Access denied",
                "message": f"You don't have permission to access this {service} resource. Please reconnect with the required permissions.",
            }
        elif response.status == 404:
            return {
                "error": "Not found",
                "message": "The requested resource was not found.",
            }
        elif response.status == 429:
            # Parse Retry-After header if available
            retry_after = None
            retry_header = response.headers.get("Retry-After")
            if retry_header:
                try:
                    retry_after = float(retry_header)
                except ValueError:
                    pass
            return {
                "error": "Rate limited",
                "message": "Too many requests to Google API. Retrying automatically...",
                "_retryable": True,
                "_retry_after": retry_after,
            }
        elif response.status in (500, 502, 503):
            return {
                "error": f"Google API server error ({response.status})",
                "message": "Google API is temporarily unavailable. Retrying...",
                "_retryable": True,
            }
        else:
            error_text = await response.text()
            logger.error("API error %d from %s: %s", response.status, service, error_text[:500])
            return {"error": f"API error ({response.status})", "details": error_text[:500]}

    def get_declarations(self) -> List[types.FunctionDeclaration]:
        """Return function declarations for this tool."""
        return [
            # Gmail functions
            types.FunctionDeclaration(
                name="search_emails",
                description="Search Gmail for emails matching a query. Use Gmail search operators like 'from:', 'to:', 'subject:', 'has:attachment', 'after:', 'before:'",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "query": types.Schema(
                            type=types.Type.STRING,
                            description="Gmail search query (e.g., 'from:sales@company.com subject:report has:attachment')",
                        ),
                        "max_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum number of emails to return (default: 10, max: 50)",
                        ),
                        "include_body": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Whether to include email body content (default: false)",
                        ),
                    },
                    required=["query"],
                ),
            ),
            types.FunctionDeclaration(
                name="get_email_details",
                description="Get full details of a specific email including body and attachments",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "email_id": types.Schema(
                            type=types.Type.STRING, description="The Gmail message ID"
                        ),
                    },
                    required=["email_id"],
                ),
            ),
            types.FunctionDeclaration(
                name="analyze_email_patterns",
                description="Analyze email communication patterns including volume, top senders, busiest times, and response patterns",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "days": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of days to analyze (default: 30, max: 90)",
                        ),
                        "category": types.Schema(
                            type=types.Type.STRING,
                            enum=["all", "primary", "social", "promotions", "updates"],
                            description="Email category to filter",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="get_recent_emails",
                description="Get the most recent emails from inbox",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "count": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of recent emails to fetch (default: 10)",
                        ),
                        "unread_only": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Only fetch unread emails (default: false)",
                        ),
                    },
                ),
            ),
            # Google Drive functions
            types.FunctionDeclaration(
                name="list_drive_files",
                description="List files from Google Drive with optional filtering by name, type, or folder",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "query": types.Schema(
                            type=types.Type.STRING,
                            description="Search query for files (e.g., 'name contains \"report\"')",
                        ),
                        "file_type": types.Schema(
                            type=types.Type.STRING,
                            enum=[
                                "all",
                                "spreadsheet",
                                "document",
                                "presentation",
                                "pdf",
                                "folder",
                            ],
                            description="Filter by file type",
                        ),
                        "folder_id": types.Schema(
                            type=types.Type.STRING,
                            description="List files only in this folder",
                        ),
                        "max_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum number of files to return (default: 20, max: 100)",
                        ),
                        "order_by": types.Schema(
                            type=types.Type.STRING,
                            enum=["modifiedTime desc", "name", "createdTime desc"],
                            description="How to sort results",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="get_drive_file_content",
                description="Get content or metadata of a Google Drive file. For Google Docs/Sheets/Slides, returns the content. For other files, returns metadata.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "file_id": types.Schema(
                            type=types.Type.STRING,
                            description="The Google Drive file ID",
                        ),
                        "export_format": types.Schema(
                            type=types.Type.STRING,
                            enum=["text", "html", "pdf", "csv"],
                            description="Export format for Google Docs/Sheets (default: text)",
                        ),
                    },
                    required=["file_id"],
                ),
            ),
            types.FunctionDeclaration(
                name="search_drive",
                description="Search for files in Google Drive using full-text search",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "search_term": types.Schema(
                            type=types.Type.STRING,
                            description="Text to search for in file names and content",
                        ),
                        "max_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum results (default: 20)",
                        ),
                    },
                    required=["search_term"],
                ),
            ),
            # Google Sheets functions
            types.FunctionDeclaration(
                name="read_spreadsheet",
                description="Read data from a Google Sheet. Returns all data from the specified range.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "spreadsheet_id": types.Schema(
                            type=types.Type.STRING,
                            description="The Google Spreadsheet ID (from the URL)",
                        ),
                        "range": types.Schema(
                            type=types.Type.STRING,
                            description="The A1 notation range to read (e.g., 'Sheet1!A1:D100' or 'Sheet1')",
                        ),
                    },
                    required=["spreadsheet_id"],
                ),
            ),
            types.FunctionDeclaration(
                name="analyze_spreadsheet",
                description="Analyze a Google Sheet with statistics, trends, and data quality insights",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "spreadsheet_id": types.Schema(
                            type=types.Type.STRING,
                            description="The Google Spreadsheet ID",
                        ),
                        "sheet_name": types.Schema(
                            type=types.Type.STRING,
                            description="Name of the specific sheet to analyze (optional)",
                        ),
                        "include_charts": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Generate chart data for visualization (default: true)",
                        ),
                    },
                    required=["spreadsheet_id"],
                ),
            ),
            types.FunctionDeclaration(
                name="list_spreadsheets",
                description="List all Google Sheets accessible to the user",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "max_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum results (default: 20)",
                        ),
                    },
                ),
            ),
            # Google Docs functions
            types.FunctionDeclaration(
                name="read_document",
                description="Read content from a Google Doc",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "document_id": types.Schema(
                            type=types.Type.STRING,
                            description="The Google Document ID (from the URL)",
                        ),
                        "include_formatting": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Include formatting information (default: false)",
                        ),
                    },
                    required=["document_id"],
                ),
            ),
            types.FunctionDeclaration(
                name="list_documents",
                description="List all Google Docs accessible to the user",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "max_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum results (default: 20)",
                        ),
                    },
                ),
            ),
            # Google Calendar functions
            types.FunctionDeclaration(
                name="get_calendar_events",
                description="Get events from Google Calendar for a specified time range",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "days_ahead": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of days ahead to fetch events (default: 7)",
                        ),
                        "days_back": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of days back to fetch events (default: 0)",
                        ),
                        "calendar_id": types.Schema(
                            type=types.Type.STRING,
                            description="Calendar ID (default: 'primary')",
                        ),
                        "max_results": types.Schema(
                            type=types.Type.INTEGER,
                            description="Maximum events to return (default: 50)",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="analyze_calendar",
                description="Analyze calendar patterns including meeting frequency, duration, attendees, and productivity insights",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "days": types.Schema(
                            type=types.Type.INTEGER,
                            description="Number of days to analyze (default: 30)",
                        ),
                        "include_recommendations": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Include productivity recommendations (default: true)",
                        ),
                    },
                ),
            ),
            types.FunctionDeclaration(
                name="get_today_schedule",
                description="Get today's schedule with upcoming meetings",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "include_tomorrow": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Also include tomorrow's events (default: false)",
                        ),
                    },
                ),
            ),
        ]

    def has_function(self, name: str) -> bool:
        """Check if this tool has a function with the given name."""
        functions = [
            "search_emails",
            "get_email_details",
            "analyze_email_patterns",
            "get_recent_emails",
            "list_drive_files",
            "get_drive_file_content",
            "search_drive",
            "read_spreadsheet",
            "analyze_spreadsheet",
            "list_spreadsheets",
            "read_document",
            "list_documents",
            "get_calendar_events",
            "analyze_calendar",
            "get_today_schedule",
        ]
        return name in functions

    async def execute(self, function_name: str, args: Dict[str, Any]) -> Dict[str, Any]:
        """Execute a tool function."""
        try:
            # Gmail functions
            if function_name == "search_emails":
                return await self.search_emails(**args)
            elif function_name == "get_email_details":
                return await self.get_email_details(**args)
            elif function_name == "analyze_email_patterns":
                return await self.analyze_email_patterns(**args)
            elif function_name == "get_recent_emails":
                return await self.get_recent_emails(**args)

            # Drive functions
            elif function_name == "list_drive_files":
                return await self.list_drive_files(**args)
            elif function_name == "get_drive_file_content":
                return await self.get_drive_file_content(**args)
            elif function_name == "search_drive":
                return await self.search_drive(**args)

            # Sheets functions
            elif function_name == "read_spreadsheet":
                return await self.read_spreadsheet(**args)
            elif function_name == "analyze_spreadsheet":
                return await self.analyze_spreadsheet(**args)
            elif function_name == "list_spreadsheets":
                return await self.list_spreadsheets(**args)

            # Docs functions
            elif function_name == "read_document":
                return await self.read_document(**args)
            elif function_name == "list_documents":
                return await self.list_documents(**args)

            # Calendar functions
            elif function_name == "get_calendar_events":
                return await self.get_calendar_events(**args)
            elif function_name == "analyze_calendar":
                return await self.analyze_calendar(**args)
            elif function_name == "get_today_schedule":
                return await self.get_today_schedule(**args)

            else:
                return {"error": f"Unknown function: {function_name}"}
        except Exception as e:
            return {"error": str(e)}

    # =========================================
    # Gmail Functions - REAL API INTEGRATION
    # =========================================

    async def search_emails(
        self, query: str, max_results: int = 10, include_body: bool = False
    ) -> Dict[str, Any]:
        """Search Gmail for emails matching a query."""
        if not self._check_service_connected("gmail"):
            return {
                "error": "Gmail not connected",
                "message": "Please connect your Gmail account in the Connections page to search emails.",
                "requires_auth": True,
                "data": {"emails": []},
            }

        import aiohttp
        import urllib.parse

        access_token = self._get_access_token("gmail")
        if not access_token:
            return {
                "error": "No access token",
                "message": "Gmail authentication required. Please reconnect your account.",
                "requires_auth": True,
                "data": {"emails": []},
            }

        max_results = min(max_results, 50)  # Cap at 50

        try:
            async with aiohttp.ClientSession() as session:
                # Search for messages
                encoded_query = urllib.parse.quote(query)
                search_url = f"{self.GMAIL_API}/users/me/messages?q={encoded_query}&maxResults={max_results}"
                headers = {"Authorization": f"Bearer {access_token}"}

                async with session.get(search_url, headers=headers) as response:
                    if response.status == 401:
                        return {
                            "error": "Token expired",
                            "message": "Your Gmail access has expired. Please reconnect your account.",
                            "requires_auth": True,
                            "data": {"emails": []},
                        }

                    if response.status != 200:
                        error_text = await response.text()
                        return {
                            "error": f"Gmail API error: {error_text}",
                            "data": {"emails": []},
                        }

                    data = await response.json()
                    messages = data.get("messages", [])

                    if not messages:
                        return {"data": {"emails": [], "total": 0, "query": query}}

                    # Fetch details for each message
                    emails = []
                    format_type = "full" if include_body else "metadata"

                    for msg in messages[:max_results]:
                        msg_url = f"{self.GMAIL_API}/users/me/messages/{msg['id']}?format={format_type}"
                        if not include_body:
                            msg_url += "&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date"

                        async with session.get(
                            msg_url, headers=headers
                        ) as msg_response:
                            if msg_response.status == 200:
                                msg_data = await msg_response.json()
                                email_info = self._parse_email_message(
                                    msg_data, include_body
                                )
                                emails.append(email_info)

                    return {
                        "data": {
                            "emails": emails,
                            "total": len(emails),
                            "query": query,
                            "result_estimate": data.get(
                                "resultSizeEstimate", len(emails)
                            ),
                        }
                    }

        except Exception as e:
            return {
                "error": f"Failed to search emails: {str(e)}",
                "data": {"emails": []},
            }

    def _parse_email_message(
        self, msg_data: Dict, include_body: bool = False
    ) -> Dict[str, Any]:
        """Parse a Gmail message into a structured format."""
        headers_list = msg_data.get("payload", {}).get("headers", [])

        email_info = {
            "id": msg_data.get("id"),
            "threadId": msg_data.get("threadId"),
            "snippet": msg_data.get("snippet", ""),
            "labelIds": msg_data.get("labelIds", []),
            "date": None,
            "from": None,
            "to": None,
            "subject": None,
            "has_attachments": False,
        }

        for header in headers_list:
            name = header.get("name", "").lower()
            value = header.get("value", "")
            if name == "from":
                email_info["from"] = value
            elif name == "to":
                email_info["to"] = value
            elif name == "subject":
                email_info["subject"] = value
            elif name == "date":
                email_info["date"] = value

        # Check for attachments
        payload = msg_data.get("payload", {})
        if "parts" in payload:
            for part in payload["parts"]:
                if part.get("filename"):
                    email_info["has_attachments"] = True
                    break

        # Extract body if requested
        if include_body:
            email_info["body"] = self._extract_email_body(payload)

        return email_info

    def _extract_email_body(self, payload: Dict) -> str:
        """Extract email body from payload."""
        body = ""

        if "body" in payload and payload["body"].get("data"):
            body = base64.urlsafe_b64decode(payload["body"]["data"]).decode(
                "utf-8", errors="ignore"
            )
        elif "parts" in payload:
            for part in payload["parts"]:
                mime_type = part.get("mimeType", "")
                if mime_type == "text/plain" and part.get("body", {}).get("data"):
                    body = base64.urlsafe_b64decode(part["body"]["data"]).decode(
                        "utf-8", errors="ignore"
                    )
                    break
                elif mime_type == "text/html" and not body:
                    if part.get("body", {}).get("data"):
                        body = base64.urlsafe_b64decode(part["body"]["data"]).decode(
                            "utf-8", errors="ignore"
                        )

        return body[:5000] if body else ""  # Limit body size

    async def get_email_details(self, email_id: str) -> Dict[str, Any]:
        """Get full details of a specific email."""
        if not self._check_service_connected("gmail"):
            return {"error": "Gmail not connected", "requires_auth": True}

        import aiohttp

        access_token = self._get_access_token("gmail")
        if not access_token:
            return {"error": "No access token", "requires_auth": True}

        try:
            async with aiohttp.ClientSession() as session:
                url = f"{self.GMAIL_API}/users/me/messages/{email_id}?format=full"
                headers = {"Authorization": f"Bearer {access_token}"}

                async with session.get(url, headers=headers) as response:
                    if response.status == 401:
                        return {"error": "Token expired", "requires_auth": True}
                    if response.status != 200:
                        return {
                            "error": f"Failed to get email: {await response.text()}"
                        }

                    msg_data = await response.json()
                    email_info = self._parse_email_message(msg_data, include_body=True)

                    # Extract attachments info
                    attachments = []
                    payload = msg_data.get("payload", {})
                    if "parts" in payload:
                        for part in payload["parts"]:
                            if part.get("filename"):
                                attachments.append(
                                    {
                                        "filename": part["filename"],
                                        "mimeType": part.get("mimeType"),
                                        "size": part.get("body", {}).get("size", 0),
                                        "attachmentId": part.get("body", {}).get(
                                            "attachmentId"
                                        ),
                                    }
                                )

                    email_info["attachments"] = attachments

                    return {"data": email_info}

        except Exception as e:
            return {"error": f"Failed to get email details: {str(e)}"}

    async def get_recent_emails(
        self, count: int = 10, unread_only: bool = False
    ) -> Dict[str, Any]:
        """Get the most recent emails."""
        query = "in:inbox"
        if unread_only:
            query += " is:unread"

        return await self.search_emails(
            query=query, max_results=count, include_body=False
        )

    async def analyze_email_patterns(
        self, days: int = 30, category: Optional[str] = None
    ) -> Dict[str, Any]:
        """Analyze email communication patterns."""
        if not self._check_service_connected("gmail"):
            return {"error": "Gmail not connected", "requires_auth": True}

        import aiohttp
        from collections import defaultdict

        access_token = self._get_access_token("gmail")
        if not access_token:
            return {"error": "No access token", "requires_auth": True}

        days = min(days, 90)  # Cap at 90 days

        try:
            # Build query for date range
            date_after = (datetime.now() - timedelta(days=days)).strftime("%Y/%m/%d")
            query = f"after:{date_after}"
            if category and category != "all":
                query += f" category:{category}"

            # Fetch emails for analysis
            result = await self.search_emails(query=query, max_results=50)

            if "error" in result:
                return result

            emails = result.get("data", {}).get("emails", [])

            if not emails:
                return {
                    "data": {
                        "period": f"Last {days} days",
                        "total_emails": 0,
                        "message": "No emails found in this period",
                    }
                }

            # Analyze patterns
            senders = defaultdict(int)
            hours = defaultdict(int)
            days_of_week = defaultdict(int)

            for email in emails:
                # Count senders
                sender = email.get("from", "unknown")
                if "<" in sender:
                    sender = sender.split("<")[1].rstrip(">")
                senders[sender] += 1

                # Parse date for time patterns
                date_str = email.get("date", "")
                if date_str:
                    try:
                        # Parse various date formats
                        from email.utils import parsedate_tz

                        parsed = parsedate_tz(date_str)
                        if parsed:
                            dt = datetime(*parsed[:6])
                            hours[f"{dt.hour:02d}:00"] += 1
                            days_of_week[dt.strftime("%A")] += 1
                    except:
                        pass

            # Sort by frequency
            top_senders = sorted(senders.items(), key=lambda x: x[1], reverse=True)[:10]
            busiest_hours = sorted(hours.items(), key=lambda x: x[1], reverse=True)[:5]
            busiest_days = sorted(
                days_of_week.items(), key=lambda x: x[1], reverse=True
            )

            return {
                "data": {
                    "period": f"Last {days} days",
                    "total_emails_analyzed": len(emails),
                    "total_estimate": result.get("data", {}).get(
                        "result_estimate", len(emails)
                    ),
                    "top_senders": [
                        {"email": s[0], "count": s[1]} for s in top_senders
                    ],
                    "busiest_hours": [
                        {"hour": h[0], "count": h[1]} for h in busiest_hours
                    ],
                    "busiest_days": [
                        {"day": d[0], "count": d[1]} for d in busiest_days
                    ],
                },
                "visualization": {
                    "type": "chart",
                    "data": {
                        "type": "bar",
                        "data": [
                            {"name": s[0].split("@")[0][:15], "value": s[1]}
                            for s in top_senders[:7]
                        ],
                        "title": f"Top Email Senders ({days} days)",
                    },
                },
            }

        except Exception as e:
            return {"error": f"Failed to analyze emails: {str(e)}"}

    # =========================================
    # Google Drive Functions - REAL API INTEGRATION
    # =========================================

    async def list_drive_files(
        self,
        query: Optional[str] = None,
        file_type: str = "all",
        folder_id: Optional[str] = None,
        max_results: int = 20,
        order_by: str = "modifiedTime desc",
    ) -> Dict[str, Any]:
        """List files from Google Drive."""
        if not self._check_service_connected("drive"):
            return {
                "error": "Google Drive not connected",
                "message": "Please connect your Google Drive in the Connections page.",
                "requires_auth": True,
                "data": {"files": []},
            }

        import aiohttp
        import urllib.parse

        access_token = self._get_access_token("drive")
        if not access_token:
            return {
                "error": "No access token",
                "requires_auth": True,
                "data": {"files": []},
            }

        max_results = min(max_results, 100)

        try:
            # Build query
            q_parts = ["trashed=false"]

            if file_type != "all" and file_type in self.MIME_TYPES:
                q_parts.append(f"mimeType='{self.MIME_TYPES[file_type]}'")

            if folder_id:
                q_parts.append(f"'{folder_id}' in parents")

            if query:
                q_parts.append(f"name contains '{query}'")

            q_param = " and ".join(q_parts)

            fields = "files(id,name,mimeType,modifiedTime,size,webViewLink,iconLink,owners,shared)"
            url = f"{self.DRIVE_API}/files?pageSize={max_results}&orderBy={order_by}&fields={fields}&q={urllib.parse.quote(q_param)}"

            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {access_token}"}

                async with session.get(url, headers=headers) as response:
                    if response.status == 401:
                        return {
                            "error": "Token expired",
                            "requires_auth": True,
                            "data": {"files": []},
                        }
                    if response.status != 200:
                        error = await response.text()
                        return {
                            "error": f"Drive API error: {error}",
                            "data": {"files": []},
                        }

                    data = await response.json()
                    files = data.get("files", [])

                    # Format files
                    formatted_files = []
                    for f in files:
                        formatted_files.append(
                            {
                                "id": f.get("id"),
                                "name": f.get("name"),
                                "mimeType": f.get("mimeType"),
                                "type": self._get_friendly_type(f.get("mimeType")),
                                "modifiedTime": f.get("modifiedTime"),
                                "size": self._format_size(f.get("size")),
                                "webViewLink": f.get("webViewLink"),
                                "shared": f.get("shared", False),
                            }
                        )

                    return {
                        "data": {
                            "files": formatted_files,
                            "count": len(formatted_files),
                            "query": query,
                            "file_type": file_type,
                        }
                    }

        except Exception as e:
            return {"error": f"Failed to list files: {str(e)}", "data": {"files": []}}

    def _get_friendly_type(self, mime_type: str) -> str:
        """Convert MIME type to friendly name."""
        type_map = {
            "application/vnd.google-apps.spreadsheet": "Google Sheets",
            "application/vnd.google-apps.document": "Google Docs",
            "application/vnd.google-apps.presentation": "Google Slides",
            "application/vnd.google-apps.folder": "Folder",
            "application/pdf": "PDF",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word",
            "text/csv": "CSV",
            "image/png": "Image (PNG)",
            "image/jpeg": "Image (JPEG)",
        }
        return type_map.get(
            mime_type, mime_type.split("/")[-1] if mime_type else "Unknown"
        )

    def _format_size(self, size: str) -> str:
        """Format file size to human readable."""
        if not size:
            return "-"
        try:
            size_int = int(size)
            if size_int < 1024:
                return f"{size_int} B"
            elif size_int < 1024 * 1024:
                return f"{size_int / 1024:.1f} KB"
            elif size_int < 1024 * 1024 * 1024:
                return f"{size_int / (1024 * 1024):.1f} MB"
            else:
                return f"{size_int / (1024 * 1024 * 1024):.2f} GB"
        except:
            return str(size)

    async def get_drive_file_content(
        self, file_id: str, export_format: str = "text"
    ) -> Dict[str, Any]:
        """Get content of a Google Drive file."""
        if not self._check_service_connected("drive"):
            return {"error": "Google Drive not connected", "requires_auth": True}

        import aiohttp

        access_token = self._get_access_token("drive")
        if not access_token:
            return {"error": "No access token", "requires_auth": True}

        try:
            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {access_token}"}

                # First get file metadata
                meta_url = f"{self.DRIVE_API}/files/{file_id}?fields=id,name,mimeType,modifiedTime,size,webViewLink"
                async with session.get(meta_url, headers=headers) as response:
                    if response.status != 200:
                        return {"error": f"Failed to get file: {await response.text()}"}

                    metadata = await response.json()

                mime_type = metadata.get("mimeType", "")

                # For Google Workspace files, export as text
                if mime_type.startswith("application/vnd.google-apps"):
                    export_mime = {
                        "text": "text/plain",
                        "html": "text/html",
                        "pdf": "application/pdf",
                        "csv": "text/csv",
                    }.get(export_format, "text/plain")

                    export_url = f"{self.DRIVE_API}/files/{file_id}/export?mimeType={export_mime}"
                    async with session.get(export_url, headers=headers) as response:
                        if response.status != 200:
                            return {
                                "error": f"Failed to export file: {await response.text()}"
                            }

                        content = await response.text()
                        content = content[:10000]  # Limit content size

                        return {
                            "data": {
                                "id": file_id,
                                "name": metadata.get("name"),
                                "type": self._get_friendly_type(mime_type),
                                "modifiedTime": metadata.get("modifiedTime"),
                                "content": content,
                                "webViewLink": metadata.get("webViewLink"),
                            }
                        }
                else:
                    # For other files, just return metadata
                    return {
                        "data": {
                            "id": file_id,
                            "name": metadata.get("name"),
                            "type": self._get_friendly_type(mime_type),
                            "modifiedTime": metadata.get("modifiedTime"),
                            "size": self._format_size(metadata.get("size")),
                            "webViewLink": metadata.get("webViewLink"),
                            "content": "[Binary file - content not displayed]",
                        }
                    }

        except Exception as e:
            return {"error": f"Failed to get file content: {str(e)}"}

    async def search_drive(
        self, search_term: str, max_results: int = 20
    ) -> Dict[str, Any]:
        """Search for files in Google Drive using full-text search."""
        if not self._check_service_connected("drive"):
            return {
                "error": "Google Drive not connected",
                "requires_auth": True,
                "data": {"files": []},
            }

        import aiohttp
        import urllib.parse

        access_token = self._get_access_token("drive")
        if not access_token:
            return {
                "error": "No access token",
                "requires_auth": True,
                "data": {"files": []},
            }

        try:
            # Full-text search query
            q = f"fullText contains '{search_term}' and trashed=false"
            fields = "files(id,name,mimeType,modifiedTime,size,webViewLink)"
            url = f"{self.DRIVE_API}/files?pageSize={min(max_results, 100)}&fields={fields}&q={urllib.parse.quote(q)}"

            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {access_token}"}

                async with session.get(url, headers=headers) as response:
                    if response.status != 200:
                        return {
                            "error": f"Search failed: {await response.text()}",
                            "data": {"files": []},
                        }

                    data = await response.json()
                    files = data.get("files", [])

                    formatted_files = [
                        {
                            "id": f.get("id"),
                            "name": f.get("name"),
                            "type": self._get_friendly_type(f.get("mimeType")),
                            "modifiedTime": f.get("modifiedTime"),
                            "size": self._format_size(f.get("size")),
                            "webViewLink": f.get("webViewLink"),
                        }
                        for f in files
                    ]

                    return {
                        "data": {
                            "files": formatted_files,
                            "count": len(formatted_files),
                            "search_term": search_term,
                        }
                    }

        except Exception as e:
            return {"error": f"Search failed: {str(e)}", "data": {"files": []}}

    # =========================================
    # Google Sheets Functions - REAL API INTEGRATION
    # =========================================

    async def read_spreadsheet(
        self, spreadsheet_id: str, range: str = "Sheet1"
    ) -> Dict[str, Any]:
        """Read data from a Google Sheet."""
        if not self._check_service_connected("sheets"):
            return {
                "error": "Google Sheets not connected",
                "message": "Please connect your Google Sheets in the Connections page.",
                "requires_auth": True,
            }

        import aiohttp
        import urllib.parse

        access_token = self._get_access_token("sheets")
        if not access_token:
            return {"error": "No access token", "requires_auth": True}

        try:
            encoded_range = urllib.parse.quote(range)
            url = f"{self.SHEETS_API}/spreadsheets/{spreadsheet_id}/values/{encoded_range}"

            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {access_token}"}

                async with session.get(url, headers=headers) as response:
                    if response.status == 401:
                        return {"error": "Token expired", "requires_auth": True}
                    if response.status == 404:
                        return {"error": "Spreadsheet not found or no access"}
                    if response.status != 200:
                        return {
                            "error": f"Failed to read spreadsheet: {await response.text()}"
                        }

                    data = await response.json()
                    values = data.get("values", [])

                    # Convert to table format for visualization
                    if values:
                        headers_row = values[0] if values else []
                        data_rows = values[1:] if len(values) > 1 else []

                        return {
                            "data": {
                                "spreadsheet_id": spreadsheet_id,
                                "range": data.get("range", range),
                                "row_count": len(values),
                                "column_count": len(headers_row),
                                "headers": headers_row,
                                "values": values,
                                "data_rows": data_rows[:100],  # Limit for display
                            },
                            "visualization": {
                                "type": "table",
                                "data": {
                                    "title": f"Data from {range}",
                                    "headers": headers_row,
                                    "rows": [
                                        row for row in data_rows[:50]
                                    ],  # Limit rows for viz
                                },
                            },
                        }
                    else:
                        return {
                            "data": {
                                "spreadsheet_id": spreadsheet_id,
                                "range": range,
                                "values": [],
                                "message": "No data found",
                            }
                        }

        except Exception as e:
            return {"error": f"Failed to read spreadsheet: {str(e)}"}

    async def analyze_spreadsheet(
        self,
        spreadsheet_id: str,
        sheet_name: Optional[str] = None,
        include_charts: bool = True,
    ) -> Dict[str, Any]:
        """Analyze a Google Sheet with statistics and insights."""
        # First read the data
        range_to_read = sheet_name if sheet_name else "Sheet1"
        result = await self.read_spreadsheet(spreadsheet_id, range_to_read)

        if "error" in result:
            return result

        data = result.get("data", {})
        values = data.get("values", [])

        if not values or len(values) < 2:
            return {"data": {"message": "Not enough data to analyze"}}

        headers = values[0]
        rows = values[1:]

        # Analyze columns
        analysis = {
            "spreadsheet_id": spreadsheet_id,
            "sheet_name": range_to_read,
            "total_rows": len(rows),
            "total_columns": len(headers),
            "columns": {},
        }

        # Analyze each column
        for col_idx, header in enumerate(headers):
            col_values = [row[col_idx] if col_idx < len(row) else None for row in rows]
            col_values = [v for v in col_values if v is not None and v != ""]

            col_analysis = {
                "name": header,
                "non_empty_count": len(col_values),
                "empty_count": len(rows) - len(col_values),
            }

            # Try to detect numeric column
            numeric_values = []
            for v in col_values:
                try:
                    # Remove currency symbols and commas
                    clean = str(v).replace("$", "").replace(",", "").replace("%", "")
                    numeric_values.append(float(clean))
                except:
                    pass

            if len(numeric_values) > len(col_values) * 0.5:  # More than 50% numeric
                col_analysis["type"] = "numeric"
                col_analysis["statistics"] = {
                    "min": min(numeric_values),
                    "max": max(numeric_values),
                    "sum": sum(numeric_values),
                    "average": sum(numeric_values) / len(numeric_values),
                    "count": len(numeric_values),
                }
            else:
                col_analysis["type"] = "text"
                col_analysis["unique_values"] = len(set(col_values))

            analysis["columns"][header] = col_analysis

        # Generate chart data if requested
        visualizations = []
        if include_charts:
            # Find first numeric column for chart
            for header, col_data in analysis["columns"].items():
                if col_data.get("type") == "numeric":
                    # Create chart data using first column as labels
                    chart_data = []
                    label_col = headers[0]
                    for row in rows[:20]:  # Limit to 20 rows
                        try:
                            value = float(
                                str(row[headers.index(header)])
                                .replace("$", "")
                                .replace(",", "")
                                .replace("%", "")
                            )
                            chart_data.append(
                                {
                                    "name": str(row[0])[:20] if row else "Unknown",
                                    "value": value,
                                }
                            )
                        except:
                            pass

                    if chart_data:
                        visualizations.append(
                            {
                                "type": "chart",
                                "data": {
                                    "type": "bar",
                                    "data": chart_data,
                                    "title": f"{header} by {label_col}",
                                },
                            }
                        )
                        break  # Only one chart

        response = {"data": analysis}
        if visualizations:
            response["visualizations"] = visualizations

        return response

    async def list_spreadsheets(self, max_results: int = 20) -> Dict[str, Any]:
        """List all Google Sheets accessible to the user."""
        return await self.list_drive_files(
            file_type="spreadsheet", max_results=max_results
        )

    # =========================================
    # Google Docs Functions - REAL API INTEGRATION
    # =========================================

    async def read_document(
        self, document_id: str, include_formatting: bool = False
    ) -> Dict[str, Any]:
        """Read content from a Google Doc."""
        if not self._check_service_connected("docs"):
            return {
                "error": "Google Docs not connected",
                "message": "Please connect your Google Docs in the Connections page.",
                "requires_auth": True,
            }

        import aiohttp

        access_token = self._get_access_token("docs")
        if not access_token:
            return {"error": "No access token", "requires_auth": True}

        try:
            url = f"{self.DOCS_API}/documents/{document_id}"

            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {access_token}"}

                async with session.get(url, headers=headers) as response:
                    if response.status == 401:
                        return {"error": "Token expired", "requires_auth": True}
                    if response.status == 404:
                        return {"error": "Document not found or no access"}
                    if response.status != 200:
                        return {
                            "error": f"Failed to read document: {await response.text()}"
                        }

                    doc_data = await response.json()

                    # Extract text content
                    content = self._extract_doc_text(
                        doc_data.get("body", {}).get("content", [])
                    )

                    return {
                        "data": {
                            "document_id": document_id,
                            "title": doc_data.get("title", "Untitled"),
                            "content": content,
                            "word_count": len(content.split()),
                            "character_count": len(content),
                        }
                    }

        except Exception as e:
            return {"error": f"Failed to read document: {str(e)}"}

    def _extract_doc_text(self, content: List[Dict]) -> str:
        """Extract plain text from Google Docs content structure."""
        text = ""
        for element in content:
            if "paragraph" in element:
                for elem in element["paragraph"].get("elements", []):
                    if "textRun" in elem:
                        text += elem["textRun"].get("content", "")
            elif "table" in element:
                # Handle tables
                for row in element["table"].get("tableRows", []):
                    for cell in row.get("tableCells", []):
                        cell_text = self._extract_doc_text(cell.get("content", []))
                        text += cell_text + "\t"
                    text += "\n"
        return text

    async def list_documents(self, max_results: int = 20) -> Dict[str, Any]:
        """List all Google Docs accessible to the user."""
        return await self.list_drive_files(
            file_type="document", max_results=max_results
        )

    # =========================================
    # Google Calendar Functions - REAL API INTEGRATION
    # =========================================

    async def get_calendar_events(
        self,
        days_ahead: int = 7,
        days_back: int = 0,
        calendar_id: str = "primary",
        max_results: int = 50,
    ) -> Dict[str, Any]:
        """Get events from Google Calendar."""
        if not self._check_service_connected("calendar"):
            return {
                "error": "Google Calendar not connected",
                "message": "Please connect your Google Calendar in the Connections page.",
                "requires_auth": True,
                "data": {"events": []},
            }

        import aiohttp
        import urllib.parse

        access_token = self._get_access_token("calendar")
        if not access_token:
            return {
                "error": "No access token",
                "requires_auth": True,
                "data": {"events": []},
            }

        try:
            # Calculate time range
            now = datetime.utcnow()
            time_min = (now - timedelta(days=days_back)).isoformat() + "Z"
            time_max = (now + timedelta(days=days_ahead)).isoformat() + "Z"

            params = {
                "timeMin": time_min,
                "timeMax": time_max,
                "maxResults": min(max_results, 250),
                "singleEvents": "true",
                "orderBy": "startTime",
            }

            url = f"{self.CALENDAR_API}/calendars/{urllib.parse.quote(calendar_id)}/events"

            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {access_token}"}

                async with session.get(url, headers=headers, params=params) as response:
                    if response.status == 401:
                        return {
                            "error": "Token expired",
                            "requires_auth": True,
                            "data": {"events": []},
                        }
                    if response.status != 200:
                        return {
                            "error": f"Calendar API error: {await response.text()}",
                            "data": {"events": []},
                        }

                    data = await response.json()
                    events = data.get("items", [])

                    # Format events
                    formatted_events = []
                    for event in events:
                        start = event.get("start", {})
                        end = event.get("end", {})

                        formatted_events.append(
                            {
                                "id": event.get("id"),
                                "summary": event.get("summary", "No Title"),
                                "description": event.get("description", "")[:200],
                                "start": start.get("dateTime") or start.get("date"),
                                "end": end.get("dateTime") or end.get("date"),
                                "location": event.get("location"),
                                "attendees": [
                                    a.get("email") for a in event.get("attendees", [])
                                ][:10],
                                "attendee_count": len(event.get("attendees", [])),
                                "status": event.get("status"),
                                "link": event.get("htmlLink"),
                            }
                        )

                    return {
                        "data": {
                            "calendar": data.get("summary", calendar_id),
                            "period": f"{days_back} days back to {days_ahead} days ahead",
                            "event_count": len(formatted_events),
                            "events": formatted_events,
                        }
                    }

        except Exception as e:
            return {
                "error": f"Failed to get calendar events: {str(e)}",
                "data": {"events": []},
            }

    async def get_today_schedule(
        self, include_tomorrow: bool = False
    ) -> Dict[str, Any]:
        """Get today's schedule with upcoming meetings."""
        days_ahead = 2 if include_tomorrow else 1
        return await self.get_calendar_events(
            days_ahead=days_ahead, days_back=0, max_results=20
        )

    async def analyze_calendar(
        self, days: int = 30, include_recommendations: bool = True
    ) -> Dict[str, Any]:
        """Analyze calendar patterns."""
        if not self._check_service_connected("calendar"):
            return {"error": "Google Calendar not connected", "requires_auth": True}

        # Get events for analysis
        result = await self.get_calendar_events(
            days_ahead=0, days_back=days, max_results=200
        )

        if "error" in result:
            return result

        events = result.get("data", {}).get("events", [])

        if not events:
            return {
                "data": {
                    "period": f"Last {days} days",
                    "total_events": 0,
                    "message": "No events found",
                }
            }

        from collections import defaultdict

        # Analyze patterns
        total_duration_hours = 0
        days_of_week = defaultdict(int)
        meeting_types = {"internal": 0, "external": 0, "solo": 0}
        attendee_counts = []

        for event in events:
            # Count by day
            start = event.get("start", "")
            if start:
                try:
                    dt = datetime.fromisoformat(start.replace("Z", "+00:00"))
                    days_of_week[dt.strftime("%A")] += 1
                except:
                    pass

            # Calculate duration
            try:
                start_dt = datetime.fromisoformat(
                    event.get("start", "").replace("Z", "+00:00")
                )
                end_dt = datetime.fromisoformat(
                    event.get("end", "").replace("Z", "+00:00")
                )
                duration = (end_dt - start_dt).total_seconds() / 3600
                total_duration_hours += duration
            except:
                pass

            # Categorize meetings
            attendee_count = event.get("attendee_count", 0)
            attendee_counts.append(attendee_count)

            if attendee_count == 0:
                meeting_types["solo"] += 1
            elif attendee_count <= 5:
                meeting_types["internal"] += 1
            else:
                meeting_types["external"] += 1

        # Sort by frequency
        busiest_days = sorted(days_of_week.items(), key=lambda x: x[1], reverse=True)
        avg_attendees = (
            sum(attendee_counts) / len(attendee_counts) if attendee_counts else 0
        )
        avg_meetings_per_day = len(events) / days if days > 0 else 0
        avg_duration = total_duration_hours / len(events) if events else 0

        analysis = {
            "period": f"Last {days} days",
            "total_events": len(events),
            "total_meeting_hours": round(total_duration_hours, 1),
            "average_meetings_per_day": round(avg_meetings_per_day, 1),
            "average_duration_hours": round(avg_duration, 1),
            "average_attendees": round(avg_attendees, 1),
            "busiest_day": busiest_days[0][0] if busiest_days else "N/A",
            "meeting_types": meeting_types,
            "days_breakdown": [{"day": d[0], "count": d[1]} for d in busiest_days],
        }

        if include_recommendations:
            recommendations = []
            if avg_meetings_per_day > 5:
                recommendations.append(
                    "Consider blocking focus time - you average more than 5 meetings per day"
                )
            if avg_duration > 1.5:
                recommendations.append(
                    "Average meeting duration is high - consider 25/50 minute meetings"
                )
            if avg_attendees > 6:
                recommendations.append(
                    "Large average meeting size - some meetings could be smaller working sessions"
                )

            analysis["recommendations"] = recommendations

        return {
            "data": analysis,
            "visualization": {
                "type": "chart",
                "data": {
                    "type": "bar",
                    "data": [
                        {"name": d["day"][:3], "value": d["count"]}
                        for d in analysis["days_breakdown"]
                    ],
                    "title": f"Meetings by Day of Week ({days} days)",
                },
            },
        }
