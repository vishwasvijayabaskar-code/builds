// O(1) LRU and LFU caches with hit/miss stats.
//
// LRU: evicts the least-recently-USED key. Backed by a JS Map, which preserves
// insertion order — on access we delete+reinsert to move a key to the "newest"
// end, and evict from the oldest end. All ops O(1).
//
// LFU: evicts the least-FREQUENTLY-used key, breaking ties by LRU. Classic O(1)
// design: per-frequency buckets of keys (each an insertion-ordered Set) plus a
// running minFreq pointer.

export class LRUCache {
  constructor(capacity) {
    if (capacity < 0) throw new Error("capacity must be >= 0");
    this.capacity = capacity;
    this.map = new Map();
    this.hits = 0;
    this.misses = 0;
  }
  get(key) {
    if (!this.map.has(key)) { this.misses++; return undefined; }
    this.hits++;
    const val = this.map.get(key);
    this.map.delete(key);   // move to newest position
    this.map.set(key, val);
    return val;
  }
  has(key) { return this.map.has(key); }
  put(key, value) {
    if (this.capacity === 0) return;
    if (this.map.has(key)) this.map.delete(key);
    else if (this.map.size >= this.capacity) {
      this.map.delete(this.map.keys().next().value); // evict oldest
    }
    this.map.set(key, value);
  }
  delete(key) { return this.map.delete(key); }
  get size() { return this.map.size; }
  keys() { return [...this.map.keys()]; } // oldest -> newest
  stats() {
    const total = this.hits + this.misses;
    return { hits: this.hits, misses: this.misses, hitRate: total ? this.hits / total : 0, size: this.size };
  }
}

export class LFUCache {
  constructor(capacity) {
    if (capacity < 0) throw new Error("capacity must be >= 0");
    this.capacity = capacity;
    this.values = new Map();      // key -> value
    this.freqs = new Map();       // key -> freq
    this.buckets = new Map();     // freq -> Set(keys) in LRU order (oldest first)
    this.minFreq = 0;
    this.hits = 0;
    this.misses = 0;
  }
  #bump(key) {
    const f = this.freqs.get(key);
    const bucket = this.buckets.get(f);
    bucket.delete(key);
    if (bucket.size === 0) {
      this.buckets.delete(f);
      if (this.minFreq === f) this.minFreq = f + 1;
    }
    const nf = f + 1;
    this.freqs.set(key, nf);
    if (!this.buckets.has(nf)) this.buckets.set(nf, new Set());
    this.buckets.get(nf).add(key);
  }
  get(key) {
    if (!this.values.has(key)) { this.misses++; return undefined; }
    this.hits++;
    this.#bump(key);
    return this.values.get(key);
  }
  has(key) { return this.values.has(key); }
  put(key, value) {
    if (this.capacity === 0) return;
    if (this.values.has(key)) {
      this.values.set(key, value);
      this.#bump(key);
      return;
    }
    if (this.values.size >= this.capacity) {
      // evict least frequent, oldest within that frequency (first in the Set)
      const bucket = this.buckets.get(this.minFreq);
      const evict = bucket.values().next().value;
      bucket.delete(evict);
      if (bucket.size === 0) this.buckets.delete(this.minFreq);
      this.values.delete(evict);
      this.freqs.delete(evict);
    }
    this.values.set(key, value);
    this.freqs.set(key, 1);
    if (!this.buckets.has(1)) this.buckets.set(1, new Set());
    this.buckets.get(1).add(key);
    this.minFreq = 1;
  }
  delete(key) {
    if (!this.values.has(key)) return false;
    const f = this.freqs.get(key);
    this.buckets.get(f).delete(key);
    if (this.buckets.get(f).size === 0) this.buckets.delete(f);
    this.values.delete(key);
    this.freqs.delete(key);
    return true;
  }
  get size() { return this.values.size; }
  stats() {
    const total = this.hits + this.misses;
    return { hits: this.hits, misses: this.misses, hitRate: total ? this.hits / total : 0, size: this.size };
  }
}
