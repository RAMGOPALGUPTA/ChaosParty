// Best-effort burst protection per worker instance. No identifiers are written
// to storage. Gate new rooms and joins separately from ongoing input traffic.
export function makeBudget(limit = 1024) {
  const buckets = new Map();
  return (key, kind, now = Date.now()) => {
    if (!key) return true;
    const enter = ["join", "quick", "create"].includes(kind);
    const id = (enter ? "join:" : "play:") + key;
    const max = enter ? 32 : 360;
    const b = buckets.get(id) || { at: now, tokens: max };
    b.tokens = Math.min(
      max,
      b.tokens + Math.max(0, now - b.at) * (enter ? 0.001 : 0.225),
    );
    b.at = now;
    buckets.delete(id);
    if (buckets.size >= limit) buckets.delete(buckets.keys().next().value);
    buckets.set(id, b);
    if (b.tokens < 1) return false;
    b.tokens--;
    return true;
  };
}
export const allow = makeBudget();
export const visitor = (request) => request.headers.get("CF-Connecting-IP");
