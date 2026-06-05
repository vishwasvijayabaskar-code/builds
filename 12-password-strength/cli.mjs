#!/usr/bin/env node
// CLI: analyze a password's strength (and optionally check breaches).
//   node cli.mjs "MyP@ssw0rd"            # strength only (offline)
//   node cli.mjs "MyP@ssw0rd" --breach   # + HaveIBeenPwned k-anonymity check

import { analyze, breachCount } from "./strength.mjs";

const args = process.argv.slice(2);
const breach = args.includes("--breach");
const pw = args.find((a) => !a.startsWith("--"));

if (!pw) {
  console.error('usage: node cli.mjs "<password>" [--breach]');
  process.exit(2);
}

const r = analyze(pw);
const bar = "█".repeat(r.score + 1).padEnd(5, "░");
console.log(`\nstrength: [${bar}] ${r.label}  (${r.bits} bits)`);
console.log(`crack time (10B guesses/s): ${r.crackTime}`);
if (r.warnings.length) console.log("warnings:\n  - " + r.warnings.join("\n  - "));
if (r.suggestions.length) console.log("suggestions:\n  - " + r.suggestions.join("\n  - "));

if (breach) {
  const n = await breachCount(pw);
  if (n === null) console.log("breach check: unavailable (offline?)");
  else if (n === 0) console.log("breach check: ✓ not found in known breaches");
  else console.log(`breach check: ✗ seen ${n.toLocaleString()} times in breaches — do not use`);
}
