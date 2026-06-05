// Core scholarship matcher. Pure, framework-agnostic, testable with `node --test`.
//
// scoreScholarship(profile, scholarship) -> {
//   id, name, amount, deadline, eligible, score (0-100), reasons[], blockers[], missing[]
// }
//
// Pipeline: hard eligibility filters -> soft fit score (field + semantic + GPA headroom).
// Ineligible scholarships return eligible:false with the blocking reasons.

import { cosineSim } from "./semantic.js";

function arr(x) {
  return Array.isArray(x) ? x : x == null ? [] : [x];
}
function lc(x) {
  return String(x || "").toLowerCase().trim();
}

// ---- hard eligibility ----------------------------------------------------
function checkEligibility(p, e = {}) {
  const blockers = [];

  if (e.minGpa && Number(p.gpa) > 0 && Number(p.gpa) < e.minGpa)
    blockers.push(`GPA ${p.gpa} below minimum ${e.minGpa}`);

  if (e.gradeLevels?.length && p.gradeLevel && !e.gradeLevels.map(String).includes(String(p.gradeLevel)))
    blockers.push(`Grade ${p.gradeLevel} not eligible (needs ${e.gradeLevels.join("/")})`);

  if (e.citizenship?.length && p.citizenship && !e.citizenship.map(lc).includes(lc(p.citizenship)))
    blockers.push(`Citizenship "${p.citizenship}" not eligible`);

  if (e.gender && p.gender && lc(e.gender) !== lc(p.gender))
    blockers.push(`Restricted to ${e.gender} applicants`);

  if (e.ethnicity?.length && p.ethnicity && !e.ethnicity.map(lc).includes(lc(p.ethnicity)))
    blockers.push(`Restricted to ${e.ethnicity.join(", ")}`);

  if (e.state && p.state && lc(e.state) !== lc(p.state))
    blockers.push(`Restricted to ${e.state} residents`);

  if (e.firstGen && !p.firstGen) blockers.push("Requires first-generation status");
  if (e.financialNeed && !p.financialNeed) blockers.push("Requires demonstrated financial need");

  return blockers;
}

// ---- soft fit ------------------------------------------------------------
function fieldMatch(p, e = {}, tags = []) {
  const interests = arr(p.fieldsOfInterest).map(lc);
  if (!interests.length) return { score: 0, matched: [] };
  const pool = new Set([...arr(e.fieldsOfStudy).map(lc), ...tags.map(lc)]);
  const matched = interests.filter((f) => [...pool].some((t) => t.includes(f) || f.includes(t)));
  // proportion of the student's interests that the scholarship covers
  const cover = matched.length / interests.length;
  return { score: cover, matched };
}

export function scoreScholarship(profile, s, semanticScore = null) {
  const e = s.eligibility || {};
  const blockers = checkEligibility(profile, e);
  const eligible = blockers.length === 0;

  const reasons = [];
  const missing = [];

  // field fit (0..1)
  const fm = fieldMatch(profile, e, s.tags || []);
  if (fm.matched.length) reasons.push(`Field overlap: ${fm.matched.join(", ")}`);

  // semantic fit (0..1) — profile essay/interests vs scholarship text
  const profileText = [arr(profile.fieldsOfInterest).join(" "), profile.essay, profile.activities]
    .filter(Boolean)
    .join(" ");
  const scholarText = [s.description, (s.tags || []).join(" ")].join(" ");
  const sim = semanticScore != null ? semanticScore : cosineSim(profileText, scholarText);
  if (sim > 0.12) reasons.push(`Thematic match (${(sim * 100).toFixed(0)}%)`);

  // GPA headroom (0..1) — reward clearing the bar comfortably
  let headroom = 0;
  if (e.minGpa && Number(profile.gpa) > 0) {
    headroom = Math.max(0, Math.min(1, (Number(profile.gpa) - e.minGpa) / (4 - e.minGpa || 1)));
  }

  // weighted blend
  const raw = 0.5 * fm.score + 0.4 * sim + 0.1 * headroom;
  let score = Math.round(raw * 100);

  // eligibility gate: ineligible can still be shown but capped low
  if (!eligible) {
    score = Math.min(score, 15);
    missing.push(...blockers);
  } else if (score === 0) {
    // eligible but no strong signal — give a small floor so it surfaces
    score = 8;
    reasons.push("Eligible (no strong thematic signal)");
  }

  return {
    id: s.id,
    name: s.name,
    amount: s.amount,
    deadline: s.deadline,
    provider: s.provider,
    eligible,
    score: Math.max(0, Math.min(100, score)),
    reasons,
    blockers,
    missing,
    components: {
      field: Number(fm.score.toFixed(2)),
      semantic: Number(sim.toFixed(2)),
      gpaHeadroom: Number(headroom.toFixed(2)),
    },
  };
}

// Rank a profile against a list. Eligible first (by score), then ineligible.
export async function matchProfile(profile, scholarships, { semanticFn } = {}) {
  const results = [];
  for (const s of scholarships) {
    let sem = null;
    if (semanticFn) {
      const profileText = [arr(profile.fieldsOfInterest).join(" "), profile.essay, profile.activities]
        .filter(Boolean)
        .join(" ");
      const scholarText = [s.description, (s.tags || []).join(" ")].join(" ");
      sem = await semanticFn(profileText, scholarText);
    }
    results.push(scoreScholarship(profile, s, sem));
  }
  return results.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    return b.score - a.score;
  });
}
