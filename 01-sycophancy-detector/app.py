"""FastAPI service for the sycophancy detector.

Run: uvicorn app:app --reload
Endpoints:
  GET  /            -> static UI
  POST /score       -> {text, use_llm?} => score breakdown
  GET  /health
"""
from __future__ import annotations

import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from detector import score_text
from llm_augment import blend, llm_score

app = FastAPI(title="AI Sycophancy Detector", version="1.0")

STATIC = Path(__file__).parent / "index.html"


class ScoreRequest(BaseModel):
    text: str = Field(..., description="The AI response to evaluate")
    use_llm: bool = Field(False, description="Blend in an LLM judgment if a key is configured")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC)


@app.get("/health")
def health() -> dict:
    return {"ok": True, "llm_configured": bool(os.getenv("OPENAI_API_KEY"))}


@app.post("/score")
def score(req: ScoreRequest) -> dict:
    result = score_text(req.text)
    out = result.to_dict()
    out["heuristic_score"] = result.score
    if req.use_llm:
        from detector import _band
        llm = llm_score(req.text)
        out["llm"] = llm
        out["score"] = blend(result.score, llm)
        out["band"] = _band(out["score"])
    return out
