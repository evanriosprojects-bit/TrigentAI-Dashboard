"""
TrigentAI AI Agent - FastAPI Server
Serves the AI Agent as an HTTP API on Cloud Run.

Mirrors the BI Agent server.py architecture:
1. Receives requests from the Next.js frontend
2. Routes to appropriate agent mode (workflow / social)
3. Returns responses with images and metadata
"""

import logging
import os
from typing import Dict, Any, Optional, List
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import the agent
from agent import AIAgent

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)
logger = logging.getLogger("ai-agent-server")

# Initialize FastAPI app
app = FastAPI(
    title="TrigentAI AI Agent API",
    description="Creative AI Agent powered by Gemini 2.5 Flash & Imagen 3",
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
agent = AIAgent()


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=50000)
    session_id: Optional[str] = "default"
    mode: Optional[str] = "workflow"  # "workflow" or "social"


class ChatResponse(BaseModel):
    response: str
    metadata: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


class ImageRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=5000)
    count: Optional[int] = 3
    aspect_ratio: Optional[str] = "1:1"


class ImageResponse(BaseModel):
    images: Optional[List[Dict[str, Any]]] = []
    description: Optional[str] = None
    count: Optional[int] = 0
    metadata: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
async def health_check():
    """Health check for Cloud Run."""
    return {
        "status": "healthy",
        "agent": "TrigentAI AI Agent",
        "version": "1.0.0",
        "text_model": agent.text_model,
        "image_model": agent.image_model,
        "tools": list(agent.tools.keys()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "agent": "TrigentAI AI Agent",
        "description": "Creative AI Agent with Workflow Automation and Social Media Content Generation",
        "endpoints": {
            "/health": "Health check",
            "/chat": "POST - Chat with the agent",
            "/generate-images": "POST - Generate social media images",
        },
    }


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Handle a chat message."""
    logger.info(
        f"POST /chat | session={request.session_id} | mode={request.mode} | "
        f"msg_len={len(request.message)}"
    )

    try:
        result = await agent.chat(
            message=request.message,
            session_id=request.session_id or "default",
            mode=request.mode or "workflow",
        )

        if "error" in result:
            raise HTTPException(status_code=500, detail=result["error"])

        return ChatResponse(
            response=result.get("response", "No response generated."),
            metadata=result.get("metadata"),
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Chat error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/generate-images", response_model=ImageResponse)
async def generate_images(request: ImageRequest):
    """Generate social media images with AI."""
    logger.info(
        f"POST /generate-images | prompt_len={len(request.prompt)} | "
        f"count={request.count} | ratio={request.aspect_ratio}"
    )

    try:
        result = await agent.generate_images(
            prompt=request.prompt,
            count=request.count or 3,
            aspect_ratio=request.aspect_ratio or "1:1",
        )

        if "error" in result and not result.get("images"):
            raise HTTPException(status_code=500, detail=result["error"])

        return ImageResponse(
            images=result.get("images", []),
            description=result.get("description"),
            count=result.get("count", 0),
            metadata=result.get("metadata"),
            error=result.get("error"),
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Image generation error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


# ---------------------------------------------------------------------------
# Startup
# ---------------------------------------------------------------------------

@app.on_event("startup")
async def startup():
    logger.info("🚀 TrigentAI AI Agent server starting...")
    logger.info(f"   Text model: {agent.text_model}")
    logger.info(f"   Image model: {agent.image_model}")
    logger.info(f"   Tools: {list(agent.tools.keys())}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8080"))
    uvicorn.run(app, host="0.0.0.0", port=port)
