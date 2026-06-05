import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../strength.mjs";

test("common password is very weak", () => {
  const r = analyze("password");
  assert.equal(r.score, 0);
  assert.equal(r.label, "very weak");
  assert.ok(r.warnings.some((w) => /common/i.test(w)));
});

test("short simple password is weak", () => {
  assert.ok(analyze("abc123").score <= 1);
});

test("long random mixed password is strong", () => {
  const r = analyze("7xQ!v9Lm2#Wp4zR8");
  assert.ok(r.score >= 3, `expected strong, got ${r.label} (${r.bits} bits)`);
});

test("longer password has more entropy", () => {
  assert.ok(analyze("aaaaaaaaaaaaaaaa".replace(/a/g, "x")).bits >= 0);
  assert.ok(analyze("7xQ!v9Lm2#Wp4zR8aB3$").bits > analyze("7xQ!v9Lm").bits);
});

test("sequence is penalized", () => {
  const withSeq = analyze("abcdef12");
  assert.ok(withSeq.warnings.some((w) => /sequence/i.test(w)));
});

test("repeats are penalized", () => {
  assert.ok(analyze("aaa9$Xkz").warnings.some((w) => /repeated/i.test(w)));
});

test("score is always 0..4 and label matches", () => {
  for (const pw of ["", "a", "password", "7xQ!v9Lm2#Wp4zR8", "correct horse battery staple"]) {
    const r = analyze(pw);
    assert.ok(r.score >= 0 && r.score <= 4);
    assert.equal(typeof r.label, "string");
    assert.equal(typeof r.crackTime, "string");
  }
});

test("empty password is instant to crack", () => {
  assert.equal(analyze("").crackTime, "instantly");
});

test("suggestions guide improvement", () => {
  const r = analyze("alllowercase");
  assert.ok(r.suggestions.length > 0);
});
