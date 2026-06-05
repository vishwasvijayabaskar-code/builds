"""PII detection & redaction.

Detects and redacts personal/sensitive data before text is logged or sent to an
LLM. Credit cards are validated with the Luhn checksum to cut false positives.
Redaction is **reversible**: each match becomes a stable token ([EMAIL_1], ...)
plus a mapping you can use to restore the original after processing.

Pure-Python, no network.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

# Order matters: more specific patterns first so they win the span.
_PATTERNS: list[tuple[str, re.Pattern]] = [
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
    ("SSN", re.compile(r"\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b")),
    ("CREDIT_CARD", re.compile(r"\b(?:\d[ -]?){13,19}\b")),
    ("PHONE", re.compile(r"(?<!\d)(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}(?!\d)")),
    ("IPV4", re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b")),
]


def _luhn_ok(number: str) -> bool:
    digits = [int(c) for c in re.sub(r"\D", "", number)]
    if not 13 <= len(digits) <= 19:
        return False
    checksum, parity = 0, len(digits) % 2
    for i, d in enumerate(digits):
        if i % 2 == parity:
            d *= 2
            if d > 9:
                d -= 9
        checksum += d
    return checksum % 10 == 0


@dataclass
class Finding:
    type: str
    value: str
    start: int
    end: int
    token: str


def detect(text: str) -> list[Finding]:
    text = text or ""
    findings: list[Finding] = []
    taken: list[tuple[int, int]] = []  # claimed spans, to avoid overlaps

    def overlaps(s: int, e: int) -> bool:
        return any(s < te and e > ts for ts, te in taken)

    counters: dict[str, int] = {}
    for kind, pat in _PATTERNS:
        for m in pat.finditer(text):
            s, e = m.start(), m.end()
            val = m.group(0)
            if overlaps(s, e):
                continue
            if kind == "CREDIT_CARD" and not _luhn_ok(val):
                continue  # not a valid card number -> skip (probably an ID/order #)
            counters[kind] = counters.get(kind, 0) + 1
            token = f"[{kind}_{counters[kind]}]"
            findings.append(Finding(kind, val, s, e, token))
            taken.append((s, e))

    findings.sort(key=lambda f: f.start)
    return findings


def redact(text: str, reversible: bool = True) -> dict:
    """Return redacted text + findings (+ restore mapping if reversible)."""
    findings = detect(text)
    out = text or ""
    mapping: dict[str, str] = {}
    # replace right-to-left so earlier spans keep their indices
    for f in sorted(findings, key=lambda f: f.start, reverse=True):
        replacement = f.token if reversible else f"[{f.type}]"
        out = out[: f.start] + replacement + out[f.end :]
        mapping[f.token] = f.value
    return {
        "redacted": out,
        "found": [{"type": f.type, "value": f.value, "token": f.token, "start": f.start, "end": f.end} for f in findings],
        "mapping": mapping if reversible else {},
    }


def restore(redacted: str, mapping: dict[str, str]) -> str:
    out = redacted
    for token, value in mapping.items():
        out = out.replace(token, value)
    return out


if __name__ == "__main__":
    sample = (
        "Email john.doe@example.com or call (919) 555-0182. "
        "SSN 123-45-6789, card 4111 1111 1111 1111, server at 10.0.0.42. "
        "Order #4111111 is not a card."
    )
    r = redact(sample)
    print("REDACTED:", r["redacted"])
    print("FOUND   :", [(f["type"], f["value"]) for f in r["found"]])
    print("RESTORED:", restore(r["redacted"], r["mapping"]) == sample)
