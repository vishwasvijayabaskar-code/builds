// Zero-knowledge client-side crypto. Uses the Web Crypto API (`crypto.subtle`),
// which exists identically in modern browsers and in Node (globalThis.crypto).
// The same module powers the browser UI and the Node test suite.
//
// Threat model: the server only ever receives {salt, iv, ciphertext}. The
// passphrase, the derived key, and the plaintext NEVER leave the client. Without
// the passphrase the stored blob is unrecoverable — the server has zero knowledge.

const subtle = globalThis.crypto.subtle;
const KDF_ITERATIONS = 250_000;

// --- base64 helpers that work in both browser and Node -------------------
export function bytesToB64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== "undefined") return Buffer.from(u8).toString("base64");
  let bin = "";
  for (const b of u8) bin += String.fromCharCode(b);
  return btoa(bin);
}
export function b64ToBytes(b64) {
  if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(b64, "base64"));
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// --- key derivation: passphrase -> AES-GCM-256 key via PBKDF2 ------------
async function deriveKey(passphrase, salt) {
  const baseKey = await subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: KDF_ITERATIONS, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

// --- encrypt: returns a JSON-serializable envelope -----------------------
export async function encrypt(passphrase, dataBytes) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const ct = await subtle.encrypt({ name: "AES-GCM", iv }, key, dataBytes);
  return {
    v: 1,
    kdf: "PBKDF2-SHA256",
    iterations: KDF_ITERATIONS,
    salt: bytesToB64(salt),
    iv: bytesToB64(iv),
    ciphertext: bytesToB64(new Uint8Array(ct)),
  };
}

// --- decrypt: throws if passphrase wrong / blob tampered (GCM auth tag) ---
export async function decrypt(passphrase, envelope) {
  const salt = b64ToBytes(envelope.salt);
  const iv = b64ToBytes(envelope.iv);
  const ct = b64ToBytes(envelope.ciphertext);
  const key = await deriveKey(passphrase, salt);
  const plain = await subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new Uint8Array(plain);
}
