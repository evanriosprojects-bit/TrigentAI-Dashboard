"""
User Context Management for Multi-Tenant BI Agent
Handles per-user OAuth tokens and credentials
"""

from dataclasses import dataclass, field
from typing import Dict, Any, Optional, List
from datetime import datetime, timezone


@dataclass
class UserCredentials:
    """OAuth credentials for a specific service."""

    service: str  # gmail, drive, sheets, docs, calendar
    access_token: str
    refresh_token: Optional[str] = None
    token_expiry: Optional[datetime] = None
    scopes: List[str] = field(default_factory=list)

    def is_expired(self) -> bool:
        """Check if the access token is expired."""
        if not self.token_expiry:
            return False
        # Use timezone-aware UTC datetime for comparison
        now = datetime.now(timezone.utc)
        # Handle both naive and aware datetimes
        expiry = self.token_expiry
        if expiry.tzinfo is None:
            # Assume naive datetime is UTC
            expiry = expiry.replace(tzinfo=timezone.utc)
        return now >= expiry

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary."""
        return {
            "service": self.service,
            "access_token": self.access_token,
            "refresh_token": self.refresh_token,
            "token_expiry": self.token_expiry.isoformat()
            if self.token_expiry
            else None,
            "scopes": self.scopes,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "UserCredentials":
        """Create from dictionary."""
        token_expiry = None
        if data.get("token_expiry"):
            token_expiry = datetime.fromisoformat(data["token_expiry"])

        return cls(
            service=data["service"],
            access_token=data["access_token"],
            refresh_token=data.get("refresh_token"),
            token_expiry=token_expiry,
            scopes=data.get("scopes", []),
        )


@dataclass
class UserContext:
    """
    User context for multi-tenant agent requests.

    Each request to the agent includes user context with:
    - User ID (from Supabase auth)
    - Workspace ID (user's selected workspace)
    - Connected service credentials (OAuth tokens)
    """

    user_id: str
    workspace_id: str
    email: Optional[str] = None
    display_name: Optional[str] = None
    credentials: Dict[str, UserCredentials] = field(default_factory=dict)

    def get_credential(self, service: str) -> Optional[UserCredentials]:
        """Get credentials for a specific service."""
        return self.credentials.get(service)

    def has_service(self, service: str) -> bool:
        """Check if user has connected a specific service."""
        return service in self.credentials

    def get_connected_services(self) -> List[str]:
        """Get list of connected services."""
        return list(self.credentials.keys())

    def add_credential(self, credential: UserCredentials):
        """Add or update a service credential."""
        self.credentials[credential.service] = credential

    def remove_credential(self, service: str):
        """Remove a service credential."""
        if service in self.credentials:
            del self.credentials[service]

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for serialization."""
        return {
            "user_id": self.user_id,
            "workspace_id": self.workspace_id,
            "email": self.email,
            "display_name": self.display_name,
            "credentials": {
                service: cred.to_dict() for service, cred in self.credentials.items()
            },
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "UserContext":
        """Create from dictionary."""
        credentials = {}
        for service, cred_data in data.get("credentials", {}).items():
            credentials[service] = UserCredentials.from_dict(cred_data)

        return cls(
            user_id=data["user_id"],
            workspace_id=data["workspace_id"],
            email=data.get("email"),
            display_name=data.get("display_name"),
            credentials=credentials,
        )

    @classmethod
    def from_supabase(
        cls, user_data: Dict[str, Any], integrations: List[Dict[str, Any]]
    ) -> "UserContext":
        """
        Create UserContext from Supabase data.

        Args:
            user_data: User profile data from Supabase
            integrations: List of user's connected integrations with tokens
        """
        credentials = {}

        for integration in integrations:
            if integration.get("status") == "connected" and integration.get(
                "access_token"
            ):
                # Map integration types to services
                # Support both prefixed (google_drive) and non-prefixed (googledrive) keys
                service_map = {
                    # Prefixed keys (from frontend connector-dropdown)
                    "google_gmail": "google_gmail",
                    "google_drive": "google_drive",
                    "google_sheets": "google_sheets",
                    "google_docs": "google_docs",
                    "google_calendar": "google_calendar",
                    # Legacy non-prefixed keys
                    "gmail": "gmail",
                    "googledrive": "drive",
                    "googlesheets": "sheets",
                    "googledocs": "docs",
                    "googlecalendar": "calendar",
                    "drive": "drive",
                    "sheets": "sheets",
                    "docs": "docs",
                    "calendar": "calendar",
                    "google": "google",  # Generic Google OAuth
                }

                integration_type = integration.get("integration_type", "").lower()
                service = service_map.get(integration_type)

                # If no exact match, try to normalize the key
                if not service and integration_type:
                    # Handle any variation by extracting the core service name
                    if "gmail" in integration_type:
                        service = "google_gmail"
                    elif "drive" in integration_type:
                        service = "google_drive"
                    elif "sheet" in integration_type:
                        service = "google_sheets"
                    elif "doc" in integration_type:
                        service = "google_docs"
                    elif "calendar" in integration_type:
                        service = "google_calendar"
                if service:
                    token_expiry = None
                    if integration.get("token_expiry"):
                        try:
                            token_expiry = datetime.fromisoformat(
                                integration["token_expiry"].replace("Z", "+00:00")
                            )
                        except (ValueError, AttributeError):
                            pass

                    credentials[service] = UserCredentials(
                        service=service,
                        access_token=integration["access_token"],
                        refresh_token=integration.get("refresh_token"),
                        token_expiry=token_expiry,
                        scopes=integration.get("scopes", []),
                    )

        return cls(
            user_id=user_data.get("id", ""),
            workspace_id=user_data.get("current_workspace_id", ""),
            email=user_data.get("email"),
            display_name=user_data.get("full_name") or user_data.get("display_name"),
            credentials=credentials,
        )


class TokenRefresher:
    """Handles OAuth token refresh for expired tokens."""

    def __init__(self, client_id: str, client_secret: str):
        self.client_id = client_id
        self.client_secret = client_secret
        self.token_endpoint = "https://oauth2.googleapis.com/token"

    async def refresh_token(
        self, credential: UserCredentials
    ) -> Optional[UserCredentials]:
        """
        Refresh an expired OAuth token.

        Returns updated credentials or None if refresh fails.
        """
        if not credential.refresh_token:
            return None

        import aiohttp

        async with aiohttp.ClientSession() as session:
            async with session.post(
                self.token_endpoint,
                data={
                    "grant_type": "refresh_token",
                    "refresh_token": credential.refresh_token,
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                },
            ) as response:
                if response.status != 200:
                    return None

                data = await response.json()

                # Calculate new expiry (use timezone-aware datetime)
                expires_in = data.get("expires_in", 3600)
                from datetime import timedelta

                new_expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)

                return UserCredentials(
                    service=credential.service,
                    access_token=data["access_token"],
                    refresh_token=data.get("refresh_token", credential.refresh_token),
                    token_expiry=new_expiry,
                    scopes=credential.scopes,
                )
