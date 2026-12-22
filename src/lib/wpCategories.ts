// src/lib/wpCategories.ts
// Shared WordPress-aligned category hierarchy and public website filter matchers

import { Article, ArticleCategory, Category, SectionKey } from "../types";

export interface WpCategoryOption {
  name: string;
  slug: string;
  parentName?: string;
  routeCategory: ArticleCategory;
  sectionKey: SectionKey;
}

export const WP_CATEGORY_TREE: Array<{
  parent: string;
  routeCategory: ArticleCategory;
  sectionKey: SectionKey;
  children: Array<{ name: string; slug: string; routeCategory?: ArticleCategory; sectionKey?: SectionKey }>;
}> = [
  {
    parent: "POF Features",
    routeCategory: "features",
    sectionKey: "features",
    children: [
      { name: "In Depth", slug: "in-depth" },
      { name: "Special Feature", slug: "special-feature" },
      { name: "Top Feature", slug: "top-feature" },
    ],
  },
  {
    parent: "POF Movie Analysis",
    routeCategory: "movie-analysis",
    sectionKey: "movie-analysis",
    children: [
      { name: "Festival and Awards", slug: "festival-and-awards", routeCategory: "festivals-awards", sectionKey: "festivals-awards" },
      { name: "Film Reviews", slug: "film-reviews" },
      { name: "Movie Analysis", slug: "movie-analysis" },
      { name: "Special Mention", slug: "special-mention" },
      { name: "This Friday", slug: "this-friday" },
      { name: "What to Watch", slug: "what-to-watch" },
    ],
  },
  {
    parent: "POF News",
    routeCategory: "news",
    sectionKey: "news-world",
    children: [
      { name: "Bollywood News", slug: "bollywood-news", sectionKey: "news-bollywood" },
      { name: "Hollywood News", slug: "hollywood-news", sectionKey: "news-hollywood" },
      { name: "Most Popular", slug: "most-popular", sectionKey: "home" },
      { name: "Regional Cinema News", slug: "regional-cinema-news", sectionKey: "news-world" },
      { name: "South Indian Cinema News", slug: "south-indian-cinema-news", sectionKey: "news-world" },
      { name: "Top News", slug: "top-news", sectionKey: "home" },
      { name: "Trending", slug: "trending", sectionKey: "home" },
      { name: "World Cinema News", slug: "world-cinema-news", sectionKey: "news-world" },
    ],
  },
  {
    parent: "POF Trade",
    routeCategory: "trade",
    sectionKey: "trade",
    children: [
      { name: "Box Office", slug: "box-office" },
      { name: "Top Trade News", slug: "top-trade-news" },
    ],
  },
  {
    parent: "top5agathachristie",
    routeCategory: "features",
    sectionKey: "features",
    children: [],
  },
  {
    parent: "Uncategorized",
    routeCategory: "news",
    sectionKey: "home",
    children: [],
  },
];

export const ALL_WP_CATEGORY_OPTIONS: WpCategoryOption[] = (() => {
  const list: WpCategoryOption[] = [];
  for (const grp of WP_CATEGORY_TREE) {
    list.push({
      name: grp.parent,
      slug: grp.parent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      routeCategory: grp.routeCategory,
      sectionKey: grp.sectionKey,
    });
    for (const ch of grp.children) {
      list.push({
        name: ch.name,
        slug: ch.slug,
        parentName: grp.parent,
        routeCategory: ch.routeCategory || grp.routeCategory,
        sectionKey: ch.sectionKey || grp.sectionKey,
      });
    }
  }
  return list;
})();

/**
 * Merges static WP category groups with any extra categories created dynamically in Admin -> Categories
 */
export function buildHierarchicalCategories(dynamicCats: Category[] = []) {
  const knownNames = new Set(ALL_WP_CATEGORY_OPTIONS.map((c) => c.name.toLowerCase()));
  const extras: WpCategoryOption[] = (dynamicCats || [])
    .filter((c) => c.name && !knownNames.has(c.name.toLowerCase()))
    .map((c) => ({
      name: c.name,
      slug: c.slug,
      routeCategory: "news" as ArticleCategory,
      sectionKey: "home" as SectionKey,
    }));
  return { groups: WP_CATEGORY_TREE, extras };
}

/**
 * Matches whether an article belongs to a given WordPress category filter chip.
 * Checks explicit wpCategories[], subcategory, sections, tags, flags, and title fallback.
 */
