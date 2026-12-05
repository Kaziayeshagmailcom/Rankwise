import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Radar, Sparkles } from "lucide-react";
import { analyzeSite } from "@/lib/seo.functions";
import { validateUrl } from "@/lib/url-validation";
import { ReportView } from "@/components/report-view";
import type { AiInsights, AnalysisResult } from "@/lib/seo-types";

export const Route = createFileRoute("/_authenticated/analyze")({
  head: () => ({
    meta: [
      { title: "Site Analyzer — RankWise" },
      { name: "description", content: "Crawl any URL in real time and get an SEO score with AI recommendations." },
      { property: "og:title", content: "Site Analyzer — RankWise" },
      { property: "og:description", content: "Real-time crawling and AI SEO scoring." },
    ],
  }),
  component: Analyze,
});

type Payload = {
  reportId: string;
  result: AnalysisResult;
  ai: AiInsights | null;
  aiError: string | null;
};

function Analyze() {
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [withAi, setWithAi] = useState(true);
  const [payload, setPayload] = useState<Payload | null>(null);
  const run = useServerFn(analyzeSite);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (input: { url: string; withAi: boolean }) => run({ data: input }),
    onSuccess: (data) => {
      setPayload(data as Payload);
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Analysis complete");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Site Analyzer</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste a URL — we crawl it live, score 22 signals, and let AI write the fixes.
        </p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const validated = validateUrl(url);
          if (!validated.ok) {
            setUrlError(validated.error);
            return;
          }
          setUrlError(null);
          mutation.mutate({ url: validated.url, withAi });
        }}
        className="surface-glass rounded-2xl p-5"
      >
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input
            type="text"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (urlError) setUrlError(null);
            }}
            placeholder="https://example.com"
            maxLength={2000}
            aria-invalid={!!urlError}
            className="w-full rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm outline-none transition-all placeholder:text-muted-foreground focus:glow-ring"
          />
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-gradient px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
            {mutation.isPending ? "Crawling…" : "Analyze"}
          </button>
        </div>
        {urlError ? (
          <p className="mt-2 text-xs font-medium" style={{ color: "var(--color-destructive)" }}>
            {urlError}
          </p>
        ) : null}

        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={withAi}
            onChange={(e) => setWithAi(e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--color-primary)]"
          />
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Include AI recommendations
        </label>
      </form>

      {mutation.isPending ? (
        <div className="surface-glass grid place-items-center gap-3 rounded-2xl py-16 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Fetching the page, parsing HTML and scoring signals…</p>
        </div>
      ) : payload ? (
        <ReportView result={payload.result} ai={payload.ai} aiError={payload.aiError} />
      ) : null}
    </div>
  );
}