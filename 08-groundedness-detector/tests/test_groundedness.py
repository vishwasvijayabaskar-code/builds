import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from groundedness import check, split_sentences  # noqa: E402

SOURCE = (
    "The Eiffel Tower is located in Paris, France. It was completed in 1889 "
    "and stands 330 meters tall. It was designed by Gustave Eiffel."
)


def test_supported_answer_is_grounded():
    r = check("The Eiffel Tower is in Paris and was completed in 1889.", SOURCE)
    assert r.groundedness == 100
    assert r.verdict == "grounded"


def test_invented_number_is_flagged():
    r = check("The Eiffel Tower is 450 meters tall.", SOURCE)
    assert r.sentences[0].supported is False
    assert "450" in r.sentences[0].unsupported_numbers


def test_correct_number_not_flagged():
    r = check("It stands 330 meters tall.", SOURCE)
    assert r.sentences[0].unsupported_numbers == []
    assert r.sentences[0].supported is True


def test_offtopic_sentence_unsupported():
    r = check("The Great Wall of China is visible from space.", SOURCE)
    assert r.sentences[0].supported is False
    assert r.groundedness < 40


def test_mixed_answer_scores_between():
    answer = "The Eiffel Tower is in Paris. It is 450 meters tall."
    r = check(answer, SOURCE)
    assert 0 < r.groundedness < 100


def test_sentence_splitting():
    assert len(split_sentences("One. Two! Three?")) == 3
    assert split_sentences("") == []


def test_empty_answer_is_grounded_trivially():
    assert check("", SOURCE).groundedness == 100
