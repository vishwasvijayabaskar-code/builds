# URL Shortener + Analytics

Short links with **base62** codes and per-link **click analytics** (count +
referrer breakdown). Pure, testable core over a pluggable store. Zero dependencies;
JSON-file persistence by default, Postgres-swap documented.

## Core (`shortener.mjs`)
- **base62** encoding of an incrementing sequence → compact codes (`1`, `2`, …,
  `a`, …, `Zz`). Reversible (`toBase62`/`fromBase62`).
- **Idempotent**: shortening the same URL twice reuses the code. Custom vanity
  codes supported (`{ customCode: "promo" }`) with collision rejection.
- **Validation**: only `http`/`https` URLs accepted.
- **Analytics**: every resolve records a click with timestamp + referrer; `stats()`
  returns total clicks and a by-referrer breakdown.

## Run the server
```bash
npm start                       # http://localhost:6060
curl -s localhost:6060/api/shorten -H 'content-type: application/json' \
  -d '{"url":"https://anthropic.com"}'
# -> { code: "1", short: "http://localhost:6060/1" }
curl -si localhost:6060/1 | grep -i location      # 302 redirect (records a click)
curl -s  localhost:6060/api/stats/1               # { clicks, byReferrer, ... }
```

## Tests
```bash
npm test     # base62, reuse, custom codes, validation, click/referrer tracking, persistence
```

## Postgres swap
Implement the `{ load(), save(state) }` store against a table:
```sql
CREATE TABLE links (
  code text PRIMARY KEY, url text NOT NULL, created timestamptz DEFAULT now(),
  clicks int DEFAULT 0
);
CREATE TABLE clicks (
  id bigserial PRIMARY KEY, code text REFERENCES links(code),
  ts timestamptz DEFAULT now(), referrer text, user_agent text
);
```
For high write volume, increment `clicks` with `UPDATE ... SET clicks = clicks + 1`
and append to `clicks` asynchronously.

## Files
- `shortener.mjs` — base62 + Shortener core + in-memory store
- `server.mjs` — built-in-http demo with file persistence
- `test/shortener.test.mjs` — unit tests
