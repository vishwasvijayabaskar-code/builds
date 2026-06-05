import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { engagementRate, weightedGroup, summary, predictNext } from "../lib/analytics.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const posts = JSON.parse(readFileSync(join(__dir, "../data/posts.json"), "utf8"));

test("engagement rate = interactions / reach", () => {
  assert.equal(engagementRate({ likes: 80, comments: 12, shares: 8, reach: 1000 }), 0.1);
  assert.equal(engagementRate({ likes: 1, reach: 0 }), 0);
});

test("seeded data exists", () => {
  assert.ok(posts.length >= 50);
});

test("video is the top-performing type (latent pattern recovered)", () => {
  const byType = weightedGroup(posts, (p) => p.type);
  assert.equal(byType[0].key, "video");
});

test("tutorial is the top topic", () => {
  const byTopic = weightedGroup(posts, (p) => p.topic);
  assert.equal(byTopic[0].key, "tutorial");
});

test("predictor recommends video + tutorial in the evening", () => {
  const p = predictNext(posts);
  assert.equal(p.recommendation.type, "video");
  assert.equal(p.recommendation.topic, "tutorial");
  assert.match(p.recommendation.timeWindow, /evening/);
  assert.equal(p.confidence, "high");
});

test("summary is well-formed", () => {
  const s = summary(posts);
  assert.equal(s.totalPosts, posts.length);
  assert.ok(s.avgEngagement > 0);
  assert.ok(Array.isArray(s.byPlatform));
});

test("predictNext returns null on empty history", () => {
  assert.equal(predictNext([]), null);
});
