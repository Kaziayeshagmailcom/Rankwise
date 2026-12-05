import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validateUrl } from "./url-validation";
import type { AiInsights, SeoReportRow } from "./seo-types";

export const analyzeSite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { url: string; withAi?: boolean }) => {
    const validated = validateUrl(input?.url);
    if (!validated.ok) throw new Error(validated.error);
    return { url: validated.url, withAi: input?.withAi !== false };
  })
  .handler(async ({ data, context }) => {
    const { crawlAndAnalyze } = await import("./seo-engine.server");
    const { getAiInsights } = await import("./ai-seo.server");

    let result;
    try {
      result = await crawlAndAnalyze(data.url);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      throw new Error(message);
    }

    let ai: AiInsights | null = null;
    let aiError: string | null = null;
    if (data.withAi) {
      try {
        ai = await getAiInsights(result);
      } catch (error) {
        aiError = error instanceof Error ? error.message : "AI analysis unavailable.";
      }
    }

    const { data: inserted, error } = await context.supabase
      .from("seo_reports")
      .insert({
        user_id: context.userId,
        url: result.url,
        domain: result.domain,
        title: result.crawl.title,
        meta_description: result.crawl.metaDescription,
        seo_score: result.seoScore,
        ranking_score: result.rankingScore,
        crawl_data: JSON.parse(JSON.stringify(result.crawl)),
        checks: JSON.parse(JSON.stringify(result.checks)),
        ai_suggestions: ai ? JSON.parse(JSON.stringify(ai)) : null,
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);

    return { reportId: inserted.id as string, result, ai, aiError };
  });

export const listReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("seo_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as SeoReportRow[];
  });

export const getReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => {
    if (!input?.id) throw new Error("Missing report id");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("seo_reports")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (row as unknown as SeoReportRow) ?? null;
  });

export const deleteReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => {
    if (!input?.id) throw new Error("Missing report id");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("seo_reports").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });