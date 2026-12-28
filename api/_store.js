// Server-only helpers. The Gemini key never reaches the browser.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const hasStore = !!(URL_ && TOK);
export async function redis(...cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOK }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error("Storage error " + r.status);
  return (await r.json()).result;
}
export const getKey = async () => (hasStore && (await redis("GET", "eva:gemini"))) || process.env.GEMINI_API_KEY || "";
export async function limited(req, name, max, secs) {
  if (!hasStore) return false;
  const ip = String(req.headers["x-forwarded-for"] || "local").split(",")[0].trim();
  const k = `eva:${name}:${ip}`;
  const n = await redis("INCR", k);
  if (n === 1) await redis("EXPIRE", k, secs);
  return n > max;
}
