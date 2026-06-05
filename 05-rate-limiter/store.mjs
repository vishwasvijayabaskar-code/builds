// Storage backends for the rate limiters. Same async interface for both:
//   incr(key, ttlMs)                  -> number   (atomic increment, TTL on create)
//   get(key)                          -> number|null
//   pushTimestamp(key, now, from, ttl)-> number   (sliding-log: prune <from, add now, count)
//   readJSON(key) / writeJSON(key,obj,ttl)        (token-bucket state)
//
// MemoryStore = single-process, zero deps (default). RedisStore = optional, used
// when REDIS_URL is set and `ioredis` is installed.

export class MemoryStore {
  constructor() {
    this.kv = new Map();   // key -> { value, expireAt }
    this.zsets = new Map(); // key -> { times:number[], expireAt }
  }
  #live(map, key) {
    const e = map.get(key);
    if (!e) return null;
    if (e.expireAt && e.expireAt <= Date.now()) { map.delete(key); return null; }
    return e;
  }
  async incr(key, ttlMs) {
    const e = this.#live(this.kv, key);
    if (!e) { this.kv.set(key, { value: 1, expireAt: Date.now() + ttlMs }); return 1; }
    e.value += 1; return e.value;
  }
  async get(key) {
    const e = this.#live(this.kv, key);
    return e ? e.value : null;
  }
  async pushTimestamp(key, now, from, ttlMs) {
    let e = this.#live(this.zsets, key);
    if (!e) { e = { times: [], expireAt: now + ttlMs }; this.zsets.set(key, e); }
    e.times = e.times.filter((t) => t > from);
    e.times.push(now);
    e.expireAt = now + ttlMs;
    return e.times.length;
  }
  async readJSON(key) {
    const e = this.#live(this.kv, key);
    return e ? e.value : null;
  }
  async writeJSON(key, obj, ttlMs) {
    this.kv.set(key, { value: obj, expireAt: Date.now() + ttlMs });
  }
}

export class RedisStore {
  constructor(client) { this.r = client; }
  async incr(key, ttlMs) {
    const n = await this.r.incr(key);
    if (n === 1) await this.r.pexpire(key, ttlMs);
    return n;
  }
  async get(key) {
    const v = await this.r.get(key);
    return v == null ? null : Number(v);
  }
  async pushTimestamp(key, now, from, ttlMs) {
    const member = `${now}-${Math.random().toString(36).slice(2)}`;
    const pipe = this.r.multi();
    pipe.zremrangebyscore(key, 0, from);
    pipe.zadd(key, now, member);
    pipe.zcard(key);
    pipe.pexpire(key, ttlMs);
    const res = await pipe.exec();
    return res[2][1]; // zcard result
  }
  async readJSON(key) {
    const v = await this.r.get(key);
    return v == null ? null : JSON.parse(v);
  }
  async writeJSON(key, obj, ttlMs) {
    await this.r.set(key, JSON.stringify(obj), "PX", ttlMs);
  }
}

// Factory: Redis if configured + reachable, else in-memory.
export async function makeStore() {
  if (process.env.REDIS_URL) {
    try {
      const { default: Redis } = await import("ioredis");
      const client = new Redis(process.env.REDIS_URL);
      await client.ping();
      return { store: new RedisStore(client), kind: "redis" };
    } catch (e) {
      console.warn("Redis unavailable, using memory:", e.message);
    }
  }
  return { store: new MemoryStore(), kind: "memory" };
}
