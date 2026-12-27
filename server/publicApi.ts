// server/publicApi.ts
// Public API endpoints for PlanetOfFilms

import { Router, RequestContext } from "./router.js";
import { DatabaseService } from "./db.js";
import { ArticleCategory, CalendarRegion } from "../src/types.js";
import { runSync } from "../sync-wp.mjs";
import crypto from "node:crypto";

// In-memory poll vote tracking by IP + pollId to prevent double-voting
const pollVoters = new Map<string, Set<string>>(); // pollId -> Set of hashed IPs

// Rate limiting for public form submissions (newsletter, contact)
const formRateLimits = new Map<string, number[]>();
function isFormRateLimited(key: string, maxRequests = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const timestamps = (formRateLimits.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    return true;
  }
  timestamps.push(now);
  formRateLimits.set(key, timestamps);
  return false;
}

const SUPPORTED_TRANSLATE_LANGS = new Set(["fr", "es", "de", "hi", "ja", "ar", "pt", "it", "ko"]);
const translationCache = new Map<string, string>();
const MAX_TRANSLATION_CACHE = 15000;

async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<Response | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0" },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function tryGoogleTranslate(clean: string, targetLang: string, client: "gtx" | "dict-chrome-ex"): Promise<string | null> {
  const url = `https://translate.googleapis.com/translate_a/single?client=${client}&sl=en&tl=${encodeURIComponent(
    targetLang
  )}&dt=t&q=${encodeURIComponent(clean)}`;
  const resp = await fetchWithTimeout(url, 6000);
  if (!resp || !resp.ok) return null;
  try {
    const data = await resp.json();
    const segments = Array.isArray(data?.[0]) ? data[0] : [];
    const translated = segments
      .map((seg: unknown) => (Array.isArray(seg) ? String(seg[0] || "") : ""))
      .join("")
      .trim();
    if (!translated || translated.toLowerCase() === clean.toLowerCase()) return null;
    return translated;
  } catch {
    return null;
  }
}

