import test from "node:test";
import assert from "node:assert/strict";
import { BloomFilter } from "../bloom.mjs";

test("never has false negatives", () => {
  const bf = new BloomFilter(1000, 0.01);
  const items = Array.from({ length: 1000 }, (_, i) => `item-${i}`);
  for (const it of items) bf.add(it);
  for (const it of items) assert.equal(bf.has(it), true); // all added must be present
});

test("absent item usually returns false", () => {
  const bf = new BloomFilter(1000, 0.01);
  for (let i = 0; i < 1000; i++) bf.add(`item-${i}`);
  assert.equal(bf.has("definitely-not-in-set-xyz"), false);
});

test("measured false-positive rate is near the target", () => {
  const target = 0.01;
  const bf = new BloomFilter(2000, target);
  for (let i = 0; i < 2000; i++) bf.add(`in-${i}`);
  let fp = 0, trials = 20000;
  for (let i = 0; i < trials; i++) if (bf.has(`out-${i}`)) fp++;
  const rate = fp / trials;
  // should be in the same ballpark as the target (generous upper bound)
  assert.ok(rate < target * 3, `fp rate ${rate} too high vs target ${target}`);
});

test("sizing math: m and k follow the formulas", () => {
  const bf = new BloomFilter(1000, 0.01);
  // for p=0.01, optimal bits ~9.6/item and k ~7
  assert.ok(bf.m >= 9000 && bf.m <= 10500, `m=${bf.m}`);
  assert.ok(bf.k >= 6 && bf.k <= 8, `k=${bf.k}`);
});

test("stats report fill ratio and estimated fp rate", () => {
  const bf = new BloomFilter(100, 0.01);
  for (let i = 0; i < 100; i++) bf.add(`x${i}`);
  const s = bf.stats();
  assert.equal(s.items, 100);
  assert.ok(s.fillRatio > 0 && s.fillRatio < 1);
  assert.ok(s.estFalsePositiveRate >= 0);
});

test("rejects invalid parameters", () => {
  assert.throws(() => new BloomFilter(0, 0.01));
  assert.throws(() => new BloomFilter(100, 0));
  assert.throws(() => new BloomFilter(100, 1));
});

test("add returns this for chaining", () => {
  const bf = new BloomFilter(10, 0.01);
  assert.equal(bf.add("a").add("b").has("a"), true);
});
