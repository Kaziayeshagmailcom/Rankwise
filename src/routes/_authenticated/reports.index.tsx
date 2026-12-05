import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowUpRight, Loader2, Radar, Trash2 } from "lucide-react";
import { listReports, deleteReport } from "@/lib/seo.functions";
import { ScoreBar } from "@/components/score-gauge";

export const Route = createFileRoute("/_authenticated/reports/")({
  head: () => ({
    meta: [
      { title: "Reports — RankWise" },
      { name: "description", content: "All of your saved SEO crawl reports and ranking scores." },
      { property: "og:title", content: "Reports — RankWise" },
      { property: "og:description", content: "Browse and manage your SEO audit history." },
    ],
  }),
  component: Reports,
});

function Reports() {
  const fetchReports = useServerFn(listReports);
  const removeReport = useServerFn(deleteReport);
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["reports"], queryFn: () => fetchReports() });

  const del = useMutation({
    mutationFn: (id: string) => removeReport({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Report deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reports = data ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">{reports.length} saved audits</p>
        </div>
        <Link
          to="/analyze"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          <Radar className="h-4 w-4" /> New analysis
        </Link>
      </header>

      {isLoading ? (
        <div className="grid h-48 place-items-center">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : reports.length === 0 ? (
        <div className="surface-glass grid place-items-center gap-3 rounded-2xl py-16 text-center">
          <Radar className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No reports yet.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {reports.map((r) => (
            <div key={r.id} className="surface-glass rounded-2xl p-5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{r.title || r.domain || r.url}</p>
                  <p className="truncate text-xs text-muted-foreground">{r.url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => del.mutate(r.id)}
                  aria-label="Delete report"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-4 grid gap-2.5">
                <ScoreBar value={r.seo_score} label="SEO score" />
                <ScoreBar value={r.ranking_score} label="Ranking score" />
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleString()}
                </span>
                <Link
                  to="/reports/$id"
                  params={{ id: r.id }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  View report <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}