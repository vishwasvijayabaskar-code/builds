// Consistent hash ring with virtual nodes. Maps keys to nodes such that adding
// or removing a node remaps only ~1/N of keys (vs ~all of them with plain modulo).
// Used by distributed caches, sharded databases, and load balancers.
//
// Zero dependencies: a 32-bit FNV-1a hash places virtual nodes on a 2^32 ring,
// kept in a sorted array; a key is owned by the first virtual node clockwise.

const FNV_OFFSET = 2166136261;
const FNV_PRIME = 16777619;

// MurmurHash3 32-bit finalizer — strong avalanche so near-identical inputs
// (a#0, a#1, …) land far apart on the ring, keeping the distribution balanced.
function fmix32(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function fnv1a(str) {
  let h = FNV_OFFSET;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, FNV_PRIME);
  }
  return fmix32(h >>> 0); // unsigned 32-bit, well-mixed
}

export class HashRing {
  constructor({ replicas = 100 } = {}) {
    this.replicas = replicas;      // virtual nodes per physical node (smooths distribution)
    this.ring = [];                // sorted [{ hash, node }]
    this.nodes = new Set();
  }

  #vnodeHash(node, i) { return fnv1a(`${node}#${i}`); }

  addNode(node) {
    if (this.nodes.has(node)) return;
    this.nodes.add(node);
    for (let i = 0; i < this.replicas; i++) {
      this.ring.push({ hash: this.#vnodeHash(node, i), node });
    }
    this.ring.sort((a, b) => a.hash - b.hash);
  }

  removeNode(node) {
    if (!this.nodes.has(node)) return;
    this.nodes.delete(node);
    this.ring = this.ring.filter((e) => e.node !== node);
  }

  // First virtual node clockwise from the key's hash (binary search).
  getNode(key) {
    if (this.ring.length === 0) return null;
    const h = fnv1a(String(key));
    let lo = 0, hi = this.ring.length - 1;
    if (h > this.ring[hi].hash) return this.ring[0].node; // wrap around
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.ring[mid].hash < h) lo = mid + 1;
      else hi = mid;
    }
    return this.ring[lo].node;
  }

  // N distinct physical nodes clockwise — for replication.
  getNodes(key, count = 1) {
    if (this.ring.length === 0) return [];
    const h = fnv1a(String(key));
    let idx = this.#firstIndexAtOrAfter(h);
    const out = [];
    const seen = new Set();
    for (let scanned = 0; scanned < this.ring.length && out.length < count; scanned++) {
      const node = this.ring[(idx + scanned) % this.ring.length].node;
      if (!seen.has(node)) { seen.add(node); out.push(node); }
    }
    return out;
  }

  #firstIndexAtOrAfter(h) {
    let lo = 0, hi = this.ring.length - 1;
    if (h > this.ring[hi].hash) return 0;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.ring[mid].hash < h) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  // Key distribution across nodes for a sample — useful to verify balance.
  distribution(sampleKeys) {
    const counts = {};
    for (const n of this.nodes) counts[n] = 0;
    for (const k of sampleKeys) counts[this.getNode(k)]++;
    return counts;
  }
}
