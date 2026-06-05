// Datastore. Default = data/posts.json (run `npm run seed`). Swap for Postgres
// by reimplementing readPosts()/addPosts() against your `posts` table:
//
//   CREATE TABLE posts (
//     id text PRIMARY KEY, platform text, type text, topic text,
//     posted_at timestamptz, reach int, likes int, comments int, shares int
//   );
//   -- readPosts:  SELECT * FROM posts ORDER BY posted_at DESC;
//   -- addPosts:   INSERT ... ON CONFLICT (id) DO NOTHING;

import { readFile, writeFile } from "node:fs/promises";

const FILE = new URL("../data/posts.json", import.meta.url);

export async function readPosts() {
  try {
    return JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    return [];
  }
}

export async function addPosts(newPosts) {
  const existing = await readPosts();
  const seen = new Set(existing.map((p) => p.id));
  const merged = existing.concat(newPosts.filter((p) => !seen.has(p.id)));
  await writeFile(FILE, JSON.stringify(merged, null, 2));
  return merged.length;
}
