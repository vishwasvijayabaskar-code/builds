import { NextResponse } from "next/server";
import scholarships from "../../../lib/scholarships.json" assert { type: "json" };
import { matchProfile } from "../../../lib/match.js";
import { embedSimilarity } from "../../../lib/semantic.js";

export async function POST(req) {
  const profile = await req.json();
  // Use OpenAI embeddings if a key is configured; otherwise the matcher's
  // built-in TF cosine fallback handles semantics.
  const semanticFn = process.env.OPENAI_API_KEY ? embedSimilarity : null;
  const results = await matchProfile(profile, scholarships, { semanticFn });
  return NextResponse.json({
    count: results.length,
    eligible: results.filter((r) => r.eligible).length,
    results,
  });
}
