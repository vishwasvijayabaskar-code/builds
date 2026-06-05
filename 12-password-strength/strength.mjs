// Password strength analyzer: entropy estimate, pattern penalties, crack-time
// estimate, and an optional breach check via the HaveIBeenPwned k-anonymity API
// (only your password's SHA-1 *prefix* is ever sent; offline returns null).
// Zero deps for the core (Node's crypto is built in).

import { createHash } from "node:crypto";

const COMMON = new Set([
  "password", "123456", "123456789", "qwerty", "abc123", "password1", "111111",
  "12345678", "iloveyou", "admin", "welcome", "monkey", "letmein", "dragon",
  "sunshine", "princess", "football", "1234567890", "qwertyuiop", "1q2w3e4r",
]);

const SEQUENCES = ["abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiop", "asdfghjkl", "zxcvbnm"];

function charsetSize(pw) {
  let size = 0;
  if (/[a-z]/.test(pw)) size += 26;
  if (/[A-Z]/.test(pw)) size += 26;
  if (/[0-9]/.test(pw)) size += 10;
  if (/[^A-Za-z0-9]/.test(pw)) size += 33; // printable symbols
  return size || 1;
}

function hasSequence(pw, min = 3) {
  const low = pw.toLowerCase();
  for (const seq of SEQUENCES) {
    for (let i = 0; i + min <= seq.length; i++) {
      const sub = seq.slice(i, i + min);
      if (low.includes(sub) || low.includes([...sub].reverse().join(""))) return true;
    }
  }
  return false;
}

function hasRepeats(pw) {
  return /(.)\1{2,}/.test(pw); // 3+ of the same char in a row
}

// Estimate guessing entropy in bits, then apply penalties for predictable structure.
export function analyze(password) {
  const pw = password || "";
  const warnings = [];
  const suggestions = [];

  let bits = pw.length * Math.log2(charsetSize(pw));

  if (COMMON.has(pw.toLowerCase())) {
    bits = Math.min(bits, 8);
    warnings.push("This is one of the most common passwords.");
    suggestions.push("Avoid dictionary/common passwords entirely.");
  }
  if (hasSequence(pw)) {
    bits *= 0.7;
    warnings.push("Contains a keyboard/alphabetical sequence.");
    suggestions.push("Break up sequences like 'abc' or 'qwerty'.");
  }
  if (hasRepeats(pw)) {
    bits *= 0.8;
    warnings.push("Contains repeated characters.");
  }
  if (pw.length < 12) suggestions.push("Use at least 12–16 characters.");
  if (!/[^A-Za-z0-9]/.test(pw)) suggestions.push("Add symbols for more entropy.");
  if (!/[0-9]/.test(pw)) suggestions.push("Add numbers.");
  if (!(/[a-z]/.test(pw) && /[A-Z]/.test(pw))) suggestions.push("Mix upper and lower case.");

  bits = Math.round(bits * 10) / 10;

  // score 0..4 from effective bits
  const score = bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
  const label = ["very weak", "weak", "fair", "strong", "very strong"][score];

  return { bits, score, label, crackTime: crackTime(bits), warnings, suggestions };
}

// Human-readable crack time assuming 1e10 guesses/sec (offline GPU attack).
function crackTime(bits) {
  const guesses = Math.pow(2, bits) / 2; // expected guesses = half the space
  const seconds = guesses / 1e10;
  const units = [
    ["centuries", 60 * 60 * 24 * 365 * 100],
    ["years", 60 * 60 * 24 * 365],
    ["days", 60 * 60 * 24],
    ["hours", 60 * 60],
    ["minutes", 60],
    ["seconds", 1],
  ];
  if (seconds < 1) return "instantly";
  for (const [name, secs] of units) {
    if (seconds >= secs) {
      const v = seconds / secs;
      return v > 1e6 ? `>1,000,000 ${name}` : `${Math.round(v).toLocaleString()} ${name}`;
    }
  }
  return "instantly";
}

// Optional breach check using HIBP range API (k-anonymity). Only the first 5 hex
// chars of the SHA-1 are sent; the full hash never leaves this process.
export async function breachCount(password) {
  const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
    });
    if (!res.ok) return null;
    const body = await res.text();
    for (const line of body.split("\n")) {
      const [suf, count] = line.trim().split(":");
      if (suf === suffix) return Number(count);
    }
    return 0; // not found in any known breach
  } catch {
    return null; // offline / blocked -> unknown
  }
}
