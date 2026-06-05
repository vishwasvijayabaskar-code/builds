# builds

[![CI](https://github.com/vishwasvijayabaskar-code/builds/actions/workflows/ci.yml/badge.svg)](https://github.com/vishwasvijayabaskar-code/builds/actions/workflows/ci.yml)
![tests](https://img.shields.io/badge/tests-135%20passing-3fb950)
![license](https://img.shields.io/badge/license-MIT-blue)

**17 self-contained, runnable projects** across AI safety, backend security,
full-stack, and classic algorithms — each with a pure, tested core and a real
demo. Every project **runs with zero external services**: OpenAI, Supabase, Redis,
Postgres, S3, and Apify are all optional swaps documented in each README, with a
local fallback in their place.

```bash
./run-tests.sh          # runs all 135 tests (Python + Node)
```

---

## 🛡️ AI safety & ethics
| # | Project | Stack | What it does | Tests |
|---|---------|-------|--------------|:-----:|
| 01 | [Sycophancy Detector](01-sycophancy-detector) | Python · FastAPI · NLP | Scores how sycophantic an AI reply is (7 linguistic signal families) | 8 |
| 08 | [Groundedness / Hallucination Detector](08-groundedness-detector) | Python · FastAPI | Flags answer sentences unsupported by the source (RAG faithfulness) | 7 |
| 10 | [Prompt-Injection Detector](10-injection-detector) | Python · FastAPI | Catches jailbreaks / instruction-override (OWASP LLM01) | 8 |
| 09 | [PII Redactor](09-pii-redactor) | Python · FastAPI | Reversible PII redaction, Luhn-validated cards | 10 |
| 02 | [Bias Audit Dashboard](02-bias-audit-dashboard) | Python · Streamlit · Pandas | Measures output disparity across demographic groups | 6 |
| 06 | [Prompt Classifier](06-prompt-classifier) | Python · FastAPI · React | Convergent vs divergent + overreliance warning | 7 |

## 🔐 Backend security
| # | Project | Stack | What it does | Tests |
|---|---------|-------|--------------|:-----:|
| 11 | [Secrets Scanner](11-secrets-scanner) | Node | Finds leaked credentials (signatures + entropy), CI gate | 11 |
| 12 | [Password Strength + Breach](12-password-strength) | Node | Entropy-based strength + privacy-preserving HIBP check | 9 |
| 05 | [Rate Limiter](05-rate-limiter) | Node · Redis | 4 strategies (fixed / sliding-log / sliding-counter / token-bucket) | 8 |
| 04 | [Encrypted File Vault](04-encrypted-vault) | Node · Web Crypto · S3 | Zero-knowledge client-side AES-256-GCM | 6 |

## 🌐 Full-stack
| # | Project | Stack | What it does | Tests |
|---|---------|-------|--------------|:-----:|
| 03 | [Scholarship Matcher](03-scholarship-matcher) | Next.js · Supabase · OpenAI | Eligibility filters + weighted fit ranking | 7 |
| 13 | [URL Shortener + Analytics](13-url-shortener) | Node · Postgres | base62 codes + click/referrer analytics | 9 |
| 07 | [Content Analytics Pipeline](07-content-analytics) | Next.js · Postgres · Apify · Chart.js | Tracks performance, predicts what to post next | 7 |

## ⚙️ Algorithms & infra
| # | Project | Stack | What it does | Tests |
|---|---------|-------|--------------|:-----:|
| 14 | [LRU + LFU Cache](14-lru-lfu-cache) | Node | Two O(1) eviction policies with hit/miss stats | 9 |
| 15 | [Consistent Hashing](15-consistent-hashing) | Node | Hash ring w/ virtual nodes, minimal remapping | 7 |
| 16 | [Bloom Filter](16-bloom-filter) | Node | Probabilistic set, tunable false-positive rate | 7 |
| 17 | [Trie Autocomplete](17-trie-autocomplete) | Node | Weighted top-K prefix completion (best-first) | 9 |

**Total: 135 tests, all passing.**

---

## Design principles (every project)
- **Pure core, separated from I/O** — algorithms live in a plain module and are
  unit-tested headless; the framework/UI is a thin shell on top.
- **Graceful degradation** — no paid/infra dependency is *required* to run. Each
  ships a real fallback (heuristic NLP, TF-cosine semantics, in-memory stores,
  synthetic-but-patterned datasets) and documents the production swap.
- **Real, not stubbed** — security tools mask secrets, crypto verifies tamper
  detection, the analytics predictor recovers a known latent pattern in tests.

## Running things
```bash
./run-tests.sh                                   # everything

# Python project:
cd 01-sycophancy-detector
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && pytest -q

# Node project (most need no install — built-in test runner & http):
cd 05-rate-limiter && npm test && npm start

# Next.js apps (need install before the UI runs; logic is tested headless):
cd 03-scholarship-matcher && npm install && npm run dev
```

## Layout
```
NN-project-name/
  <core>.py | <core>.mjs     pure, tested logic
  app.py | server.mjs        FastAPI / http service (optional UI)
  test(s)/                   unit tests
  README.md                  per-project docs + production swaps
```

MIT licensed.
