import fs from "fs";
import path from "path";
import type { Article, DatabaseSchema, SitemapPostEntry, SitemapState } from "../src/types.js";
import { isPublishedArticle } from "./search.js";

export const DEFAULT_SITEMAP_BASE_URL = "https://planetoffilms.com";

export const CORE_SITEMAP_ROUTES: Array<{ path: string; changefreq: string; priority: string }> = [
  { path: "", changefreq: "always", priority: "1.0" },
  { path: "news", changefreq: "always", priority: "0.9" },
  { path: "articles", changefreq: "hourly", priority: "0.9" },
  { path: "features", changefreq: "daily", priority: "0.9" },
  { path: "trade", changefreq: "daily", priority: "0.9" },
  { path: "review-round-up", changefreq: "daily", priority: "0.8" },
  { path: "editorial", changefreq: "daily", priority: "0.8" },
  { path: "festivals-awards", changefreq: "daily", priority: "0.8" },
  { path: "calendar", changefreq: "daily", priority: "0.8" },
  { path: "movie-calendar", changefreq: "daily", priority: "0.8" },
  { path: "what-to-watch", changefreq: "daily", priority: "0.8" },
  { path: "web-stories", changefreq: "daily", priority: "0.8" },
  { path: "polls", changefreq: "daily", priority: "0.7" },
  { path: "about", changefreq: "monthly", priority: "0.5" },
  { path: "team", changefreq: "monthly", priority: "0.5" },
  { path: "contact", changefreq: "monthly", priority: "0.5" },
  { path: "privacy-policy", changefreq: "monthly", priority: "0.4" },
  { path: "terms-of-service", changefreq: "monthly", priority: "0.4" },
  { path: "cookie-policy", changefreq: "monthly", priority: "0.4" },
  { path: "editorial-policy", changefreq: "monthly", priority: "0.4" },
  { path: "disclaimer", changefreq: "monthly", priority: "0.4" },
];

export function normalizeBaseUrl(raw?: string): string {
  const cleaned = String(raw || DEFAULT_SITEMAP_BASE_URL).trim().replace(/\/+$/, "");
  if (!cleaned.startsWith("http://") && !cleaned.startsWith("https://")) {
    return DEFAULT_SITEMAP_BASE_URL;
  }
  return cleaned;
}

export function escapeXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getArticleLastMod(art: Article): string {
  const iso = art.updatedAt || art.publishDate || new Date().toISOString();
  return String(iso).split("T")[0] || new Date().toISOString().split("T")[0];
}

function getPublishedArticlesSorted(data: DatabaseSchema): Article[] {
  return (data.articles || [])
    .filter(isPublishedArticle)
    .sort((a, b) => new Date(b.publishDate || b.updatedAt || 0).getTime() - new Date(a.publishDate || a.updatedAt || 0).getTime());
}

function getPublishedStories(data: DatabaseSchema) {
  return (data.webStories || []).filter((s) => !s.status || s.status === "published");
}

function resolveAbsoluteImageUrl(img: string | undefined | null, baseUrl: string): string | null {
  if (!img) return null;
  const trimmed = String(img).trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  if (trimmed.startsWith("/")) return `${baseUrl}${trimmed}`;
  return `${baseUrl}/${trimmed}`;
}

export function buildArticleUrl(art: Article, baseUrl: string): string {
  const base = normalizeBaseUrl(baseUrl);
  const cat = encodeURIComponent(art.category || "news");
  const slug = encodeURIComponent(art.slug || art.id);
  return `${base}/${cat}/${slug}`;
}

export function buildMainSitemapXml(data: DatabaseSchema, baseUrl = DEFAULT_SITEMAP_BASE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  const articles = getPublishedArticlesSorted(data);
  const calendar = data.calendar || [];
  const stories = getPublishedStories(data);
  const categories = data.categories || [];
  const today = new Date().toISOString().split("T")[0];

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  for (const route of CORE_SITEMAP_ROUTES) {
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/${route.path}`)}</loc>\n`;
    xml += `    <lastmod>${today}</lastmod>\n`;
    xml += `    <changefreq>${route.changefreq}</changefreq>\n`;
    xml += `    <priority>${route.priority}</priority>\n`;
    xml += `  </url>\n`;
  }

  for (const cat of categories) {
    if (!cat.slug) continue;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/category/${encodeURIComponent(cat.slug)}`)}</loc>\n`;
    xml += `    <lastmod>${today}</lastmod>\n`;
    xml += `    <changefreq>daily</changefreq>\n`;
    xml += `    <priority>0.7</priority>\n`;
    xml += `  </url>\n`;
  }

  for (const art of articles.slice(0, 50000)) {
    const loc = `${base}/${art.category}/${art.slug}`;
    const imgUrl = resolveAbsoluteImageUrl(art.ogImage || art.image, base);
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(loc)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(getArticleLastMod(art))}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.8</priority>\n`;
    if (imgUrl) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(imgUrl)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(art.title)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  for (const m of calendar) {
    if (!m.slug) continue;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/movie-calendar/${m.slug}`)}</loc>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.6</priority>\n`;
    xml += `  </url>\n`;
  }

  for (const st of stories) {
    if (!st.slug) continue;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/web-stories/${st.slug}`)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(String(st.publishedAt || today).split("T")[0])}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.7</priority>\n`;
    xml += `  </url>\n`;
  }

  for (const ott of data.ottListings || []) {
    if (!ott.slug) continue;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/what-to-watch/${encodeURIComponent(ott.slug)}`)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(String(ott.publishedAt || today).split("T")[0])}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.7</priority>\n`;
    xml += `  </url>\n`;
  }

  for (const auth of data.authors || []) {
    if (!auth.name) continue;
    const authSlug = auth.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    if (!authSlug) continue;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/author/${encodeURIComponent(authSlug)}`)}</loc>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.6</priority>\n`;
    xml += `  </url>\n`;
  }

  xml += `</urlset>`;
  return xml;
}

export function buildPostsSitemapXml(data: DatabaseSchema, baseUrl = DEFAULT_SITEMAP_BASE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  const articles = getPublishedArticlesSorted(data);

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  for (const art of articles.slice(0, 50000)) {
    const loc = `${base}/${art.category}/${art.slug}`;
    const imgUrl = resolveAbsoluteImageUrl(art.ogImage || art.image, base);
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(loc)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(getArticleLastMod(art))}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.8</priority>\n`;
    if (imgUrl) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(imgUrl)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(art.title)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  xml += `</urlset>`;
  return xml;
}

