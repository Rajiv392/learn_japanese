import { hasStore, redis, limited } from "./_store.js";

export default async function handler(req, res) {
  const fail = (s, error) => res.status(s).json({ error });
  if (req.method !== "POST") return fail(405, "Use POST.");
  try {
    if (!hasStore) return fail(500, "Storage is not connected. Add Upstash Redis in Vercel, then redeploy.");
    if (await limited(req, "pw", 5, 600)) return fail(429, "Too many attempts. Wait 10 minutes.");
    const { password, key } = req.body || {};
    if (password !== (process.env.ADMIN_PASSWORD || "Japan")) return fail(401, "Wrong password.");
    const k = String(key || "").trim();
    if (!k) return fail(400, "Paste a Gemini key.");
    const test = await fetch("https://generativelanguage.googleapis.com/v1beta/models", { headers: { "x-goog-api-key": k } });
    if (!test.ok) return fail(400, "Google rejected this key.");
    await redis("SET", "eva:gemini", k);
    res.status(200).json({ ok: true });
  } catch (e) {
    fail(500, e.message);
  }
}
