// server/seo.ts
// Lightweight Server-Side SEO & Meta Tag Injector for Plain Node.js (Zero Heavy SSR Frameworks)
// Injects dynamic <title>, <meta>, Open Graph, Twitter Cards, canonical URLs,
// JSON-LD structured data (NewsArticle, Movie, BreadcrumbList, WebSite, Organization),
// and embeds initial page state in window.__INITIAL_DATA__.

import fs from "node:fs";
import path from "node:path";
import { DatabaseService } from "./db.js";
import { Article, MovieCalendarEntry, StaticPage, SitePluginsConfig } from "../src/types.js";

const SITE_NAME = "Planet of Films";
const BASE_URL = process.env.BASE_URL || "https://planetoffilms.com";
const DEFAULT_IMAGE = `${BASE_URL}/logo.jpg`;
const TWITTER_HANDLE = "@planetoffilms";

export interface SeoPayload {
  title: string;
  description: string;
  canonicalUrl: string;
  image: string;
  ogType: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authorName?: string;
  category?: string;
  jsonLd: any[];
  initialData?: any;
  is404?: boolean;
}

/**
 * Resolves SEO metadata and JSON-LD schemas for any requested pathname.
 */
export function resolveSeoForRoute(pathname: string, db: DatabaseService): SeoPayload {
  const cleanPath = pathname.replace(/\/+$/, "") || "/";

  // ─── 1. HOME ROUTE ─────────────────────────────────────
  if (cleanPath === "/" || cleanPath === "") {
    const heroArt = db.getArticles({ isHero: true, limit: 1 }).items[0] || null;
    const latest = db.getArticles({ limit: 10 }).items;

    const websiteSchema = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": SITE_NAME,
      "url": BASE_URL,
      "description": "The definitive publication covering global cinema, box office analytics, film trade dynamics, and international film festivals.",
      "potentialAction": {
        "@type": "SearchAction",
        "target": `${BASE_URL}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    };

    const orgSchema = {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": SITE_NAME,
      "url": BASE_URL,
      "logo": `${BASE_URL}/logo.jpg`,
      "sameAs": [
        "https://facebook.com/planetoffilms",
        "https://x.com/planetoffilms",
        "https://instagram.com/planetoffilms"
      ],
    };

    return {
      title: "Planet of Films | Global Cinema, Box Office Trade & Film Festival Intelligence",
      description: "Daily film journalism, box office metrics, festival coverage from Cannes, Venice, and Busan, and in-depth critical analysis across Hollywood, Bollywood, and World Cinema.",
      canonicalUrl: BASE_URL,
      image: heroArt?.image || DEFAULT_IMAGE,
      ogType: "website",
      jsonLd: [websiteSchema, orgSchema],
      initialData: {
        hero: heroArt,
        latest,
        webStories: db.getWebStories().filter((s) => (s.status || "published") === "published").slice(0, 12),
        ottListings: db.getOttListings(),
        calendar: db.getCalendar({ limit: 500 }).items,
        homeConfig: db.getHomeConfig(),
      },
    };
  }

  // ─── 2. EXPLICIT ROUTES: CATEGORY, AUTHOR, WEB STORY, REVIEW ROUND UP, EDITORIAL, ARTICLES, CALENDAR, ABOUT, CONTACT ──
  const segments = cleanPath.slice(1).split("/").filter(Boolean);
  const firstSeg = (segments[0] || "").toLowerCase();

  // /category/:slug
  if (segments.length >= 2 && firstSeg === "category") {
    const catSlug = segments[1].toLowerCase();
    const catLabel = catSlug
      .replace("festivaland", "Festival and")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      title: `${catLabel} | Category Archive | ${SITE_NAME}`,
      description: `Browse all published cinema journalism filed under ${catLabel} on Planet of Films.`,
      canonicalUrl: `${BASE_URL}/category/${catSlug}`,
      image: DEFAULT_IMAGE,
      ogType: "website",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          "name": `${catLabel} | ${SITE_NAME}`,
          "url": `${BASE_URL}/category/${catSlug}`,
        },
      ],
      initialData: {
        routeParam: catSlug,
        latest: db.getArticles({ limit: 30, sort: "newest" }).items,
        festivalsAwards: catSlug.includes("festival") ? db.getFestivalsAwards() : undefined,
      },
    };
  }

  // /author/:slug
  if (segments.length >= 2 && firstSeg === "author") {
    const authSlug = segments[1].toLowerCase();
    const author = db
      .getAuthors()
      .find(
        (a) =>
          a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") === authSlug ||
          a.id.toLowerCase() === authSlug
      );
    const authorName = author?.name || authSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      title: `${authorName} — Author Profile | ${SITE_NAME}`,
      description: author?.bio || `Read articles and reviews by ${authorName} on Planet of Films.`,
      canonicalUrl: `${BASE_URL}/author/${authSlug}`,
      image: author?.avatar || DEFAULT_IMAGE,
      ogType: "website",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          "mainEntity": {
            "@type": "Person",
            "name": authorName,
            "description": author?.bio || "",
          },
        },
      ],
      initialData: {
        routeParam: authSlug,
        authors: db.getAuthors(),
        latest: author ? db.getArticles({ authorId: author.id, limit: 30, sort: "newest" }).items : [],
      },
    };
  }

  // /what-to-watch/:slug
  if (segments.length === 2 && firstSeg === "what-to-watch") {
    const ottSlug = segments[1].toLowerCase();
    const ott = db.getOttListings().find(
      (o) => (o.slug || "").toLowerCase() === ottSlug || o.id.toLowerCase() === ottSlug
    );
    if (ott) {
      const platformsText = (ott.platforms || []).join(", ");
      return {
        title: `${ott.title} — Where to Watch | ${SITE_NAME}`,
        description: ott.summary || `Stream ${ott.title}${platformsText ? ` on ${platformsText}` : ""}.`,
        canonicalUrl: `${BASE_URL}/what-to-watch/${ott.slug}`,
        image: ott.posterUrl || DEFAULT_IMAGE,
        ogType: "website",
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "Movie",
            "name": ott.title,
            "image": ott.posterUrl || DEFAULT_IMAGE,
          },
        ],
        initialData: {
          ottListings: db.getOttListings(),
        },
      };
    }
  }

  // /web-stories/:slug
  if (segments.length === 2 && firstSeg === "web-stories") {
    const storySlug = segments[1];
    const story = db.getWebStoryBySlugOrId(storySlug);
    if (story) {
      return {
        title: `${story.title} — Web Story | ${SITE_NAME}`,
        description: `Tap through visual cinema Web Story: ${story.title}.`,
        canonicalUrl: `${BASE_URL}/web-stories/${story.slug}`,
        image: story.posterUrl || DEFAULT_IMAGE,
        ogType: "article",
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            "headline": story.title,
            "image": [story.posterUrl || DEFAULT_IMAGE],
          },
        ],
        initialData: {
          webStories: db.getWebStories().filter((s) => (s.status || "published") === "published"),
        },
      };
    }
  }

  // ─── 3. ARTICLE DETAIL (/<category>/<slug> or /article/<slug>) ──
  const ARTICLE_PREFIXES = [
    "news",
    "trade",
    "features",
    "movie-analysis",
    "review-round-up",
    "festivals-awards",
    "festivaland-awards",
    "festival-and-awards",
    "editorial",
    "editorials",
    "article",
    "hollywood-news",
    "bollywood-news",
  ];
  const KNOWN_HUB_SLUGS = new Set([
    "news",
    "trade",
    "features",
    "movie-analysis",
    "review-round-up",
    "festivals-awards",
    "movie-calendar",
    "calendar",
    "polls",
    "what-to-watch",
    "web-stories",
    "editorial",
    "editorials",
    "articles",
    "about",
    "about-us",
    "contact",
    "contact-us",
    "team",
    "privacy-policy",
    "terms-of-service",
    "cookie-policy",
    "editorial-policy",
    "disclaimer",
    "search",
    "links",
    "bio",
    "admin",
    "editorial-vault",
  ]);
  if (
    (segments.length === 2 && ARTICLE_PREFIXES.includes(firstSeg)) ||
    (segments.length === 1 && !KNOWN_HUB_SLUGS.has(firstSeg))
  ) {
    const slug = segments.length === 2 ? segments[1] : segments[0];
    const article = db.getArticleBySlug(slug) || db.getArticleById(slug);

    if (article) {
      const author = db.getAuthors().find((a) => a.id === article.authorId);
      const authorName = author ? author.name : "Planet of Films Editorial Desk";
      const routeCategory = article.category === "movie-analysis" ? "review-round-up" : article.category;
      const canonical = `${BASE_URL}/${routeCategory}/${article.slug}`;

      // NewsArticle JSON-LD
      const articleSchema = {
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        "mainEntityOfPage": {
          "@type": "WebPage",
          "@id": canonical,
        },
        "headline": article.metaTitle || article.title,
        "description": article.metaDescription || article.summary,
        "image": [article.ogImage || article.image || DEFAULT_IMAGE],
        "datePublished": article.publishDate,
        "dateModified": article.updatedAt || article.publishDate,
        "author": {
          "@type": "Person",
          "name": authorName,
          "url": author?.avatar || undefined,
        },
        "publisher": {
          "@type": "Organization",
          "name": SITE_NAME,
          "logo": {
            "@type": "ImageObject",
            "url": `${BASE_URL}/logo.jpg`,
          },
        },
        "articleSection": article.category,
        "keywords": (article.tags || []).join(", "),
      };

      // BreadcrumbList JSON-LD
      const breadcrumbSchema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": BASE_URL,
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": article.category === "movie-analysis" ? "REVIEW ROUND UP" : article.category.toUpperCase(),
            "item": `${BASE_URL}/${article.category === "movie-analysis" ? "review-round-up" : article.category}`,
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": article.title,
            "item": canonical,
          },
        ],
      };

      return {
        title: `${article.metaTitle || article.title} | ${SITE_NAME}`,
        description: article.metaDescription || article.summary,
        canonicalUrl: canonical,
        image: article.ogImage || article.image || DEFAULT_IMAGE,
        ogType: "article",
        publishedTime: article.publishDate,
        modifiedTime: article.updatedAt || article.publishDate,
        authorName,
        category: article.category,
        jsonLd: [articleSchema, breadcrumbSchema],
        initialData: { article },
      };
    }
  }

  // ─── 3. MOVIE CALENDAR DETAIL (/movie-calendar/<slug>) ──
  if (segments[0] === "movie-calendar" && segments.length === 2) {
    const movieSlug = segments[1];
    const movie = db.getMovieBySlug(movieSlug) || db.getMovieById(movieSlug);

    if (movie) {
      const canonical = `${BASE_URL}/movie-calendar/${movie.slug}`;

      const movieSchema = {
        "@context": "https://schema.org",
        "@type": "Movie",
        "name": movie.title,
        "description": movie.description,
        "image": movie.posterUrl || DEFAULT_IMAGE,
        "dateCreated": movie.releaseDate || undefined,
        "director": movie.director ? { "@type": "Person", "name": movie.director } : undefined,
        "actor": (movie.cast || []).map((c) => ({ "@type": "Person", "name": c })),
        "genre": movie.genre || undefined,
      };

      return {
        title: `${movie.title} (${movie.releaseDate ? movie.releaseDate.split("-")[0] : "TBD"}) | Release Date, Cast, Trailer | ${SITE_NAME}`,
        description: movie.description || `Get premiere dates, director, cast, and trade release notes for ${movie.title} on Planet of Films.`,
        canonicalUrl: canonical,
        image: movie.posterUrl || DEFAULT_IMAGE,
        ogType: "website",
        jsonLd: [movieSchema],
        initialData: { movie },
      };
    }
  }

  // ─── 4. CATEGORY HUBS ─────────────────────────────────
  const categoryTitles: Record<string, { title: string; desc: string }> = {
    "news": {
      title: "Film News & Breaking Cinema Reports | Planet of Films",
      desc: "Daily updates on movie productions, casting calls, studio negotiations, and global entertainment industry developments.",
    },
    "trade": {
      title: "Box Office Tracker & Trade Analysis | Planet of Films",
      desc: "Theatrical box office grosses, studio profitability analysis, international distribution insights, and streaming market shares.",
    },
    "features": {
      title: "In-Depth Film Essays & Special Features | Planet of Films",
      desc: "Critical deep dives, auteur retrospective studies, cinematography breakdowns, and long-form cinema journalism.",
    },
    "movie-analysis": {
      title: "Review Round Up & Critical Verdicts | Planet of Films",
      desc: "Comprehensive review roundups, critical reviews, thematic breakdowns, and verdicts.",
    },
    "review-round-up": {
      title: "Review Round Up & Critical Verdicts | Planet of Films",
      desc: "Comprehensive review roundups, critical reviews, thematic breakdowns, and verdicts.",
    },
    "editorial": {
      title: "Editorial & Opinion Columns | Planet of Films",
      desc: "Long-form critical essays, staff perspectives, and cinema bureau commentary.",
    },
    "editorials": {
      title: "Editorial & Opinion Columns | Planet of Films",
      desc: "Long-form critical essays, staff perspectives, and cinema bureau commentary.",
    },
    "articles": {
      title: "All Published Articles Archive | Planet of Films",
      desc: "Browse every published article on Planet of Films sorted newest first.",
    },
    "festivals-awards": {
      title: "Oscars, Cannes & Global Film Festival Awards | Planet of Films",
      desc: "Live coverage and award forecasting for the Academy Awards, Cannes, Venice, BAFTA, and Busan International Film Festival.",
    },
    "movie-calendar": {
      title: "Movie Calendar | Global Premiere Schedule | Planet of Films",
      desc: "Complete theatrical and streaming premiere dates across Hollywood, Bollywood, South India, and European art-house cinema.",
    },
    "calendar": {
      title: "Movie Calendar | Global Premiere Schedule | Planet of Films",
      desc: "Complete theatrical and streaming premiere dates across Hollywood, Bollywood, South India, and European art-house cinema.",
    },
    "team": {
      title: "Our Editorial & Creative Team | Planet of Films",
      desc: "Meet the journalists, editors, designers, and video storytellers at Planet of Films.",
    },
    "about": {
      title: "About Us & Editorial Team | Planet of Films",
      desc: "About Planet of Films — independent cinema journalism, trade intelligence, and our editorial team.",
    },
    "contact": {
      title: "Contact Editorial Desk | Planet of Films",
      desc: "Reach the Planet of Films bureau desk, Mumbai office, and official social media channels.",
    },
    "polls": {
      title: "Film Community Polls & Box Office Predictions | Planet of Films",
      desc: "Cast your vote on upcoming blockbuster expectations, awards race forecasting, and cinephile debates.",
    },
    "what-to-watch": {
      title: "What to Watch on OTT: Netflix, Prime, MUBI, Hotstar | Planet of Films",
      desc: "Curated streaming recommendations and new releases on major digital platforms.",
    },
    "web-stories": {
      title: "Google Web Stories | Planet of Films",
      desc: "Fast, tap-through visual cinema micro-stories and visual rankings.",
    },
    "search": {
      title: "Search | Planet of Films",
      desc: "Search Planet of Films for cinema news, film reviews, box office trade reports, authors, upcoming movie calendar releases, and web stories.",
    },
    "links": {
      title: "Link in Bio | Planet of Films",
      desc: "Official Planet of Films links — latest cinema stories, movie calendar, web stories, polls, and social channels.",
    },
    "bio": {
      title: "Link in Bio | Planet of Films",
      desc: "Official Planet of Films links — latest cinema stories, movie calendar, web stories, polls, and social channels.",
    },
  };

  if (categoryTitles[cleanPath.slice(1)]) {
    const meta = categoryTitles[cleanPath.slice(1)];
    return {
      title: meta.title,
      description: meta.desc,
      canonicalUrl: `${BASE_URL}${cleanPath}`,
      image: DEFAULT_IMAGE,
      ogType: "website",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          "name": meta.title,
          "description": meta.desc,
          "url": `${BASE_URL}${cleanPath}`,
        },
      ],
      initialData: cleanPath === "/movie-calendar" || cleanPath === "/calendar" ? {
        calendar: db.getCalendar({ limit: 500 }).items,
      } : cleanPath === "/what-to-watch" ? {
        ottListings: db.getOttListings(),
        calendar: db.getCalendar({ limit: 500 }).items,
        latest: db.getArticles({ limit: 30, sort: "newest" }).items,
      } : cleanPath === "/web-stories" ? {
        webStories: db.getWebStories(),
      } : cleanPath === "/polls" ? {
        polls: db.getPolls(),
      } : cleanPath === "/articles" || cleanPath === "/editorial" || cleanPath === "/editorials" ? {
        latest: db.getArticles({ limit: 30, sort: "newest" }).items,
        authors: db.getAuthors(),
      } : cleanPath === "/search" ? {
        latest: db.getArticles({ limit: 12, sort: "newest" }).items,
      } : cleanPath === "/links" || cleanPath === "/bio" ? {
        latest: db.getArticles({ limit: 12, sort: "newest" }).items,
        webStories: db.getWebStories().filter((s) => (s.status || "published") === "published").slice(0, 8),
      } : cleanPath === "/review-round-up" ? {
        latest: db.getArticles({ category: "movie-analysis", limit: 18 }).items,
      } : {
        latest: db.getArticles({ category: cleanPath.slice(1) as any, limit: 18 }).items,
      },
    };
  }

  // ─── 5. STATIC PAGES (About, Privacy, Terms, Contact) ──
  const slug = cleanPath.slice(1);
  const staticPage = db.getPageBySlug(slug) || (slug === "about-us" ? db.getPageBySlug("about-us-2") : null);
  if (staticPage) {
    return {
      title: `${staticPage.title} | ${SITE_NAME}`,
      description: `Read the official ${staticPage.title} for Planet of Films.`,
      canonicalUrl: `${BASE_URL}/${slug}`,
      image: DEFAULT_IMAGE,
      ogType: "website",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "WebPage",
          "name": staticPage.title,
          "url": `${BASE_URL}/${slug}`,
        },
      ],
      initialData: {
        page: staticPage,
      },
    };
  }

  // ─── 6. ADMIN CMS ROUTE (UNLISTED VAULT) ───────────────
  if (cleanPath === "/editorial-vault" || cleanPath === "/admin") {
    return {
      title: `Editorial Vault CMS | ${SITE_NAME}`,
      description: "Secure editorial management console for Planet of Films.",
      canonicalUrl: `${BASE_URL}/editorial-vault`,
      image: DEFAULT_IMAGE,
      ogType: "website",
      jsonLd: [],
    };
  }

  // ─── 7. UNKNOWN ROUTE -> REAL 404 ─────────────────────
  return {
    title: "Page Not Found (404) | Planet of Films",
    description: "The requested film, article, or page does not exist or has been permanently moved.",
    canonicalUrl: `${BASE_URL}${cleanPath}`,
    image: DEFAULT_IMAGE,
    ogType: "website",
    jsonLd: [],
    is404: true,
  };
}

/**
 * Generates crawler-accessible semantic HTML containing actual headlines,
 * articles, and schemas so page source is rich for news indexing.
 */
function generateServerRenderedHtml(seo: SeoPayload): string {
  // 1. Article Detail View
  if (seo.ogType === "article" && seo.initialData?.article) {
    const art = seo.initialData.article;
    return `
      <div id="ssr-article-view" style="max-width: 900px; margin: 0 auto; padding: 2rem 1rem; font-family: serif;">
        <p style="text-transform: uppercase; letter-spacing: 0.15em; color: #C5A059; font-size: 0.85rem; font-weight: bold; margin-bottom: 0.5rem;">
          ${escapeHtml(art.category)}
        </p>
        <h1 style="font-size: 2.5rem; line-height: 1.15; margin: 0 0 1rem; color: #0E0E0E; font-family: serif;">
          ${escapeHtml(art.title)}
        </h1>
        <p style="font-style: italic; color: #666; font-size: 0.95rem; margin-bottom: 1.5rem;">
          By ${escapeHtml(seo.authorName || "Editorial Staff")} · Published ${escapeHtml(seo.publishedTime ? new Date(seo.publishedTime).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "2026")}
        </p>
        <div style="font-size: 1.2rem; line-height: 1.6; color: #333; margin-bottom: 2rem; font-weight: 500;">
          ${escapeHtml(art.summary)}
        </div>
        <div style="font-size: 1.05rem; line-height: 1.8; color: #222;">
          ${art.content || `<p>${escapeHtml(art.summary)}</p>`}
        </div>
      </div>
    `;
  }

  // 2. Homepage or Category or Listing View
  if (seo.initialData) {
    const hero = seo.initialData.hero;
    const latest = seo.initialData.latest || [];
    const calendar = seo.initialData.calendar || [];
    const ott = seo.initialData.ottListings || [];
    const page = seo.initialData.page;

    if (page) {
      return `
        <div id="ssr-static-page" style="max-width: 900px; margin: 0 auto; padding: 2.5rem 1rem; font-family: serif;">
          <h1 style="font-size: 2.5rem; margin-bottom: 1.5rem; color: #0E0E0E;">${escapeHtml(page.title)}</h1>
          <div style="font-size: 1.1rem; line-height: 1.8; color: #333;">${page.content || ""}</div>
        </div>
      `;
    }

    let bodyHtml = ``;

    if (hero) {
      bodyHtml += `
        <article style="margin-bottom: 3rem; border-bottom: 2px solid #C5A059; padding-bottom: 2rem;">
          <span style="text-transform: uppercase; letter-spacing: 0.15em; color: #C5A059; font-weight: bold; font-size: 0.85rem;">Top Story · ${escapeHtml(hero.category)}</span>
          <h1 style="font-size: 2.75rem; line-height: 1.15; margin: 0.75rem 0 1rem; color: #0E0E0E;">
            <a href="/${escapeHtml(hero.category)}/${escapeHtml(hero.slug)}" style="color: inherit; text-decoration: none;">${escapeHtml(hero.title)}</a>
          </h1>
          <p style="font-size: 1.2rem; line-height: 1.6; color: #444; max-width: 850px;">${escapeHtml(hero.summary)}</p>
        </article>
      `;
    }

    if (latest.length > 0) {
      bodyHtml += `
        <section style="margin-bottom: 3rem;">
          <h2 style="font-size: 1.75rem; border-bottom: 1px solid #DDD; padding-bottom: 0.5rem; margin-bottom: 1.5rem; font-family: serif;">The Latest Film News & Critical Intelligence</h2>
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.5rem;">
            ${latest.slice(0, 15).map((a: any) => `
              <article style="border: 1px solid #E5E5E5; padding: 1.25rem; background: #FFF;">
                <span style="font-size: 0.75rem; text-transform: uppercase; color: #C5A059; font-weight: bold; letter-spacing: 0.05em;">${escapeHtml(a.category)}</span>
                <h3 style="font-size: 1.25rem; margin: 0.5rem 0; line-height: 1.3;">
                  <a href="/${escapeHtml(a.category)}/${escapeHtml(a.slug)}" style="color: #0E0E0E; text-decoration: none;">${escapeHtml(a.title)}</a>
                </h3>
                <p style="font-size: 0.875rem; color: #666; line-height: 1.5;">${escapeHtml(a.summary)}</p>
              </article>
            `).join("")}
          </div>
        </section>
      `;
    }

    if (calendar.length > 0) {
      bodyHtml += `
        <section style="margin-bottom: 3rem;">
          <h2 style="font-size: 1.75rem; border-bottom: 1px solid #DDD; padding-bottom: 0.5rem; margin-bottom: 1.5rem; font-family: serif;">Upcoming 2026/2027 Theatrical Movie Calendar</h2>
          <ul style="list-style: none; padding: 0;">
            ${calendar.filter((m: any) => !m.isArchived).slice(0, 10).map((m: any) => `
              <li style="margin-bottom: 0.75rem; padding: 0.75rem; border: 1px solid #EEE;">
                <strong style="color: #0E0E0E;">${escapeHtml(m.title)}</strong> — Release Date: <span style="color: #C5A059;">${escapeHtml(m.releaseDate || "TBD")}</span> (${escapeHtml(m.region || "World")})
              </li>
            `).join("")}
          </ul>
        </section>
      `;
    }

    if (ott.length > 0) {
      bodyHtml += `
        <section style="margin-bottom: 3rem;">
          <h2 style="font-size: 1.75rem; border-bottom: 1px solid #DDD; padding-bottom: 0.5rem; margin-bottom: 1.5rem; font-family: serif;">What to Watch (OTT Releases)</h2>
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem;">
            ${ott.slice(0, 8).map((o: any) => `
              <div style="border: 1px solid #333; padding: 0.75rem; background: #141414; color: #FFF;">
                <h4 style="margin: 0 0 0.5rem; font-size: 1rem;">${escapeHtml(o.title)}</h4>
                <p style="font-size: 0.75rem; color: #C5A059; text-transform: uppercase;">${escapeHtml((o.platforms || []).join(", "))}</p>
              </div>
            `).join("")}
          </div>
        </section>
      `;
    }

    return `
      <div id="ssr-main-container" style="max-width: 1400px; margin: 0 auto; padding: 2rem 1.5rem; font-family: sans-serif;">
        <header style="margin-bottom: 2.5rem; border-bottom: 1px solid #DDD; padding-bottom: 1rem;">
          <h1 style="font-size: 2.5rem; margin: 0; font-family: serif; color: #0E0E0E;">Planet of Films</h1>
          <p style="color: #666; margin-top: 0.5rem; font-size: 1.05rem;">Home planet for Cinephiles</p>
        </header>
        <main>
          ${bodyHtml}
        </main>
      </div>
    `;
  }

  // 3. Fallback semantic block
  return `
    <div id="ssr-fallback-view" style="max-width: 1000px; margin: 0 auto; padding: 3rem 1.5rem; font-family: sans-serif;">
      <h1 style="font-size: 2.25rem; margin-bottom: 1rem; color: #0E0E0E; font-family: serif;">${escapeHtml(seo.title)}</h1>
      <p style="font-size: 1.15rem; color: #555; line-height: 1.6;">${escapeHtml(seo.description)}</p>
    </div>
  `;
}

/**
 * Injects dynamic SEO tags, Open Graph, Twitter Cards, JSON-LD,
 * initial data, AND server-rendered semantic HTML into index.html.
 */
export function injectSeoTags(baseHtml: string, seo: SeoPayload, pluginsConfig?: SitePluginsConfig): string {
  const safeJson = (val: any) =>
    JSON.stringify(val)
      .replace(/<\//g, "<\\/")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");

  const jsonLdScripts = seo.jsonLd
    .map((schema) => `<script type="application/ld+json">${safeJson(schema)}</script>`)
    .join("\n    ");

  const initialDataScript = seo.initialData
    ? `<script>window.__INITIAL_DATA__ = ${safeJson(seo.initialData)};</script>`
    : "";

  // ── Built-in Google Site Kit & OneSignal SDK Injection ──
  const extraHeadTags: string[] = [];
  const pStates = pluginsConfig?.pluginStates || {};
  const siteKitActive = pStates["site-kit"] !== false && pluginsConfig?.siteKit?.enabled;
  if (siteKitActive && pluginsConfig?.siteKit) {
    const gsc = (pluginsConfig.siteKit.gscVerificationMeta || "").trim();
    const ga4 = (pluginsConfig.siteKit.ga4MeasurementId || "").trim();
    const adsense = (pluginsConfig.siteKit.adsensePublisherId || "").trim();
    if (gsc) {
      extraHeadTags.push(`<meta name="google-site-verification" content="${escapeHtml(gsc)}" />`);
    }
    if (ga4 && /^[A-Z0-9-]+$/i.test(ga4) && !baseHtml.includes(`gtag/js?id=${ga4}`)) {
      extraHeadTags.push(
        `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(ga4)}"></script>`,
        `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(ga4)});</script>`
      );
    }
    if (adsense && /^ca-pub-\d+$/i.test(adsense)) {
      extraHeadTags.push(
        `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${escapeHtml(adsense)}" crossorigin="anonymous"></script>`
      );
    }
  }
  const oneSignalActive = pStates["onesignal"] !== false && pluginsConfig?.oneSignal?.enabled;
  if (oneSignalActive && pluginsConfig?.oneSignal?.appId && /^[a-f0-9-]{8,}$/i.test(pluginsConfig.oneSignal.appId.trim())) {
    const appId = pluginsConfig.oneSignal.appId.trim();
    extraHeadTags.push(
      `<script src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js" defer></script>`,
      `<script>window.OneSignalDeferred=window.OneSignalDeferred||[];OneSignalDeferred.push(async function(OneSignal){await OneSignal.init({appId:${JSON.stringify(appId)},allowLocalhostAsSecureOrigin:true});});</script>`
    );
  }

  const isPrivateOr404 =
    Boolean(seo.is404) ||
    seo.canonicalUrl.endsWith("/editorial-vault") ||
    seo.canonicalUrl.endsWith("/admin");
  const robotsContent = isPrivateOr404
    ? "noindex, nofollow"
    : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

  const metaTags = `
    <!-- Dynamic SEO Injected by PlanetOfFilms Node Engine -->
    <title>${escapeHtml(seo.title)}</title>
    <meta name="description" content="${escapeHtml(seo.description)}" />
    <meta name="robots" content="${robotsContent}" />
    <link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />

    <!-- Progressive Web App (PWA) & Mobile App Meta -->
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#0E0E0E" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="PlanetOfFilms" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="${seo.ogType}" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:title" content="${escapeHtml(seo.title)}" />
    <meta property="og:description" content="${escapeHtml(seo.description)}" />
    <meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />
    <meta property="og:image" content="${escapeHtml(seo.image)}" />
    ${seo.publishedTime ? `<meta property="article:published_time" content="${seo.publishedTime}" />` : ""}
    ${seo.authorName ? `<meta property="article:author" content="${escapeHtml(seo.authorName)}" />` : ""}
    ${seo.category ? `<meta property="article:section" content="${escapeHtml(seo.category)}" />` : ""}

    <!-- Twitter Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="${TWITTER_HANDLE}" />
    <meta name="twitter:title" content="${escapeHtml(seo.title)}" />
    <meta name="twitter:description" content="${escapeHtml(seo.description)}" />
    <meta name="twitter:image" content="${escapeHtml(seo.image)}" />

    ${jsonLdScripts}
    ${initialDataScript}
    ${extraHeadTags.join("\n    ")}
  `;

  // Replace default title and inject tags before </head>
  let html = baseHtml.replace(/<title>.*?<\/title>/i, "");
  html = html.replace("</head>", `${metaTags}\n  </head>`);

  // Inject crawler-accessible semantic snapshot into noscript to prevent FOUC for browser visitors
  const ssrContent = generateServerRenderedHtml(seo);
  if (html.includes('<div id="root"></div>')) {
    html = html.replace('<div id="root"></div>', `<div id="root"></div>\n  <noscript id="seo-fallback-content">\n${ssrContent}\n  </noscript>`);
  }

  return html;
}

function escapeHtml(str = ""): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
