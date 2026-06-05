// Text similarity. Offline fallback = TF cosine over stopword-filtered tokens.
// If OPENAI_API_KEY is set and `openai` is installed, swap in embeddings by
// importing and using embedSimilarity() from an async path (see matchProfile).

const STOP = new Set(
  ("a an the and or but of to in on for with at by from is are was were be been being " +
   "i me my we our you your he she it they them this that these those as if then than so " +
   "about into over under not no yes do does did have has had will would can could should")
    .split(" ")
);

export function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && t.length > 1 && !STOP.has(t));
}

function termFreq(tokens) {
  const tf = new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  return tf;
}

// Cosine similarity in [0,1] between two texts using term-frequency vectors.
export function cosineSim(a, b) {
  const ta = termFreq(tokenize(a));
  const tb = termFreq(tokenize(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let dot = 0;
  for (const [t, va] of ta) {
    const vb = tb.get(t);
    if (vb) dot += va * vb;
  }
  const mag = (m) => Math.sqrt([...m.values()].reduce((s, v) => s + v * v, 0));
  return dot / (mag(ta) * mag(tb));
}

// Optional: real embeddings. Returns null if unavailable so callers fall back.
export async function embedSimilarity(a, b) {
  if (!process.env.OPENAI_API_KEY) return null;
  try {
    const { default: OpenAI } = await import("openai");
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const r = await client.embeddings.create({
      model: process.env.MATCH_EMBED_MODEL || "text-embedding-3-small",
      input: [a, b],
    });
    const [u, v] = r.data.map((d) => d.embedding);
    let dot = 0, mu = 0, mv = 0;
    for (let i = 0; i < u.length; i++) { dot += u[i] * v[i]; mu += u[i] * u[i]; mv += v[i] * v[i]; }
    return dot / (Math.sqrt(mu) * Math.sqrt(mv));
  } catch {
    return null;
  }
}
