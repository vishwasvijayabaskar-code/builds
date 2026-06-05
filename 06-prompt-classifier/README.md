# Prompt Classifier

Classifies a prompt as **convergent** (one correct/closed answer) vs **divergent**
(open-ended, many valid answers), and warns about **overreliance** — outsourcing
thinking you should be doing yourself.

Python/FastAPI backend + a React frontend (loaded via CDN, no build step).
Heuristic core runs offline.

## What it detects (`classifier.py`)
- **Convergent signals:** "what is the…", "how many", "define", "calculate",
  "solve", "fix/debug", arithmetic, "capital of".
- **Divergent signals:** "brainstorm", "ideas", "imagine", "design", "write a
  story/poem", "ways to", "alternatives", "pros and cons".
- **Overreliance signals:** "do my homework", "write my essay", "just give me the
  answer", "decide for me", "what should I do", "do it for me".

Risk logic: explicit overreliance signals → **high** (esp. on convergent prompts);
leaning on AI for closed answers you could learn → **medium**; open-ended
"thinking partner" prompts → **low**. Each result includes tailored advice.

## Run
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload          # http://127.0.0.1:8000
```

CLI smoke test (no deps):
```bash
python3 classifier.py
```

## API
```bash
curl -s localhost:8000/classify -H 'content-type: application/json' \
  -d '{"prompt":"do my homework for me"}' | python3 -m json.tool
```

## Tests
```bash
pip install pytest && pytest -q
```

## Extend
Add patterns to `CONVERGENT`, `DIVERGENT`, or `OVERRELIANCE` in `classifier.py`.
For deeper classification, call an LLM inside `app.py`'s `/classify` and blend
with the heuristic (same pattern as project 01).
