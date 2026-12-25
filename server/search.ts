// server/search.ts
// Elasticsearch 8 REST Integration + Automatic Weighted Relevance Fallback + Short TTL Cache.
// Satisfies Brief Section 6:
// • Indexes: title, tags, categories/sections, body, postType, publishDate, status, slug, image
// • Real-time sync on create/update/publish and removal on unpublish/delete
// • Related query: bool query matching tags (boost x3), title keywords (boost x2), body (boost x1),
//   excludes current post, published only, sorted by relevance + recency, returning 5-10 items.
// • Falls back seamlessly to local keyword+tag relevance scoring when Elasticsearch is unavailable.

import { Article, ArticleListItem } from "../src/types.js";

const ES_INDEX = process.env.ELASTICSEARCH_INDEX || "pof_posts";
const CACHE_TTL_MS = 3 * 60 * 1000; // 3-minute short cache for related/search results

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "about", "after", "before",
  "over", "under", "between", "their", "there", "these", "those", "will", "have", "has",
  "had", "been", "were", "was", "are", "is", "in", "on", "at", "to", "of", "by", "as",
  "an", "a", "or", "be", "it", "its", "film", "movie", "cinema", "review", "news", "trailer"
]);

export function stripHtml(html: string): string {
  return (html || "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Scores an article title against a search query for accurate headline-only search.
 * Returns 0 when there is no match.
 */
export function scoreHeadlineMatch(title: string, query: string): number {
  const cleanTitle = (title || "").toLowerCase().trim();
  const cleanQuery = (query || "").toLowerCase().trim();
  if (!cleanTitle || !cleanQuery) return 0;

  if (cleanTitle === cleanQuery) return 100;

  const phraseBoundary = new RegExp(`(^|[^a-z0-9])${escapeRegExp(cleanQuery)}([^a-z0-9]|$)`, "i");
  if (phraseBoundary.test(cleanTitle)) return 85;
  if (cleanTitle.includes(cleanQuery)) return 70;

  const tokens = cleanQuery
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;

  let matchedTokens = 0;
  let exactWordHits = 0;
  for (const tok of tokens) {
    const exactWord = new RegExp(`(^|[^a-z0-9])${escapeRegExp(tok)}([^a-z0-9]|$)`, "i");
    const prefixWord = new RegExp(`(^|[^a-z0-9])${escapeRegExp(tok)}`, "i");
    if (exactWord.test(cleanTitle)) {
      matchedTokens++;
      exactWordHits++;
    } else if (prefixWord.test(cleanTitle)) {
      matchedTokens++;
    }
  }

  if (matchedTokens === tokens.length) {
    return 40 + exactWordHits * 10;
  }
  return 0;
}

/**
 * Scores a general text field (name, bio, role, director, cast) for search.
 */
export function scoreTextMatch(text: string, query: string): number {
  const cleanText = stripHtml(text || "").toLowerCase();
  const cleanQuery = (query || "").toLowerCase().trim();
  if (!cleanText || !cleanQuery) return 0;
  if (cleanText === cleanQuery) return 100;
  const phraseBoundary = new RegExp(`(^|[^a-z0-9])${escapeRegExp(cleanQuery)}([^a-z0-9]|$)`, "i");
  if (phraseBoundary.test(cleanText)) return 80;
  if (cleanText.includes(cleanQuery)) return 60;

  const tokens = cleanQuery
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;
  const matched = tokens.every((tok) => {
    const prefixWord = new RegExp(`(^|[^a-z0-9])${escapeRegExp(tok)}`, "i");
    return prefixWord.test(cleanText);
  });
  return matched ? 35 : 0;
}

function extractKeywords(text: string): string[] {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function toListItem(art: Article): ArticleListItem {
  const { content, ...rest } = art;
  return rest;
}

export function isPublishedArticle(art: Article): boolean {
  const st = art.status || "published";
  if (st === "published") return true;
  if (st === "scheduled" && art.scheduledAt) {
    return new Date(art.scheduledAt).getTime() <= Date.now();
  }
  return false;
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

class SearchEngine {
  private relatedCache = new Map<string, CacheEntry<ArticleListItem[]>>();
  private indexVerified = false;

  private getEsUrl(): string | null {
    const raw = process.env.ELASTICSEARCH_URL?.trim();
    return raw ? raw.replace(/\/+$/, "") : null;
  }

  private getAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.ELASTICSEARCH_API_KEY) {
      headers["Authorization"] = `ApiKey ${process.env.ELASTICSEARCH_API_KEY}`;
    } else if (process.env.ELASTICSEARCH_USERNAME && process.env.ELASTICSEARCH_PASSWORD) {
      const token = Buffer.from(
        `${process.env.ELASTICSEARCH_USERNAME}:${process.env.ELASTICSEARCH_PASSWORD}`
      ).toString("base64");
      headers["Authorization"] = `Basic ${token}`;
    }
    return headers;
  }

  public invalidateCache() {
    this.relatedCache.clear();
  }

  public async ensureIndex(): Promise<boolean> {
    const esUrl = this.getEsUrl();
    if (!esUrl) return false;
    if (this.indexVerified) return true;

    try {
      const checkRes = await fetch(`${esUrl}/${ES_INDEX}`, {
        method: "HEAD",
        headers: this.getAuthHeaders(),
        signal: AbortSignal.timeout(2500),
      });

      if (checkRes.status === 200) {
        this.indexVerified = true;
        return true;
      }

      if (checkRes.status === 404) {
        const createRes = await fetch(`${esUrl}/${ES_INDEX}`, {
          method: "PUT",
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            settings: {
              number_of_shards: 1,
              number_of_replicas: 0,
            },
            mappings: {
              properties: {
                id: { type: "keyword" },
                slug: { type: "keyword" },
                title: { type: "text" },
                subHeadline: { type: "text" },
                tags: { type: "text", fields: { keyword: { type: "keyword" } } },
                categories: { type: "keyword" },
                sections: { type: "keyword" },
                body: { type: "text" },
                postType: { type: "keyword" },
                publishDate: { type: "date" },
                status: { type: "keyword" },
                image: { type: "keyword", index: false },
              },
            },
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (createRes.ok) {
          this.indexVerified = true;
          console.log(`[Elasticsearch] Created index "${ES_INDEX}".`);
          return true;
        }
      }
    } catch (err: any) {
      console.warn("[Elasticsearch] Index check failed (using fallback):", err.message);
    }
    return false;
  }

  public toEsDocument(art: Article) {
    return {
      id: art.id,
      slug: art.slug,
      title: art.title || "",
      subHeadline: art.subHeadline || "",
      tags: art.tags || [],
      categories: [art.category, art.subcategory].filter(Boolean),
      sections: art.sections || [],
      body: stripHtml(art.content || art.summary || ""),
      postType: art.postType || "news",
      publishDate: art.publishDate || new Date().toISOString(),
      status: isPublishedArticle(art) ? "published" : (art.status || "draft"),
      image: art.image || "",
    };
  }

  /**
   * Sync single post to Elasticsearch (indexes when published, removes if unpublished/draft/trashed).
   */
  public async syncPost(art: Article): Promise<void> {
    this.invalidateCache();
    const esUrl = this.getEsUrl();
    if (!esUrl) return;

    if (!isPublishedArticle(art)) {
      await this.removePost(art.id);
      return;
    }

    try {
      const ok = await this.ensureIndex();
      if (!ok) return;

      await fetch(`${esUrl}/${ES_INDEX}/_doc/${encodeURIComponent(art.id)}`, {
        method: "PUT",
        headers: this.getAuthHeaders(),
        body: JSON.stringify(this.toEsDocument(art)),
        signal: AbortSignal.timeout(3000),
      });
    } catch (err: any) {
      console.warn(`[Elasticsearch] Failed syncing post ${art.id}:`, err.message);
    }
  }

  public async removePost(id: string): Promise<void> {
    this.invalidateCache();
    const esUrl = this.getEsUrl();
    if (!esUrl) return;

    try {
      await fetch(`${esUrl}/${ES_INDEX}/_doc/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders(),
        signal: AbortSignal.timeout(3000),
      });
    } catch {}
  }

  public async bulkIndexPosts(articles: Article[]): Promise<{ indexed: number; failed: number }> {
    const esUrl = this.getEsUrl();
    if (!esUrl) return { indexed: 0, failed: 0 };

    const ok = await this.ensureIndex();
    if (!ok) return { indexed: 0, failed: articles.length };

    const published = articles.filter(isPublishedArticle);
    let indexed = 0;
    let failed = 0;
    const chunkSize = 200;

    for (let i = 0; i < published.length; i += chunkSize) {
      const slice = published.slice(i, i + chunkSize);
      const lines: string[] = [];
      for (const art of slice) {
        lines.push(JSON.stringify({ index: { _index: ES_INDEX, _id: art.id } }));
        lines.push(JSON.stringify(this.toEsDocument(art)));
      }
      const ndjson = lines.join("\n") + "\n";

      try {
        const res = await fetch(`${esUrl}/_bulk`, {
          method: "POST",
          headers: { ...this.getAuthHeaders(), "Content-Type": "application/x-ndjson" },
          body: ndjson,
          signal: AbortSignal.timeout(15000),
        });
        if (res.ok) {
          const data: any = await res.json();
          if (data.errors && Array.isArray(data.items)) {
            for (const item of data.items) {
              if (item.index?.error) failed++;
              else indexed++;
            }
          } else {
            indexed += slice.length;
          }
        } else {
          failed += slice.length;
        }
      } catch {
        failed += slice.length;
      }
    }

    return { indexed, failed };
  }

  /**
   * Finds 5-10 related published posts via Elasticsearch bool query (tags x3, title x2, body x1),
   * with short TTL cache and automatic weighted local fallback if Elasticsearch is down/unconfigured.
   */
  public async findRelatedPosts(
    current: Article,
    allArticles: Article[],
    limit = 6
  ): Promise<ArticleListItem[]> {
    const boundedLimit = Math.min(10, Math.max(1, limit));
    const cacheKey = `${current.id}:${boundedLimit}`;
    const cached = this.relatedCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const articleMap = new Map(allArticles.map((a) => [a.id, a]));
    const esUrl = this.getEsUrl();

    if (esUrl) {
      try {
        const shouldClauses: any[] = [];
        if (current.tags && current.tags.length > 0) {
          shouldClauses.push({
            match: {
              tags: {
                query: current.tags.join(" "),
                boost: 3,
              },
            },
          });
        }
        if (current.title) {
          shouldClauses.push({
            match: {
              title: {
                query: current.title,
                boost: 2,
              },
            },
          });
        }
        const keywords = extractKeywords(`${current.title} ${(current.tags || []).join(" ")}`).slice(0, 8);
        if (keywords.length > 0) {
          shouldClauses.push({
            match: {
              body: {
                query: keywords.join(" "),
                boost: 1,
              },
            },
          });
        }

        const esRes = await fetch(`${esUrl}/${ES_INDEX}/_search`, {
          method: "POST",
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            size: boundedLimit,
            query: {
              bool: {
                must: [{ term: { status: "published" } }],
                must_not: [{ term: { id: current.id } }],
                should: shouldClauses,
                minimum_should_match: shouldClauses.length > 0 ? 1 : 0,
              },
            },
            sort: [{ _score: "desc" }, { publishDate: "desc" }],
          }),
          signal: AbortSignal.timeout(1800),
        });

        if (esRes.ok) {
          const payload: any = await esRes.json();
          const hits: any[] = payload?.hits?.hits || [];
          const items: ArticleListItem[] = [];
          for (const hit of hits) {
            const full = articleMap.get(hit._id || hit._source?.id);
            if (full && isPublishedArticle(full) && full.id !== current.id) {
              items.push(toListItem(full));
            }
          }
          if (items.length > 0) {
            this.relatedCache.set(cacheKey, {
              expiresAt: Date.now() + CACHE_TTL_MS,
              data: items,
            });
            return items;
          }
        }
      } catch (err: any) {
        console.warn("[Elasticsearch] Related query fallback triggered:", err.message);
      }
    }

    // Weighted Local Fallback (Tags x3, Title Keywords x2, Body/Category x1, Recency tie-breaker)
    const fallback = this.computeLocalRelated(current, allArticles, boundedLimit);
    this.relatedCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: fallback,
    });
    return fallback;
  }

  public computeLocalRelated(current: Article, allArticles: Article[], limit = 6): ArticleListItem[] {
    const curTags = new Set((current.tags || []).map((t) => t.toLowerCase().trim()).filter(Boolean));
    const curTitleWords = new Set(extractKeywords(current.title));
    const curSubWords = new Set(extractKeywords(current.subHeadline || ""));

    const scored: Array<{ art: Article; score: number; ts: number }> = [];

    for (const candidate of allArticles) {
      if (candidate.id === current.id || !isPublishedArticle(candidate)) continue;

      let score = 0;
      const candTags = (candidate.tags || []).map((t) => t.toLowerCase().trim());
      const candTitleLower = (candidate.title || "").toLowerCase();
      const candSummaryLower = (candidate.summary || "").toLowerCase();

      // 1. Tags boost x3 (also check if current tag phrase appears in candidate headline/summary!)
      for (const tag of curTags) {
        if (candTags.includes(tag)) score += 3;
        if (candTitleLower.includes(tag)) score += 2.5;
        else if (candSummaryLower.includes(tag)) score += 1;
      }

      // 2. Title keywords boost x2
      const candTitleWords = extractKeywords(candidate.title);
      for (const w of candTitleWords) {
        if (curTitleWords.has(w)) score += 2;
        if (curSubWords.has(w)) score += 1.5;
      }

      // Check candidate tags matching current title keywords (reverse match, e.g. "Salman Khan" in headline)
      for (const cTag of candTags) {
        if ((current.title || "").toLowerCase().includes(cTag)) {
          score += 3;
        }
      }

      // 3. Body / summary & same category/subcategory light boost x1
      for (const w of curTitleWords) {
        if (candSummaryLower.includes(w)) score += 1;
      }
      if (candidate.category === current.category) score += 0.5;
      if (candidate.subcategory && current.subcategory && candidate.subcategory === current.subcategory) {
        score += 0.75;
      }

      if (score > 0) {
        scored.push({
          art: candidate,
          score,
          ts: new Date(candidate.publishDate || 0).getTime() || 0,
        });
      }
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.ts - a.ts;
    });

    const selected = scored.slice(0, limit).map((s) => toListItem(s.art));

    // Fill remaining up to requested limit with same-category recent published posts if fewer than limit matched
    if (selected.length < Math.min(5, limit)) {
      const usedIds = new Set(selected.map((s) => s.id));
      usedIds.add(current.id);
      for (const art of allArticles) {
        if (selected.length >= limit) break;
        if (!usedIds.has(art.id) && isPublishedArticle(art) && art.category === current.category) {
          usedIds.add(art.id);
          selected.push(toListItem(art));
        }
      }
    }

    return selected.slice(0, limit);
  }

  public async healthCheck(): Promise<{ connected: boolean; index: string; docs?: number }> {
    const esUrl = this.getEsUrl();
    if (!esUrl) return { connected: false, index: ES_INDEX };
    try {
      const res = await fetch(`${esUrl}/${ES_INDEX}/_count`, {
        headers: this.getAuthHeaders(),
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) return { connected: false, index: ES_INDEX };
      const data: any = await res.json();
      return { connected: true, index: ES_INDEX, docs: data.count || 0 };
    } catch {
      return { connected: false, index: ES_INDEX };
    }
  }
}

export const searchEngine = new SearchEngine();