export function matchesWpCategoryFilter(art: Article, filterKey: string): boolean {
  if (!filterKey || filterKey === "all") return true;
  const f = filterKey.toLowerCase().trim();

  const wpCatsLower = (art.wpCategories || []).map((c) => c.toLowerCase().trim());
  if (wpCatsLower.includes(f)) return true;

  const subLower = (art.subcategory || "").toLowerCase().trim();
  if (subLower === f) return true;

  const titleLower = (art.title || "").toLowerCase();
  const summaryLower = (art.summary || "").toLowerCase();
  const tagsLower = (art.tags || []).map((t) => t.toLowerCase());
  const secs = art.sections || [];

  switch (f) {
    case "pof features":
      return (
        art.category === "features" ||
        secs.includes("features") ||
        ["in depth", "special feature", "top feature"].includes(subLower) ||
        subLower.includes("feature")
      );
    case "in depth":
      return subLower.includes("in depth") || subLower.includes("in-depth") || titleLower.includes("in depth");
    case "special feature":
      return subLower.includes("special feature");
    case "top feature":
      return subLower.includes("top feature") || (art.category === "features" && Boolean(art.isHero));

    case "pof movie analysis":
      return (
        art.category === "movie-analysis" ||
        secs.includes("movie-analysis") ||
        ["festival and awards", "film reviews", "movie analysis", "special mention", "this friday", "what to watch"].includes(subLower)
      );
    case "festival and awards":
      return (
        art.category === "festivals-awards" ||
        secs.includes("festivals-awards") ||
        subLower.includes("festival") ||
        subLower.includes("award")
      );
    case "film reviews":
      return subLower.includes("film review") || subLower.includes("review") || tagsLower.some((t) => t.includes("review"));
    case "movie analysis":
      return subLower.includes("movie analysis") || art.category === "movie-analysis";
    case "special mention":
      return subLower.includes("special mention");
    case "this friday":
      return subLower.includes("this friday") || titleLower.includes("this friday");
    case "what to watch":
      return subLower.includes("what to watch") || titleLower.includes("what to watch");

    case "pof news":
      return art.category === "news" || secs.some((s) => s.startsWith("news-")) || subLower.includes("news");
    case "bollywood news":
    case "bollywood":
      return (
        secs.includes("news-bollywood") ||
        subLower.includes("bollywood") ||
        titleLower.includes("bollywood") ||
        titleLower.includes("hindi")
      );
    case "hollywood news":
    case "hollywood":
      return secs.includes("news-hollywood") || subLower.includes("hollywood") || titleLower.includes("hollywood");
    case "most popular":
      return subLower.includes("most popular") || (art.views || 0) >= 500 || Boolean(art.isEditorPick);
    case "regional cinema news":
      return subLower.includes("regional") || titleLower.includes("marathi") || titleLower.includes("punjabi") || titleLower.includes("bengali");
    case "south indian cinema news":
      return (
        subLower.includes("south india") ||
        titleLower.includes("tamil") ||
        titleLower.includes("telugu") ||
        titleLower.includes("malayalam") ||
        titleLower.includes("kannada")
      );
    case "top news":
      return subLower.includes("top news") || Boolean(art.isHero) || Boolean(art.isEditorPick);
    case "trending":
      return subLower.includes("trending") || Boolean(art.isTrending);
    case "world cinema news":
    case "world":
      return (
        secs.includes("news-world") ||
        subLower.includes("world") ||
        subLower.includes("regional") ||
        subLower.includes("south indian")
      );
    case "china-korea-japan":
      return (
        secs.includes("news-ckj") ||
        subLower.includes("china") ||
        subLower.includes("korea") ||
        subLower.includes("japan") ||
        titleLower.includes("china") ||
        titleLower.includes("korea") ||
        titleLower.includes("japan") ||
        titleLower.includes("anime")
      );
    case "europe":
      return (
        secs.includes("news-europe") ||
        subLower.includes("europe") ||
        subLower.includes("uk") ||
        subLower.includes("france") ||
        subLower.includes("british") ||
        titleLower.includes("europe") ||
        titleLower.includes("cannes") ||
        titleLower.includes("bafta")
      );

    case "pof trade":
      return art.category === "trade" || secs.includes("trade") || subLower.includes("trade") || subLower.includes("box office");
    case "box office":
      return subLower.includes("box office") || titleLower.includes("box office");
    case "top trade news":
      return subLower.includes("top trade");

    case "top5agathachristie":
      return (
        subLower.includes("agatha") ||
        titleLower.includes("agatha christie") ||
        summaryLower.includes("agatha christie") ||
        tagsLower.some((t) => t.includes("agatha"))
      );
    case "uncategorized":
      return subLower === "uncategorized" || subLower === "general" || !subLower;

    default:
      return subLower.includes(f) || titleLower.includes(f) || tagsLower.includes(f);
  }
}
