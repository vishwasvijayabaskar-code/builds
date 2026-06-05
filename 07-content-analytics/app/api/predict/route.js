import { NextResponse } from "next/server";
import { readPosts } from "../../../lib/store.js";
import { predictNext } from "../../../lib/analytics.js";

export async function GET() {
  const posts = await readPosts();
  return NextResponse.json(predictNext(posts) || { error: "no data — run `npm run seed`" });
}
