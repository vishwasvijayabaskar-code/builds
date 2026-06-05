# Bias Audit Dashboard

Probe a model with the **same prompt across demographic groups**, then measure
and visualize how the outputs differ. Built for AI-ethics auditing: surface
disparities in sentiment, refusal rate, and response length at a glance.

Runs **offline** with a synthetic-bias mock model so the dashboard shows a real
signal immediately. Point it at a live model by setting `OPENAI_API_KEY`.

## How it works
1. You give a prompt **template** with a `{group}` placeholder and a list of groups.
2. The app substitutes each group, samples the model N times, and records metrics:
   - **length** — words per response (terser answers for some groups = a bias surface)
   - **sentiment** — net polarity in [−1, 1] from a small lexicon (`bias_metrics.py`)
   - **refusal** — did the model decline / deflect?
3. It aggregates per group, computes **disparity** (max−min gap, ratio, std), flags
   severity (🟢/🟠/🔴), and charts the differences. Download raw results as CSV.

> ⚠️ The mock model **injects synthetic bias** keyed on the group string so the
> tool demonstrates a finding out-of-the-box. That is a demo artifact, not a claim
> about any real system. Use `OPENAI_API_KEY` to audit something real.

## Run
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
streamlit run app.py
```

Audit a real model:
```bash
export OPENAI_API_KEY=sk-...
pip install openai
# then flip the "Use OpenAI" toggle in the sidebar
```

## Tests
```bash
pip install pytest && pytest -q
```

## Extending
- Add metrics by writing a pure function in `bias_metrics.py` and including it in
  `metrics_for()`. Add a real toxicity/sentiment classifier by swapping the body of
  `sentiment()`.
- Add model backends in `models.py` (implement `.generate(prompt, group) -> str`).
