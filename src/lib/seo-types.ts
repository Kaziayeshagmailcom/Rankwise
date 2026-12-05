export type CheckStatus = "good" | "warn" | "bad";

export type CheckCategory = "On-page" | "Content" | "Technical" | "Links";

export type SeoCheck = {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  weight: number;
  /** Grouping used by the score breakdown UI. */
  category?: CheckCategory;
  /** Deterministic, built-in fix advice shown when a check fails. */
  fix?: string;
  /** Points earned out of `weight` for this check. */
  points?: number;
};

export type ScoreCategoryBreakdown = {
  category: CheckCategory;
  earned: number;
  weight: number;
  percent: number;
  checks: SeoCheck[];
};

export type CrawlData = {
  finalUrl: string;
  statusCode: number;
  ssl: boolean;
  title: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  canonical: string | null;
  viewport: string | null;
  robotsMeta: string | null;
  lang: string | null;
  ogTags: number;
  headings: { level: number; text: string }[];
  headingCounts: Record<string, number>;
  images: { total: number; missingAlt: number };
  links: { internal: number; external: number; nofollow: number; empty?: number };
  wordCount: number;
  textSample: string;
  htmlBytes: number;
  responseMs: number;
  robotsTxt: boolean;
  sitemap: boolean;
  topKeywords: { keyword: string; count: number; density: number }[];
  /** Response content-type header. */
  contentType?: string | null;
  /** True when the response body hit the size cap and was truncated. */
  truncated?: boolean;
  /** True when the request was redirected to a different URL. */
  redirected?: boolean;
  /** First H1 text, used for duplication checks. */
  h1Text?: string | null;
};


export type AiSuggestion = {
  title: string;
  priority: "high" | "medium" | "low";
  impact: string;
  action: string;
};

export type AiInsights = {
  summary: string;
  contentScore: number;
  readability: string;
  suggestions: AiSuggestion[];
  titles: string[];
  metaDescriptions: string[];
};

export type AnalysisResult = {
  url: string;
  domain: string;
  crawl: CrawlData;
  checks: SeoCheck[];
  seoScore: number;
  rankingScore: number;
  /** Failing (bad) and warning checks, ordered by severity then weight. */
  issues?: SeoCheck[];
  /** Per-category score contribution. */
  breakdown?: ScoreCategoryBreakdown[];
  totalWeight?: number;
  earnedWeight?: number;
};


export type SeoReportRow = {
  id: string;
  url: string;
  domain: string | null;
  title: string | null;
  meta_description: string | null;
  seo_score: number;
  ranking_score: number;
  crawl_data: CrawlData;
  checks: SeoCheck[];
  ai_suggestions: AiInsights | null;
  created_at: string;
};
