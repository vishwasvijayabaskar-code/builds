import { NextResponse } from "next/server";
import { readPosts } from "../../../lib/store.js";
import { summary } from "../../../lib/analytics.js";

export async function GET() {
  const posts = await readPosts();
  return NextResponse.json(summary(posts));
}
