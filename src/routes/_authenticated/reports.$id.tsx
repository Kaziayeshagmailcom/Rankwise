import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getReport } from "@/lib/seo.functions";
import { ReportView } from "@/components/report-view";
import type { AnalysisResult } from "@/lib/seo-types";

export const Route = createFileRoute("/_authenticated/reports/$id")({
  head: () => ({
    meta: [
      { title: "SEO Report — RankWise" },
      { name: "description", content: "Full SEO score breakdown and AI recommendations for this page." },
      { property: "og:title", content: "SEO Report — RankWise" },
      { property: "og:description", content: "Detailed crawl checks, scores and AI SEO fixes." },
    ],
  }),
  component: ReportDetail,
});

function ReportDetail() {
  const { id } = Route.useParams();
  const fetchReport = useServerFn(getReport);
  const { data, isLoading } = useQuery({
    queryKey: ["report", id],
    queryFn: () => fetchReport({ data: { id } }),
  });

  if (isLoading) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="surface-glass mx-auto max-w-md rounded-2xl p-8 text-center">
        <p className="text-sm text-muted-foreground">This report no longer exists.</p>
        <Link to="/reports" className="mt-4 inline-block text-sm font-semibold text-primary">
          Back to reports
        </Link>
      </div>
    );
  }

  const result: AnalysisResult = {
    url: data.url,
    domain: data.domain ?? "",
    crawl: data.crawl_data,
    checks: data.checks,
    seoScore: data.seo_score,
    rankingScore: data.ranking_score,
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        to="/reports"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> All reports
      </Link>
      <ReportView result={result} ai={data.ai_suggestions} createdAt={data.created_at} />
    </div>
  );
}