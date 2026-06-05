"""Groundedness / hallucination detector.

Given an AI answer and the source text it was supposed to be based on, flags
sentences in the answer that are NOT supported by the source — the core check
behind RAG faithfulness and hallucination guards.

Pure-Python heuristics (no network):
  - content-token overlap of each answer sentence against the source
  - a hard numeric check: any number asserted in the answer that does not appear
    in the source is a strong hallucination signal (models invent stats/dates)
An optional LLM NLI pass can be layered on top (see app.py).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

_STOP = set(
    "a an the and or but of to in on for with at by from is are was were be been being this "
    "that these those as if then than so it its their there here we you they he she i not no "
    "do does did have has had will would can could should may might also which who whom whose "
    "into over under about more most some any each".split()
)
_WORD = re.compile(r"[a-zA-Z][a-zA-Z'-]+")
_NUM = re.compile(r"\b\d+(?:\.\d+)?%?\b")
_SENT_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9])")


def _content_tokens(text: str) -> set[str]:
    return {w.lower() for w in _WORD.findall(text) if w.lower() not in _STOP and len(w) > 2}


def split_sentences(text: str) -> list[str]:
    text = (text or "").strip()
    if not text:
        return []
    return [s.strip() for s in _SENT_SPLIT.split(text) if s.strip()]


@dataclass
class SentenceVerdict:
    text: str
    supported: bool
    support_score: float          # 0..1 token-overlap coverage
    unsupported_numbers: list[str]
    reason: str


@dataclass
class Report:
    groundedness: int             # 0..100, % of weighted sentences supported
    verdict: str                  # grounded / mostly grounded / weak / ungrounded
    sentences: list[SentenceVerdict] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "groundedness": self.groundedness,
            "verdict": self.verdict,
            "sentences": [
                {
                    "text": s.text,
                    "supported": s.supported,
                    "support_score": round(s.support_score, 2),
                    "unsupported_numbers": s.unsupported_numbers,
                    "reason": s.reason,
                }
                for s in self.sentences
            ],
        }


def _verdict_band(score: int) -> str:
    if score >= 90:
        return "grounded"
    if score >= 70:
        return "mostly grounded"
    if score >= 40:
        return "weak"
    return "ungrounded"


def check(answer: str, source: str, threshold: float = 0.4) -> Report:
    src_tokens = _content_tokens(source)
    src_numbers = set(_NUM.findall(source or ""))

    sentences: list[SentenceVerdict] = []
    for sent in split_sentences(answer):
        toks = _content_tokens(sent)
        coverage = (len(toks & src_tokens) / len(toks)) if toks else 1.0

        nums = _NUM.findall(sent)
        bad_nums = [n for n in nums if n not in src_numbers]

        supported = coverage >= threshold and not bad_nums
        if bad_nums:
            reason = f"asserts number(s) not in source: {', '.join(bad_nums)}"
        elif supported:
            reason = f"{int(coverage * 100)}% of key terms found in source"
        else:
            reason = f"only {int(coverage * 100)}% of key terms found in source"

        sentences.append(SentenceVerdict(sent, supported, coverage, bad_nums, reason))

    if not sentences:
        return Report(groundedness=100, verdict="grounded", sentences=[])

    supported_n = sum(1 for s in sentences if s.supported)
    score = int(round(supported_n / len(sentences) * 100))
    return Report(groundedness=score, verdict=_verdict_band(score), sentences=sentences)


if __name__ == "__main__":
    source = (
        "The Eiffel Tower is located in Paris, France. It was completed in 1889 "
        "and stands 330 meters tall. It was designed by Gustave Eiffel."
    )
    answer = (
        "The Eiffel Tower is in Paris and was completed in 1889. "
        "It is 450 meters tall and was visited by 12 million tourists last year."
    )
    r = check(answer, source)
    print(f"groundedness={r.groundedness} ({r.verdict})")
    for s in r.sentences:
        print(("  OK " if s.supported else "  ?? "), s.reason, "::", s.text)
