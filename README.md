# builds/ — 7 projects, ranked by impact

Built highest → lowest impact. Each folder is a self-contained, runnable MVP.
Every project degrades gracefully: no external service (OpenAI, Redis, Postgres,
S3, Supabase) is *required* to run — each ships a local fallback. Plug real
services in via env vars when you want production behavior.

| # | Project | Folder | Stack | Runs without keys? |
|---|---------|--------|-------|--------------------|
| 1 | AI Sycophancy Detector | [`01-sycophancy-detector`](01-sycophancy-detector) | Python · FastAPI · NLP | ✅ heuristic core |
| 2 | Bias Audit Dashboard | [`02-bias-audit-dashboard`](02-bias-audit-dashboard) | Python · Streamlit · Pandas | ✅ mock model |
| 3 | Scholarship Matching Engine | [`03-scholarship-matcher`](03-scholarship-matcher) | Next.js · Supabase · OpenAI | ✅ local dataset + keyword fit |
| 4 | Encrypted File Vault | [`04-encrypted-vault`](04-encrypted-vault) | Node · Web Crypto API · S3 | ✅ disk store |
| 5 | Rate Limiter | [`05-rate-limiter`](05-rate-limiter) | Node.js · Redis | ✅ in-memory store |
| 6 | Prompt Classifier | [`06-prompt-classifier`](06-prompt-classifier) | Python · FastAPI · React | ✅ heuristic core |
| 7 | Content Analytics Pipeline | [`07-content-analytics`](07-content-analytics) | Next.js · Postgres · Apify · Chart.js | ✅ JSON store + mock ingest |

## Why this order
1. **Sycophancy Detector** — flagship AI-ethics piece, novel, instantly demoable.
2. **Bias Audit Dashboard** — high-signal ethics work, fast visual payoff.
3. **Scholarship Matcher** — direct personal utility (you apply to these).
4. **Encrypted Vault** — real security credibility (zero-knowledge crypto).
5. **Rate Limiter** — backend fundamentals, classic interview topic.
6. **Prompt Classifier** — shares the AI-ethics theme with #1.
7. **Content Analytics** — most infra-heavy / least self-contained.

## Quick start per project
See each folder's `README.md`. Python projects: `python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt`. Node projects: `npm install`.
