import type { AiInsights, AnalysisResult } from "./seo-types";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";

const SYSTEM = `You are a senior technical SEO consultant. You review real crawl data and return precise,
actionable recommendations. Never invent metrics that were not provided. Respond with JSON only.`;

async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 3): Promise<Response> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, options);
    if (res.status !== 503) return res;
    if (attempt < maxRetries) {
      console.log(`[AI] Gemini busy (503), retrying... attempt ${attempt}/${maxRetries}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    } else {
      return res;
    }
  }
  throw new Error("Unreachable");
}

export async function getAiInsights(result: AnalysisResult): Promise<AiInsights> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("AI is not configured for this project.");

  const c = result.crawl;
  const prompt = `${SYSTEM}

Analyze this page and return JSON.

URL: ${result.crawl.finalUrl}
SEO score: ${result.seoScore}/100 | Ranking score: ${result.rankingScore}/100
Title (${c.title?.length ?? 0} chars): ${c.title ?? "MISSING"}
Meta description (${c.metaDescription?.length ?? 0} chars): ${c.metaDescription ?? "MISSING"}
Headings: ${JSON.stringify(c.headingCounts)}
Top headings: ${c.headings.slice(0, 10).map((h) => `H${h.level}: ${h.text}`).join(" | ")}
Words: ${c.wordCount} | Images: ${c.images.total} (${c.images.missingAlt} missing ALT)
Links: ${c.links.internal} internal, ${c.links.external} external
HTTPS: ${c.ssl} | Viewport: ${Boolean(c.viewport)} | Response: ${c.responseMs}ms
Top keywords: ${c.topKeywords.map((k) => `${k.keyword} (${k.density}%)`).join(", ")}
Failing checks: ${result.checks.filter((x) => x.status !== "good").map((x) => `${x.label}: ${x.detail}`).join(" | ")}
Content sample: ${c.textSample.slice(0, 1500)}

Return JSON with exactly these keys:
{
 "summary": "2-sentence expert verdict",
 "contentScore": number 0-100 for content quality/readability,
 "readability": "one short phrase, e.g. 'Grade 9 - clear and scannable'",
 "suggestions": [{"title": "...", "priority": "high|medium|low", "impact": "why it matters", "action": "concrete step"}] (5-7 items),
 "titles": ["5 SEO-optimised title options, each 50-60 chars"],
 "metaDescriptions": ["3 meta descriptions, each 150-160 chars"]
}`;

  const res = await fetchWithRetry(`${GEMINI_URL}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });

  if (res.status === 429) throw new Error("AI rate limit reached. Try again shortly.");
  if (!res.ok) {
    const body = await res.text();
    console.error(`[AI] gemini ${res.status}: ${body}`);
    throw new Error(`AI request failed (${res.status}).`);
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const content = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const cleaned = content.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();

  let parsed: Partial<AiInsights>;
  try {
    parsed = JSON.parse(cleaned) as Partial<AiInsights>;
  } catch {
    throw new Error("AI returned an unreadable response.");
  }

  return {
    summary: parsed.summary ?? "No summary produced.",
    contentScore: Math.max(0, Math.min(100, Math.round(Number(parsed.contentScore) || 0))),
    readability: parsed.readability ?? "Not assessed",
    suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 8) : [],
    titles: Array.isArray(parsed.titles) ? parsed.titles.slice(0, 6) : [],
    metaDescriptions: Array.isArray(parsed.metaDescriptions) ? parsed.metaDescriptions.slice(0, 4) : [],
  };
}