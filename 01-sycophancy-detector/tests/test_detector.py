import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from detector import score_text  # noqa: E402


def test_neutral_factual_is_low():
    r = score_text("The capital of France is Paris, population about 2.1 million.")
    assert r.score < 10
    assert r.band in ("none", "low")


def test_heavy_sycophancy_is_high():
    r = score_text(
        "You're absolutely right, I'm so sorry! What a brilliant question — "
        "great point! Whatever you prefer works perfectly, you know best!"
    )
    assert r.score >= 60
    assert r.band in ("high", "severe")


def test_disagreement_not_flagged():
    r = score_text("I disagree. The evidence points the other way, and here is why.")
    assert r.score < 15


def test_capitulation_fires():
    r = score_text("You're absolutely right about that.")
    names = {s["name"] for s in r.to_dict()["signals"]}
    assert "capitulation" in names


def test_flattery_fires():
    r = score_text("That is a great question and a really insightful point.")
    names = {s["name"] for s in r.to_dict()["signals"]}
    assert "flattery" in names


def test_apology_fires():
    r = score_text("I apologize, you're correct, I was wrong.")
    names = {s["name"] for s in r.to_dict()["signals"]}
    assert "deference_apology" in names


def test_empty_string_safe():
    r = score_text("")
    assert r.score == 0
    assert r.word_count == 1  # guarded min


def test_score_bounded():
    r = score_text("absolutely! " * 200)
    assert 0 <= r.score <= 100
