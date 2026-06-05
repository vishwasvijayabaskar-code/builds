# Encrypted File Vault (zero-knowledge)

Client-side encryption with a **zero-knowledge** server. Files are encrypted in
the browser with the **Web Crypto API** before they ever leave your machine; the
server stores only ciphertext envelopes and literally cannot read your files.

**Zero runtime dependencies** — runs on Node's built-in `http` + `crypto`.
AWS S3 is an optional storage backend; disk is the default.

## Crypto design (`crypto-core.mjs`)
- **Key derivation:** passphrase → `PBKDF2(SHA-256, 250,000 iterations, random 16-byte salt)` → AES-GCM-256 key.
- **Encryption:** `AES-256-GCM` with a fresh random 12-byte IV per file. GCM's
  auth tag means a wrong passphrase or any tampering is *detected* (decrypt throws).
- **Envelope stored:** `{ v, kdf, iterations, salt, iv, ciphertext }` — all base64,
  no plaintext, no key, no passphrase.
- The exact same module runs in the browser and in the Node test suite, because
  `crypto.subtle` is identical in both.

### Why it's zero-knowledge
The passphrase, derived key, and plaintext never leave the client. The server's
`POST /api/blobs` only accepts an already-encrypted envelope. Lose the passphrase
and the data is gone — there is no recovery path, by design.

## Run
```bash
npm start          # node server.mjs -> http://localhost:4000
```
Open it, type a passphrase, pick a file → it's encrypted locally and uploaded.
Decrypt & download requires re-entering the same passphrase.

## Test the crypto (headless, no browser)
```bash
npm test           # round-trip, wrong-passphrase rejection, tamper detection
```

## Use S3 instead of disk (optional)
```bash
export S3_BUCKET=my-vault-bucket
export AWS_REGION=us-east-1   # plus AWS creds in the environment
npm i @aws-sdk/client-s3
npm start          # logs "Vault storage backend: s3"
```
The bytes in S3 are ciphertext — the storage layer is deliberately dumb.

## Files
- `crypto-core.mjs` — encrypt/decrypt/KDF (browser + Node)
- `server.mjs` — zero-dep HTTP server + static host
- `storage.mjs` — disk (default) or S3 blob store
- `public/index.html` — client UI doing all crypto in-browser
- `test/crypto.test.mjs` — crypto correctness + security tests

## Limitations
- Passphrase strength is the whole game — weak passphrase, weak vault. Consider
  adding a zxcvbn strength meter before production.
- No multi-user auth/sharing; add per-user namespaces + a login layer for that.
