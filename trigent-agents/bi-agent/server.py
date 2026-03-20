"""
TrigentAI BI Agent - FastAPI Server
Serves the BI Agent as an HTTP API for multi-tenant usage.

This server:
1. Receives requests from the Next.js frontend
2. Extracts user context with OAuth tokens
3. Passes user credentials to the agent
4. Returns responses to the frontend
"""

import logging
import os
from typing import Dict, Any, Optional, List
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import the agent
from agent import BIAgent
from auth.user_context import UserContext, UserCredentials

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)
logger = logging.getLogger("bi-agent-server")

# Maximum allowed request body size (bytes)
# The Next.js route embeds truncated file content into the message (~800KB max),
# so we need a generous limit here. Pure user text is capped at 50KB on the frontend.
MAX_MESSAGE_SIZE = 2 * 1024 * 1024  # 2 MB

# Initialize FastAPI app
app = FastAPI(
    title="TrigentAI BI Agent API",
    description="Business Intelligence Agent powered by Google ADK",
    version="1.0.0",
)

# CORS middleware for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3002",
        "https://trigentai.com",
        os.getenv("FRONTEND_URL", "http://localhost:3000"),
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize the agent (singleton)
agent = BIAgent()


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

class CredentialModel(BaseModel):
    service: str
    access_token: str
    refresh_token: Optional[str] = None
    token_expiry: Optional[str] = None
    scopes: List[str] = []


class UserContextModel(BaseModel):
    user_id: str
    workspace_id: str
    email: Optional[str] = None
    display_name: Optional[str] = None
    credentials: Dict[str, CredentialModel] = {}


class QueryRequest(BaseModel):
    message: str
    user_context: Optional[UserContextModel] = None
    files: List[str] = []
    session_id: Optional[str] = None


class QueryResponse(BaseModel):
    success: bool
    text: str
    visualizations: List[Dict[str, Any]] = []
    data: Optional[Dict[str, Any]] = None
    tool_calls: List[Dict[str, Any]] = []
    session_id: str
    processing_time_ms: int


class HealthResponse(BaseModel):
    status: str
    agent: str
    version: str
    uptime_seconds: float


# Server start time for uptime calculation
server_start_time = datetime.now(timezone.utc)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def convert_user_context(model: Optional[UserContextModel]) -> Optional[UserContext]:
    """Convert Pydantic model to UserContext."""
    if not model:
        return None

    credentials = {}
    for service, cred in model.credentials.items():
        token_expiry = None
        if cred.token_expiry:
            try:
                token_expiry = datetime.fromisoformat(
                    cred.token_expiry.replace("Z", "+00:00")
                )
            except ValueError:
                pass

        credentials[service] = UserCredentials(
            service=cred.service,
            access_token=cred.access_token,
            refresh_token=cred.refresh_token,
            token_expiry=token_expiry,
            scopes=cred.scopes,
        )

    return UserContext(
        user_id=model.user_id,
        workspace_id=model.workspace_id,
        email=model.email,
        display_name=model.display_name,
        credentials=credentials,
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/", response_model=HealthResponse)
async def root():
    """Health check endpoint."""
    uptime = (datetime.now(timezone.utc) - server_start_time).total_seconds()
    return HealthResponse(
        status="healthy",
        agent="bi",
        version="1.0.0",
        uptime_seconds=uptime,
    )


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    uptime = (datetime.now(timezone.utc) - server_start_time).total_seconds()
    return HealthResponse(
        status="healthy",
        agent="bi",
        version="1.0.0",
        uptime_seconds=uptime,
    )


@app.post("/query", response_model=QueryResponse)
async def query_agent(request: QueryRequest):
    """
    Process a query with the BI Agent.

    This endpoint:
    1. Accepts the user's message
    2. Uses user-specific OAuth tokens for Google Workspace
    3. Returns the agent's response with any visualizations
    """
    start_time = datetime.now(timezone.utc)

    # Validate message size
    if len(request.message.encode("utf-8")) > MAX_MESSAGE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"Message exceeds maximum size of {MAX_MESSAGE_SIZE // 1024}KB",
        )

    # Determine session ID
    user_context = convert_user_context(request.user_context)
    session_id = request.session_id or (
        user_context.user_id if user_context else "anonymous"
    )

    logger.info(
        "query session=%s user=%s message_len=%d files=%d",
        session_id,
        user_context.user_id if user_context else "anonymous",
        len(request.message),
        len(request.files),
    )

    try:
        # Files list is for metadata/logging; content is embedded in the message text
        result = await agent.query(
            user_message=request.message,
            user_context=user_context,
            files=request.files if request.files else None,
        )

        processing_time = int(
            (datetime.now(timezone.utc) - start_time).total_seconds() * 1000
        )

        logger.info(
            "query complete session=%s processing_time_ms=%d viz_count=%d",
            session_id,
            processing_time,
            len(result.get("visualizations", [])),
        )

        return QueryResponse(
            success=True,
            text=result.get("text", ""),
            visualizations=result.get("visualizations", []),
            data=result.get("data"),
            tool_calls=result.get("tool_calls", []),
            session_id=session_id,
            processing_time_ms=processing_time,
        )

    except Exception as e:
        logger.error("query failed session=%s error=%s", session_id, e, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/clear-session/{session_key}")
async def clear_session(session_key: str):
    """Clear conversation history for a session."""
    logger.info("clear_session session=%s", session_key)
    agent.clear_session(session_key)
    return {"success": True, "message": f"Session cleared for {session_key}"}


@app.get("/services/{user_id}")
async def get_connected_services(user_id: str):
    """Get list of services a user has connected."""
    return {"user_id": user_id, "services": []}


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    host = os.getenv("HOST", "0.0.0.0")

    logger.info("Starting TrigentAI BI Agent Server on %s:%d", host, port)

    uvicorn.run(
        "server:app",
        host=host,
        port=port,
        reload=os.getenv("DEBUG", "false").lower() == "true",
    )
