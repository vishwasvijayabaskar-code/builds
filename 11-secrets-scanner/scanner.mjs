// Secrets scanner: finds leaked credentials in text/code via provider signatures
// plus a generic high-entropy heuristic for assignments like `api_key = "..."`.
// Pure JS, zero deps. Matches are masked in output so the scanner never re-leaks.

const SIGNATURES = [
  { type: "AWS Access Key ID", severity: "high", rx: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { type: "GitHub Token", severity: "high", rx: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b/g },
  { type: "GitHub Fine-grained PAT", severity: "high", rx: /\bgithub_pat_[A-Za-z0-9_]{22,}\b/g },
  { type: "Slack Token", severity: "high", rx: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { type: "Google API Key", severity: "high", rx: /\bAIza[0-9A-Za-z_\-]{35}\b/g },
  { type: "Stripe Secret Key", severity: "critical", rx: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}\b/g },
  { type: "OpenAI API Key", severity: "high", rx: /\bsk-(?:proj-)?[A-Za-z0-9_\-]{20,}\b/g },
  { type: "Private Key Block", severity: "critical", rx: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/g },
  { type: "JWT", severity: "medium", rx: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { type: "Slack Webhook", severity: "high", rx: /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/]+/g },
];

// generic: NAME = "VALUE" where NAME hints at a secret and VALUE looks random
const ASSIGNMENT = /(?<key>\w*(?:secret|token|passwd|password|api[_-]?key|access[_-]?key|private[_-]?key)\w*)\s*[:=]\s*["']?(?<val>[A-Za-z0-9+/_\-]{12,})["']?/gi;

export function shannonEntropy(str) {
  if (!str) return 0;
  const freq = new Map();
  for (const ch of str) freq.set(ch, (freq.get(ch) || 0) + 1);
  let h = 0;
  for (const c of freq.values()) {
    const p = c / str.length;
    h -= p * Math.log2(p);
  }
  return h;
}

function mask(secret) {
  const s = String(secret);
  if (s.length <= 8) return s[0] + "*".repeat(Math.max(0, s.length - 1));
  return s.slice(0, 4) + "*".repeat(s.length - 8) + s.slice(-4);
}

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

// Scan a blob of text. Returns findings with masked values + line numbers.
export function scan(text, { entropyThreshold = 3.5 } = {}) {
  text = text || "";
  const findings = [];
  const seen = new Set();

  for (const sig of SIGNATURES) {
    for (const m of text.matchAll(sig.rx)) {
      const key = `${sig.type}:${m.index}`;
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({ type: sig.type, severity: sig.severity, line: lineOf(text, m.index), match: mask(m[0]) });
    }
  }

  for (const m of text.matchAll(ASSIGNMENT)) {
    const val = m.groups.val;
    const ent = shannonEntropy(val);
    if (ent < entropyThreshold) continue; // dictionary words / low-entropy -> skip
    const at = m.index + m[0].indexOf(val);
    if ([...seen].some((k) => k.endsWith(`:${at}`))) continue;
    findings.push({
      type: "Generic Secret (high-entropy assignment)",
      severity: "medium",
      line: lineOf(text, m.index),
      key: m.groups.key,
      entropy: Number(ent.toFixed(2)),
      match: mask(val),
    });
  }

  findings.sort((a, b) => a.line - b.line);
  return findings;
}

const SEV_RANK = { critical: 3, high: 2, medium: 1, low: 0 };
export function summarize(findings) {
  const bySeverity = {};
  let worst = "none";
  for (const f of findings) {
    bySeverity[f.severity] = (bySeverity[f.severity] || 0) + 1;
    if (SEV_RANK[f.severity] > (SEV_RANK[worst] ?? -1)) worst = f.severity;
  }
  return { total: findings.length, worst, bySeverity };
}
