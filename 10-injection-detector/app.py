"""FastAPI service for the prompt-injection detector. Run: uvicorn app:app --reload"""
from __future__ import annotations

from fastapi import FastAPI
from pydantic import BaseModel

from injection import detect

app = FastAPI(title="Prompt-Injection Detector", version="1.0")


class Req(BaseModel):
    text: str


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/detect")
def do_detect(req: Req) -> dict:
    return detect(req.text).to_dict()
