import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listReports } from "@/lib/seo.functions";
import { ArrowUpRight, BarChart3, Gauge, Loader2, Radar, TrendingUp } from "lucide-react";
import { ScoreBar } from "@/components/score-gauge";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — RankWise" },
      { name: "description", content: "Your SEO score overview, crawl history and ranking trends." },
      { property: "og:title", content: "Dashboard — RankWise" },
      { property: "og:description", content: "Track SEO scores across every site you audit." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const fetchReports = useServerFn(listReports);
  const { data, isLoading } = useQuery({ queryKey: ["reports"], queryFn: () => fetchReports() });

  const reports = data ?? [];
  const avgSeo = reports.length
    ? Math.round(reports.reduce((a, r) => a + r.seo_score, 0) / reports.length)
    : 0;
  const avgRank = reports.length
    ? Math.round(reports.reduce((a, r) => a + r.ranking_score, 0) / reports.length)
    : 0;
  const domains = new Set(reports.map((r) => r.domain ?? r.url)).size;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every crawl you've run, scored and ranked.
          </p>
        </div>
        <Link
          to="/analyze"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          <Radar className="h-4 w-4" /> New analysis
        </Link>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Gauge} label="Avg SEO score" value={avgSeo} suffix="/100" />
        <StatCard icon={TrendingUp} label="Avg ranking score" value={avgRank} suffix="/100" />
        <StatCard icon={BarChart3} label="Sites tracked" value={domains} />
      </div>

      <section className="surface-glass rounded-2xl p-6">
        <h2 className="font-display text-base font-bold">Recent reports</h2>

        {isLoading ? (
          <div className="grid h-40 place-items-center">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : reports.length === 0 ? (
          <div className="grid place-items-center gap-3 py-12 text-center">
            <Radar className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No reports yet — run your first crawl to see scores here.
            </p>
            <Link
              to="/analyze"
              className="rounded-full bg-brand-gradient px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Analyze a site
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {reports.slice(0, 8).map((r) => (
              <Link
                key={r.id}
                to="/reports/$id"
                params={{ id: r.id }}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl border border-border bg-surface-2/50 p-4 transition-all hover:glow-ring"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{r.title || r.domain || r.url}</p>
                  <p className="truncate text-xs text-muted-foreground">{r.url}</p>
                  <div className="mt-2.5 max-w-xs">
                    <ScoreBar value={r.seo_score} label="SEO" />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:text-primary" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  suffix,
}: {
  icon: typeof Gauge;
  label: string;
  value: number;
  suffix?: string;
}) {
  return (
    <div className="surface-glass rounded-2xl p-5">
      <Icon className="h-4 w-4 text-primary" />
      <p className="mt-3 font-display text-3xl font-bold tabular-nums">
        {value}
        {suffix ? <span className="text-base text-muted-foreground">{suffix}</span> : null}
      </p>
      <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}