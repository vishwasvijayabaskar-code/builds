// Generates a synthetic but *patterned* post history so the predictor has a real
// signal to recover. Deterministic (seeded RNG). Writes data/posts.json.
//
// Latent pattern baked in: video > carousel > image > text; tutorial & meme are
// the strongest topics; evening (17-22) is the best window. The predictor should
// rediscover ~that recommendation.

import { writeFile, mkdir } from "node:fs/promises";

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const PLATFORMS = ["instagram", "tiktok", "youtube", "x"];
const TYPES = ["video", "carousel", "image", "text"];
const TOPICS = ["tutorial", "behind-the-scenes", "meme", "announcement", "story"];

const TYPE_BASE = { video: 0.09, carousel: 0.07, image: 0.045, text: 0.03 };
const TOPIC_MULT = { tutorial: 1.3, meme: 1.25, "behind-the-scenes": 1.1, story: 1.0, announcement: 0.8 };
const timeMult = (h) => (h >= 17 && h < 22 ? 1.3 : h >= 12 && h < 14 ? 1.1 : 0.9);

const posts = [];
const now = Date.now();
const N = 80;
for (let i = 0; i < N; i++) {
  const platform = pick(PLATFORMS);
  const type = pick(TYPES);
  const topic = pick(TOPICS);
  const daysAgo = Math.floor(rand() * 90);
  const hour = Math.floor(rand() * 24);
  const postedAt = new Date(now - daysAgo * 86_400_000);
  postedAt.setHours(hour, Math.floor(rand() * 60), 0, 0);

  const reach = Math.floor(2000 + rand() * 18000);
  const noise = 0.75 + rand() * 0.5;
  const rate = TYPE_BASE[type] * TOPIC_MULT[topic] * timeMult(hour) * noise;
  const eng = Math.floor(reach * rate);
  const likes = Math.floor(eng * 0.8);
  const comments = Math.floor(eng * 0.12);
  const shares = eng - likes - comments;

  posts.push({
    id: `post_${i + 1}`,
    platform, type, topic,
    postedAt: postedAt.toISOString(),
    reach, likes, comments, shares: Math.max(0, shares),
  });
}

await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(new URL("../data/posts.json", import.meta.url), JSON.stringify(posts, null, 2));
console.log(`Seeded ${posts.length} posts -> data/posts.json`);
