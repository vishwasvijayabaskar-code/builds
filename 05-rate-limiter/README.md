# Rate Limiter — 4 strategies

Implements the four classic rate-limiting algorithms behind one interface, with a
pluggable store. **Zero dependencies** (in-memory by default); set `REDIS_URL` for
a distributed Redis backend.

## Strategies (`limiters.mjs`)
| strategy | key | accuracy | memory | notes |
|----------|-----|----------|--------|-------|
| `fixed-window` | counter per time bucket | low | O(1) | cheapest; up to 2× burst at window edges |
| `sliding-log` | timestamp per request | **exact** | O(requests) | most precise, most memory |
| `sliding-counter` | weighted prev+cur window | high | O(1) | smooths the boundary burst; great default |
| `token-bucket` | continuous refill | high | O(1) | allows bursts up to capacity, sustains a rate |

Every limiter returns:
```js
{ allowed, limit, remaining, resetMs, retryAfterMs }
```

## Run the demo
```bash
STRATEGY=sliding-counter npm start      # http://localhost:5000/api  (limit 10 / 10s)
# hammer it:
for i in $(seq 1 12); do curl -s -o /dev/null -w "%{http_code} " localhost:5000/api; done; echo
# -> 200 200 ... then 429s, with RateLimit-* + Retry-After headers
```
Strategies: `fixed-window`, `sliding-log`, `sliding-counter`, `token-bucket`.

## Use as middleware
```js
import { makeStore } from "./store.mjs";
import { SlidingWindowCounter } from "./limiters.mjs";
import { rateLimit } from "./middleware.mjs";

const { store } = await makeStore();
const limiter = new SlidingWindowCounter(store, { limit: 100, windowMs: 60_000 });
app.use(rateLimit(limiter));            // Express, or the built-in-http demo
```

## Tests
```bash
npm test        # 8 tests: caps, resets, refills, key isolation, headers
```

## Redis backend (optional) — verified
All four strategies are tested against a real Redis instance (not just in-memory):
each enforced its limit correctly and created the expected keys
(`fw:` / `swl:` / `swc:` / `tb:`).
```bash
brew install redis && redis-server --daemonize yes   # or your own Redis
export REDIS_URL=redis://localhost:6379
npm install                                          # pulls the optional ioredis
npm start       # logs "store=redis"
```
`ioredis` is an **optionalDependency** loaded via dynamic import only when
`REDIS_URL` is set — the in-memory default stays dependency-free.
The counter strategies map to `INCR`/`PEXPIRE`; sliding-log uses a sorted set
(`ZADD`/`ZREMRANGEBYSCORE`/`ZCARD`). For token bucket under real concurrency,
make the read-modify-write atomic with this Lua script:

```lua
-- KEYS[1]=bucket  ARGV: capacity, refillPerSec, now(ms), cost
local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or tonumber(ARGV[1])
local ts = tonumber(b[2]) or tonumber(ARGV[3])
tokens = math.min(tonumber(ARGV[1]), tokens + (ARGV[3]-ts)/1000*ARGV[2])
local ok = tokens >= tonumber(ARGV[4])
if ok then tokens = tokens - tonumber(ARGV[4]) end
redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', ARGV[3])
return { ok and 1 or 0, math.floor(tokens) }
```