export function buildNewsSitemapXml(data: DatabaseSchema, baseUrl = DEFAULT_SITEMAP_BASE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  const cutoff = Date.now() - 72 * 3600 * 1000;
  const allPublished = getPublishedArticlesSorted(data);
  const recentNews = allPublished.filter((a) => new Date(a.publishDate || 0).getTime() >= cutoff);
  const pool = (recentNews.length > 0 ? recentNews : allPublished).slice(0, 1000);

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n`;

  for (const art of pool) {
    const pubDate = art.publishDate || new Date().toISOString();
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/${art.category}/${art.slug}`)}</loc>\n`;
    xml += `    <news:news>\n`;
    xml += `      <news:publication>\n`;
    xml += `        <news:name>Planet of Films</news:name>\n`;
    xml += `        <news:language>en</news:language>\n`;
    xml += `      </news:publication>\n`;
    xml += `      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>\n`;
    xml += `      <news:title>${escapeXml(art.title)}</news:title>\n`;
    if (art.tags && art.tags.length > 0) {
      xml += `      <news:keywords>${escapeXml(art.tags.slice(0, 6).join(", "))}</news:keywords>\n`;
    }
    xml += `    </news:news>\n`;
    xml += `  </url>\n`;
  }

  xml += `</urlset>`;
  return xml;
}

export function buildWebStoriesSitemapXml(data: DatabaseSchema, baseUrl = DEFAULT_SITEMAP_BASE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  const stories = getPublishedStories(data);
  const today = new Date().toISOString().split("T")[0];

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  for (const st of stories) {
    if (!st.slug) continue;
    const imgUrl = resolveAbsoluteImageUrl(st.posterUrl, base);
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(`${base}/web-stories/${st.slug}`)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(String(st.publishedAt || today).split("T")[0])}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.8</priority>\n`;
    if (imgUrl) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(imgUrl)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(st.title)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  xml += `</urlset>`;
  return xml;
}

export function buildSitemapIndexXml(data: DatabaseSchema, baseUrl = DEFAULT_SITEMAP_BASE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  const lastMod = data.sitemapState?.lastGeneratedAt || new Date().toISOString();
  const sitemaps = [
    `${base}/sitemap.xml`,
    `${base}/post-sitemap.xml`,
    `${base}/news-sitemap.xml`,
    `${base}/web-stories-sitemap.xml`,
  ];

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
  for (const loc of sitemaps) {
    xml += `  <sitemap>\n`;
    xml += `    <loc>${escapeXml(loc)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(lastMod)}</lastmod>\n`;
    xml += `  </sitemap>\n`;
  }
  xml += `</sitemapindex>`;
  return xml;
}

export function buildSinglePostSitemapXml(art: Article, baseUrl = DEFAULT_SITEMAP_BASE_URL): string {
  const base = normalizeBaseUrl(baseUrl);
  const loc = `${base}/${art.category}/${art.slug}`;
  const imgUrl = resolveAbsoluteImageUrl(art.ogImage || art.image, base);
  const pubDate = art.publishDate || new Date().toISOString();

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;
  xml += `  <url>\n`;
  xml += `    <loc>${escapeXml(loc)}</loc>\n`;
  xml += `    <lastmod>${escapeXml(getArticleLastMod(art))}</lastmod>\n`;
  xml += `    <changefreq>weekly</changefreq>\n`;
  xml += `    <priority>0.9</priority>\n`;
  if (imgUrl) {
    xml += `    <image:image>\n`;
    xml += `      <image:loc>${escapeXml(imgUrl)}</image:loc>\n`;
    xml += `      <image:title>${escapeXml(art.title)}</image:title>\n`;
    xml += `    </image:image>\n`;
  }
  xml += `    <news:news>\n`;
  xml += `      <news:publication>\n`;
  xml += `        <news:name>Planet of Films</news:name>\n`;
  xml += `        <news:language>en</news:language>\n`;
  xml += `      </news:publication>\n`;
  xml += `      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>\n`;
  xml += `      <news:title>${escapeXml(art.title)}</news:title>\n`;
  if (art.tags && art.tags.length > 0) {
    xml += `      <news:keywords>${escapeXml(art.tags.slice(0, 6).join(", "))}</news:keywords>\n`;
  }
  xml += `    </news:news>\n`;
  xml += `  </url>\n`;
  xml += `</urlset>`;
  return xml;
}

