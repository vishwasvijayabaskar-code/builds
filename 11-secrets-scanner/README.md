# Secrets Scanner

Finds leaked credentials in text/code before they hit a commit. Provider
**signatures** for the common high-value tokens plus a **generic high-entropy**
heuristic for `api_key = "…"`-style assignments. Zero dependencies. Matches are
**masked** in output so the scanner never re-leaks the secret.

## Detects
AWS access keys · GitHub tokens & fine-grained PATs · Slack tokens & webhooks ·
Google API keys · Stripe secret keys (critical) · OpenAI keys · RSA/EC/OpenSSH
private-key blocks (critical) · JWTs · and generic secrets via Shannon entropy
(so `password = "password1234"` is ignored but a random 20-char key is caught).

Each finding: `{ type, severity, line, match (masked), entropy? }`.

## Use as a CLI
```bash
node cli.mjs config.env app.js          # scan files
cat .env | node cli.mjs                  # scan stdin
node cli.mjs $(git ls-files)             # scan the whole repo
```
Exit code is **1** if anything is found — drop it straight into CI or a pre-commit
hook:
```bash
# .git/hooks/pre-commit
node path/to/cli.mjs $(git diff --cached --name-only) || {
  echo "Secret detected — commit blocked."; exit 1; }
```

## Use as a library
```js
import { scan, summarize } from "./scanner.mjs";
const findings = scan(fileText);
if (summarize(findings).worst === "critical") throw new Error("leaked secret");
```

## Tests
```bash
npm test     # signatures, entropy heuristic, masking, line numbers, severity
```

## Notes
Entropy threshold (default 3.5 bits/char) trades recall vs false positives — tune
via `scan(text, { entropyThreshold })`. Signatures catch known formats with high
precision; entropy catches the long tail.
