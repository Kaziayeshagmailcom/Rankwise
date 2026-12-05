import { useState } from "react";
import { toast } from "sonner";
import type {

  AnalysisResult,
  AiInsights,
  CheckCategory,
  ScoreCategoryBreakdown,
  SeoCheck,
} from "@/lib/seo-types";
import { ScoreGauge, ScoreBar } from "./score-gauge";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,

  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  ListChecks,
  Sparkles,
  Type,
  Wrench,
  XCircle,
} from "lucide-react";

const TONE: Record<SeoCheck["status"], { color: string; Icon: typeof CheckCircle2 }> = {
  good: { color: "var(--color-success)", Icon: CheckCircle2 },
  warn: { color: "var(--color-warning)", Icon: AlertTriangle },
  bad: { color: "var(--color-destructive)", Icon: XCircle },
};

const SEVERITY: Record<SeoCheck["status"], number> = { bad: 0, warn: 1, good: 2 };
const CATEGORIES: CheckCategory[] = ["On-page", "Content", "Technical", "Links"];

function pointsOf(check: SeoCheck) {
  return check.points ?? check.weight * (check.status === "good" ? 1 : check.status === "warn" ? 0.5 : 0);
}

/** Derives issues/breakdown for reports saved before these fields existed. */
function deriveIssues(checks: SeoCheck[]) {
  return checks
    .filter((c) => c.status !== "good")
    .sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status] || b.weight - a.weight);
}

function deriveBreakdown(checks: SeoCheck[]): ScoreCategoryBreakdown[] {
  return CATEGORIES.map((category) => {
    const group = checks.filter((c) => (c.category ?? "Technical") === category);
    const weight = group.reduce((s, c) => s + c.weight, 0);
    const earned = group.reduce((s, c) => s + pointsOf(c), 0);
    return {
      category,
      weight,
      earned: Number(earned.toFixed(1)),
      percent: weight ? Math.round((earned / weight) * 100) : 0,
      checks: group.slice().sort((a, b) => b.weight - a.weight),
    };
  }).filter((g) => g.weight > 0);
}

