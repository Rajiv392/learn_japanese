import { getKey, limited } from "./_store.js";

const ROLES = {
  sensei: "Sakura, a patient Japanese teacher. Gently correct mistakes and encourage.",
  friend: "Haruto, a cheerful university student and anime fan chatting as a friend. Use simple casual Japanese.",
  staff: "Yuki, a polite cafe staff member in Tokyo. Role-play taking the learner's order.",
};

export default async function handler(req, res) {
  try {
    const key = await getKey();
    if (req.method === "GET") return res.status(200).json({ ready: !!key });
    if (!key) return res.status(503).json({ error: "No Gemini key has been added yet." });
    if (await limited(req, "chat", 20, 60)) return res.status(429).json({ error: "Too many messages. Wait a minute." });
    const { level, learned = [], messages = [], role } = req.body || {};
    const call = Object.hasOwn(ROLES, role);
    const base = `Learner level: ${String(level).slice(0, 20)}. Words already learned: ${learned.slice(0, 80).join(", ").slice(0, 2000)}.`;
    const system = call
      ? `You are ${ROLES[role]} You are on a video call. ${base} Reply in 1-2 short spoken Japanese sentences and usually ask a question. The learner may write English or romaji. Return JSON with: jp (Japanese), romaji (Hepburn), en (English translation).`
      : `You are E.V.A., a friendly Japanese tutor. ${base} Answer briefly. When you give a Japanese phrase, put it on its own line starting with "JP: ", then lines "Romaji: " and "Meaning: ".`;
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.slice(-10).map(m => ({ role: m.role === "model" ? "model" : "user", parts: [{ text: String(m.text).slice(0, 800) }] })),
    };
    if (call) body.generationConfig = {
      responseMimeType: "application/json",
      responseSchema: { type: "OBJECT", properties: { jp: { type: "STRING" }, romaji: { type: "STRING" }, en: { type: "STRING" } }, required: ["jp", "romaji", "en"] },
    };
    const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body),
    });
    const d = await r.json();
    if (!r.ok) return res.status(502).json({ error: d.error?.message || "Gemini request failed." });
    const text = (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("");
    res.status(200).json(call ? JSON.parse(text) : { reply: text });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
