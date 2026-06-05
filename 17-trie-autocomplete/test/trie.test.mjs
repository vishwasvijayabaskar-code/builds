import test from "node:test";
import assert from "node:assert/strict";
import { Trie } from "../trie.mjs";

function seeded() {
  const t = new Trie();
  // word -> weight (e.g. search frequency)
  [["apple", 50], ["app", 100], ["application", 30], ["apply", 80],
   ["apt", 10], ["banana", 60], ["band", 40], ["bandana", 5]].forEach(([w, wt]) => t.insert(w, wt));
  return t;
}

test("has reports exact membership, not prefixes", () => {
  const t = seeded();
  assert.equal(t.has("app"), true);
  assert.equal(t.has("ap"), false);   // prefix only, not an inserted word
  assert.equal(t.has("apple"), true);
});

test("withPrefix returns every word under the prefix", () => {
  const t = seeded();
  const words = t.withPrefix("app").sort();
  assert.deepEqual(words, ["app", "apple", "application", "apply"]);
});

test("withPrefix on a non-existent prefix is empty", () => {
  assert.deepEqual(seeded().withPrefix("xyz"), []);
});

test("autocomplete ranks by weight", () => {
  const t = seeded();
  const top = t.autocomplete("app", 3).map((r) => r.word);
  assert.deepEqual(top, ["app", "apply", "apple"]); // 100, 80, 50
});

test("autocomplete respects the limit", () => {
  assert.equal(seeded().autocomplete("a", 2).length, 2);
});

test("autocomplete returns exact top-K even when a heavy word is deep", () => {
  const t = new Trie();
  t.insert("a", 1);
  t.insert("abcdefg", 999);   // heavy but deep
  t.insert("ab", 5);
  const top = t.autocomplete("a", 2).map((r) => r.word);
  assert.deepEqual(top, ["abcdefg", "ab"]); // must surface the deep heavy word
});

test("inserting a word twice keeps the higher weight and unique size", () => {
  const t = new Trie();
  t.insert("hi", 5);
  t.insert("hi", 20);
  assert.equal(t.size, 1);
  assert.equal(t.autocomplete("h", 1)[0].weight, 20);
});

test("empty/whitespace inserts are ignored", () => {
  const t = new Trie();
  t.insert("");
  assert.equal(t.size, 0);
  assert.deepEqual(t.autocomplete("", 5), []);
});

test("size counts distinct words", () => {
  assert.equal(seeded().size, 8);
});
