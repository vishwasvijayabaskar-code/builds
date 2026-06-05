// Pure analytics + next-post predictor. Framework-agnostic, testable with node --test.
//
// A "post" = { id, platform, type, topic, postedAt(ISO), reach, likes, comments, shares }

export function engagementRate(p) {
  const eng = (p.likes || 0) + (p.comments || 0) + (p.shares || 0);
  return p.reach ? eng / p.reach : 0;
}

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function hourOf(p) { return new Date(p.postedAt).getHours(); }
function dowOf(p) { return DOW[new Date(p.postedAt).getDay()]; }

// Recency weight: a post N days old counts exp(-N/halfLife). Recent performance
// matters more for "what to post next".
function recencyWeight(p, now, halfLifeDays = 30) {
  const ageDays = (now - new Date(p.postedAt).getTime()) / 86_400_000;
  return Math.exp(-Math.max(0, ageDays) / halfLifeDays);
}

// Weighted average engagement grouped by a key extractor.
export function weightedGroup(posts, keyFn, now = Date.now()) {
  const acc = new Map(); // key -> { wsum, w, count }
  for (const p of posts) {
    const k = keyFn(p);
    const w = recencyWeight(p, now);
    const e = engagementRate(p);
    const a = acc.get(k) || { wsum: 0, w: 0, count: 0 };
    a.wsum += e * w; a.w += w; a.count += 1;
    acc.set(k, a);
  }
  return [...acc.entries()]
    .map(([key, a]) => ({ key, avgEngagement: a.w ? a.wsum / a.w : 0, count: a.count }))
    .sort((x, y) => y.avgEngagement - x.avgEngagement);
}

export function summary(posts, now = Date.now()) {
  const rates = posts.map(engagementRate);
  const avg = rates.reduce((s, r) => s + r, 0) / (rates.length || 1);
  return {
    totalPosts: posts.length,
    avgEngagement: round(avg),
    byPlatform: weightedGroup(posts, (p) => p.platform, now),
    byType: weightedGroup(posts, (p) => p.type, now),
    byTopic: weightedGroup(posts, (p) => p.topic, now),
    byDayOfWeek: weightedGroup(posts, dowOf, now),
    byHourBucket: weightedGroup(posts, (p) => hourBucket(hourOf(p)), now),
  };
}

function hourBucket(h) {
  if (h < 6) return "night (0-6)";
  if (h < 12) return "morning (6-12)";
  if (h < 17) return "afternoon (12-17)";
  if (h < 22) return "evening (17-22)";
  return "late (22-24)";
}

// Predict the best next post: best type x topic x time, by recency-weighted history.
export function predictNext(posts, now = Date.now()) {
  if (!posts.length) return null;
  const bestType = weightedGroup(posts, (p) => p.type, now)[0];
  const bestTopic = weightedGroup(posts, (p) => p.topic, now)[0];
  const bestDow = weightedGroup(posts, dowOf, now)[0];
  const bestBucket = weightedGroup(posts, (p) => hourBucket(hourOf(p)), now)[0];
  const bestPlatform = weightedGroup(posts, (p) => p.platform, now)[0];

  // expected engagement: blend the winning factors' rates
  const expected = round(
    0.4 * bestType.avgEngagement +
    0.3 * bestTopic.avgEngagement +
    0.2 * bestBucket.avgEngagement +
    0.1 * bestDow.avgEngagement
  );

  // confidence from sample size of the chosen cells
  const minN = Math.min(bestType.count, bestTopic.count, bestBucket.count);
  const confidence = minN >= 8 ? "high" : minN >= 3 ? "medium" : "low";

  return {
    recommendation: {
      platform: bestPlatform.key,
      type: bestType.key,
      topic: bestTopic.key,
      dayOfWeek: bestDow.key,
      timeWindow: bestBucket.key,
    },
    expectedEngagement: expected,
    confidence,
    rationale: [
      `${bestType.key} posts average ${(bestType.avgEngagement * 100).toFixed(1)}% engagement`,
      `${bestTopic.key} is your top topic (${(bestTopic.avgEngagement * 100).toFixed(1)}%)`,
      `${bestBucket.key} on ${bestDow.key} performs best`,
    ],
  };
}

function round(n) { return Math.round(n * 10000) / 10000; }
