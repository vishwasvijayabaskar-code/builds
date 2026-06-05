# Consistent Hashing

Maps keys to nodes so that adding/removing a node remaps only **~1/N of keys**
instead of nearly all of them (the failure mode of `hash(key) % N`). The backbone
of distributed caches (Memcached, Redis Cluster), sharded databases, and CDNs.

## How it works (`ring.mjs`)
- Each physical node is placed at `replicas` positions ("virtual nodes") around a
  2³² ring via a 32-bit **FNV-1a** hash. Virtual nodes smooth out the distribution.
- A key hashes onto the ring; its owner is the **first virtual node clockwise**
  (binary search over the sorted ring).
- `getNodes(key, N)` walks clockwise to return N distinct physical nodes for
  replication.

## Why it matters (proven in tests)
| operation | plain `% N` | consistent hashing |
|-----------|-------------|--------------------|
| add a node (3→4) | ~75% of keys move | **<40%** (≈1/4) |
| remove a node | rehashes everything | only that node's keys move |

## Use
```js
import { HashRing } from "./ring.mjs";
const ring = new HashRing({ replicas: 200 });
["cache-a", "cache-b", "cache-c"].forEach((n) => ring.addNode(n));
ring.getNode("user:42");          // -> "cache-b"
ring.getNodes("user:42", 3);      // -> 3 distinct nodes for replication
ring.distribution(keys);          // -> balance check
```

## Tests
```bash
npm test   # stability, minimal remapping, balanced distribution, replication
```
