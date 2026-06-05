import test from "node:test";
import assert from "node:assert/strict";
import { scan, summarize, shannonEntropy } from "../scanner.mjs";

const find = (text) => scan(text).map((f) => f.type);

test("detects AWS access key id", () => {
  assert.ok(find("aws_key = AKIAIOSFODNN7EXAMPLE").includes("AWS Access Key ID"));
});

test("detects GitHub token", () => {
  assert.ok(find("token: ghp_" + "a".repeat(36)).includes("GitHub Token"));
});

test("detects Stripe secret key as critical", () => {
  const f = scan("STRIPE=sk_live_" + "a1B2c3D4e5F6g7H8");
  assert.equal(f[0].type, "Stripe Secret Key");
  assert.equal(f[0].severity, "critical");
});

test("detects private key block", () => {
  assert.ok(find("-----BEGIN RSA PRIVATE KEY-----\nMIIE...").includes("Private Key Block"));
});

test("generic high-entropy assignment flagged", () => {
  const f = scan('api_key = "aZ9x2Qp7Lk3Vt8Wm1Rd6"');
  assert.ok(f.some((x) => x.type.startsWith("Generic Secret")));
});

test("low-entropy assignment NOT flagged", () => {
  // a clearly non-secret value should not trip the generic detector
  const f = scan('password = "password1234"');
  assert.ok(!f.some((x) => x.type.startsWith("Generic Secret")));
});

test("clean text yields nothing", () => {
  assert.deepEqual(scan("const sum = a + b; // just code"), []);
});

test("secrets are masked, never echoed in full", () => {
  const raw = "AKIAIOSFODNN7EXAMPLE";
  const f = scan("k=" + raw);
  assert.ok(!f[0].match.includes("OSFODNN7"));
  assert.match(f[0].match, /\*/);
});

test("entropy: random > english", () => {
  assert.ok(shannonEntropy("aZ9x2Qp7Lk3Vt8Wm1Rd6") > shannonEntropy("aaaaaaaaaaaa"));
});

test("summarize reports worst severity", () => {
  const f = scan("k=AKIAIOSFODNN7EXAMPLE\ns=sk_live_a1B2c3D4e5F6g7H8");
  const s = summarize(f);
  assert.equal(s.worst, "critical");
  assert.ok(s.total >= 2);
});

test("line numbers are reported", () => {
  const f = scan("line1\nline2\ntok=ghp_" + "b".repeat(36));
  assert.equal(f[0].line, 3);
});
