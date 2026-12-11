const SYS = `You write exam-style multiple-choice questions for the Databricks Certified Data Engineer Professional exam (Oct 2026 outline: Lakeflow Pipelines/Jobs/Connect, AUTO CDC, Declarative Automation Bundles, Unity Catalog ABAC, Liquid Clustering, Predictive Optimization, VARIANT, ai_query, system tables). Write one scenario-based question with 4 plausible options and exactly one correct answer. Use current, non-deprecated features. Return ONLY JSON: {"q":"","options":["","","",""],"answer":0,"why":"","tidbit":"a short fact from Databricks documentation that deepens understanding"}`;
export async function POST(req) {
  if (process.env.ACCESS_CODE && req.headers.get("x-code") !== process.env.ACCESS_CODE) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { section } = await req.json();
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: 1000, system: SYS, messages: [{ role: "user", content: "Exam section: " + String(section).slice(0, 80) }] }),
  });
  const d = await r.json();
  try { return Response.json(JSON.parse((d.content?.[0]?.text || "").replace(/```json|```/g, "").trim())); }
  catch { return Response.json({ error: "Could not generate a question. Check ANTHROPIC_API_KEY." }, { status: 502 }); }
}
