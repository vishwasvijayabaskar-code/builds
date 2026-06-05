# Bloom Filter

A space-efficient probabilistic set. `has()` can return a **false positive** but
**never a false negative** — if it says "no", the item is definitely absent. Used
to skip expensive lookups (databases, caches, "have I seen this URL?") with a tiny
memory footprint. Zero dependencies.

## Sizing (derived, not guessed)
From the expected item count `n` and target false-positive rate `p`:
```
m = ceil(-n·ln(p) / (ln2)²)     // optimal bit count
k = round((m/n)·ln2)            // optimal number of hash functions
```
e.g. `n=1000, p=0.01` → ~9,586 bits (~1.2 KB) and 7 hashes. `k` hashes come from
**double hashing** (`h1 + i·h2`) so only two base hashes are computed.

## Use
```js
import { BloomFilter } from "./bloom.mjs";
const bf = new BloomFilter(10000, 0.001);   // 10k items, 0.1% FP target
bf.add("https://example.com");
bf.has("https://example.com");  // true  (probably present)
bf.has("https://other.com");    // false (definitely absent)
bf.stats();                     // { bits, hashes, items, bytes, fillRatio, estFalsePositiveRate }
```

## Tests
```bash
npm test   # no false negatives, measured FP ≈ target, sizing formulas, param validation
```

## Guarantees
- **No false negatives** — every added item always reports present.
- **Tunable false positives** — measured rate tracks the target (verified over 20k trials).
- Can't delete items (use a counting Bloom filter for that) and can't enumerate members.
