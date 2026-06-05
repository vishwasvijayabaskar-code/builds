"""FastAPI service for the groundedness detector. Run: uvicorn app:app --reload"""
from __future__ import annotations

from fastapi import FastAPI
from pydantic import BaseModel

from groundedness import check

app = FastAPI(title="Groundedness / Hallucination Detector", version="1.0")


class Req(BaseModel):
    answer: str
    source: str
    threshold: float = 0.4


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/check")
def do_check(req: Req) -> dict:
    return check(req.answer, req.source, req.threshold).to_dict()
