import { env } from "../config/env.js";

export async function draftSoapFromNotes(clinicalNotes: string): Promise<string> {
  if (!env.FEATURE_AI_SOAP || !env.OPENAI_API_KEY) {
    return JSON.stringify({
      subjective: clinicalNotes.slice(0, 500),
      objective: "",
      assessment: "",
      plan: "",
      _stub: true,
    });
  }
  const res = await fetch(`${env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a clinical documentation assistant. Output compact JSON with keys subjective,objective,assessment,plan from clinician notes. No PHI in meta.",
        },
        { role: "user", content: clinicalNotes },
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`AI error: ${t}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? "{}";
  return text;
}
