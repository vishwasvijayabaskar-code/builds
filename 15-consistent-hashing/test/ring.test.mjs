import test from "node:test";
import assert from "node:assert/strict";
import { HashRing, fnv1a } from "../ring.mjs";

const sampleKeys = Array.from({ length: 10000 }, (_, i) => `key-${i}`);

test("fnv1a is deterministic and 32-bit", () => {
  assert.equal(fnv1a("hello"), fnv1a("hello"));
  assert.ok(fnv1a("hello") >= 0 && fnv1a("hello") <= 0xffffffff);
});

test("empty ring returns null", () => {
  assert.equal(new HashRing().getNode("x"), null);
});

test("mapping is stable for the same key", () => {
  const r = new HashRing();
  ["a", "b", "c"].forEach((n) => r.addNode(n));
  const first = r.getNode("user-42");
  for (let i = 0; i < 5; i++) assert.equal(r.getNode("user-42"), first);
});

test("adding a node remaps only a small fraction of keys (~1/N)", () => {
  const r = new HashRing({ replicas: 200 });
  ["a", "b", "c"].forEach((n) => r.addNode(n));
  const before = sampleKeys.map((k) => r.getNode(k));
  r.addNode("d");                       // 3 -> 4 nodes
  const after = sampleKeys.map((k) => r.getNode(k));
  const moved = before.filter((n, i) => n !== after[i]).length / sampleKeys.length;
  // ideal ~1/4 = 0.25; with vnodes it stays well under 0.4 (vs ~0.75 for modulo)
  assert.ok(moved < 0.4, `too many keys moved: ${(moved * 100).toFixed(1)}%`);
  assert.ok(moved > 0.1, `suspiciously few moved: ${(moved * 100).toFixed(1)}%`);
});

test("removing a node only redistributes that node's keys", () => {
  const r = new HashRing({ replicas: 200 });
  ["a", "b", "c", "d"].forEach((n) => r.addNode(n));
  const before = sampleKeys.map((k) => r.getNode(k));
  r.removeNode("d");
  const after = sampleKeys.map((k) => r.getNode(k));
  const moved = before.filter((n, i) => n !== after[i]);
  // every moved key previously belonged to 'd'
  assert.ok(moved.every((n) => n === "d"));
});

test("virtual nodes keep distribution roughly balanced", () => {
  const r = new HashRing({ replicas: 300 });
  ["a", "b", "c", "d"].forEach((n) => r.addNode(n));
  const dist = r.distribution(sampleKeys);
  const ideal = sampleKeys.length / 4;
  for (const n of ["a", "b", "c", "d"]) {
    assert.ok(Math.abs(dist[n] - ideal) / ideal < 0.25, `${n} skew: ${dist[n]}`);
  }
});

test("getNodes returns N distinct physical nodes for replication", () => {
  const r = new HashRing();
  ["a", "b", "c", "d"].forEach((n) => r.addNode(n));
  const replicas = r.getNodes("some-key", 3);
  assert.equal(replicas.length, 3);
  assert.equal(new Set(replicas).size, 3);
});
