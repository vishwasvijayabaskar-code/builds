import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pii import detect, redact, restore, _luhn_ok  # noqa: E402


def types(text):
    return {f.type for f in detect(text)}


def test_email_detected():
    assert "EMAIL" in types("reach me at jane@example.com")


def test_phone_detected():
    assert "PHONE" in types("call (919) 555-0182 today")


def test_ssn_detected():
    assert "SSN" in types("ssn 123-45-6789 on file")


def test_valid_credit_card_detected():
    assert "CREDIT_CARD" in types("card 4111 1111 1111 1111")


def test_luhn_rejects_invalid_card():
    assert _luhn_ok("4111111111111111") is True
    assert _luhn_ok("1234567890123456") is False
    # an invalid number should NOT be redacted as a card
    assert "CREDIT_CARD" not in types("order number 1234 5678 9012 3456")


def test_ipv4_detected():
    assert "IPV4" in types("server at 10.0.0.42")
    assert "IPV4" not in types("version 999.999.1.1 is fake")


def test_reversible_round_trip():
    text = "Email a@b.com or call (919) 555-0182, ssn 123-45-6789."
    r = redact(text, reversible=True)
    assert "a@b.com" not in r["redacted"]
    assert "[EMAIL_1]" in r["redacted"]
    assert restore(r["redacted"], r["mapping"]) == text


def test_irreversible_redaction_has_no_mapping():
    r = redact("Email a@b.com", reversible=False)
    assert r["mapping"] == {}
    assert "[EMAIL]" in r["redacted"]


def test_multiple_same_type_get_unique_tokens():
    r = redact("a@b.com and c@d.com")
    tokens = {f["token"] for f in r["found"]}
    assert tokens == {"[EMAIL_1]", "[EMAIL_2]"}


def test_clean_text_unchanged():
    r = redact("nothing sensitive here")
    assert r["redacted"] == "nothing sensitive here"
    assert r["found"] == []
