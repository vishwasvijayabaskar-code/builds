#!/usr/bin/env node
// CLI: scan files or stdin for secrets. Exit code 1 if any found (CI-friendly).
//
//   node cli.mjs file1 file2 ...
//   cat config.env | node cli.mjs
//   node cli.mjs $(git ls-files)        # scan a repo

import { readFile } from "node:fs/promises";
import { scan, summarize } from "./scanner.mjs";

const SEV_COLOR = { critical: "\x1b[41m", high: "\x1b[31m", medium: "\x1b[33m", low: "\x1b[90m" };
const RESET = "\x1b[0m";

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString();
}

const files = process.argv.slice(2);
let total = 0;

async function report(name, text) {
  const findings = scan(text);
  if (!findings.length) return;
  total += findings.length;
  console.log(`\n${name}`);
  for (const f of findings) {
    const c = SEV_COLOR[f.severity] || "";
    console.log(`  ${c}${f.severity.toUpperCase().padEnd(8)}${RESET} L${f.line}  ${f.type}  ${f.match}${f.entropy ? `  (entropy ${f.entropy})` : ""}`);
  }
}

if (files.length === 0) {
  await report("(stdin)", await readStdin());
} else {
  for (const f of files) {
    try {
      await report(f, await readFile(f, "utf8"));
    } catch (e) {
      console.error(`skip ${f}: ${e.message}`);
    }
  }
}

if (total) {
  console.log(`\n✗ ${total} potential secret(s) found.`);
  process.exit(1);
} else {
  console.log("✓ no secrets detected.");
}
