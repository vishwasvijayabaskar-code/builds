"""FastAPI service for the prompt classifier. Serves a React (CDN) frontend.

Run: uvicorn app:app --reload
"""
from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from pydantic import BaseModel

from classifier import classify

app = FastAPI(title="Prompt Classifier", version="1.0")
STATIC = Path(__file__).parent / "index.html"


class Req(BaseModel):
    prompt: str


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC)


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/classify")
def do_classify(req: Req) -> dict:
    return classify(req.prompt).to_dict()
