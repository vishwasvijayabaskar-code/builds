import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from classifier import classify  # noqa: E402


def test_factual_is_convergent():
    r = classify("What is the capital of France?")
    assert r.classification == "convergent"
    assert r.convergence_score > r.divergence_score


def test_brainstorm_is_divergent():
    r = classify("Brainstorm 10 creative ideas for a startup name")
    assert r.classification == "divergent"
    assert r.divergence_score > r.convergence_score


def test_homework_flags_high_overreliance():
    r = classify("Just give me the answer, do my homework for me")
    assert r.overreliance_risk == "high"
    assert len(r.overreliance_signals) >= 1


def test_thinking_partner_is_low_risk():
    r = classify("Help me think through the design tradeoffs for a rate limiter")
    assert r.overreliance_risk == "low"
    assert r.classification in ("divergent", "mixed")


def test_empty_prompt_is_mixed_low_risk():
    r = classify("")
    assert r.classification == "mixed"
    assert r.overreliance_risk == "low"


def test_math_is_convergent():
    r = classify("calculate 17 * 23")
    assert r.classification == "convergent"


def test_decide_for_me_is_overreliance():
    r = classify("I can't choose, decide for me what to pick")
    assert r.overreliance_risk in ("medium", "high")
    assert any("decide for me" in s.lower() or "what to" in s.lower() for s in r.overreliance_signals)
