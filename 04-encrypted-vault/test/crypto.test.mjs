import test from "node:test";
import assert from "node:assert/strict";
import { encrypt, decrypt, bytesToB64, b64ToBytes } from "../crypto-core.mjs";

const enc = (s) => new TextEncoder().encode(s);
const dec = (b) => new TextDecoder().decode(b);

test("base64 round-trips arbitrary bytes", () => {
  const bytes = new Uint8Array([0, 1, 2, 255, 128, 64, 7]);
  assert.deepEqual([...b64ToBytes(bytesToB64(bytes))], [...bytes]);
});

test("encrypt -> decrypt recovers the plaintext", async () => {
  const secret = "ISEF lncRNA results — confidential 🔬";
  const env = await encrypt("correct horse battery staple", enc(secret));
  const out = dec(await decrypt("correct horse battery staple", env));
  assert.equal(out, secret);
});

test("wrong passphrase fails (GCM auth tag)", async () => {
  const env = await encrypt("right-pass", enc("top secret"));
  await assert.rejects(() => decrypt("wrong-pass", env));
});

test("tampered ciphertext is rejected", async () => {
  const env = await encrypt("pass", enc("integrity matters"));
  const bytes = b64ToBytes(env.ciphertext);
  bytes[0] ^= 0xff; // flip a byte
  env.ciphertext = bytesToB64(bytes);
  await assert.rejects(() => decrypt("pass", env));
});

test("envelope contains no plaintext and a unique salt/iv per call", async () => {
  const a = await encrypt("pass", enc("hello world"));
  const b = await encrypt("pass", enc("hello world"));
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ciphertext, b.ciphertext); // random IV => different ciphertext
  assert.ok(!JSON.stringify(a).includes("hello"));
});

test("envelope advertises the KDF used", async () => {
  const env = await encrypt("pass", enc("x"));
  assert.equal(env.kdf, "PBKDF2-SHA256");
  assert.equal(env.iterations, 250000);
});
