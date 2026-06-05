import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { scoreScholarship, matchProfile } from "../lib/match.js";
import { cosineSim } from "../lib/semantic.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const scholarships = JSON.parse(readFileSync(join(__dir, "../lib/scholarships.json"), "utf8"));

const vishwas = {
  gpa: 3.9, gradeLevel: "10", citizenship: "US citizen", state: "NC",
  fieldsOfInterest: ["computer science", "biology", "machine learning"],
  activities: "ISEF lncRNA deep learning research, founded a SaaS startup, teen court, Star Scout",
};

test("cosine similarity basics", () => {
  assert.equal(cosineSim("", "anything"), 0);
  assert.ok(cosineSim("machine learning biology", "deep learning biology research") > 0.2);
});

test("GPA below minimum disqualifies", () => {
  const r = scoreScholarship({ ...vishwas, gpa: 3.0 }, scholarships.find((s) => s.id === "women-in-stem"));
  assert.equal(r.eligible, false);
  assert.ok(r.blockers.some((b) => /GPA/.test(b)));
});

test("gender restriction disqualifies non-matching applicant", () => {
  // senior male so grade/GPA pass and gender is the only blocker
  const r = scoreScholarship({ ...vishwas, gradeLevel: "12", gender: "male" }, scholarships.find((s) => s.id === "women-in-stem"));
  assert.equal(r.eligible, false);
  assert.ok(r.blockers.some((b) => /female/i.test(b)));
});

test("grade level filter for senior-only award", () => {
  const r = scoreScholarship(vishwas, scholarships.find((s) => s.id === "gates-scholarship"));
  assert.equal(r.eligible, false); // sophomore can't get a 12th-grade award
  assert.ok(r.blockers.some((b) => /Grade/.test(b)));
});

test("state restriction respected", () => {
  const ncAward = scholarships.find((s) => s.id === "nc-stem-future");
  assert.equal(scoreScholarship(vishwas, ncAward).eligible, true);
  assert.equal(scoreScholarship({ ...vishwas, state: "CA" }, ncAward).eligible, false);
});

test("neuroscience research grant is a strong eligible match for this profile", () => {
  const r = scoreScholarship(vishwas, scholarships.find((s) => s.id === "neuro-research-grant"));
  assert.equal(r.eligible, true);
  assert.ok(r.score >= 40, `expected strong score, got ${r.score}`);
  assert.ok(r.reasons.length > 0);
});

test("ranking puts eligible above ineligible and sorts by score", async () => {
  const ranked = await matchProfile(vishwas, scholarships);
  const firstIneligible = ranked.findIndex((r) => !r.eligible);
  // every eligible comes before every ineligible
  if (firstIneligible !== -1) {
    assert.ok(ranked.slice(0, firstIneligible).every((r) => r.eligible));
    assert.ok(ranked.slice(firstIneligible).every((r) => !r.eligible));
  }
  // eligible block is descending by score
  const elig = ranked.filter((r) => r.eligible).map((r) => r.score);
  for (let i = 1; i < elig.length; i++) assert.ok(elig[i - 1] >= elig[i]);
});
