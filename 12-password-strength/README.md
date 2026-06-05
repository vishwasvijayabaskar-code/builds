# Password Strength + Breach Check

Estimates password strength from **entropy** (not just "has a symbol?" rules),
penalizes predictable structure, gives a human crack-time, and optionally checks
whether the password has appeared in a breach — **privacy-preserving**: only a
SHA-1 *prefix* is sent (HaveIBeenPwned k-anonymity). Zero dependencies.

## How it scores (`strength.mjs`)
- **Base entropy** = `length × log2(charset size)` (lower/upper/digits/symbols).
- **Penalties:** common-password list (capped at ~8 bits), keyboard/alphabet
  sequences (×0.7), repeated characters (×0.8).
- **Score 0–4** (very weak → very strong) from effective bits, plus a crack-time
  estimate at 10¹⁰ guesses/sec (offline-GPU threat model) and actionable suggestions.

## CLI
```bash
node cli.mjs "MyP@ssw0rd"            # strength only, fully offline
node cli.mjs "7xQ!v9Lm2#Wp4zR8" --breach   # + HIBP breach check
```
Example:
```
strength: [████░] strong  (104.9 bits)
crack time (10B guesses/s): >1,000,000 centuries
```

## Library
```js
import { analyze, breachCount } from "./strength.mjs";
const r = analyze(pw);                 // { bits, score, label, crackTime, warnings, suggestions }
const seen = await breachCount(pw);    // number, or null if offline
```

### Why the breach check is safe
The full password and its full hash never leave your machine. We SHA-1 the
password, send only the first **5 hex chars** to the HIBP range API, and match the
suffix locally against the returned list. The server can't learn your password.

## Tests
```bash
npm test     # entropy ordering, penalties, score bounds, crack-time
```