export function computeSitemapState(
  data: DatabaseSchema,
  options?: {
    baseUrl?: string;
    autoGenerate?: boolean;
    triggerReason?: string;
    lastPostTitle?: string;
    lastPostSlug?: string;
  }
): SitemapState {
  const prev = data.sitemapState;
  const baseUrl = normalizeBaseUrl(options?.baseUrl ?? prev?.baseUrl);
  const autoGenerate = options?.autoGenerate ?? (prev?.autoGenerate !== undefined ? prev.autoGenerate : true);
  const articles = getPublishedArticlesSorted(data);
  const cutoff = Date.now() - 72 * 3600 * 1000;
  const recentNews = articles.filter((a) => new Date(a.publishDate || 0).getTime() >= cutoff);
  const newsCount = Math.min(1000, recentNews.length > 0 ? recentNews.length : articles.length);
  const webStoriesCount = getPublishedStories(data).length;
  const calendarCount = (data.calendar || []).filter((c) => Boolean(c.slug)).length;
  const categoriesCount = (data.categories || []).filter((c) => Boolean(c.slug)).length;
  const coreRoutesCount = CORE_SITEMAP_ROUTES.length;
  const totalUrls = coreRoutesCount + categoriesCount + articles.length + calendarCount + webStoriesCount;

  return {
    autoGenerate,
    baseUrl,
    lastGeneratedAt: new Date().toISOString(),
    triggerReason: options?.triggerReason || prev?.triggerReason || "Automatic Sync",
    lastPostTitle: options?.lastPostTitle ?? articles[0]?.title ?? prev?.lastPostTitle,
    lastPostSlug: options?.lastPostSlug ?? articles[0]?.slug ?? prev?.lastPostSlug,
    totalUrls,
    articleCount: articles.length,
    newsCount,
    webStoriesCount,
    calendarCount,
    categoriesCount,
    coreRoutesCount,
  };
}

export function listSitemapPosts(
  data: DatabaseSchema,
  baseUrl = DEFAULT_SITEMAP_BASE_URL,
  search = "",
  limit = 60
): SitemapPostEntry[] {
  const base = normalizeBaseUrl(baseUrl);
  const q = String(search || "").trim().toLowerCase();
  const articles = (data.articles || [])
    .slice()
    .sort((a, b) => new Date(b.updatedAt || b.publishDate || 0).getTime() - new Date(a.updatedAt || a.publishDate || 0).getTime());

  const filtered = q
    ? articles.filter(
        (a) =>
          (a.title || "").toLowerCase().includes(q) ||
          (a.slug || "").toLowerCase().includes(q) ||
          (a.category || "").toLowerCase().includes(q)
      )
    : articles;

  return filtered.slice(0, limit).map((art) => ({
    id: art.id,
    title: art.title,
    slug: art.slug,
    category: art.category,
    status: isPublishedArticle(art) ? "published" : (art.status || "draft"),
    loc: `${base}/${art.category}/${art.slug}`,
    postSitemapUrl: `/post-sitemap/${encodeURIComponent(art.slug)}.xml`,
    lastmod: getArticleLastMod(art),
  }));
}

export function writeStaticSitemapFiles(data: DatabaseSchema, baseUrl = DEFAULT_SITEMAP_BASE_URL): { writtenDirs: string[] } {
  if (process.env.VERCEL) {
    return { writtenDirs: [] };
  }

  const base = normalizeBaseUrl(baseUrl);
  const files: Record<string, string> = {
    "sitemap.xml": buildMainSitemapXml(data, base),
    "sitemap_index.xml": buildSitemapIndexXml(data, base),
    "post-sitemap.xml": buildPostsSitemapXml(data, base),
    "news-sitemap.xml": buildNewsSitemapXml(data, base),
    "web-stories-sitemap.xml": buildWebStoriesSitemapXml(data, base),
  };

  const writtenDirs: string[] = [];
  const publicDir = path.resolve(process.cwd(), "public");
  const distDir = path.resolve(process.cwd(), "dist");
  const candidateDirs = [publicDir];
  if (fs.existsSync(distDir)) {
    candidateDirs.push(distDir);
  }

  for (const dir of candidateDirs) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      for (const [filename, content] of Object.entries(files)) {
        fs.writeFileSync(path.join(dir, filename), content, "utf-8");
      }
      writtenDirs.push(dir);
    } catch {
      // Non-fatal in read-only or restricted environments
    }
  }

  return { writtenDirs };
}
