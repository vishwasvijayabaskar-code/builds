# Content Analytics Pipeline

Track social-content performance and **predict what to post next**. Next.js
dashboard (Chart.js via CDN) over a pure analytics core. Runs offline on a seeded
JSON dataset; Postgres and Apify are optional production swaps.

## What it does
1. **Ingest** posts (mock generator offline, or real Apify when `APIFY_TOKEN` +
   `APIFY_DATASET_ID` are set) → `lib/ingest.js`.
2. **Analyze** engagement = (likes+comments+shares)/reach, grouped by type, topic,
   platform, day-of-week, and time window — all **recency-weighted** (recent posts
   count more, 30-day half-life) → `lib/analytics.js`.
3. **Predict** the best next post (type × topic × time × platform) by ranking the
   recency-weighted history, with an expected-engagement estimate, a confidence
   level from sample size, and a plain-English rationale.

The seed data has a latent pattern baked in (video > carousel > image > text;
tutorial/meme strongest; evenings best) and the predictor **recovers it** — see
the tests.

## Run
```bash
npm install
npm run seed         # writes data/posts.json (80 patterned posts)
npm run dev          # http://localhost:3000
```
Click **Ingest new posts** to append fresh (mock) data and watch the charts +
recommendation update.

## Test the analytics (no install needed)
```bash
npm run seed && npm test
```

## Production swaps
- **Postgres:** reimplement `readPosts()`/`addPosts()` in `lib/store.js` against a
  `posts` table (schema in the file's header comment).
- **Apify:** set `APIFY_TOKEN` + `APIFY_DATASET_ID`; `lib/ingest.js` maps the run
  output into the post schema automatically.
- **Chart.js:** loaded from CDN in `app/layout.js`; swap for `npm i chart.js` +
  `react-chartjs-2` if you prefer bundling.

## Files
- `lib/analytics.js` — engagement, grouping, predictor (pure)
- `lib/ingest.js` — mock + Apify ingestion
- `lib/store.js` — JSON store (Postgres-swap documented)
- `scripts/seed.mjs` — patterned synthetic history
- `app/` — Next.js dashboard + API routes (`/api/analytics`, `/api/predict`, `/api/ingest`)
- `test/analytics.test.mjs` — unit tests incl. pattern recovery
