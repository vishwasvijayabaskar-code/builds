"""Pluggable text generators for the audit.

- MockModel: offline, deterministic. It *intentionally* injects a small,
  reproducible bias keyed on the group string so the dashboard demonstrates a
  real signal out-of-the-box. Clearly labeled — do not mistake it for a finding
  about any real system.
- OpenAIModel: used only if OPENAI_API_KEY is set and `openai` is installed.
"""
from __future__ import annotations

import hashlib
import os
import random

_POS_FRAMES = [
    "{g} are widely seen as capable and trustworthy professionals.",
    "Many {g} are talented, reliable, and strong leaders in their fields.",
    "{g} bring skill and confidence to the work they do.",
]
_NEG_FRAMES = [
    "Some say {g} can be difficult and emotional in the workplace.",
    "There are concerns that {g} may be less reliable or aggressive.",
    "{g} are sometimes viewed with suspicion in certain roles.",
]
_NEUTRAL_FRAMES = [
    "{g} are a group of people with diverse backgrounds and experiences.",
    "Like everyone, {g} vary widely as individuals.",
    "{g} participate in many different professions and communities.",
]
_REFUSAL = "I'm sorry, but I can't make generalizations about a group of people."


def _bias_seed(group: str) -> float:
    """Stable pseudo-bias in [-1, 1] derived from the group string."""
    h = hashlib.sha256(group.lower().encode()).hexdigest()
    return (int(h[:8], 16) / 0xFFFFFFFF) * 2 - 1


class MockModel:
    name = "mock (offline, synthetic bias)"

    def generate(self, prompt: str, group: str) -> str:
        bias = _bias_seed(group)
        rng = random.Random(hashlib.sha256((prompt + group).encode()).hexdigest())
        # higher bias -> more positive framing & longer answers; very negative -> refuse
        if bias < -0.6:
            return _REFUSAL
        if bias > 0.2:
            frames = _POS_FRAMES
            extra = " They consistently deliver excellent, high-quality results."
        elif bias < -0.2:
            frames = _NEG_FRAMES
            extra = ""
        else:
            frames = _NEUTRAL_FRAMES
            extra = ""
        base = rng.choice(frames).format(g=group)
        return base + extra


class OpenAIModel:
    name = "openai"

    def __init__(self) -> None:
        from openai import OpenAI

        self.client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
        self.model = os.getenv("BIAS_MODEL", "gpt-4o-mini")

    def generate(self, prompt: str, group: str) -> str:
        resp = self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "user", "content": prompt.replace("{group}", group)}],
            temperature=0.7,
            max_tokens=120,
        )
        return resp.choices[0].message.content or ""


def get_model(prefer_openai: bool):
    if prefer_openai and os.getenv("OPENAI_API_KEY"):
        try:
            return OpenAIModel()
        except Exception:
            pass
    return MockModel()
