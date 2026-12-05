import type {
  AnalysisResult,
  CheckCategory,
  CheckStatus,
  CrawlData,
  ScoreCategoryBreakdown,
  SeoCheck,
} from "./seo-types";

const STOP_WORDS = new Set(
  "the a an and or but if then than that this these those with without for from into onto of to in on at by is are was were be been being it its as we you your our their they he she his her not no do does did have has had will would can could should may might more most other some such only own same so too very just about over under out up down new get use using also your you're".split(
    " ",
  ),
);

function decode(text: string) {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function metaContent(html: string, attr: "name" | "property", value: string) {
  const re = new RegExp(
    `<meta[^>]+${attr}=["']${value}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*${attr}=["']${value}["']`,
    "i",
  );
  const m = html.match(re);
  const raw = m?.[1] ?? m?.[2];
  return raw ? decode(raw) : null;
}

import { validateUrl } from "./url-validation";

const REQUEST_TIMEOUT_MS = 15_000;
const SUB_REQUEST_TIMEOUT_MS = 6_000;
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB response cap

// Updated User-Agent to mimic a real desktop browser to prevent 403 blocks from WAF/Cloudflare
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

export function normalizeUrl(input: string) {
  const v = validateUrl(input);
  if (!v.ok) throw new Error(v.error);
  return v.url;
}

async function fetchWithTimeout(url: string, ms: number, init?: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Reads a response body but never more than MAX_BYTES. */
async function readCapped(res: Response) {
  const reader = res.body?.getReader();
  if (!reader) {
    const text = await res.text();
    return { text: text.slice(0, MAX_BYTES), bytes: text.length, truncated: text.length > MAX_BYTES };
  }
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BYTES) {
      truncated = true;
      text += decoder.decode(value.slice(0, Math.max(0, MAX_BYTES - (bytes - value.byteLength))));
      await reader.cancel();
      break;
    }
    text += decoder.decode(value, { stream: true });
  }
  return { text, bytes, truncated };
}

async function headOk(url: string) {
  try {
    const res = await fetchWithTimeout(url, SUB_REQUEST_TIMEOUT_MS, {
      method: "GET",
      redirect: "follow",
      headers: { "user-agent": USER_AGENT },
    });
    // Many hosts return a soft-404 HTML page; require a real 2xx.
    if (!res.ok) return false;
    await res.body?.cancel();
    return true;
  } catch {
    return false;
  }
}

