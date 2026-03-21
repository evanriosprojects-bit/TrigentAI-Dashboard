"""
TrigentAI Competitive Intelligence Agent - FastAPI Server
Serves the Competitive Agent as an HTTP API on Cloud Run.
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

from agent import CompetitiveAgent

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)
logger = logging.getLogger("competitive-agent-server")

app = FastAPI(
    title="TrigentAI Competitive Intelligence Agent API",
    description="Competitive analysis powered by Gemini 2.5 Flash + Google Places API",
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

agent = CompetitiveAgent()


class AnalyzeRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=50000)
    session_id: Optional[str] = "default"
    scope: Optional[str] = "local"  # "local" | "regional" | "national" | "global"
    company: Optional[str] = None
    location: Optional[str] = None
    industry: Optional[str] = None


class AnalyzeResponse(BaseModel):
    response: str
    metadata: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "agent": "TrigentAI Competitive Intelligence Agent",
        "version": "1.0.0",
        "model": agent.text_model,
        "tools": list(agent.tools.keys()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
async def root():
    return {
        "agent": "TrigentAI Competitive Intelligence Agent",
        "description": "Maps your competitive landscape across local, regional, national, and global markets",
        "endpoints": {
            "/health": "Health check",
            "/analyze": "POST - Run competitive analysis",
            "/chat": "POST - Follow-up chat on existing analysis",
        },
    }


@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze(request: AnalyzeRequest):
    logger.info(
        f"POST /analyze | session={request.session_id} | scope={request.scope} | "
        f"company={request.company} | location={request.location}"
    )

    try:
        result = await agent.analyze(
            message=request.message,
            session_id=request.session_id or "default",
            scope=request.scope or "local",
            company=request.company,
            location=request.location,
            industry=request.industry,
        )

        if "error" in result:
            raise HTTPException(status_code=500, detail=result["error"])

        return AnalyzeResponse(
            response=result.get("response", "No analysis generated."),
            metadata=result.get("metadata"),
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Analysis error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/chat", response_model=AnalyzeResponse)
async def chat(request: AnalyzeRequest):
    """Follow-up chat on an existing analysis session."""
    logger.info(
        f"POST /chat | session={request.session_id} | scope={request.scope} | "
        f"msg_len={len(request.message)}"
    )

    try:
        result = await agent.chat(
            message=request.message,
            session_id=request.session_id or "default",
            scope=request.scope or "local",
        )

        if "error" in result:
            raise HTTPException(status_code=500, detail=result["error"])

        return AnalyzeResponse(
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
    logger.info("🚀 TrigentAI Competitive Intelligence Agent starting...")
    logger.info(f"   Model: {agent.text_model}")
    logger.info(f"   Tools: {list(agent.tools.keys())}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8080"))
    uvicorn.run(app, host="0.0.0.0", port=port)
