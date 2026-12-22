import { Article, MovieCalendarEntry, OttListing } from "../types";

function cleanBaseTitle(raw: string): string {
  return String(raw || "")
    .replace(/\(\d{4}\)/g, "")
    .replace(/[–—]/g, " ")
    .replace(/&#0?38;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function buildOttDossier(
  ott: OttListing,
  calendar: MovieCalendarEntry[],
  articles: Article[],
  linkedArticle?: Article | null
): MovieCalendarEntry {
  const cleanTitle = cleanBaseTitle(ott.title);
  const shortTitle = cleanTitle.split(":")[0].trim();
  const escRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Enrich from matching Movie Calendar entry if one exists
  const matchedMovie =
    calendar.find((m) => (m.slug || "").toLowerCase() === (ott.slug || "").toLowerCase()) ||
    (cleanTitle.length >= 4
      ? calendar.find((m) => cleanBaseTitle(m.title) === cleanTitle)
      : undefined) ||
    (shortTitle.length >= 5
      ? calendar.find((m) => cleanBaseTitle(m.title).includes(shortTitle))
      : undefined);

  // Resolve linked article for extra dossier content & related coverage
  let resolvedArticle = linkedArticle || null;
  if (!resolvedArticle && ott.articleSlug) {
    const ref = ott.articleSlug.trim().toLowerCase();
    resolvedArticle =
      articles.find((a) => a.slug.toLowerCase() === ref || a.id.toLowerCase() === ref) || null;
  }
  if (!resolvedArticle) {
    const fullRx = cleanTitle.length >= 4 ? new RegExp(`\\b${escRx(cleanTitle)}\\b`, "i") : null;
    const baseRx = shortTitle.length >= 5 ? new RegExp(`\\b${escRx(shortTitle)}\\b`, "i") : null;
    resolvedArticle =
      (fullRx ? articles.find((a) => fullRx.test(a.title || "")) : undefined) ||
      (baseRx ? articles.find((a) => baseRx.test(a.title || "")) : undefined) ||
      null;
  }

  const platformsText = (ott.platforms || []).join(", ") || "Streaming Platforms";
  const relatedSet = new Set<string>(matchedMovie?.relatedArticles || []);
  if (resolvedArticle?.slug) relatedSet.add(resolvedArticle.slug);

  const summaryText =
    ott.summary?.trim() ||
    resolvedArticle?.summary?.trim() ||
    matchedMovie?.description?.trim() ||
    `${ott.title} is now featured on What to Watch (${platformsText}).`;

  const richContent =
    (resolvedArticle?.content && resolvedArticle.content.trim().length > 40
      ? resolvedArticle.content
      : matchedMovie?.content && matchedMovie.content.trim()
        ? matchedMovie.content
        : `<p>${summaryText}</p><p><strong>Where to Watch:</strong> ${platformsText}</p>`);

  return {
    id: matchedMovie?.id || `ott_${ott.id}`,
    title: ott.title,
    slug: ott.slug || matchedMovie?.slug || ott.id,
    releaseDate: matchedMovie?.releaseDate || (ott.publishedAt ? ott.publishedAt.split("T")[0] : null),
    region: matchedMovie?.region || "world",
    country: matchedMovie?.country || "",
    genre: matchedMovie?.genre?.length ? matchedMovie.genre : ["Streaming"],
    director: matchedMovie?.director || "",
    cast: matchedMovie?.cast || [],
    description: summaryText,
    content: richContent,
    posterUrl: ott.posterUrl || matchedMovie?.posterUrl || resolvedArticle?.image || "/movie_collage.png",
    trailerUrl: ott.trailerUrl || matchedMovie?.trailerUrl || "",
    isArchived: matchedMovie?.isArchived || false,
    theatricalStatus: ott.badge || matchedMovie?.theatricalStatus || "Streaming Now",
    distribution: `Streaming on ${platformsText}`,
    projectionFormats: matchedMovie?.projectionFormats || "4K / HD Streaming",
    audienceStatus: ott.badge || matchedMovie?.audienceStatus || "Editor's Streaming Pick",
    relatedArticles: Array.from(relatedSet),
    platforms: ott.platforms || [],
    badge: ott.badge || "Streaming",
    source: "what-to-watch",
  };
}
