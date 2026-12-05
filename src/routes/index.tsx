import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Gauge,
  Globe2,
  LineChart,
  Radar,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { ScoreGauge } from "@/components/score-gauge";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rankwise — AI Webpage Ranking & SEO Suggestor" },
      {
        name: "description",
        content:
          "Crawl any page, score it out of 100 across 16 ranking signals, and get Gemini-powered SEO fixes ranked by impact.",
      },
      { property: "og:title", content: "Rankwise — AI Webpage Ranking & SEO Suggestor" },
      {
        property: "og:description",
        content: "Real-time crawling, ranking algorithm and AI SEO recommendations in one dashboard.",
      },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    icon: Radar,
    title: "Real-time crawler",
    body: "Fetches the live page and extracts titles, meta, H1–H6, images, ALT coverage, links, canonical, robots.txt and sitemap.xml.",
  },
  {
    icon: Gauge,
    title: "SEO score out of 100",
    body: "16 weighted checks graded green / amber / red — title, meta, headings, content depth, speed, SSL, mobile and more.",
  },
  {
    icon: LineChart,
    title: "Ranking algorithm",
    body: "Blends keyword relevance, SEO health, content signals, link graph and speed into a single ranking score.",
  },
  {
    icon: Bot,
    title: "AI SEO suggestor",
    body: "Gemini reads your crawl data and returns prioritised fixes with the impact and the exact action to take.",
  },
  {
    icon: Sparkles,
    title: "Title & meta generator",
    body: "Instantly generates optimised title options and 150–160 character meta descriptions for the page.",
  },
  {
    icon: BarChart3,
    title: "History & analytics",
    body: "Every crawl is stored, so you can track score trends across your portfolio of sites over time.",
  },
];

function Landing() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-background/70 backdrop-blur-xl">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-gradient text-primary-foreground">
              <Gauge className="h-5 w-5" />
            </span>
            <span className="truncate font-display text-lg font-bold">Rankwise</span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Link
              to="/auth"
              className="rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-surface-2"
            >
              Sign in
            </Link>
            <Link
              to="/auth"
              search={{ mode: "signup" }}
              className="hidden rounded-full bg-brand-gradient px-4 py-2 text-sm font-semibold text-primary-foreground sm:inline-flex"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="hero-glow relative overflow-hidden border-b border-border">
        <div className="grid-noise absolute inset-0 opacity-40" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:py-28">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-primary" />
              Gemini-powered SEO intelligence
            </span>
            <h1 className="mt-6 font-display text-4xl leading-[1.05] font-bold sm:text-6xl">
              Rank every page.
              <br />
              <span className="text-gradient">Fix it with AI.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Rankwise crawls any URL in real time, scores it across 16 ranking signals, and returns
              prioritised, AI-written SEO fixes — the kind of audit agencies charge for.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="group inline-flex items-center gap-2 rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-primary-foreground glow-ring transition-transform hover:-translate-y-0.5"
              >
                Analyze your first site
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3 text-sm font-medium transition-colors hover:bg-surface-2"
              >
                Sign in
              </Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 text-center">
              {[
                { k: "16", v: "Ranking signals" },
                { k: "<5s", v: "Live crawl" },
                { k: "100%", v: "Actionable fixes" },
              ].map((s) => (
                <div key={s.v} className="rounded-2xl border border-border bg-surface/50 p-4 backdrop-blur">
                  <dt className="font-display text-2xl font-bold text-gradient">{s.k}</dt>
                  <dd className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="surface-glass animate-rise rounded-3xl p-6 sm:p-8">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Globe2 className="h-3.5 w-3.5" /> example.com
              </span>
              <span className="inline-flex items-center gap-1.5 text-success">
                <Zap className="h-3.5 w-3.5" /> crawl complete
              </span>
            </div>
            <div className="mt-6 flex justify-center">
              <ScoreGauge value={87} label="SEO Score" caption="Ranking score 82 / 100" />
            </div>
            <div className="mt-6 space-y-2.5">
              {[
                { label: "Title tag", detail: "54 characters", tone: "success" },
                { label: "Meta description", detail: "Missing", tone: "destructive" },
                { label: "Image ALT coverage", detail: "18 / 22 images", tone: "warning" },
                { label: "HTTPS / SSL", detail: "Secure", tone: "success" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-border bg-surface-2/60 px-3.5 py-2.5 text-sm transition-colors hover:bg-surface-2"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: `var(--color-${row.tone})` }}
                    />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{row.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="max-w-2xl font-display text-3xl font-bold sm:text-4xl">
          Everything a professional SEO audit needs
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          One workflow: crawl, score, rank, and fix — with the AI doing the writing.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <article
              key={f.title}
              className="group rounded-2xl border border-border bg-surface/50 p-6 backdrop-blur transition-all hover:-translate-y-1 hover:glow-ring"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-surface-2 text-primary transition-colors group-hover:bg-brand-gradient group-hover:text-primary-foreground">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-surface/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center sm:px-6">
          <ShieldCheck className="h-9 w-9 text-primary" />
          <h2 className="max-w-2xl font-display text-3xl font-bold">
            Start auditing in under a minute
          </h2>
          <p className="max-w-xl text-muted-foreground">
            Create a free account, paste a URL, and get a full ranking report with AI recommendations.
          </p>
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            className="inline-flex items-center gap-2 rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-primary-foreground glow-ring"
          >
            Create free account <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-10 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>© {new Date().getFullYear()} Rankwise. AI-powered webpage ranking & SEO intelligence.</p>
        <p>Built with real-time crawling and Gemini AI.</p>
      </footer>
    </div>
  );
}