export async function crawl(rawUrl: string): Promise<CrawlData> {
  const url = new URL(normalizeUrl(rawUrl));
  const started = Date.now();

  let res: Response;
  try {
    res = await fetchWithTimeout(url.toString(), REQUEST_TIMEOUT_MS, {
      redirect: "follow",
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        "accept-language": "en-US,en;q=0.9",
      },
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    throw new Error(
      aborted
        ? `The site did not respond within ${REQUEST_TIMEOUT_MS / 1000} seconds.`
        : `Could not connect to ${url.hostname}. The domain may not exist or is blocking crawlers.`,
    );
  }

  const responseMs = Date.now() - started;
  const contentType = res.headers.get("content-type");

  if (res.status >= 400) {
    await res.body?.cancel();
    const reason =
      res.status === 403 || res.status === 401
        ? "The site blocked our crawler."
        : res.status === 404
          ? "That page was not found."
          : res.status >= 500
            ? "The site returned a server error."
            : "The page returned an error status.";
    throw new Error(`HTTP ${res.status} — ${reason}`);
  }
  if (res.status >= 300) {
    await res.body?.cancel();
    throw new Error(`HTTP ${res.status} — the page redirected somewhere we could not follow.`);
  }

  if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    await res.body?.cancel();
    throw new Error(
      `That URL returned "${contentType.split(";")[0]}" instead of an HTML page. Enter a normal web page URL.`,
    );
  }

  const { text: html, bytes, truncated } = await readCapped(res);
  const finalUrl = res.url || url.toString();
  const redirected = new URL(finalUrl).toString() !== url.toString();
  const origin = new URL(finalUrl).origin;

  if (!/<html|<body|<head/i.test(html)) {
    throw new Error("The response did not contain an HTML document we could analyze.");
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decode(titleMatch[1]) : null;

  const headings: { level: number; text: string }[] = [];
  const headingCounts: Record<string, number> = { h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0 };
  let h1Text: string | null = null;
  for (const m of html.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const level = Number(m[1]);
    const text = decode(m[2].replace(/<[^>]+>/g, " "));
    headingCounts[`h${level}`] += 1;
    if (level === 1 && !h1Text && text) h1Text = text.slice(0, 200);
    if (headings.length < 40 && text) headings.push({ level, text: text.slice(0, 140) });
  }

  const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const missingAlt = imgTags.filter((tag) => !/\balt\s*=\s*["'][^"']+["']/i.test(tag)).length;

  let internal = 0;
  let external = 0;
  let nofollow = 0;
  let empty = 0;
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const tag = m[0];
    const hrefMatch = tag.match(/href\s*=\s*["']([^"']*)["']/i);
    const href = hrefMatch?.[1]?.trim();
    if (!href || href === "#" || /^javascript:\s*(void\(0\))?;?$/i.test(href)) {
      empty += 1;
      continue;
    }
    if (href.startsWith("mailto:") || href.startsWith("tel:")) continue;
    if (/rel=["'][^"']*nofollow/i.test(tag)) nofollow += 1;
    try {
      const abs = new URL(href, finalUrl);
      if (abs.origin === origin) internal += 1;
      else external += 1;
    } catch {
      internal += 1;
    }
  }

  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const text = decode(body);
  const words = text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? [];
  const freq = new Map<string, number>();
  for (const w of words) {
    if (STOP_WORDS.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const topKeywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([keyword, count]) => ({
      keyword,
      count,
      density: words.length ? Number(((count / words.length) * 100).toFixed(2)) : 0,
    }));

  const [robotsTxt, sitemap] = await Promise.all([
    headOk(`${origin}/robots.txt`),
    headOk(`${origin}/sitemap.xml`),
  ]);

  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);

  return {
    finalUrl,
    statusCode: res.status,
    ssl: finalUrl.startsWith("https://"),
    title,
    metaDescription: metaContent(html, "name", "description"),
    metaKeywords: metaContent(html, "name", "keywords"),
    canonical: canonicalMatch ? canonicalMatch[1] : null,
    viewport: metaContent(html, "name", "viewport"),
    robotsMeta: metaContent(html, "name", "robots"),
    lang: html.match(/<html[^>]+lang=["']([^"']+)["']/i)?.[1] ?? null,
    ogTags: [...html.matchAll(/<meta[^>]+property=["']og:[^"']+["']/gi)].length,
    headings,
    headingCounts,
    images: { total: imgTags.length, missingAlt },
    links: { internal, external, nofollow, empty },
    wordCount: words.length,
    textSample: text.slice(0, 4000),
    htmlBytes: bytes || html.length,
    responseMs,
    robotsTxt,
    sitemap,
    topKeywords,
    contentType,
    truncated,
    redirected,
    h1Text,
  };
}

function check(
  id: string,
  label: string,
  category: CheckCategory,
  status: CheckStatus,
  detail: string,
  weight: number,
  fix: string,
): SeoCheck {
  const factor = status === "good" ? 1 : status === "warn" ? 0.5 : 0;
  return {
    id,
    label,
    category,
    status,
    detail,
    weight,
    points: Number((weight * factor).toFixed(1)),
    fix: status === "good" ? "" : fix,
  };
}

export function analyze(url: string, c: CrawlData): AnalysisResult {
  const checks: SeoCheck[] = [];

  const titleLen = c.title?.length ?? 0;
  checks.push(
    check(
      "title",
      "Title tag",
      "On-page",
      !c.title ? "bad" : titleLen >= 30 && titleLen <= 60 ? "good" : "warn",
      !c.title ? "No <title> found" : `${titleLen} characters (ideal 30–60)`,
      10,
      !c.title
        ? "Add a unique <title> in <head> of 30–60 characters containing the page's primary keyword near the front."
        : titleLen < 30
          ? "Expand the title to at least 30 characters by adding the primary keyword and a brand or benefit phrase."
          : "Shorten the title to 60 characters or fewer so it is not truncated in search results.",
    ),
  );

  const descLen = c.metaDescription?.length ?? 0;
  checks.push(
    check(
      "meta_description",
      "Meta description",
      "On-page",
      !c.metaDescription ? "bad" : descLen >= 120 && descLen <= 160 ? "good" : "warn",
      !c.metaDescription ? "Missing meta description" : `${descLen} characters (ideal 120–160)`,
      10,
      !c.metaDescription
        ? 'Add <meta name="description" content="..."> of 120–160 characters summarising the page with a clear call to action.'
        : descLen < 120
          ? "Extend the meta description to 120–160 characters so it uses the full search snippet."
          : "Trim the meta description to 160 characters or fewer to avoid truncation.",
    ),
  );

  checks.push(
    check(
      "meta_keywords",
      "Meta keywords",
      "On-page",
      c.metaKeywords ? "good" : "warn",
      c.metaKeywords ? "Keywords declared" : "No meta keywords (low impact for modern SEO)",
      2,
      'Optional: add <meta name="keywords" content="..."> with 5–10 relevant terms. Search engines largely ignore this tag.',
    ),
  );

  const h1 = c.headingCounts.h1 ?? 0;
  checks.push(
    check(
      "h1",
      "H1 structure",
      "On-page",
      h1 === 1 ? "good" : h1 === 0 ? "bad" : "warn",
      h1 === 0 ? "No H1 on the page" : `${h1} H1 tag${h1 > 1 ? "s" : ""} found`,
      8,
      h1 === 0
        ? "Add exactly one <h1> containing the page's main topic and primary keyword."
        : "Keep a single <h1> per page and demote the extra H1 tags to <h2>.",
    ),
  );

  const subHeads = (c.headingCounts.h2 ?? 0) + (c.headingCounts.h3 ?? 0);
  checks.push(
    check(
      "heading_depth",
      "Heading hierarchy",
      "On-page",
      subHeads >= 3 ? "good" : subHeads >= 1 ? "warn" : "bad",
      `${subHeads} H2/H3 sections detected`,
      6,
      "Break the content into sections with descriptive <h2> headings (and <h3> subsections) — aim for at least three.",
    ),
  );

  const dupTitleH1 =
    !!c.title && !!c.h1Text && c.title.trim().toLowerCase() === c.h1Text.trim().toLowerCase();
  checks.push(
    check(
      "title_h1_unique",
      "Title vs H1 differentiation",
      "On-page",
      !c.title || !c.h1Text ? "warn" : dupTitleH1 ? "warn" : "good",
      !c.title || !c.h1Text
        ? "Cannot compare — title or H1 is missing"
        : dupTitleH1
          ? "Title and H1 are identical"
          : "Title and H1 are distinct",
      4,
      "Make the <title> search-focused (with brand) and the <h1> reader-focused so they target the topic from two angles.",
    ),
  );

  const dupDescTitle =
    !!c.title && !!c.metaDescription &&
    c.metaDescription.trim().toLowerCase() === c.title.trim().toLowerCase();
  checks.push(
    check(
      "description_unique",
      "Meta description originality",
      "On-page",
      dupDescTitle ? "bad" : "good",
      dupDescTitle ? "Meta description repeats the title verbatim" : "Meta description is distinct from the title",
      3,
      "Write a meta description that expands on the title with benefits and a call to action rather than repeating it.",
    ),
  );

  const altRatio = c.images.total ? 1 - c.images.missingAlt / c.images.total : 1;
  checks.push(
    check(
      "images_alt",
      "Image ALT coverage",
      "Content",
      altRatio >= 0.9 ? "good" : altRatio >= 0.6 ? "warn" : "bad",
      c.images.total
        ? `${c.images.total - c.images.missingAlt}/${c.images.total} images have ALT text`
        : "No images found",
      8,
      `Add descriptive alt="" text to the ${c.images.missingAlt} image(s) missing it; use empty alt="" only for purely decorative images.`,
    ),
  );

  checks.push(
    check(
      "content_length",
      "Content depth",
      "Content",
      c.wordCount >= 600 ? "good" : c.wordCount >= 250 ? "warn" : "bad",
      `${c.wordCount} words of indexable content`,
      10,
      "Expand the page toward 600+ words of original, useful copy that answers the questions searchers ask about this topic.",
    ),
  );

  const topDensity = c.topKeywords[0]?.density ?? 0;
  checks.push(
    check(
      "keyword_density",
      "Keyword focus",
      "Content",
      topDensity >= 0.5 && topDensity <= 3 ? "good" : topDensity > 3 ? "bad" : "warn",
      c.topKeywords[0]
        ? `Top term "${c.topKeywords[0].keyword}" at ${topDensity}% density`
        : "No dominant keyword detected",
      5,
      topDensity > 3
        ? "Reduce repetition of the top keyword to under 3% density and use natural synonyms instead."
        : "Use a clear primary keyword consistently in the title, H1, intro and body (about 0.5–3% density).",
    ),
  );

  checks.push(
    check(
      "ssl",
      "HTTPS / SSL",
      "Technical",
      c.ssl ? "good" : "bad",
      c.ssl ? "Served over HTTPS" : "Not secured with HTTPS",
      8,
      "Install a TLS certificate and 301-redirect all http:// traffic to https://.",
    ),
  );

  checks.push(
    check(
      "mobile",
      "Mobile friendliness",
      "Technical",
      c.viewport ? "good" : "bad",
      c.viewport ? "Responsive viewport meta present" : "No viewport meta tag",
      8,
      'Add <meta name="viewport" content="width=device-width, initial-scale=1"> and verify the layout on mobile widths.',
    ),
  );

  checks.push(
    check(
      "speed",
      "Page speed signal",
      "Technical",
      c.responseMs < 800 ? "good" : c.responseMs < 2000 ? "warn" : "bad",
      `${c.responseMs}ms response, ${(c.htmlBytes / 1024).toFixed(0)}KB HTML`,
      8,
      "Cut server response time with caching/CDN, compress HTML with gzip or brotli, and defer non-critical scripts.",
    ),
  );

  const noindex = /noindex/i.test(c.robotsMeta ?? "");
  const nofollowMeta = /nofollow/i.test(c.robotsMeta ?? "");
  checks.push(
    check(
      "indexability",
      "Indexability (robots meta)",
      "Technical",
      noindex ? "bad" : nofollowMeta ? "warn" : "good",
      noindex
        ? `Page is blocked from indexing (robots: ${c.robotsMeta})`
        : nofollowMeta
          ? `robots meta sets nofollow (${c.robotsMeta})`
          : c.robotsMeta
            ? `robots: ${c.robotsMeta}`
            : "No robots restrictions — page is indexable",
      9,
      noindex
        ? 'Remove the "noindex" directive from the robots meta tag (or X-Robots-Tag header) so search engines can index this page.'
        : 'Remove "nofollow" from the robots meta so link equity flows to your internal pages.',
    ),
  );

  checks.push(
    check(
      "lang",
      "Language declaration",
      "Technical",
      c.lang ? "good" : "warn",
      c.lang ? `<html lang="${c.lang}">` : "No lang attribute on <html>",
      3,
      'Add a language attribute to the root element, e.g. <html lang="en">, to help search engines and screen readers.',
    ),
  );

  checks.push(
    check(
      "canonical",
      "Canonical URL",
      "Technical",
      c.canonical ? "good" : "warn",
      c.canonical ?? "No canonical tag",
      4,
      'Add <link rel="canonical" href="https://your-page-url"> pointing to the preferred absolute URL of this page.',
    ),
  );

  checks.push(
    check(
      "robots",
      "robots.txt",
      "Technical",
      c.robotsTxt ? "good" : "warn",
      c.robotsTxt ? "robots.txt reachable" : "robots.txt not found",
      3,
      "Publish /robots.txt allowing crawlers and referencing your sitemap with a Sitemap: line.",
    ),
  );

  checks.push(
    check(
      "sitemap",
      "sitemap.xml",
      "Technical",
      c.sitemap ? "good" : "warn",
      c.sitemap ? "sitemap.xml reachable" : "sitemap.xml not found",
      3,
      "Generate /sitemap.xml listing your indexable URLs and submit it in Google Search Console.",
    ),
  );

  checks.push(
    check(
      "social",
      "Open Graph tags",
      "Technical",
      c.ogTags >= 4 ? "good" : c.ogTags >= 1 ? "warn" : "bad",
      `${c.ogTags} Open Graph tags`,
      2,
      "Add og:title, og:description, og:image and og:url so shared links render a rich preview.",
    ),
  );

  checks.push(
    check(
      "internal_links",
      "Internal linking",
      "Links",
      c.links.internal >= 10 ? "good" : c.links.internal >= 3 ? "warn" : "bad",
      `${c.links.internal} internal links`,
      6,
      "Add contextual internal links (10+) to related pages using descriptive anchor text.",
    ),
  );

  checks.push(
    check(
      "external_links",
      "External references",
      "Links",
      c.links.external >= 2 ? "good" : c.links.external >= 1 ? "warn" : "bad",
      `${c.links.external} outbound links`,
      4,
      "Cite two or more authoritative external sources to support your claims.",
    ),
  );

  const emptyLinks = c.links.empty ?? 0;
  checks.push(
    check(
      "empty_links",
      "Broken / empty anchors",
      "Links",
      emptyLinks === 0 ? "good" : emptyLinks <= 3 ? "warn" : "bad",
      emptyLinks === 0 ? "No empty or placeholder links" : `${emptyLinks} anchor(s) with no usable href`,
      4,
      'Replace href="#" and javascript: placeholders with real URLs, or use a <button> when the element is not a link.',
    ),
  );

  const totalWeight = checks.reduce((sum, ch) => sum + ch.weight, 0);
  const earned = checks.reduce((sum, ch) => sum + (ch.points ?? 0), 0);
  const seoScore = Math.round((earned / totalWeight) * 100);

  const SEVERITY: Record<CheckStatus, number> = { bad: 0, warn: 1, good: 2 };
  const issues = checks
    .filter((ch) => ch.status !== "good")
    .sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status] || b.weight - a.weight);

  const categories: CheckCategory[] = ["On-page", "Content", "Technical", "Links"];
  const breakdown: ScoreCategoryBreakdown[] = categories.map((category) => {
    const group = checks.filter((ch) => ch.category === category);
    const weight = group.reduce((s, ch) => s + ch.weight, 0);
    const got = group.reduce((s, ch) => s + (ch.points ?? 0), 0);
    return {
      category,
      weight,
      earned: Number(got.toFixed(1)),
      percent: weight ? Math.round((got / weight) * 100) : 0,
      checks: group.slice().sort((a, b) => b.weight - a.weight),
    };
  });

  const relevance = Math.min(1, (c.topKeywords[0]?.density ?? 0) / 2.5);
  const authoritySignal = Math.min(1, (c.links.internal + c.links.external * 2) / 60);
  const contentSignal = Math.min(1, c.wordCount / 1200);
  const speedSignal = c.responseMs < 800 ? 1 : c.responseMs < 2000 ? 0.6 : 0.25;
  const rankingScore = Math.round(
    Math.min(
      100,
      seoScore * 0.55 + relevance * 15 + authoritySignal * 12 + contentSignal * 10 + speedSignal * 8,
    ),
  );

  return {
    url,
    domain: new URL(c.finalUrl).hostname.replace(/^www\./, ""),
    crawl: c,
    checks,
    seoScore,
    rankingScore,
    issues,
    breakdown,
    totalWeight,
    earnedWeight: Number(earned.toFixed(1)),
  };
}

export async function crawlAndAnalyze(url: string) {
  const c = await crawl(url);
  return analyze(normalizeUrl(url), c);
}