// Ingestion. mockIngest() fabricates a few fresh posts so the pipeline is
// demonstrable offline. apifyIngest() pulls a real Apify dataset when APIFY_TOKEN
// + APIFY_DATASET_ID are set, and maps the run output into our post schema.

const PLATFORMS = ["instagram", "tiktok", "youtube", "x"];
const TYPES = ["video", "carousel", "image", "text"];
const TOPICS = ["tutorial", "behind-the-scenes", "meme", "announcement", "story"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function mockIngest(count = 5) {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => {
    const reach = Math.floor(2000 + Math.random() * 18000);
    const eng = Math.floor(reach * (0.03 + Math.random() * 0.09));
    return {
      id: `ingest_${now}_${i}`,
      platform: pick(PLATFORMS), type: pick(TYPES), topic: pick(TOPICS),
      postedAt: new Date(now - Math.floor(Math.random() * 3) * 86_400_000).toISOString(),
      reach, likes: Math.floor(eng * 0.8), comments: Math.floor(eng * 0.12),
      shares: Math.floor(eng * 0.08),
    };
  });
}

export async function apifyIngest() {
  const token = process.env.APIFY_TOKEN;
  const dataset = process.env.APIFY_DATASET_ID;
  if (!token || !dataset) return null;
  const url = `https://api.apify.com/v2/datasets/${dataset}/items?token=${token}&clean=true`;
  const items = await (await fetch(url)).json();
  return items.map((it, i) => ({
    id: it.id || `apify_${i}`,
    platform: it.platform || "instagram",
    type: it.type || it.mediaType || "image",
    topic: it.topic || it.category || "story",
    postedAt: it.timestamp || it.postedAt || new Date().toISOString(),
    reach: it.reach || it.impressions || it.views || 0,
    likes: it.likes || it.likesCount || 0,
    comments: it.comments || it.commentsCount || 0,
    shares: it.shares || it.sharesCount || 0,
  }));
}

export async function ingest(count = 5) {
  return (await apifyIngest()) || mockIngest(count);
}
