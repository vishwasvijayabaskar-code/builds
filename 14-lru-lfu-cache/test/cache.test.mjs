import test from "node:test";
import assert from "node:assert/strict";
import { LRUCache, LFUCache } from "../cache.mjs";

// ---------------- LRU ----------------
test("LRU evicts least recently used", () => {
  const c = new LRUCache(2);
  c.put("a", 1); c.put("b", 2);
  assert.equal(c.get("a"), 1);   // 'a' now most-recent
  c.put("c", 3);                  // evicts 'b' (least recent)
  assert.equal(c.has("b"), false);
  assert.equal(c.get("a"), 1);
  assert.equal(c.get("c"), 3);
});

test("LRU updates value and recency on put", () => {
  const c = new LRUCache(2);
  c.put("a", 1); c.put("b", 2);
  c.put("a", 10);                 // refresh 'a'
  c.put("c", 3);                  // evicts 'b'
  assert.equal(c.get("a"), 10);
  assert.equal(c.has("b"), false);
});

test("LRU capacity 0 is a no-op", () => {
  const c = new LRUCache(0);
  c.put("a", 1);
  assert.equal(c.size, 0);
  assert.equal(c.get("a"), undefined);
});

test("LRU tracks hit/miss stats", () => {
  const c = new LRUCache(2);
  c.put("a", 1);
  c.get("a"); c.get("x");
  const s = c.stats();
  assert.equal(s.hits, 1);
  assert.equal(s.misses, 1);
  assert.equal(s.hitRate, 0.5);
});

// ---------------- LFU ----------------
test("LFU evicts least frequently used", () => {
  const c = new LFUCache(2);
  c.put("a", 1); c.put("b", 2);
  c.get("a"); c.get("a");         // a freq=3, b freq=1
  c.put("c", 3);                  // evicts 'b' (lowest freq)
  assert.equal(c.has("b"), false);
  assert.equal(c.get("a"), 1);
  assert.equal(c.get("c"), 3);
});

test("LFU breaks frequency ties by LRU", () => {
  const c = new LFUCache(2);
  c.put("a", 1); c.put("b", 2);   // both freq 1
  c.put("c", 3);                  // tie at freq 1 -> evict oldest 'a'
  assert.equal(c.has("a"), false);
  assert.equal(c.has("b"), true);
});

test("LFU put on existing key bumps frequency", () => {
  const c = new LFUCache(2);
  c.put("a", 1); c.put("b", 2);
  c.put("a", 11);                 // a freq=2
  c.put("c", 3);                  // evict 'b' (freq 1)
  assert.equal(c.get("a"), 11);
  assert.equal(c.has("b"), false);
});

test("LFU delete removes key and frees space", () => {
  const c = new LFUCache(2);
  c.put("a", 1); c.put("b", 2);
  assert.equal(c.delete("a"), true);
  c.put("c", 3);                  // fits without eviction
  assert.equal(c.has("b"), true);
  assert.equal(c.has("c"), true);
});

test("both caches respect capacity invariant under churn", () => {
  for (const C of [LRUCache, LFUCache]) {
    const c = new C(3);
    for (let i = 0; i < 100; i++) { c.put("k" + (i % 10), i); c.get("k" + (i % 5)); }
    assert.ok(c.size <= 3);
  }
});
