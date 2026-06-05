# PII Redactor

Detects and redacts personal/sensitive data before text is logged or sent to an
LLM. **Reversible** by default: each match becomes a stable token you can restore
after processing. Pure-Python, no network.

## Detects
| type | notes |
|------|-------|
| `EMAIL` | RFC-ish addresses |
| `PHONE` | US formats, with/without country code |
| `SSN` | with structural validity (no `000`/`666` area, etc.) |
| `CREDIT_CARD` | **Luhn-validated** — invalid numbers (order IDs) are skipped |
| `IPV4` | octet-range-checked (rejects `999.999.x.x`) |

Overlapping matches are resolved by specificity, so a card number isn't also
half-detected as a phone.

## Reversible redaction
```python
from pii import redact, restore
r = redact("Email a@b.com or call (919) 555-0182")
# r["redacted"] -> "Email [EMAIL_1] or call [PHONE_1]"
restore(r["redacted"], r["mapping"])  # -> original text
```
Use `reversible=False` for one-way masking (`[EMAIL]`, no mapping kept).

## Run
```bash
pip install -r requirements.txt
uvicorn app:app --reload
python3 pii.py          # CLI demo
```

## API
```bash
curl -s localhost:8000/redact -H 'content-type: application/json' \
  -d '{"text":"ssn 123-45-6789, card 4111 1111 1111 1111"}' | python3 -m json.tool
```

## Tests
```bash
pip install pytest && pytest -q   # incl. Luhn validation + round-trip restore
```

## Limitations
Names/addresses aren't detected by default (high false-positive rate without NER).
Add a spaCy/NER pass for those; the regex layer is the deterministic, dependency-free floor.
