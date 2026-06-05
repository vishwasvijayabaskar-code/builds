// Demo server (Node built-in http, zero deps). Pick a strategy via env STRATEGY.
// Run:   node server.mjs
// Test:  for i in $(seq 1 12); do curl -s -o /dev/null -w "%{http_code} " localhost:5000/api; done

import { createServer } from "node:http";
import { makeStore } from "./store.mjs";
import { STRATEGIES } from "./limiters.mjs";
import { rateLimit, defaultKey } from "./middleware.mjs";

const PORT = process.env.PORT || 5000;
const name = process.env.STRATEGY || "sliding-counter";
const { store, kind } = await makeStore();

const config = {
  "fixed-window": { limit: 10, windowMs: 10_000 },
  "sliding-log": { limit: 10, windowMs: 10_000 },
  "sliding-counter": { limit: 10, windowMs: 10_000 },
  "token-bucket": { capacity: 10, refillPerSec: 1 },
}[name];

const Limiter = STRATEGIES[name];
if (!Limiter) { console.error("Unknown STRATEGY:", name, "->", Object.keys(STRATEGIES).join(", ")); process.exit(1); }
const limiter = new Limiter(store, config);
const limit = rateLimit(limiter, { keyFn: defaultKey });

console.log(`Rate limiter: ${name} ${JSON.stringify(config)} · store=${kind}`);

createServer((req, res) => {
  if (req.url === "/health") { res.end("ok"); return; }
  limit(req, res, () => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ ok: true, strategy: name, at: Date.now() }));
  });
}).listen(PORT, () => console.log(`Demo API on http://localhost:${PORT}/api  (STRATEGY=${name})`));
