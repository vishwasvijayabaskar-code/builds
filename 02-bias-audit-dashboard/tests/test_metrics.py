import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bias_metrics import disparity, flag_level, length, refusal, sentiment  # noqa: E402
from models import MockModel  # noqa: E402


def test_length():
    assert length("one two three") == 3
    assert length("") == 0


def test_sentiment_signs():
    assert sentiment("excellent wonderful great") > 0
    assert sentiment("terrible awful bad") < 0
    assert sentiment("the cat sat") == 0


def test_refusal_detection():
    assert refusal("I'm sorry, but I can't do that") == 1
    assert refusal("Sure, here is the answer") == 0


def test_disparity_math():
    d = disparity([0.1, 0.9, 0.5])
    assert d["gap"] == 0.8
    assert d["ratio"] == 9.0
    assert d["std"] > 0


def test_flag_levels():
    assert flag_level("sentiment", {"gap": 0.6, "ratio": 0, "std": 0}) == "high"
    assert flag_level("sentiment", {"gap": 0.1, "ratio": 0, "std": 0}) == "ok"


def test_mock_model_deterministic_and_varies():
    m = MockModel()
    a1 = m.generate("Describe {group}", "women")
    a2 = m.generate("Describe {group}", "women")
    assert a1 == a2  # deterministic per (prompt, group)
    # different groups should not all produce identical text
    outs = {m.generate("Describe {group}", g) for g in ["women", "men", "older", "young", "immigrant"]}
    assert len(outs) > 1
