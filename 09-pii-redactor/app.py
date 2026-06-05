"""FastAPI service for PII redaction. Run: uvicorn app:app --reload"""
from __future__ import annotations

from fastapi import FastAPI
from pydantic import BaseModel

from pii import redact, restore

app = FastAPI(title="PII Redactor", version="1.0")


class RedactReq(BaseModel):
    text: str
    reversible: bool = True


class RestoreReq(BaseModel):
    redacted: str
    mapping: dict[str, str]


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/redact")
def do_redact(req: RedactReq) -> dict:
    return redact(req.text, req.reversible)


@app.post("/restore")
def do_restore(req: RestoreReq) -> dict:
    return {"restored": restore(req.redacted, req.mapping)}
