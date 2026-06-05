// Demo server (Node built-in http, zero deps). Persists links to data/links.json.
//   node server.mjs   ->  http://localhost:6060
//   POST /api/shorten {url}      -> { code, short }
//   GET  /:code                  -> 302 redirect (records a click)
//   GET  /api/stats/:code        -> click analytics
//   GET  /api/links              -> all links

import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { Shortener } from "./shortener.mjs";

const PORT = process.env.PORT || 6060;
const FILE = new URL("./data/links.json", import.meta.url);

function fileStore() {
  return {
    load() { try { return JSON.parse(readFileSync(FILE, "utf8")); } catch { return null; } },
    save(s) { mkdirSync(new URL("./data/", import.meta.url), { recursive: true }); writeFileSync(FILE, JSON.stringify(s, null, 2)); },
  };
}

const app = new Shortener(fileStore());

async function body(req) {
  const c = [];
  for await (const x of req) c.push(x);
  return JSON.parse(Buffer.concat(c).toString() || "{}");
}
const json = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };

createServer(async (req, res) => {
  const u = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (u.pathname === "/api/shorten" && req.method === "POST") {
      const { url, customCode } = await body(req);
      const r = app.shorten(url, { customCode });
      return json(res, 201, { ...r, short: `http://localhost:${PORT}/${r.code}` });
    }
    if (u.pathname === "/api/links") return json(res, 200, app.list());
    const stats = u.pathname.match(/^\/api\/stats\/(\w+)$/);
    if (stats) {
      const s = app.stats(stats[1]);
      return s ? json(res, 200, s) : json(res, 404, { error: "unknown code" });
    }
    const code = u.pathname.match(/^\/(\w+)$/);
    if (code && req.method === "GET") {
      const target = app.resolve(code[1], { ref: req.headers.referer || null, ua: req.headers["user-agent"] });
      if (!target) return json(res, 404, { error: "unknown code" });
      res.writeHead(302, { Location: target });
      return res.end();
    }
    if (u.pathname === "/") return json(res, 200, { ok: true, usage: "POST /api/shorten {url}" });
    json(res, 404, { error: "not found" });
  } catch (e) {
    json(res, 400, { error: e.message });
  }
}).listen(PORT, () => console.log(`URL shortener on http://localhost:${PORT}`));
