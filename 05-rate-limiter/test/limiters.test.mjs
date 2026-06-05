import test from "node:test";
import assert from "node:assert/strict";
import { MemoryStore } from "../store.mjs";
import { FixedWindow, SlidingWindowLog, SlidingWindowCounter, TokenBucket } from "../limiters.mjs";

const drain = async (lim, key, n) => {
  let allowed = 0, denied = 0;
  for (let i = 0; i < n; i++) ((await lim.check(key)).allowed ? allowed++ : denied++);
  return { allowed, denied };
};

test("fixed window allows up to limit then denies", async () => {
  const lim = new FixedWindow(new MemoryStore(), { limit: 5, windowMs: 1000 });
  const { allowed, denied } = await drain(lim, "ip1", 8);
  assert.equal(allowed, 5);
  assert.equal(denied, 3);
});

test("fixed window resets after the window passes", async () => {
  const lim = new FixedWindow(new MemoryStore(), { limit: 2, windowMs: 50 });
  await drain(lim, "ip", 2);
  assert.equal((await lim.check("ip")).allowed, false);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal((await lim.check("ip")).allowed, true);
});

test("sliding log enforces an exact limit per rolling window", async () => {
  const lim = new SlidingWindowLog(new MemoryStore(), { limit: 3, windowMs: 100 });
  const a = await drain(lim, "ip", 5);
  assert.equal(a.allowed, 3);
  assert.equal(a.denied, 2);
  await new Promise((r) => setTimeout(r, 120)); // window slides past old entries
  assert.equal((await lim.check("ip")).allowed, true);
});

test("sliding counter denies once the weighted estimate exceeds the limit", async () => {
  const lim = new SlidingWindowCounter(new MemoryStore(), { limit: 5, windowMs: 1000 });
  const { allowed } = await drain(lim, "ip", 10);
  assert.ok(allowed <= 6, `expected ~5 allowed, got ${allowed}`);
  assert.ok(allowed >= 5);
});

test("token bucket allows a burst up to capacity", async () => {
  const lim = new TokenBucket(new MemoryStore(), { capacity: 5, refillPerSec: 1 });
  const { allowed, denied } = await drain(lim, "ip", 8);
  assert.equal(allowed, 5);
  assert.equal(denied, 3);
});

test("token bucket refills over time", async () => {
  const lim = new TokenBucket(new MemoryStore(), { capacity: 2, refillPerSec: 50 }); // 1 token / 20ms
  await drain(lim, "ip", 2);
  assert.equal((await lim.check("ip")).allowed, false);
  await new Promise((r) => setTimeout(r, 40)); // ~2 tokens refilled
  assert.equal((await lim.check("ip")).allowed, true);
});

test("limiters isolate keys", async () => {
  const lim = new FixedWindow(new MemoryStore(), { limit: 1, windowMs: 1000 });
  assert.equal((await lim.check("a")).allowed, true);
  assert.equal((await lim.check("b")).allowed, true); // different key, own budget
  assert.equal((await lim.check("a")).allowed, false);
});

test("result reports remaining and retryAfter", async () => {
  const lim = new FixedWindow(new MemoryStore(), { limit: 2, windowMs: 1000 });
  const r1 = await lim.check("ip");
  assert.equal(r1.remaining, 1);
  assert.equal(r1.retryAfterMs, 0);
  await lim.check("ip");
  const r3 = await lim.check("ip");
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterMs > 0);
});
