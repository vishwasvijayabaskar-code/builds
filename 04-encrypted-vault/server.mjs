// Zero-dependency vault server (Node built-in http). Stores only ciphertext
// envelopes — it cannot read your files. Serves the client crypto UI from public/.
//
// Run: node server.mjs   (then open http://localhost:4000)

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { getStore } from "./storage.mjs";

const PORT = process.env.PORT || 4000;
const PUBLIC = new URL("./public/", import.meta.url).pathname;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".mjs": "text/javascript" };

const store = await getStore();
console.log(`Vault storage backend: ${store.kind}`);

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "content-type": type });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;
  try {
    // --- API ---
    if (path === "/api/blobs" && req.method === "GET") {
      return send(res, 200, await store.list());
    }
    if (path === "/api/blobs" && req.method === "POST") {
      const env = await readJson(req);
      if (!env.ciphertext || !env.salt || !env.iv) return send(res, 400, { error: "missing envelope fields" });
      const id = randomUUID();
      env.created = Date.now();
      await store.put(id, env);
      return send(res, 201, { id });
    }
    const m = path.match(/^\/api\/blobs\/([\w-]+)$/);
    if (m) {
      const id = m[1];
      if (req.method === "GET") return send(res, 200, await store.get(id));
      if (req.method === "DELETE") { await store.del(id); return send(res, 204, ""); }
    }

    // --- static ---
    let file = path === "/" ? "index.html" : path.replace(/^\//, "");
    if (file.includes("..")) return send(res, 403, { error: "no" });
    const full = file === "crypto-core.mjs" ? join(PUBLIC, "..", file) : join(PUBLIC, file);
    const data = await readFile(full);
    return send(res, 200, data, MIME[extname(full)] || "application/octet-stream");
  } catch (e) {
    if (e.code === "ENOENT") return send(res, 404, { error: "not found" });
    return send(res, 500, { error: e.message });
  }
});

server.listen(PORT, () => console.log(`Encrypted vault on http://localhost:${PORT}`));
