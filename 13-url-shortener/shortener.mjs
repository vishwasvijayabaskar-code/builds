// URL shortener core: base62 short codes + click analytics. Pure logic over a
// pluggable store so it's testable headless. JSON-file store by default; swap in
// Postgres by implementing the same { load, save } interface (schema in README).

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function toBase62(n) {
  if (n === 0) return "0";
  let s = "";
  while (n > 0) {
    s = ALPHABET[n % 62] + s;
    n = Math.floor(n / 62);
  }
  return s;
}
export function fromBase62(s) {
  return [...s].reduce((acc, ch) => acc * 62 + ALPHABET.indexOf(ch), 0);
}

function isValidUrl(u) {
  try {
    const url = new URL(u);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export class Shortener {
  // store: { load(): state, save(state): void }. state = { seq, links: {code->record} }
  constructor(store) {
    this.store = store;
    this.state = store.load() || { seq: 0, links: {} };
  }
  #persist() { this.store.save(this.state); }

  // Create a short code for a URL. Idempotent per URL unless custom code given.
  shorten(url, { customCode } = {}) {
    if (!isValidUrl(url)) throw new Error("invalid url (must be http/https)");
    if (customCode) {
      if (this.state.links[customCode]) throw new Error("code already taken");
      return this.#create(customCode, url);
    }
    // reuse existing code for the same URL
    const existing = Object.entries(this.state.links).find(([, r]) => r.url === url);
    if (existing) return { code: existing[0], url, reused: true };

    let code;
    do { code = toBase62(++this.state.seq); } while (this.state.links[code]);
    return this.#create(code, url);
  }

  #create(code, url) {
    this.state.links[code] = { url, created: Date.now(), clicks: 0, hits: [] };
    this.#persist();
    return { code, url, reused: false };
  }

  // Resolve a code to its URL and record a click. Returns null if unknown.
  resolve(code, { ref = null, ua = null } = {}) {
    const rec = this.state.links[code];
    if (!rec) return null;
    rec.clicks += 1;
    rec.hits.push({ ts: Date.now(), ref, ua });
    if (rec.hits.length > 1000) rec.hits.shift(); // cap memory
    this.#persist();
    return rec.url;
  }

  stats(code) {
    const rec = this.state.links[code];
    if (!rec) return null;
    const byRef = {};
    for (const h of rec.hits) {
      const key = h.ref || "direct";
      byRef[key] = (byRef[key] || 0) + 1;
    }
    return { code, url: rec.url, created: rec.created, clicks: rec.clicks, byReferrer: byRef };
  }

  list() {
    return Object.entries(this.state.links).map(([code, r]) => ({ code, url: r.url, clicks: r.clicks }));
  }
}

// In-memory store (tests/dev). For persistence use fileStore() below.
export function memoryStore() {
  let state = null;
  return { load: () => state, save: (s) => { state = s; } };
}
