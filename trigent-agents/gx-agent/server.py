"""
TrigentAI GX Agent - FastAPI Server
Serves the Growth Experience Agent as an HTTP API on Cloud Run.
"""

import logging
import os
from typing import Dict, Any, Optional
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv()

from agent import GXAgent

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)
logger = logging.getLogger("gx-agent-server")

app = FastAPI(
    title="TrigentAI GX Agent API",
    description="Growth Experience Agent powered by Gemini 2.5 Flash",
    version="1.0.0",
)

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

agent = GXAgent()


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=50000)
    session_id: Optional[str] = "default"
    mode: Optional[str] = "research"  # "research" | "strategy" | "acquisition"


class ChatResponse(BaseModel):
    response: str
    metadata: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "agent": "TrigentAI GX Agent",
        "version": "1.0.0",
        "model": agent.text_model,
        "tools": list(agent.tools.keys()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
async def root():
    return {
        "agent": "TrigentAI GX Agent",
        "description": "Growth Experience Agent — market research, growth strategy, customer acquisition",
        "endpoints": {
            "/health": "Health check",
            "/chat": "POST - Chat with the GX Agent",
        },
    }


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    logger.info(
        f"POST /chat | session={request.session_id} | mode={request.mode} | "
        f"msg_len={len(request.message)}"
    )

    try:
        result = await agent.chat(
            message=request.message,
            session_id=request.session_id or "default",
            mode=request.mode or "research",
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


@app.on_event("startup")
async def startup():
    logger.info("🚀 TrigentAI GX Agent server starting...")
    logger.info(f"   Model: {agent.text_model}")
    logger.info(f"   Tools: {list(agent.tools.keys())}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8080"))
    uvicorn.run(app, host="0.0.0.0", port=port)
