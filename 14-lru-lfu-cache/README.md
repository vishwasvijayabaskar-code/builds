# LRU + LFU Cache

Two eviction policies, both **O(1)** for every operation, with hit/miss stats.
Zero dependencies. The classic "implement an LRU cache" interview question — plus
its trickier LFU sibling.

## LRU (least recently used)
Backed by a JS `Map` (insertion-ordered). On `get`, the key is deleted and
reinserted to become the newest; eviction always removes the oldest key. O(1).

## LFU (least frequently used)
Evicts the key with the **lowest access count**, breaking ties by LRU. O(1) via:
- `values` / `freqs` maps (key → value, key → frequency)
- `buckets`: frequency → insertion-ordered `Set` of keys at that frequency
- a `minFreq` pointer so eviction is O(1)

## Use
```js
import { LRUCache, LFUCache } from "./cache.mjs";

const c = new LRUCache(2);
c.put("a", 1); c.put("b", 2);
c.get("a");          // 'a' is now most-recent
c.put("c", 3);       // evicts 'b'
c.stats();           // { hits, misses, hitRate, size }
```

## Tests
```bash
npm test   # eviction order, tie-breaking, capacity invariants, stats
```

## Complexity
| op | LRU | LFU |
|----|-----|-----|
| get / put / has / delete | O(1) | O(1) |
| space | O(capacity) | O(capacity) |
