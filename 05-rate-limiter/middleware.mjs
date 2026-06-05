// Framework-agnostic rate-limit middleware. Works with Express
// (app.use(rateLimit(...))) and with the bundled built-in-http demo.
//
// keyFn extracts the client identity (IP by default). On limit it sets standard
// RateLimit-* headers and replies 429.

export function rateLimit(limiter, { keyFn = defaultKey } = {}) {
  return async function (req, res, next) {
    const key = keyFn(req);
    const r = await limiter.check(key);
    setHeaders(res, r);
    if (r.allowed) return next();
    res.setHeader("Retry-After", Math.ceil(r.retryAfterMs / 1000));
    res.statusCode = 429;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Too Many Requests", retryAfterMs: r.retryAfterMs }));
  };
}

export function defaultKey(req) {
  const fwd = req.headers?.["x-forwarded-for"];
  return (fwd ? fwd.split(",")[0].trim() : req.socket?.remoteAddress) || "anon";
}

function setHeaders(res, r) {
  res.setHeader("RateLimit-Limit", r.limit);
  res.setHeader("RateLimit-Remaining", r.remaining);
  res.setHeader("RateLimit-Reset", Math.ceil(r.resetMs / 1000));
}