async function tryMyMemoryTranslate(clean: string, targetLang: string): Promise<string | null> {
  if (clean.length > 500) return null;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|${encodeURIComponent(
    targetLang
  )}`;
  const resp = await fetchWithTimeout(url, 6000);
  if (!resp || !resp.ok) return null;
  try {
    const data = await resp.json();
    const translated = typeof data?.responseData?.translatedText === "string"
      ? data.responseData.translatedText.trim()
      : "";
    if (!translated || translated.toLowerCase() === clean.toLowerCase()) return null;
    return translated;
  } catch {
    return null;
  }
}

async function translateSingleText(text: string, targetLang: string): Promise<string> {
  const clean = text.trim();
  if (!clean || clean.length > 2000) return text;
  const cacheKey = `${targetLang}::${clean}`;
  const cached = translationCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const translated =
    (await tryGoogleTranslate(clean, targetLang, "gtx")) ||
    (await tryGoogleTranslate(clean, targetLang, "dict-chrome-ex")) ||
    (await tryMyMemoryTranslate(clean, targetLang));

  if (!translated) return text;

  // Preserve original leading/trailing whitespace so inline DOM spacing stays intact
  const leadingMatch = text.match(/^\s*/)?.[0] || "";
  const trailingMatch = text.match(/\s*$/)?.[0] || "";
  const finalText = `${leadingMatch}${translated}${trailingMatch}`;

  if (translationCache.size >= MAX_TRANSLATION_CACHE) {
    const firstKey = translationCache.keys().next().value;
    if (firstKey) translationCache.delete(firstKey);
  }
  translationCache.set(cacheKey, finalText);
  return finalText;
}

async function translateBatch(texts: string[], targetLang: string): Promise<string[]> {
  const results = new Array<string>(texts.length);
  const CONCURRENCY = 8;
  let idx = 0;

  async function worker() {
    while (idx < texts.length) {
      const current = idx++;
      results[current] = await translateSingleText(texts[current], targetLang);
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, texts.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

export function registerPublicApiRoutes(router: Router, db: DatabaseService) {
  // ─── BACKGROUND 10-MINUTE AUTO-SYNC ON TRAFFIC ────────
  let lastAutoSyncTime = 0;
  let isSyncing = false;
  const TEN_MINUTES_MS = 10 * 60 * 1000;

  function maybeTriggerAutoSync() {
    const now = Date.now();
    if (now - lastAutoSyncTime > TEN_MINUTES_MS && !isSyncing) {
      lastAutoSyncTime = now;
      isSyncing = true;
      runSync(db)
        .then((res) => {
          console.log(`[Auto-Sync] Background 10-minute check completed: ${res?.newPostsCount || 0} new posts.`);
        })
        .catch((err) => {
          console.warn("[Auto-Sync] Background check warning:", err.message);
        })
        .finally(() => {
          isSyncing = false;
        });
    }
  }

  // ─── CRON / AUTOMATED SYNC (WordPress 10-Minute Sync) ───
  const handleCronSync = async (ctx: RequestContext) => {
    try {
      const result = await runSync(db);
      ctx.json(
        {
          success: true,
          message: "WordPress 10-minute auto-sync executed successfully",
          syncedAt: new Date().toISOString(),
          totalArticles: db.getAllArticles().length,
          syncDetails: result,
        },
        200,
        { "Cache-Control": "no-cache, no-store" }
      );
    } catch (err: any) {
      console.error("[Cron Sync] Error during sync:", err.message);
      ctx.json({ success: false, error: err.message }, 500);
    }
  };

  router.get("/api/cron/sync", handleCronSync);
  router.post("/api/cron/sync", handleCronSync);

  // ─── UNIFIED SEARCH (HEADLINE-ONLY + AUTHORS + MOVIES + WEB STORIES) ───
  router.get("/api/search", async (ctx: RequestContext) => {
    await db.syncRecentFromPostgres();
    const q = String(ctx.query.q || ctx.query.search || "").trim();
    const rawMode = String(ctx.query.mode || "headline").toLowerCase();
    const mode: "headline" | "full" = rawMode === "full" ? "full" : "headline";
    const limit = ctx.query.limit ? parseInt(ctx.query.limit, 10) : 20;

    const result = db.unifiedSearch(q, mode, limit);
    ctx.json(result, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // ─── ARTICLES ─────────────────────────────────────────

  // List articles (Paginated, excludes heavy HTML content; public only shows published)
  const handleListArticles = async (ctx: RequestContext) => {
    maybeTriggerAutoSync();
    await db.syncRecentFromPostgres();
    const { page, limit, category, subcategory, section, tag, authorId, search, mode, searchMode, isHero, isTrending, isEditorPick, sort } = ctx.query;
    const rawMode = String(mode || searchMode || "headline").toLowerCase();
    const resolvedSearchMode: "headline" | "full" = rawMode === "full" ? "full" : "headline";

    const result = db.getArticles({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      category: category as ArticleCategory,
      subcategory,
      section: section as any,
      tag,
      authorId,
      search,
      searchMode: search ? resolvedSearchMode : undefined,
      isHero: isHero !== undefined ? isHero === "true" : undefined,
      isTrending: isTrending !== undefined ? isTrending === "true" : undefined,
      isEditorPick: isEditorPick !== undefined ? isEditorPick === "true" : undefined,
      sort: sort as any,
    });

    ctx.json(result, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  };

  router.get("/api/articles", handleListArticles);
  router.get("/api/posts", handleListArticles);

  // Trending articles
  router.get("/api/articles/trending", (ctx: RequestContext) => {
    const result = db.getArticles({ isTrending: true, limit: 10 });
    ctx.json(result.items, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // Hero article
  router.get("/api/articles/hero", (ctx: RequestContext) => {
    const result = db.getArticles({ isHero: true, limit: 1 });
    const hero = result.items[0] || null;
    ctx.json(hero, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // Related posts (Elasticsearch + keyword/tag relevance fallback)
  const handleRelatedPosts = async (ctx: RequestContext) => {
    const slug = ctx.params.slug;
    const limit = ctx.query.limit ? parseInt(ctx.query.limit, 10) : 6;
    const related = await db.getRelatedArticlesAsync(slug, limit);
    ctx.json(related, 200, { "Cache-Control": "public, max-age=180" });
  };

  router.get("/api/articles/:slug/related", handleRelatedPosts);
  router.get("/api/posts/:slug/related", handleRelatedPosts);

  // Article detail (includes full HTML content & author info)
  router.get("/api/articles/:slug", async (ctx: RequestContext) => {
    const slug = ctx.params.slug;
    const article = await db.getArticleBySlugOrIdFresh(slug);

    if (!article) {
      ctx.status(404).json({ error: "Article not found", slug });
      return;
    }

    // Increment views safely in memory without blocking
    article.views = (article.views || 0) + 1;

    const allAuthors = db.getAuthors();
    const author = allAuthors.find((a) => a.id === article.authorId) || null;
    const coAuthors = Array.isArray(article.coAuthorIds)
      ? article.coAuthorIds
          .map((coId) => allAuthors.find((a) => a.id === coId))
          .filter(Boolean)
      : [];
    const related = await db.getRelatedArticlesAsync(article.slug, 6);

    ctx.json({ ...article, author, coAuthors, related }, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // ─── MOVIE CALENDAR ───────────────────────────────────

  // List movies (filter by region, genre, search, status, sort)
  router.get("/api/calendar", (ctx: RequestContext) => {
    const { page, limit, region, genre, search, status, sort } = ctx.query;

    const result = db.getCalendar({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 500,
      region: region as CalendarRegion,
      genre,
      search,
      status: status as any,
      sort: sort as any,
    });

    ctx.json(result, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // Movie detail
  router.get("/api/calendar/:slug", (ctx: RequestContext) => {
    const slug = ctx.params.slug;
    const movie = db.getMovieBySlug(slug) || db.getMovieById(slug);

    if (!movie) {
      ctx.status(404).json({ error: "Movie not found", slug });
      return;
    }

    ctx.json(movie, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // ─── TAXONOMIES & METADATA ───────────────────────────

  router.get("/api/authors", (ctx: RequestContext) => {
    ctx.json(db.getAuthors(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/categories", (ctx: RequestContext) => {
    ctx.json(db.getCategories(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/tags", (ctx: RequestContext) => {
    const q = ctx.query.q || "";
    const limit = ctx.query.limit ? parseInt(ctx.query.limit, 10) : 50;
    ctx.json(db.getTagsWithCounts(q).slice(0, limit), 200, { "Cache-Control": "public, max-age=120" });
  });

  router.get("/api/menus", (ctx: RequestContext) => {
    ctx.json(db.getMenus(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/homepage-sections", (ctx: RequestContext) => {
    ctx.json(db.getHomepageSections(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/festivals-awards", (ctx: RequestContext) => {
    ctx.json(db.getFestivalsAwards(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/web-stories", (ctx: RequestContext) => {
    const published = db.getWebStories().filter((s) => (s.status || "published") === "published");
    ctx.json(published, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/web-stories/:slug", (ctx: RequestContext) => {
    const story = db.getWebStoryBySlugOrId(ctx.params.slug);
    if (!story || (story.status && story.status !== "published")) {
      ctx.status(404).json({ error: "Web story not found" });
      return;
    }
    ctx.json(story, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/web-stories/:slug/amp", (ctx: RequestContext) => {
    const story = db.getWebStoryBySlugOrId(ctx.params.slug);
    if (!story || (story.status && story.status !== "published")) {
      ctx.status(404).text("Web story not found");
      return;
    }
    const esc = (s: string) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const baseUrl = (process.env.BASE_URL || "https://planet-of-films.vercel.app").replace(/\/+$/, "");
    const absUrl = (u?: string | null, fallback = `${baseUrl}/movie_collage.png`) => {
      const raw = String(u || "").trim();
      if (!raw) return fallback;
      if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
      return `${baseUrl}${raw.startsWith("/") ? "" : "/"}${raw}`;
    };
    const safeCssColor = (c?: string, fallback = "#0E0E0E") => {
      const raw = String(c || "").trim();
      return /^#[0-9a-fA-F]{3,8}$/.test(raw) || /^[a-zA-Z]{3,20}$/.test(raw) ? raw : fallback;
    };
    const safeFont = (f?: string) => {
      const raw = String(f || "Roboto").replace(/[^a-zA-Z0-9 -]/g, "").trim();
      return raw || "Roboto";
    };
    const slides =
      story.slides && story.slides.length > 0
        ? story.slides
        : [
            {
              id: "cover",
              imageUrl: story.posterUrl || "/movie_collage.png",
              heading: story.title,
              text: "Planet of Films Visual Story",
              kicker: "Web Story",
              ctaLabel: "Read More",
              ctaUrl: baseUrl,
              bgColor: "#0E0E0E",
              textColor: "#FFFFFF",
            },
          ];

    const customCssParts: string[] = [
      "amp-story { font-family: 'Roboto', sans-serif; color: #FFFFFF; }",
      "amp-img.cover-img img { object-fit: cover; }",
      ".framed-layer { padding: 18px 24px 0; align-content: start; }",
      ".framed-img { border-radius: 4px; max-height: 66vh; overflow: hidden; }",
      ".kicker { color: #C5A059; font-size: 12px; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; }",
      ".cta-btn { display: inline-block; background: #C5A059; color: #0E0E0E; padding: 10px 22px; font-weight: 700; text-decoration: none; border-radius: 4px; }",
      ".text-layer-base { padding: 24px; }",
      ".slide-h1 { line-height: 1.25; margin: 6px 0; font-weight: 800; }",
      ".slide-p { font-size: 15px; line-height: 1.5; margin: 0; }",
    ];

    const pagesHtml = slides
      .map((sl, idx) => {
        const isFramedTop = sl.mediaFrame === "framed-top";
        const alignContent = isFramedTop
          ? "end"
          : sl.layout === "top-headline"
            ? "start"
            : sl.layout === "center-spotlight" || sl.layout === "quote-editorial"
              ? "center"
              : "end";
        const textAlign = sl.textAlign || (sl.layout === "center-spotlight" || sl.layout === "quote-editorial" ? "center" : "left");
        const headingSize = sl.fontSize === "lg" ? "30px" : sl.fontSize === "sm" ? "20px" : "24px";
        const overlayAlpha = isFramedTop ? 0 : Math.min(0.95, Math.max(0, (sl.overlayOpacity ?? 80) / 100));
        const bgClr = safeCssColor(sl.bgColor, "#0E0E0E");
        const txtClr = safeCssColor(sl.textColor, "#FFFFFF");
        const bodyClr = safeCssColor(sl.bodyColor || sl.textColor, "#FFFFFF");
        const fontFam = safeFont(sl.fontFamily);
        const sIdx = idx + 1;

        customCssParts.push(
          `.p-${sIdx} { background: ${bgClr}; font-family: '${fontFam}', sans-serif; }`,
          `.bg-${sIdx} { background: ${bgClr}; }`,
          `.txt-${sIdx} { align-content:${alignContent}; text-align:${textAlign}; color:${txtClr}; background:${
            isFramedTop
              ? "transparent"
              : `linear-gradient(to top, rgba(0,0,0,${overlayAlpha}), rgba(0,0,0,${(overlayAlpha * 0.45).toFixed(2)}) 55%, rgba(0,0,0,${(overlayAlpha * 0.25).toFixed(2)}))`
          }; }`,
          `.h-${sIdx} { font-size: ${headingSize}; color: ${txtClr}; }`,
          `.b-${sIdx} { color: ${bodyClr}; }`
        );

        const safeCtaUrl = sl.ctaUrl ? absUrl(sl.ctaUrl, baseUrl) : "";
        // AMP Web Stories spec prohibits amp-story-cta-layer on the very first page
        const ctaMarkup =
          idx > 0 && sl.ctaLabel && safeCtaUrl
            ? `<amp-story-cta-layer><a href="${esc(safeCtaUrl)}" class="cta-btn">${esc(sl.ctaLabel)}</a></amp-story-cta-layer>`
            : "";

        const anim = sl.animation || "fade-in";
        const bgId = `anim-bg-${sIdx}`;
        const txtId = `anim-txt-${sIdx}`;
        const ampAnimJson: any[] = [];
        if (anim !== "none") {
          ampAnimJson.push({
            selector: `#${bgId}`,
            keyframes: { transform: [anim === "zoom-in" || anim === "pulse" ? "scale(2.2)" : "scale(1.35)", "scale(1)"] },
            delay: 0,
            duration: 2000,
            easing: "cubic-bezier(.3,0,.55,1)",
            fill: "forwards",
          });
          const textKf =
            anim === "fly-in-bottom"
              ? { opacity: [0, 1], transform: ["translate3d(0, 60px, 0)", "translate3d(0, 0, 0)"] }
              : anim === "fly-in-left"
                ? { opacity: [0, 1], transform: ["translate3d(-70px, 0, 0)", "translate3d(0, 0, 0)"] }
                : anim === "zoom-in" || anim === "pulse"
                  ? { opacity: [0, 1], transform: ["scale(0.8)", "scale(1)"] }
                  : { opacity: [0, 1] };
          ampAnimJson.push({
            selector: `#${txtId}`,
            keyframes: textKf,
            delay: 350,
            duration: 700,
            easing: "cubic-bezier(0.4, 0.4, 0.0, 1)",
            fill: "both",
          });
        }
        const ampAnimTag =
          ampAnimJson.length > 0
            ? `<amp-story-animation layout="nodisplay" trigger="visibility"><script type="application/json">${JSON.stringify(ampAnimJson)}</script></amp-story-animation>`
            : "";

        return `
    <amp-story-page id="slide-${sIdx}" class="p-${sIdx}" auto-advance-after="${Math.min(20, Math.max(3, Number(sl.durationSec) || 6))}s">
      <amp-story-grid-layer template="fill" class="bg-${sIdx}">
        ${
          !isFramedTop && sl.imageUrl
            ? `<amp-img id="${bgId}" src="${esc(absUrl(sl.imageUrl))}" class="cover-img" width="720" height="1280" layout="responsive" alt="${esc(sl.heading || story.title)}"></amp-img>`
            : ""
        }
      </amp-story-grid-layer>
      ${
        isFramedTop && sl.imageUrl
          ? `<amp-story-grid-layer template="vertical" class="framed-layer">
              <amp-img id="${bgId}" src="${esc(absUrl(sl.imageUrl))}" class="cover-img framed-img" width="720" height="1080" layout="responsive" alt="${esc(sl.heading || story.title)}"></amp-img>
            </amp-story-grid-layer>`
          : ""
      }
      <amp-story-grid-layer id="${txtId}" template="vertical" class="text-layer-base txt-${sIdx}">
        ${!isFramedTop && sl.kicker ? `<span class="kicker">${esc(sl.kicker)}</span>` : ""}
        <h1 class="slide-h1 h-${sIdx}">${esc(sl.heading || story.title)}</h1>
        ${sl.text ? `<p class="slide-p b-${sIdx}">${esc(sl.text)}</p>` : ""}
      </amp-story-grid-layer>
      ${ampAnimTag}
      ${ctaMarkup}
    </amp-story-page>`;
      })
      .join("\n");

    const ampHtml = `<!doctype html>
<html ⚡ lang="en">
<head>
  <meta charset="utf-8">
  <title>${esc(story.title)} — Planet of Films</title>
  <link rel="canonical" href="${esc(`${baseUrl}/web-stories/${story.slug}`)}">
  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1">
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
  <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
  <style amp-custom>
    ${customCssParts.join("\n    ")}
  </style>
</head>
<body>
  <amp-story standalone title="${esc(story.title)}" publisher="${esc(story.publisherName || "Planet of Films")}" publisher-logo-src="${esc(`${baseUrl}/pof-logo.png`)}" poster-portrait-src="${esc(absUrl(story.posterUrl))}">
${pagesHtml}
  </amp-story>
</body>
</html>`;
    ctx.text(ampHtml, 200, "text/html; charset=utf-8", { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/home-config", (ctx: RequestContext) => {
    ctx.json(db.getHomeConfig(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/ott-listings", (ctx: RequestContext) => {
    ctx.json(db.getOttListings(), 200, { "Cache-Control": "public, max-age=300" });
  });

  router.get("/api/pages/:slug", (ctx: RequestContext) => {
    const page = db.getPageBySlug(ctx.params.slug);
    if (!page) {
      ctx.status(404).json({ error: "Page not found" });
      return;
    }
    ctx.json(page, 200, { "Cache-Control": "public, max-age=300" });
  });

  // ─── POLLS & INTERACTION ─────────────────────────────

  router.get("/api/polls", (ctx: RequestContext) => {
    ctx.json(db.getPolls(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/polls/:id", (ctx: RequestContext) => {
    const poll = db.getPollById(ctx.params.id);
    if (!poll) {
      ctx.status(404).json({ error: "Poll not found" });
      return;
    }
    ctx.json(poll, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/polls/:id/vote", async (ctx: RequestContext) => {
    const pollId = ctx.params.id;
    const optionId = ctx.body?.optionId;

    if (!optionId) {
      ctx.status(400).json({ error: "Option ID is required." });
      return;
    }

    // IP voter deduplication
    const clientIp = (ctx.req.headers["x-forwarded-for"] as string)?.split(",")[0].trim() ||
      ctx.req.socket.remoteAddress || "127.0.0.1";

    let voters = pollVoters.get(pollId);
    if (!voters) {
      voters = new Set<string>();
      pollVoters.set(pollId, voters);
    }

    if (voters.has(clientIp)) {
      ctx.status(400).json({ error: "You have already voted in this poll." });
      return;
    }

    const updatedPoll = await db.castPollVote(pollId, optionId);
    if (!updatedPoll) {
      ctx.status(400).json({ error: "Unable to cast vote. Poll may be closed or invalid." });
      return;
    }

    voters.add(clientIp);
    ctx.json(updatedPoll);
  });

  // ─── NEWSLETTER & CONTACT ────────────────────────────

  router.post("/api/newsletter", async (ctx: RequestContext) => {
    const clientIp = (ctx.req.headers["x-forwarded-for"] as string)?.split(",")[0].trim() ||
      ctx.req.socket.remoteAddress || "127.0.0.1";

    if (isFormRateLimited(`newsletter_${clientIp}`, 5, 10 * 60 * 1000)) {
      ctx.status(429).json({ error: "Too many subscription attempts. Please wait a few minutes." });
      return;
    }

    const email = ctx.body?.email?.trim();
    // Honeypot spam check
    if (ctx.body?.website_url_hp) {
      ctx.json({ success: true, message: "Thank you for subscribing!" });
      return;
    }

    const result = await db.subscribeNewsletter(email, {
      source: ctx.body?.source ? String(ctx.body.source) : "Website Newsletter",
      page: ctx.body?.page ? String(ctx.body.page) : "/",
    });
    if (!result.success) {
      ctx.status(400).json(result);
      return;
    }
    ctx.json(result, 201);
  });

  router.post("/api/contact", async (ctx: RequestContext) => {
    const clientIp = (ctx.req.headers["x-forwarded-for"] as string)?.split(",")[0].trim() ||
      ctx.req.socket.remoteAddress || "127.0.0.1";

    if (isFormRateLimited(`contact_${clientIp}`, 5, 10 * 60 * 1000)) {
      ctx.status(429).json({ error: "Too many contact submissions. Please wait a few minutes." });
      return;
    }

    const { name, email, mobile, message, hp_field } = ctx.body || {};
    // Honeypot spam defense
    if (hp_field) {
      ctx.json({ success: true, message: "Message received." });
      return;
    }

    if (!name || !email || !message) {
      ctx.status(400).json({ error: "Name, email, and message are required." });
      return;
    }

    db.addAuditLog(
      "contact_submission",
      "contact",
      `Inquiry from ${name} (${email}): "${message.slice(0, 100)}..."`
    );
    await db.persist();

    ctx.json({ success: true, message: "Thank you for contacting Planet of Films! We will get back to you soon." });
  });

  // ─── SEO: ROBOTS.TXT & XML SITEMAPS ───────────────────

  router.get("/robots.txt", (ctx: RequestContext) => {
    const base = db.getSitemapSummary().state.baseUrl;
    const content = `User-agent: Googlebot
Allow: /
Allow: /api/web-stories/
Disallow: /admin
Disallow: /admin/
Disallow: /editorial-vault
Disallow: /editorial-vault/
Disallow: /api/admin/

User-agent: Googlebot-News
Allow: /
Disallow: /admin
Disallow: /editorial-vault
Disallow: /api/admin/

User-agent: Googlebot-Image
Allow: /
Disallow: /admin
Disallow: /editorial-vault
Disallow: /api/admin/

User-agent: *
Allow: /
Allow: /api/web-stories/
Disallow: /admin
Disallow: /admin/
Disallow: /editorial-vault
Disallow: /editorial-vault/
Disallow: /api/admin/
Disallow: /api/

Sitemap: ${base}/sitemap.xml
Sitemap: ${base}/sitemap_index.xml
Sitemap: ${base}/post-sitemap.xml
Sitemap: ${base}/news-sitemap.xml
Sitemap: ${base}/web-stories-sitemap.xml
`;
    ctx.text(content, 200, "text/plain; charset=utf-8", { "Cache-Control": "public, max-age=86400" });
  });

  router.get("/.well-known/security.txt", (ctx: RequestContext) => {
    const base = db.getSitemapSummary().state.baseUrl;
    const content = `Contact: ${base}/contact
Expires: 2027-12-31T23:59:59.000Z
Preferred-Languages: en
Canonical: ${base}/.well-known/security.txt
Policy: ${base}/privacy-policy
`;
    ctx.text(content, 200, "text/plain; charset=utf-8", { "Cache-Control": "public, max-age=86400" });
  });

  const xmlCacheHeader = { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" };

  router.get("/sitemap.xml", (ctx: RequestContext) => {
    const xml = db.getSitemapXmlByType("main") || "";
    ctx.text(xml, 200, "application/xml; charset=utf-8", xmlCacheHeader);
  });

  router.get("/sitemap_index.xml", (ctx: RequestContext) => {
    const xml = db.getSitemapXmlByType("index") || "";
    ctx.text(xml, 200, "application/xml; charset=utf-8", xmlCacheHeader);
  });

  router.get("/sitemap-index.xml", (ctx: RequestContext) => {
    const xml = db.getSitemapXmlByType("index") || "";
    ctx.text(xml, 200, "application/xml; charset=utf-8", xmlCacheHeader);
  });

  router.get("/post-sitemap.xml", (ctx: RequestContext) => {
    const xml = db.getSitemapXmlByType("posts") || "";
    ctx.text(xml, 200, "application/xml; charset=utf-8", xmlCacheHeader);
  });

  // Google News Sitemap (latest published news & cinema articles)
  router.get("/news-sitemap.xml", (ctx: RequestContext) => {
    const xml = db.getSitemapXmlByType("news") || "";
    ctx.text(xml, 200, "application/xml; charset=utf-8", xmlCacheHeader);
  });

  // Google Web Stories Sitemap
  router.get("/web-stories-sitemap.xml", (ctx: RequestContext) => {
    const xml = db.getSitemapXmlByType("stories") || "";
    ctx.text(xml, 200, "application/xml; charset=utf-8", xmlCacheHeader);
  });

  // Individual automatic XML sitemap per post: /post-sitemap/:slugXml (e.g. /post-sitemap/my-post.xml)
  router.get("/post-sitemap/:slugXml", (ctx: RequestContext) => {
    const rawParam = decodeURIComponent(ctx.params.slugXml || "");
    const cleanSlug = rawParam.replace(/\.xml$/i, "");
    const xml = db.getSitemapXmlByType("single", cleanSlug);
    if (!xml) {
      ctx.text(`<?xml version="1.0" encoding="UTF-8"?><error>Sitemap not found for post</error>`, 404, "application/xml; charset=utf-8");
      return;
    }
    ctx.text(xml, 200, "application/xml; charset=utf-8", xmlCacheHeader);
  });

  // Batch site-wide dynamic translation endpoint (Google Translate proxy + server LRU cache)
  router.post("/api/translate", async (ctx: RequestContext) => {
    const body = ctx.body || {};
    const targetLang = String(body.targetLang || "").trim().toLowerCase();
    const rawTexts: unknown[] = Array.isArray(body.texts) ? body.texts : [];

    if (!targetLang || targetLang === "en") {
      return ctx.json({
        targetLang: "en",
        translations: rawTexts.map((t) => String(t ?? "")),
      });
    }

    if (!SUPPORTED_TRANSLATE_LANGS.has(targetLang)) {
      return ctx.json({ error: "Unsupported target language." }, 400);
    }

    const texts = rawTexts.slice(0, 80).map((t) => String(t ?? ""));
    if (texts.length === 0) {
      return ctx.json({ targetLang, translations: [] });
    }

    const translations = await translateBatch(texts, targetLang);
    ctx.json({ targetLang, translations });
  });

  // Public Ad Slots configuration
  router.get("/api/ads", (ctx: RequestContext) => {
    ctx.json(db.getAdSlots(), 200, { "Cache-Control": "public, max-age=60" });
  });

const ipGeoCache = new Map<string, { country: string; countryCode: string; city?: string; ts: number }>();
const IP_GEO_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_IP_GEO_CACHE = 5000;

function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^::ffff:/i, "").trim();
  if (!ip) return true;
  return /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1$|fc00:|fd00:|fe80:)/i.test(ip);
}

async function resolveGeoFromIp(rawIp: string): Promise<{ country: string; countryCode: string; city?: string } | null> {
  const cleanIp = rawIp.replace(/^::ffff:/i, "").trim();
  if (!cleanIp || isPrivateIp(cleanIp)) return null;

  const cached = ipGeoCache.get(cleanIp);
  if (cached && Date.now() - cached.ts < IP_GEO_TTL_MS) {
    return { country: cached.country, countryCode: cached.countryCode, city: cached.city };
  }

  const fetchJsonQuick = async (url: string) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  let result: { country: string; countryCode: string; city?: string } | null = null;

  // Provider 1: ipwho.is (free HTTPS, fast, returns country + code + city)
  const d1 = await fetchJsonQuick(`https://ipwho.is/${encodeURIComponent(cleanIp)}`);
  if (d1 && d1.success !== false && d1.country_code && /^[A-Z]{2}$/i.test(d1.country_code)) {
    result = {
      country: String(d1.country || d1.country_code).slice(0, 60),
      countryCode: String(d1.country_code).toUpperCase(),
      city: d1.city ? String(d1.city).slice(0, 80) : undefined,
    };
  }

  // Provider 2 fallback: ip-api.com (free)
  if (!result) {
    const d2 = await fetchJsonQuick(`http://ip-api.com/json/${encodeURIComponent(cleanIp)}?fields=status,country,countryCode,city`);
    if (d2 && d2.status === "success" && d2.countryCode && /^[A-Z]{2}$/i.test(d2.countryCode)) {
      result = {
        country: String(d2.country || d2.countryCode).slice(0, 60),
        countryCode: String(d2.countryCode).toUpperCase(),
        city: d2.city ? String(d2.city).slice(0, 80) : undefined,
      };
    }
  }

  if (result) {
    if (ipGeoCache.size >= MAX_IP_GEO_CACHE) {
      const firstKey = ipGeoCache.keys().next().value;
      if (firstKey) ipGeoCache.delete(firstKey);
    }
    ipGeoCache.set(cleanIp, { ...result, ts: Date.now() });
  }
  return result;
}

  // Lightweight GA4-Style Pageview, Channel, Tech & Engagement Tracker
  router.post("/api/analytics/pageview", async (ctx: RequestContext) => {
    const body = ctx.body || {};
    const pathVal = String(body.path || "/").slice(0, 240);
    const pageVal = String(body.page || "home").slice(0, 64);

    // Never count admin vault traffic as public website traffic
    if (
      pageVal === "admin" ||
      pathVal.startsWith("/admin") ||
      pathVal.startsWith("/editorial-vault")
    ) {
      ctx.json({ tracked: false, ignored: "admin" }, 200, { "Cache-Control": "no-store" });
      return;
    }

    const titleVal = body.title ? String(body.title).replace(/\s*\|\s*Planet of Films\s*$/i, "").slice(0, 140) : undefined;
    const catVal = body.category ? String(body.category).slice(0, 64) : undefined;
    const slugVal = body.slug ? String(body.slug).slice(0, 160) : undefined;
    const refRaw = String(body.referrer || ctx.req.headers.referer || "").trim();
    const refLower = refRaw.toLowerCase();
    const uaRaw = String(ctx.req.headers["user-agent"] || "");
    const ua = uaRaw.toLowerCase();

    const ip =
      (ctx.req.headers["cf-connecting-ip"] as string)?.trim() ||
      (ctx.req.headers["x-real-ip"] as string)?.trim() ||
      (ctx.req.headers["x-forwarded-for"] as string)?.split(",")[0].trim() ||
      ctx.req.socket.remoteAddress ||
      "127.0.0.1";

    const rawClientVid = typeof body.visitorId === "string" ? body.visitorId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) : "";
    const visitorId = rawClientVid
      ? `v_${crypto.createHash("sha256").update(rawClientVid).digest("hex").slice(0, 14)}`
      : crypto.createHash("sha256").update(`${ip}|${ua}`).digest("hex").slice(0, 16);
    const sessionId = typeof body.sessionId === "string"
      ? body.sessionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
      : undefined;

    const device: "desktop" | "mobile" | "tablet" =
      /ipad|tablet|playbook|silk/.test(ua)
        ? "tablet"
        : /mobile|iphone|ipod|android|blackberry|opera mini/.test(ua)
        ? "mobile"
        : "desktop";

    // Browser detection
    let browser = "Other";
    if (/edg\//.test(ua)) browser = "Edge";
    else if (/opr\/|opera/.test(ua)) browser = "Opera";
    else if (/samsungbrowser/.test(ua)) browser = "Samsung Internet";
    else if (/firefox|fxios/.test(ua)) browser = "Firefox";
    else if (/chrome|crios/.test(ua)) browser = "Chrome";
    else if (/safari/.test(ua)) browser = "Safari";

    // OS detection
    let os = "Other";
    if (/windows/.test(ua)) os = "Windows";
    else if (/iphone|ipad|ipod|ios/.test(ua)) os = "iOS";
    else if (/android/.test(ua)) os = "Android";
    else if (/mac os x|macintosh/.test(ua)) os = "macOS";
    else if (/cros/.test(ua)) os = "ChromeOS";
    else if (/linux/.test(ua)) os = "Linux";

    // UTM Campaign tracking
    const utmSource = body.utmSource ? String(body.utmSource).trim().slice(0, 60) : "";
    const utmCampaign = body.utmCampaign ? String(body.utmCampaign).trim().slice(0, 80) : "";
    const language = body.language ? String(body.language).trim().slice(0, 16) : undefined;

    // Real Geo-location detection from edge/proxy headers (Vercel, Cloudflare, CloudFront, Nginx GeoIP)
    const rawCountryHeader = String(
      ctx.req.headers["x-vercel-ip-country"] ||
      ctx.req.headers["cf-ipcountry"] ||
      ctx.req.headers["cloudfront-viewer-country"] ||
      ctx.req.headers["x-country-code"] ||
      ctx.req.headers["x-geo-country"] ||
      ctx.req.headers["geoip-country-code"] ||
      ""
    ).trim().toUpperCase();

    const isValidIso = /^[A-Z]{2}$/.test(rawCountryHeader) && rawCountryHeader !== "XX" && rawCountryHeader !== "T1";
    let countryCode = isValidIso ? rawCountryHeader : "LOCAL";
    let country = "Local / Direct";
    let city: string | undefined;

    const rawCityHeader = String(
      ctx.req.headers["x-vercel-ip-city"] ||
      ctx.req.headers["cf-ipcity"] ||
      ctx.req.headers["x-geo-city"] ||
      ""
    ).trim();
    if (rawCityHeader) {
      try {
        city = decodeURIComponent(rawCityHeader).slice(0, 80);
      } catch {
        city = rawCityHeader.slice(0, 80);
      }
    }

    if (isValidIso) {
      try {
        const displayNames = new Intl.DisplayNames(["en"], { type: "region" });
        country = displayNames.of(rawCountryHeader) || rawCountryHeader;
      } catch {
        country = rawCountryHeader;
      }
    } else if (!isPrivateIp(ip)) {
      // Fallback: real cached IP-to-Country lookup (Hostinger hcdn often omits geo headers)
      const geo = await resolveGeoFromIp(ip);
      if (geo) {
        country = geo.country;
        countryCode = geo.countryCode;
        if (!city && geo.city) city = geo.city;
      } else {
        countryCode = "UNK";
        country = "Other Region";
      }
    }

    // GA4 Default Channel Grouping + Referrer Source
    let source = "Direct";
    let channel = "Direct";
    if (utmSource) {
      source = utmSource;
      const m = String(body.utmMedium || "").toLowerCase();
      channel = m.includes("email") || m.includes("newsletter")
        ? "Email"
        : m.includes("social")
        ? "Organic Social"
        : m.includes("cpc") || m.includes("paid")
        ? "Paid Campaign"
        : "Campaign";
    } else if (refLower.includes("google.")) {
      source = "Google Search";
      channel = "Organic Search";
    } else if (refLower.includes("bing.") || refLower.includes("yahoo.") || refLower.includes("duckduckgo.") || refLower.includes("yandex.")) {
      source = refLower.includes("bing.") ? "Bing" : refLower.includes("duckduckgo.") ? "DuckDuckGo" : "Search Engine";
      channel = "Organic Search";
    } else if (refLower.includes("facebook.") || refLower.includes("fb.com") || refLower.includes("m.facebook")) {
      source = "Facebook";
      channel = "Organic Social";
    } else if (refLower.includes("twitter.") || refLower.includes("t.co") || refLower.includes("x.com")) {
      source = "X (Twitter)";
      channel = "Organic Social";
    } else if (refLower.includes("instagram.")) {
      source = "Instagram";
      channel = "Organic Social";
    } else if (refLower.includes("linkedin.")) {
      source = "LinkedIn";
      channel = "Organic Social";
    } else if (refLower.includes("whatsapp.") || refLower.includes("wa.me")) {
      source = "WhatsApp";
      channel = "Organic Social";
    } else if (refLower.includes("telegram.") || refLower.includes("t.me")) {
      source = "Telegram";
      channel = "Organic Social";
    } else if (refLower.includes("youtube.") || refLower.includes("youtu.be")) {
      source = "YouTube";
      channel = "Organic Social";
    } else if (
      refLower &&
      !refLower.includes("localhost") &&
      !refLower.includes("127.0.0.1") &&
      !refLower.includes("planetoffilms.com") &&
      !refLower.includes("vercel.app")
    ) {
      try {
        source = new URL(refRaw).hostname.replace(/^www\./, "").slice(0, 60);
      } catch {
        source = "Referral";
      }
      channel = "Referral";
    }

    db.recordPageView({
      path: pathVal,
      title: titleVal,
      page: pageVal,
      category: catVal,
      slug: slugVal,
      source,
      channel,
      campaign: utmCampaign || undefined,
      browser,
      os,
      language,
      country,
      countryCode,
      city,
      device,
      visitorId,
      sessionId,
    });

    ctx.json({ tracked: true }, 200, { "Cache-Control": "no-store" });
  });

  // Real Engagement Time Beacon (Active Reading Seconds)
  router.post("/api/analytics/engagement", (ctx: RequestContext) => {
    const body = ctx.body || {};
    const durationSec = Number(body.durationSec || 0);
    if (!durationSec || durationSec < 1) {
      ctx.json({ ok: false }, 200, { "Cache-Control": "no-store" });
      return;
    }
    const rawClientVid = typeof body.visitorId === "string" ? body.visitorId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) : "";
    const visitorId = rawClientVid
      ? `v_${crypto.createHash("sha256").update(rawClientVid).digest("hex").slice(0, 14)}`
      : undefined;
    const sessionId = typeof body.sessionId === "string"
      ? body.sessionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
      : undefined;

    db.recordEngagement({
      sessionId,
      visitorId,
      path: body.path ? String(body.path).slice(0, 240) : "/",
      durationSec,
    });
    ctx.json({ ok: true }, 200, { "Cache-Control": "no-store" });
  });

  // ─── VIEWER COMMENTS ON ARTICLES / POSTS / BLOGS ─────

  router.get("/api/articles/:slug/comments", (ctx: RequestContext) => {
    const slugOrId = ctx.params.slug;
    const article = db.getArticleBySlug(slugOrId) || db.getArticleById(slugOrId);
    if (!article) {
      ctx.status(404).json({ error: "Article not found" });
      return;
    }

    const comments = db.getCommentsForArticle(article.id, article.slug);
    ctx.json({ comments, total: comments.length }, 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  });

  router.post("/api/articles/:slug/comments", async (ctx: RequestContext) => {
    const slugOrId = ctx.params.slug;
    const article = db.getArticleBySlug(slugOrId) || db.getArticleById(slugOrId);
    if (!article || (article.status && article.status !== "published")) {
      ctx.status(404).json({ error: "Article not found" });
      return;
    }

    const body = ctx.body || {};
    if (body.website && String(body.website).trim() !== "") {
      ctx.json({ success: true, comment: null }, 201);
      return;
    }

    const clientIp =
      (ctx.req.headers["x-forwarded-for"] as string)?.split(",")[0].trim() ||
      ctx.req.socket.remoteAddress ||
      "127.0.0.1";

    const akismetCfg = db.getPluginsConfig().akismet;
    const perMinLimit = Math.max(1, akismetCfg.rateLimitPerMinute || 5);
    if (isFormRateLimited(`comment:${clientIp}`, perMinLimit, 60 * 1000) || isFormRateLimited(`comment-10m:${clientIp}`, 15, 10 * 60 * 1000)) {
      ctx.status(429).json({ error: "Too many comments submitted recently. Please wait a few minutes." });
      return;
    }

    const name = String(body.name || "").replace(/\s+/g, " ").trim();
    const content = String(body.content || body.comment || "").trim();
    const email = body.email ? String(body.email).trim() : "";
    const parentId = body.parentId ? String(body.parentId).trim() : undefined;
    const rawRating = body.rating !== undefined && body.rating !== null && body.rating !== "" ? Number(body.rating) : undefined;
    const rating = rawRating !== undefined && Number.isFinite(rawRating) && rawRating >= 1 && rawRating <= 5 ? Math.round(rawRating) : undefined;

    if (name.length < 2 || name.length > 80) {
      ctx.status(400).json({ error: "Please enter your name (2 to 80 characters)." });
      return;
    }
    if (content.length < 2 || content.length > 1500) {
      ctx.status(400).json({ error: "Please enter a comment (2 to 1500 characters)." });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      ctx.status(400).json({ error: "Please enter a valid email address or leave it blank." });
      return;
    }

    const spamCheck = db.evaluateAkismetSpam(name, content);
    if (spamCheck.isSpam) {
      await db.incrementAkismetBlocked();
      if (!akismetCfg.autoHoldSuspicious) {
        ctx.status(400).json({ error: "Comment flagged by Akismet Anti-spam protection." });
        return;
      }
    }

    const created = await db.addArticleComment({
      articleId: article.id,
      articleSlug: article.slug,
      articleTitle: article.title,
      name,
      email: email || undefined,
      content,
      parentId,
      rating,
      statusOverride: spamCheck.isSpam ? "pending" : "approved",
    });

    ctx.json({ success: true, comment: created, heldForModeration: spamCheck.isSpam }, 201, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  });

  router.get("/api/public/plugins-config", (ctx: RequestContext) => {
    const cfg = db.getPluginsConfig();
    ctx.json({
      siteKit: cfg.siteKit,
      oneSignal: cfg.oneSignal,
      customPostTypes: cfg.customPostTypes,
      customFields: cfg.customFields,
      pluginStates: cfg.pluginStates,
    }, 200, { "Cache-Control": "public, max-age=120" });
  });
}
