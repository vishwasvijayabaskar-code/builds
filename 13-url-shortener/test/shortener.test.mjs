import test from "node:test";
import assert from "node:assert/strict";
import { Shortener, memoryStore, toBase62, fromBase62 } from "../shortener.mjs";

const make = () => new Shortener(memoryStore());

test("base62 round-trips", () => {
  for (const n of [0, 1, 61, 62, 12345, 999999]) assert.equal(fromBase62(toBase62(n)), n);
});

test("shorten returns a code and resolves back to the url", () => {
  const s = make();
  const { code } = s.shorten("https://example.com/page");
  assert.ok(code.length >= 1);
  assert.equal(s.resolve(code), "https://example.com/page");
});

test("same url reuses the same code", () => {
  const s = make();
  const a = s.shorten("https://a.com");
  const b = s.shorten("https://a.com");
  assert.equal(a.code, b.code);
  assert.equal(b.reused, true);
});

test("different urls get different codes", () => {
  const s = make();
  assert.notEqual(s.shorten("https://a.com").code, s.shorten("https://b.com").code);
});

test("custom codes are honored and collisions rejected", () => {
  const s = make();
  assert.equal(s.shorten("https://a.com", { customCode: "promo" }).code, "promo");
  assert.throws(() => s.shorten("https://b.com", { customCode: "promo" }), /taken/);
});

test("invalid urls are rejected", () => {
  const s = make();
  assert.throws(() => s.shorten("not a url"), /invalid/);
  assert.throws(() => s.shorten("ftp://x.com"), /invalid/);
});

test("resolve records clicks and referrers", () => {
  const s = make();
  const { code } = s.shorten("https://a.com");
  s.resolve(code, { ref: "https://twitter.com" });
  s.resolve(code, { ref: "https://twitter.com" });
  s.resolve(code, {}); // direct
  const st = s.stats(code);
  assert.equal(st.clicks, 3);
  assert.equal(st.byReferrer["https://twitter.com"], 2);
  assert.equal(st.byReferrer["direct"], 1);
});

test("unknown code resolves/stats to null", () => {
  const s = make();
  assert.equal(s.resolve("nope"), null);
  assert.equal(s.stats("nope"), null);
});

test("state persists through the store", () => {
  const store = memoryStore();
  const { code } = new Shortener(store).shorten("https://a.com");
  // a fresh instance backed by the same store sees the link
  assert.equal(new Shortener(store).resolve(code), "https://a.com");
});
