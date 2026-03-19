"""
TrigentAI BI Agent - FastAPI Server
Serves the BI Agent as an HTTP API for multi-tenant usage.

This server:
1. Receives requests from the Next.js frontend
2. Extracts user context with OAuth tokens
3. Passes user credentials to the agent
4. Returns responses to the frontend
"""

import os
import asyncio
from typing import Dict, Any, Optional, List
from datetime import datetime

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import the agent
from agent import BIAgent
from auth.user_context import UserContext, UserCredentials

# Initialize FastAPI app
app = FastAPI(
    title="TrigentAI BI Agent API",
    description="Business Intelligence Agent powered by Google ADK",
    version="1.0.0"
)

# CORS middleware for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3002",
        "https://trigentai.com",
        os.getenv("FRONTEND_URL", "http://localhost:3000")
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize the agent (singleton)
agent = BIAgent()


# Request/Response models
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
server_start_time = datetime.utcnow()


def convert_user_context(model: Optional[UserContextModel]) -> Optional[UserContext]:
    """Convert Pydantic model to UserContext."""
    if not model:
        return None
    
    credentials = {}
    for service, cred in model.credentials.items():
        token_expiry = None
        if cred.token_expiry:
            try:
                token_expiry = datetime.fromisoformat(cred.token_expiry.replace("Z", "+00:00"))
            except ValueError:
                pass
        
        credentials[service] = UserCredentials(
            service=cred.service,
            access_token=cred.access_token,
            refresh_token=cred.refresh_token,
            token_expiry=token_expiry,
            scopes=cred.scopes
        )
    
    return UserContext(
        user_id=model.user_id,
        workspace_id=model.workspace_id,
        email=model.email,
        display_name=model.display_name,
        credentials=credentials
    )


@app.get("/", response_model=HealthResponse)
async def root():
    """Health check endpoint."""
    uptime = (datetime.utcnow() - server_start_time).total_seconds()
    return HealthResponse(
        status="healthy",
        agent="bi",
        version="1.0.0",
        uptime_seconds=uptime
    )


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    uptime = (datetime.utcnow() - server_start_time).total_seconds()
    return HealthResponse(
        status="healthy",
        agent="bi",
        version="1.0.0",
        uptime_seconds=uptime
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
    start_time = datetime.utcnow()
    
    try:
        # Convert user context
        user_context = convert_user_context(request.user_context)
        
        # Generate session ID if not provided
        session_id = request.session_id or (user_context.user_id if user_context else "anonymous")
        
        # Process the query
        result = await agent.query(
            user_message=request.message,
            user_context=user_context,
            files=request.files if request.files else None
        )
        
        # Calculate processing time
        processing_time = int((datetime.utcnow() - start_time).total_seconds() * 1000)
        
        return QueryResponse(
            success=True,
            text=result.get("text", ""),
            visualizations=result.get("visualizations", []),
            data=result.get("data"),
            tool_calls=result.get("tool_calls", []),
            session_id=session_id,
            processing_time_ms=processing_time
        )
        
    except Exception as e:
        print(f"Error processing query: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/clear-session/{user_id}")
async def clear_session(user_id: str):
    """Clear conversation history for a user."""
    agent.clear_user_session(user_id)
    return {"success": True, "message": f"Session cleared for user {user_id}"}


@app.get("/services/{user_id}")
async def get_connected_services(user_id: str):
    """Get list of services a user has connected."""
    # This would typically query Supabase, but for now return empty
    return {"user_id": user_id, "services": []}


# For Vertex AI Agent Engine deployment
class VertexAIHandler:
    """Handler for Vertex AI Agent Engine deployment."""
    
    def __init__(self, agent: BIAgent):
        self.agent = agent
    
    async def handle_request(self, request: Dict[str, Any]) -> Dict[str, Any]:
        """Handle a request from Vertex AI Agent Engine."""
        message = request.get("message", "")
        user_context_data = request.get("user_context")
        files = request.get("files", [])
        
        # Convert user context
        user_context = None
        if user_context_data:
            user_context = UserContext.from_dict(user_context_data)
        
        # Process query
        result = await self.agent.query(
            user_message=message,
            user_context=user_context,
            files=files
        )
        
        return result


# Create Vertex AI handler
vertex_handler = VertexAIHandler(agent)


if __name__ == "__main__":
    import uvicorn
    
    port = int(os.getenv("PORT", "8000"))
    host = os.getenv("HOST", "0.0.0.0")
    
    print(f"🚀 Starting TrigentAI BI Agent Server on {host}:{port}")
    
    uvicorn.run(
        "server:app",
        host=host,
        port=port,
        reload=os.getenv("DEBUG", "false").lower() == "true"
    )
