# Scholarship Matching Engine

Match a student profile to scholarships by **fit**. Next.js app with a pure,
testable matching core. Runs on a bundled dataset of 10 realistic scholarships
with keyword/semantic fit — **no Supabase or OpenAI required**. Plug them in for
persistence and embedding-based semantics.

## Matching logic (`lib/match.js`)
1. **Hard eligibility filters** — GPA minimum, grade level, citizenship, gender,
   ethnicity, state, first-gen, financial need. Any failure → `eligible:false`
   with the blocking reasons listed.
2. **Soft fit score (0–100)** for eligible awards, a weighted blend of:
   - `field` (0.5) — overlap of the student's interests with the award's fields/tags
   - `semantic` (0.4) — TF-cosine similarity of essay/activities vs award description
     (or OpenAI embeddings when `OPENAI_API_KEY` is set, via `lib/semantic.js`)
   - `gpaHeadroom` (0.1) — reward clearing the GPA bar comfortably
3. **Ranking** — eligible first (descending score), then ineligible (capped ≤15,
   shown with what's blocking them so the student knows why).

## Run the app
```bash
npm install
npm run dev          # http://localhost:3000
```
The form is pre-filled with a sample profile (sophomore, NC, CS/bio/ML research).

## Run the matcher tests (no install needed beyond Node)
```bash
npm test             # node --test against lib/match.js
```

## Wire real services (optional)
- **OpenAI embeddings** for better semantics:
  ```bash
  export OPENAI_API_KEY=sk-...
  npm install openai
  ```
  The API route auto-detects the key and uses embeddings; otherwise TF cosine.
- **Supabase** for storing profiles / a live scholarship table: add
  `@supabase/supabase-js`, set `SUPABASE_URL` + `SUPABASE_ANON_KEY`, and replace
  the `scholarships.json` import in `app/api/match/route.js` with a Supabase query.

## Files
- `lib/match.js` — eligibility + scoring + ranking (pure)
- `lib/semantic.js` — TF cosine fallback + optional OpenAI embeddings
- `lib/scholarships.json` — dataset
- `app/api/match/route.js` — POST profile → ranked results
- `app/page.js` — profile form + results UI
- `test/match.test.mjs` — unit tests