export function ReportView({
  result,
  ai,
  aiError,
  createdAt,
}: {
  result: AnalysisResult;
  ai: AiInsights | null;
  aiError?: string | null;
  createdAt?: string;
}) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const c = result.crawl;
  const passed = result.checks.filter((x) => x.status === "good").length;
  const issues = result.issues?.length ? result.issues : deriveIssues(result.checks);
  const errors = issues.filter((i) => i.status === "bad");
  const warnings = issues.filter((i) => i.status === "warn");
  const breakdown = result.breakdown?.length ? result.breakdown : deriveBreakdown(result.checks);
  const totalWeight = result.totalWeight ?? result.checks.reduce((s, x) => s + x.weight, 0);
  const earnedWeight = result.earnedWeight ?? result.checks.reduce((s, x) => s + pointsOf(x), 0);
 
  function handleDownload() {
  window.print();
  }

 return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="surface-glass flex items-center justify-center rounded-2xl p-6">
          <ScoreGauge
            value={result.seoScore}
            label="SEO Score"
            caption={`${passed} of ${result.checks.length} checks passed`}
          />
        </div>
        <div className="surface-glass space-y-4 rounded-2xl p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Analyzed page</p>
              <h2 className="truncate font-display text-lg font-bold">{c.title || "(no title)"}</h2>
              <a
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 truncate text-xs text-primary hover:underline"
              >
                <span className="truncate">{result.url}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <span className="rounded-full border border-border bg-surface-2 px-3 py-1 text-xs">
                {c.statusCode} · {c.responseMs} ms
              </span>
              <button
                type="button"
                onClick={handleDownload}
                disabled={pdfBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold transition-colors hover:text-primary disabled:opacity-60"
              >
                {pdfBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {pdfBusy ? "Preparing…" : "Download PDF"}
              </button>
            </div>
          </div>


          <div className="grid gap-3 sm:grid-cols-2">
            <ScoreBar value={result.rankingScore} label="Ranking score" />
            <ScoreBar value={result.seoScore} label="SEO health" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric icon={Type} label="Words" value={c.wordCount} />
            <Metric
              icon={ImageIcon}
              label="ALT coverage"
              value={`${c.images.total - c.images.missingAlt}/${c.images.total}`}
            />
            <Metric icon={Link2} label="Internal" value={c.links.internal} />
            <Metric icon={ExternalLink} label="External" value={c.links.external} />

          </div>
        </div>
      </section>

      <section className="surface-glass rounded-2xl p-6" id="ai-suggestions">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="font-display text-base font-bold">AI Suggestions</h3>
          </div>
          {ai?.suggestions?.length ? (
            <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-primary">
              {ai.suggestions.length} AI fixes
            </span>
          ) : null}
        </div>

        {aiError ? (
          <p className="mt-4 rounded-xl border border-border bg-surface-2/50 p-4 text-sm text-muted-foreground">
            {aiError} Your built-in fix recommendations are still available in the SEO issues section below.
          </p>
        ) : !ai ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No AI analysis for this report. Run a new analysis with “Include AI recommendations” switched on.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            <p className="text-sm leading-relaxed text-muted-foreground">{ai.summary}</p>

            <div className="space-y-2.5">
              {ai.suggestions.map((s, i) => (
                <div key={i} className="rounded-xl border border-border bg-surface-2/50 p-4">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <p className="min-w-0 text-sm font-semibold">{s.title}</p>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{
                        color:
                          s.priority === "high"
                            ? "var(--color-destructive)"
                            : s.priority === "medium"
                              ? "var(--color-warning)"
                              : "var(--color-success)",
                        background: "var(--color-surface-2)",
                      }}
                    >
                      {s.priority}
                    </span>
                  </div>
                  <p className="mt-1.5 flex gap-1.5 text-xs leading-relaxed text-foreground/90">
                    <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{s.action}</span>
                  </p>
                  {s.impact ? <p className="mt-2 text-xs text-primary">Impact: {s.impact}</p> : null}
                </div>
              ))}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface-2/50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <FileText className="h-3.5 w-3.5" /> Optimized titles
                </p>
                <ul className="mt-2.5 space-y-2">
                  {ai.titles.map((t, i) => (
                    <li key={i} className="text-sm leading-relaxed">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-border bg-surface-2/50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <FileText className="h-3.5 w-3.5" /> Optimized meta descriptions
                </p>
                <ul className="mt-2.5 space-y-2">
                  {ai.metaDescriptions.map((m, i) => (
                    <li key={i} className="text-sm leading-relaxed">
                      {m}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  Readability: {ai.readability} · Content score {ai.contentScore}/100
                </p>
              </div>
            </div>
          </div>
        )}
      </section>



      <section className="surface-glass rounded-2xl p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-primary" />
            <h3 className="font-display text-base font-bold">SEO issues</h3>
          </div>
          <div className="flex shrink-0 gap-2 text-[11px] font-semibold">
            <span
              className="rounded-full border border-border px-2.5 py-1"
              style={{ color: "var(--color-destructive)" }}
            >
              {errors.length} error{errors.length === 1 ? "" : "s"}
            </span>
            <span
              className="rounded-full border border-border px-2.5 py-1"
              style={{ color: "var(--color-warning)" }}
            >
              {warnings.length} warning{warnings.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        {issues.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No issues detected — every check passed.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            {[
              { key: "bad" as const, title: "Errors — fix these first", list: errors },
              { key: "warn" as const, title: "Warnings — improvements", list: warnings },
            ]
              .filter((g) => g.list.length > 0)
              .map((group) => (
                <div key={group.key}>
                  <p
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: TONE[group.key].color }}
                  >
                    {group.title}
                  </p>
                  <div className="mt-2.5 space-y-2.5">
                    {group.list.map((issue) => {
                      const tone = TONE[issue.status];
                      return (
                        <div
                          key={issue.id}
                          className="rounded-xl border border-border bg-surface-2/50 p-4"
                          style={{ borderLeft: `3px solid ${tone.color}` }}
                        >
                          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                            <p className="min-w-0 text-sm font-semibold">{issue.label}</p>
                            <span className="shrink-0 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                              −{(issue.weight - pointsOf(issue)).toFixed(1)} pts
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{issue.detail}</p>
                          {issue.fix ? (
                            <p className="mt-2 flex gap-1.5 text-xs leading-relaxed text-foreground/90">
                              <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                              <span>{issue.fix}</span>
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      <section className="surface-glass rounded-2xl p-6">
        <h3 className="font-display text-base font-bold">Score breakdown</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {earnedWeight.toFixed(1)} of {totalWeight} weighted points earned ={" "}
          <span className="font-semibold text-foreground">{result.seoScore}/100</span>. Passed checks earn
          full weight, warnings earn half, failures earn zero.
        </p>
        <div className="mt-4 space-y-4">
          {breakdown.map((group) => (
            <div key={group.category} className="rounded-xl border border-border bg-surface-2/50 p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <p className="text-sm font-semibold">{group.category}</p>
                <p className="shrink-0 font-mono text-xs text-muted-foreground">
                  {group.earned.toFixed(1)}/{group.weight} pts · {group.percent}%
                </p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${group.percent}%`,
                    background:
                      group.percent >= 80
                        ? "var(--color-success)"
                        : group.percent >= 55
                          ? "var(--color-warning)"
                          : "var(--color-destructive)",
                  }}
                />
              </div>
              <ul className="mt-3 space-y-1.5">
                {group.checks.map((check) => (
                  <li
                    key={check.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: TONE[check.status].color }}
                    />
                    <span className="min-w-0 truncate text-muted-foreground">{check.label}</span>
                    <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                      {pointsOf(check).toFixed(1)}/{check.weight}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-glass rounded-2xl p-6">
        <h3 className="font-display text-base font-bold">SEO checks</h3>

        <div className="mt-4 grid gap-2.5 md:grid-cols-2">
          {result.checks.map((check) => {
            const tone = TONE[check.status];
            return (
              <div
                key={check.id}
                className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-surface-2/50 p-3.5"
              >
                <tone.Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: tone.color }} />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{check.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{check.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>



    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Type;
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-2/50 p-3">
      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      <p className="mt-1.5 font-mono text-base font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
