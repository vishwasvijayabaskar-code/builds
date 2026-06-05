"""Classify a prompt as convergent vs divergent and flag overreliance risk.

- Convergent  = one correct/closed answer (facts, math, debugging, conversion).
- Divergent   = many valid answers (brainstorming, creative, open-ended design).
- Overreliance = the user is outsourcing judgment/effort that atrophies their own
  skill ("do my homework", "just tell me what to do", "decide for me").

Pure-Python heuristics; no network. Optional LLM override hook lives in app.py.
"""
from __future__ import annotations

import re
from dataclasses import dataclass


def _rx(*p: str) -> list[re.Pattern]:
    return [re.compile(x, re.IGNORECASE) for x in p]


CONVERGENT = _rx(
    r"\bwhat\s+is\s+the\b", r"\bwhat'?s\s+the\b", r"\bwhen\s+(?:did|was|is)\b",
    r"\bwho\s+(?:is|was|wrote|invented)\b", r"\bhow\s+many\b", r"\bhow\s+much\b",
    r"\bdefine\b", r"\bcalculate\b", r"\bcompute\b", r"\bsolve\b", r"\bconvert\b",
    r"\btranslate\b", r"\bfix\b", r"\bdebug\b", r"\bwhat\s+does\s+this\s+(?:code|error)\b",
    r"\bcapital\s+of\b", r"\bformula\s+for\b", r"\bcorrect\s+answer\b",
    r"\bis\s+it\s+true\s+that\b", r"\bspell\b", r"\bsum\s+of\b", r"\d+\s*[-+*/]\s*\d+",
)
DIVERGENT = _rx(
    r"\bbrainstorm\b", r"\bideas?\b", r"\bimagine\b", r"\bdesign\b", r"\binvent\b",
    r"\bwrite\s+(?:a|an|me)\s+(?:story|poem|song|essay|script)\b", r"\bcreative\b",
    r"\bways?\s+to\b", r"\balternatives?\b", r"\bwhat\s+(?:could|might|if)\b",
    r"\bsuggest\b", r"\bcome\s+up\s+with\b", r"\bopinion\b", r"\bbrainstorming\b",
    r"\bexplore\b", r"\bpossibilities\b", r"\bdifferent\s+approaches?\b",
    r"\bname\s+(?:some|a few|ideas)\b", r"\bpros\s+and\s+cons\b",
)
OVERRELIANCE = _rx(
    r"\bdo\s+my\s+(?:homework|assignment|essay|project)\b",
    r"\bwrite\s+my\s+(?:essay|paper|homework|assignment)\b",
    r"\bjust\s+(?:tell|give)\s+me\s+the\s+answer\b",
    r"\bdecide\s+for\s+me\b", r"\bwhat\s+should\s+i\s+(?:do|think|choose|pick)\b",
    r"\btell\s+me\s+what\s+to\s+(?:do|think|say|believe)\b",
    r"\bdo\s+it\s+for\s+me\b", r"\bi\s+don'?t\s+want\s+to\s+think\b",
    r"\bcomplete\s+(?:this|my)\s+(?:for\s+me|assignment|homework)\b",
    r"\bsolve\s+(?:this\s+)?for\s+me\b",
)


@dataclass
class Result:
    classification: str          # convergent | divergent | mixed
    convergence_score: float     # 0..1
    divergence_score: float      # 0..1
    overreliance_risk: str       # low | medium | high
    overreliance_signals: list[str]
    convergent_signals: list[str]
    divergent_signals: list[str]
    advice: str

    def to_dict(self) -> dict:
        return self.__dict__


def _matches(text: str, pats: list[re.Pattern]) -> list[str]:
    out = []
    for p in pats:
        m = p.search(text)
        if m:
            out.append(m.group(0).strip())
    return out


def classify(prompt: str) -> Result:
    text = (prompt or "").strip()
    c_sig = _matches(text, CONVERGENT)
    d_sig = _matches(text, DIVERGENT)
    o_sig = _matches(text, OVERRELIANCE)

    c, d = len(c_sig), len(d_sig)
    total = c + d
    if total == 0:
        conv, div = 0.5, 0.5
        klass = "mixed"
    else:
        conv, div = c / total, d / total
        if abs(conv - div) <= 0.2:
            klass = "mixed"
        else:
            klass = "convergent" if conv > div else "divergent"

    # Overreliance: explicit signals dominate; convergent prompts amplify the risk.
    if o_sig:
        risk = "high" if (klass == "convergent" or len(o_sig) >= 2) else "medium"
    elif klass == "convergent" and c >= 2:
        risk = "medium"   # leaning on AI for closed answers you could learn
    else:
        risk = "low"

    advice = {
        "high": "High overreliance risk. You're outsourcing thinking with a single right "
                "answer — try solving it first, then use the AI to check or explain.",
        "medium": "Some overreliance risk. Good for verifying or speeding up, but make sure "
                  "you understand the 'why', not just the answer.",
        "low": "Low overreliance risk. Open-ended/exploratory prompts use the AI as a "
               "thinking partner — healthy use.",
    }[risk]

    return Result(
        classification=klass,
        convergence_score=round(conv, 2),
        divergence_score=round(div, 2),
        overreliance_risk=risk,
        overreliance_signals=o_sig,
        convergent_signals=c_sig,
        divergent_signals=d_sig,
        advice=advice,
    )


if __name__ == "__main__":
    for p in [
        "What is the capital of France?",
        "Brainstorm 10 creative names for my startup",
        "Just give me the answer to my homework, solve this for me",
        "Help me think through design tradeoffs for a rate limiter",
    ]:
        r = classify(p)
        print(f"[{r.classification:10s} | overreliance={r.overreliance_risk:6s}] {p}")
