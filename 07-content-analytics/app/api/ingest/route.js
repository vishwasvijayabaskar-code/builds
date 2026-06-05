import { NextResponse } from "next/server";
import { addPosts } from "../../../lib/store.js";
import { ingest } from "../../../lib/ingest.js";

export async function POST() {
  const fresh = await ingest(5);
  const total = await addPosts(fresh);
  return NextResponse.json({ added: fresh.length, total });
}
