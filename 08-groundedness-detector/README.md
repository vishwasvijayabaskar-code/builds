# Groundedness / Hallucination Detector

Flags sentences in an AI answer that are **not supported by the source** it was
supposed to be based on — the core faithfulness check behind RAG and hallucination
guards. Pure-Python, runs offline.

## How it works (`groundedness.py`)
For each sentence of the answer:
1. **Content-token overlap** vs the source (stopword-filtered). Low coverage →
   the claim isn't backed by the source.
2. **Numeric check** — any number/percentage/date asserted in the answer that does
   **not** appear in the source is flagged. Invented stats are a classic
   hallucination tell, and this catches them even when the wording overlaps.

Output: an overall **groundedness 0–100** (% of supported sentences) with a
verdict band (grounded / mostly grounded / weak / ungrounded) and a per-sentence
breakdown with the reason each was kept or flagged.

## Run
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload
```
CLI demo: `python3 groundedness.py`

## API
```bash
curl -s localhost:8000/check -H 'content-type: application/json' -d '{
  "answer":"The Eiffel Tower is in Paris. It is 450 meters tall.",
  "source":"The Eiffel Tower is in Paris, France. It stands 330 meters tall."
}' | python3 -m json.tool
```

## Tests
```bash
pip install pytest && pytest -q
```

## Extending
The token-overlap + numeric heuristic is the always-on floor. For entailment-level
accuracy ("source implies claim"), add an NLI/LLM pass in `app.py` and blend it
with the per-sentence `support_score`.
