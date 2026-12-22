import React, { useState, useMemo } from "react";
import { Article, Author, MovieCalendarEntry, OttListing } from "../types";
import { Tv, Search, Film, Sparkles, Filter, X, ExternalLink, Star, Calendar, ChevronRight } from "lucide-react";
import { formatDate, formatCategory, getReviewConsensus } from "../lib/formatters";
import { matchesWpCategoryFilter } from "../lib/wpCategories";
import { fetchArticleDetail } from "../lib/api";
import { buildOttDossier } from "../lib/ottToDossier";

export const DEFAULT_OTT_LISTINGS: OttListing[] = [
  {
    id: "ott_2620",
    title: "Dune: Part Two (2024)",
    slug: "dune-part-two",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/dune-part-3.png",
    platforms: ["Max", "Apple TV", "Prime Video"],
    publishedAt: "2024-03-01T00:00:00Z",
  },
  {
    id: "ott_2641",
    title: "The Substance (2024)",
    slug: "the-substance-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/WICKER.png",
    platforms: ["MUBI"],
    publishedAt: "2024-10-31T00:00:00Z",
  },
  {
    id: "ott_2642",
    title: "Challengers (2024)",
    slug: "challengers-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/08/WIFE-AND-DOG-1.png",
    platforms: ["Prime Video", "MGM+"],
    publishedAt: "2024-05-15T00:00:00Z",
  },
  {
    id: "ott_2643",
    title: "All of Us Strangers (2024)",
    slug: "all-of-us-strangers-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/quinton-terrentino.png",
    platforms: ["Hulu", "Disney+ Hotstar"],
    publishedAt: "2024-02-22T00:00:00Z",
  },
  {
    id: "ott_2644",
    title: "Anatomy of a Fall (2024)",
    slug: "anatomy-of-a-fall-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/06/Mala-bestia.png",
    platforms: ["Hulu", "MUBI"],
    publishedAt: "2024-03-22T00:00:00Z",
  },
  {
    id: "ott_2645",
    title: "Civil War (2024)",
    slug: "civil-war-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/the-thunder-game-1.png",
    platforms: ["Max", "Prime Video"],
    publishedAt: "2024-05-24T00:00:00Z",
  },
  {
    id: "ott_2646",
    title: "Conclave (2024)",
    slug: "conclave-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/doomsday-poster.png",
    platforms: ["Peacock", "Prime Video"],
    publishedAt: "2024-11-26T00:00:00Z",
  },
  {
    id: "ott_2647",
    title: "Shōgun (2024)",
    slug: "shogun-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/08/Korean-Kanakaraju.png",
    platforms: ["Hulu", "Disney+ Hotstar"],
    publishedAt: "2024-02-27T00:00:00Z",
  },
  {
    id: "ott_2648",
    title: "Ripley (2024)",
    slug: "ripley-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/Cliff-Booth.png",
    platforms: ["Netflix"],
    publishedAt: "2024-04-04T00:00:00Z",
  },
  {
    id: "ott_2649",
    title: "Babygirl (2025)",
    slug: "babygirl-2025",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/prahaar.png",
    platforms: ["Apple TV", "MUBI"],
    publishedAt: "2025-01-10T00:00:00Z",
  },
  {
    id: "ott_2650",
    title: "The Brutalist (2025)",
    slug: "the-brutalist-2025",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/ramayana-1.png",
    platforms: ["Apple TV", "Peacock"],
    publishedAt: "2025-02-14T00:00:00Z",
  },
  {
    id: "ott_2651",
    title: "Anora (2024)",
    slug: "anora-2024",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/the-india-story.png",
    platforms: ["Hulu", "Apple TV"],
    publishedAt: "2024-11-12T00:00:00Z",
  },
  {
    id: "ott_2621",
    title: "Oppenheimer (2023)",
    slug: "oppenheimer-2023",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/Christopher-Nolan.png",
    platforms: ["Prime Video", "Apple TV"],
    publishedAt: "2024-02-16T00:00:00Z",
  },
  {
    id: "ott_2622",
    title: "Killers of the Flower Moon (2023)",
    slug: "killers-of-the-flower-moon",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/quinton-terrentino.png",
    platforms: ["Apple TV"],
    publishedAt: "2024-01-12T00:00:00Z",
  },
  {
    id: "ott_2623",
    title: "The Further Mis-Adventures of Cliff Booth (2026)",
    slug: "cliff-booth-adventures",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/Cliff-Booth.png",
    platforms: ["Netflix"],
    publishedAt: "2026-03-15T00:00:00Z",
  },
  {
    id: "ott_2624",
    title: "Avengers: Doomsday (2026)",
    slug: "avengers-doomsday",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/doomsday-poster.png",
    platforms: ["Disney+ Hotstar"],
    publishedAt: "2026-03-20T00:00:00Z",
  },
  {
    id: "ott_2625",
    title: "The Mosquito Bowl (2026)",
    slug: "the-mosquito-bowl",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/TheMosquitoBowl.png",
    platforms: ["Netflix"],
    publishedAt: "2026-04-01T00:00:00Z",
  },
  {
    id: "ott_2626",
    title: "Ramayana: Part One (2026)",
    slug: "ramayana-part-one",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/ramayana-1.png",
    platforms: ["Prime Video", "JioCinema"],
    publishedAt: "2026-04-05T00:00:00Z",
  },
  {
    id: "ott_2627",
    title: "Clayface (2026)",
    slug: "clayface",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/clayface-1.png",
    platforms: ["Max", "Prime Video"],
    publishedAt: "2026-04-10T00:00:00Z",
  },
  {
    id: "ott_2628",
    title: "Wicker (2026)",
    slug: "wicker-2026",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/WICKER.png",
    platforms: ["MUBI"],
    publishedAt: "2026-04-15T00:00:00Z",
  },
  {
    id: "ott_2629",
    title: "Coyote vs. Acme (2026)",
    slug: "coyote-vs-acme",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/08/Coyote-vs.-Acme.png",
    platforms: ["Apple TV", "Prime Video"],
    publishedAt: "2026-04-20T00:00:00Z",
  },
  {
    id: "ott_2630",
    title: "Insidious: Out of the Further (2026)",
    slug: "insidious-out-of-the-further",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/08/Insidious_-Out-of-the-Further.png",
    platforms: ["Netflix", "SonyLIV"],
    publishedAt: "2026-04-25T00:00:00Z",
  },
  {
    id: "ott_2631",
    title: "The India Story: Slow Poison (2026)",
    slug: "the-india-story-slow-poison",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/the-india-story.png",
    platforms: ["Netflix"],
    publishedAt: "2026-05-01T00:00:00Z",
  },
  {
    id: "ott_2632",
    title: "Awarapan 2 (2026)",
    slug: "awarapan-2",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/awarapan-2.png",
    platforms: ["Prime Video", "JioCinema"],
    publishedAt: "2026-05-05T00:00:00Z",
  },
  {
    id: "ott_2633",
    title: "Prahaar – The Ujjwal Nikam Story (2026)",
    slug: "prahaar-ujjwal-nikam-story",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/07/prahaar.png",
    platforms: ["SonyLIV"],
    publishedAt: "2026-05-10T00:00:00Z",
  },
  {
    id: "ott_2634",
    title: "Korean Kanakaraju (2026)",
    slug: "korean-kanakaraju",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/08/Korean-Kanakaraju.png",
    platforms: ["Disney+ Hotstar"],
    publishedAt: "2026-05-15T00:00:00Z",
  },
  {
    id: "ott_2635",
    title: "Nagabandham: The Secret Treasure (2026)",
    slug: "nagabandham-secret-treasure",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/06/nagabandham.png",
    platforms: ["Prime Video"],
    publishedAt: "2026-05-20T00:00:00Z",
  },
  {
    id: "ott_2636",
    title: "Mandaadi (2026)",
    slug: "mandaadi",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/06/mandaadi.png",
    platforms: ["SonyLIV"],
    publishedAt: "2026-05-25T00:00:00Z",
  },
  {
    id: "ott_2637",
    title: "Bad Beast (Mala bèstia) (2026)",
    slug: "bad-beast-mala-bestia",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/06/Mala-bestia.png",
    platforms: ["MUBI"],
    publishedAt: "2026-06-01T00:00:00Z",
  },
  {
    id: "ott_2638",
    title: "Wife & Dog (2026)",
    slug: "wife-and-dog",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/08/WIFE-AND-DOG-1.png",
    platforms: ["Apple TV+", "MUBI"],
    publishedAt: "2026-06-05T00:00:00Z",
  },
  {
    id: "ott_2639",
    title: "Crayon Shin-chan the Movie: Spooky! My Yokai Vacation (2026)",
    slug: "crayon-shin-chan-yokai-vacation",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/06/Crayon-Shin-chan-the-Movie_-Spooky-My-Yokai-Vacation.png",
    platforms: ["Netflix"],
    publishedAt: "2026-06-10T00:00:00Z",
  },
  {
    id: "ott_2640",
    title: "The Hunger Games: Sunrise on the Reaping (2026)",
    slug: "hunger-games-sunrise-on-the-reaping",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2026/10/the-thunder-game-1.png",
    platforms: ["Prime Video", "Apple TV"],
    publishedAt: "2026-06-15T00:00:00Z",
  },
];

interface WhatToWatchViewProps {
  ottListings?: OttListing[];
  articles?: Article[];
  calendar?: MovieCalendarEntry[];
  authors?: Author[];
  onSelectArticle?: (art: Article) => void;
  onSelectMovie?: (movie: MovieCalendarEntry) => void;
  onNavigate?: (page: string) => void;
}

const PLATFORM_FILTERS = [
  { id: "all", label: "All Platforms" },
  { id: "Netflix", label: "Netflix" },
  { id: "Prime Video", label: "Prime Video" },
  { id: "Apple TV", label: "Apple TV+" },
  { id: "Disney+ Hotstar", label: "Disney+ Hotstar" },
  { id: "MUBI", label: "MUBI" },
  { id: "SonyLIV", label: "SonyLIV" },
  { id: "Paramount+", label: "Paramount+" },
];

function getPlatformBadgeStyle(platform: string): string {
  const p = platform.toLowerCase();
  if (p.includes("netflix")) return "bg-[#E50914] text-white";
  if (p.includes("prime")) return "bg-[#00A8E1] text-white";
  if (p.includes("apple")) return "bg-neutral-800 text-white";
  if (p.includes("disney") || p.includes("hotstar")) return "bg-[#113CCF] text-white";
  if (p.includes("mubi")) return "bg-[#2A2A2A] text-amber-300 border border-amber-300/30";
  if (p.includes("sony")) return "bg-[#002D62] text-white";
  if (p.includes("paramount")) return "bg-[#0064FF] text-white";
  return "bg-[#0E0E0E] text-white";
}

export default function WhatToWatchView({
  ottListings = [],
  articles = [],
  calendar = [],
  authors = [],
  onSelectArticle,
  onSelectMovie,
  onNavigate,
}: WhatToWatchViewProps) {
  const [selectedPlatform, setSelectedPlatform] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const rawListings = ottListings.length > 0 ? ottListings : DEFAULT_OTT_LISTINGS;

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name || "Film Critic";

  const criticRecommendations = useMemo(() => {
    const matched = articles.filter(
      (a) =>
        matchesWpCategoryFilter(a, "Film Reviews") ||
        matchesWpCategoryFilter(a, "What to Watch") ||
        matchesWpCategoryFilter(a, "Special Mention") ||
        a.category === "movie-analysis" ||
        a.isEditorPick
    );
    const pool = matched.length > 0 ? matched : articles;
    return pool.slice(0, 4);
  }, [articles]);

  const latestReleases = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    const active = calendar.filter((m) => !m.isArchived);
    const sorted = [...(active.length > 0 ? active : calendar)].sort((a, b) =>
      (a.releaseDate || "").localeCompare(b.releaseDate || "")
    );
    const upcoming = sorted.filter((m) => m.releaseDate && m.releaseDate >= todayStr);
    return (upcoming.length >= 4 ? upcoming : sorted).slice(0, 6);
  }, [calendar]);

  const filteredListings = useMemo(() => {
    return rawListings.filter((item) => {
      // Platform filter
      if (selectedPlatform !== "all") {
        const matchesPlatform = item.platforms.some((p) =>
          p.toLowerCase().includes(selectedPlatform.toLowerCase())
        );
        if (!matchesPlatform) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesPlatform = item.platforms.some((p) => p.toLowerCase().includes(q));
        if (!matchesTitle && !matchesPlatform) return false;
      }

      return true;
    });
  }, [rawListings, selectedPlatform, searchQuery]);

  const handleOpenOttCard = async (ott: OttListing) => {
    let linkedArticle: Article | null = null;
    const targetRef = (ott.articleSlug || "").trim();
    if (targetRef) {
      linkedArticle =
        articles.find(
          (a) => a.slug.toLowerCase() === targetRef.toLowerCase() || a.id.toLowerCase() === targetRef.toLowerCase()
        ) || (await fetchArticleDetail(targetRef));
    }
    if (!linkedArticle && ott.slug) {
      const localBySlug = articles.find((a) => a.slug.toLowerCase() === ott.slug.toLowerCase());
      linkedArticle = localBySlug || null;
    }

    const dossier = buildOttDossier(ott, calendar, articles, linkedArticle);
    if (onSelectMovie) {
      onSelectMovie(dossier);
    } else if (linkedArticle && onSelectArticle) {
      onSelectArticle(linkedArticle);
    } else {
      onNavigate?.("what-to-watch");
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* 1. MASTHEAD */}
      <div className="border-b border-[#2A2A2A] pb-6">
        <div className="flex items-center gap-2 mb-2">
          <Tv className="w-5 h-5 text-accent" />
          <span className="kicker tracking-widest text-xs uppercase font-bold text-accent">
            Streaming Intelligence • OTT Guide
          </span>
        </div>
        <h1 className="masthead-title text-4xl md:text-5xl lg:text-6xl text-white font-black mb-3 tracking-tight">
          What to Watch (OTT Releases)
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-4xl font-normal">
          Curated cinematic picks streaming across Netflix, Prime Video, Apple TV+, MUBI, Disney+Hotstar, SonyLIV, and Paramount+.
        </p>
      </div>

      {/* 2. FILTER & SEARCH BAR */}
      <div className="bg-[#FAF9F5] border border-[#DDD9D0] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Platform Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {PLATFORM_FILTERS.map((f) => {
            const count =
              f.id === "all"
                ? rawListings.length
                : rawListings.filter((it) =>
                    it.platforms.some((p) => p.toLowerCase().includes(f.id.toLowerCase()))
                  ).length;

            const isActive = selectedPlatform === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setSelectedPlatform(f.id)}
                className={`px-3 py-1.5 text-xs font-bold kicker tracking-wide uppercase transition border ${
                  isActive
                    ? "bg-[#0E0E0E] text-white border-[#0E0E0E]"
                    : "bg-white text-[#444] border-[#DDD9D0] hover:border-[#0E0E0E]"
                }`}
              >
                {f.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Live Search */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#888]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search titles or platform..."
            className="w-full pl-9 pr-8 py-2 bg-white border border-[#DDD9D0] text-sm focus:outline-none focus:border-[#0E0E0E] transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#888] hover:text-[#0E0E0E]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Count Indicator */}
      <div className="flex items-center justify-between text-xs kicker text-[#CCC] border-b border-[#333] pb-2">
        <span>
          Showing <strong className="text-white">{filteredListings.length}</strong> of {rawListings.length} titles
        </span>
        {(selectedPlatform !== "all" || searchQuery) && (
          <button
            onClick={() => {
              setSelectedPlatform("all");
              setSearchQuery("");
            }}
            className="text-red-400 hover:underline uppercase font-bold text-[11px]"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Latest Releases Banner Under the Line */}
      <div className="flex items-center justify-between pt-1 pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <h2 className="font-sans font-bold text-xs sm:text-sm uppercase tracking-widest text-white">
            Latest Streaming Releases (2024–2026) &amp; Digital Premieres
          </h2>
        </div>
        <span className="kicker text-[11px] text-[#CCC] hidden sm:inline">
          Verified Platforms &amp; Premieres
        </span>
      </div>

      {/* 3. GRID OF CARDS */}
      {filteredListings.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-[#DDD9D0] bg-white space-y-3">
          <Film className="w-10 h-10 text-[#888] mx-auto opacity-50" />
          <h3 className="font-display font-bold text-xl text-[#0E0E0E]">No titles found</h3>
          <p className="font-serif text-[#666] text-sm max-w-md mx-auto">
            No streaming releases matched your search criteria. Try selecting another platform or clear your search query.
          </p>
          <button
            onClick={() => {
              setSelectedPlatform("all");
              setSearchQuery("");
            }}
            className="mt-3 px-4 py-2 bg-[#0E0E0E] text-white text-xs kicker uppercase font-bold tracking-wider hover:bg-accent hover:text-black transition"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {filteredListings.map((ott) => (
            <div
              key={ott.id}
              onClick={() => handleOpenOttCard(ott)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleOpenOttCard(ott);
                }
              }}
              className="border border-[#DDD9D0] bg-white p-3 card-hover-lift flex flex-col justify-between group cursor-pointer hover:border-accent transition"
            >
              <div>
                <div className="w-full aspect-[2/3] bg-neutral-900 mb-3 overflow-hidden relative">
                  {ott.posterUrl ? (
                    <img
                      src={ott.posterUrl}
                      alt={ott.title}
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = "/movie_collage.png";
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/50">
                      <Film className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute top-2 left-2">
                    <span className="text-[9px] kicker font-bold bg-black/80 backdrop-blur-sm text-accent px-1.5 py-0.5 uppercase tracking-wider">
                      {ott.badge || "Streaming"}
                    </span>
                  </div>
                </div>

                <h3 className="font-display font-bold text-sm md:text-base text-[#0E0E0E] group-hover:text-accent transition mb-1 line-clamp-2 leading-tight">
                  {ott.title}
                </h3>
                <p className="kicker text-[10px] text-[#888] mb-2">
                  {ott.publishedAt ? new Date(ott.publishedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "Streaming Now"}
                </p>
              </div>

              <div className="flex flex-wrap gap-1 pt-2 border-t border-[#F0ECE1]">
                {ott.platforms.map((p, i) => (
                  <span
                    key={i}
                    className={`text-[9px] kicker font-bold px-2 py-0.5 uppercase tracking-wider rounded-none ${getPlatformBadgeStyle(
                      p
                    )}`}
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. CRITIC RECOMMENDATION SECTION (CMS-DRIVEN) */}
      {criticRecommendations.length > 0 && (
        <section className="bg-[#FAF9F5] border border-[#DDD9D0] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#DDD9D0] pb-4 gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Star className="w-4 h-4 text-accent fill-accent" />
                <span className="kicker text-accent text-xs uppercase font-bold tracking-widest">
                  Curated from CMS Editorial Desk
                </span>
              </div>
              <h2 className="font-display font-bold italic text-2xl sm:text-3xl text-[#0E0E0E]">
                Critic Recommendation
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.("review-round-up")}
              className="kicker text-xs font-bold uppercase text-[#0E0E0E] hover:text-accent flex items-center gap-1 cursor-pointer"
            >
              View Review Round Up <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {criticRecommendations.map((art) => {
              const consensus = getReviewConsensus(art.title, art.summary);
              return (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle?.(art)}
                  className="bg-white border border-[#DDD9D0] p-4 flex flex-col justify-between cursor-pointer group card-hover-lift"
                >
                  <div>
                    <div className="w-full aspect-[16/10] bg-[#141414] overflow-hidden mb-3 relative">
                      <img
                        src={art.image}
                        alt={art.imageAlt || art.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2 right-2 bg-black/85 text-accent px-2 py-0.5 text-[10px] kicker font-bold border border-accent/40">
                        {consensus.badge}
                      </span>
                    </div>
                    <span className="kicker text-[10px] text-accent font-bold uppercase block mb-1">
                      {formatCategory(art.subcategory || art.category)}
                    </span>
                    <h3 className="font-display font-bold text-base text-[#0E0E0E] group-hover:text-accent transition leading-snug mb-1.5 line-clamp-2">
                      {art.title}
                    </h3>
                    <p className="font-serif text-xs text-[#666] line-clamp-2 mb-3">
                      {art.summary}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#F0ECE1] flex items-center justify-between text-[10px] kicker text-[#888]">
                    <span>By {getAuthorName(art.authorId)}</span>
                    <span>{formatDate(art.publishDate, "medium")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. LATEST RELEASES SECTION (CMS CALENDAR) */}
      {latestReleases.length > 0 && (
        <section className="bg-[#121216] border border-[#26262F] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#26262F] pb-4 gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Calendar className="w-4 h-4 text-accent" />
                <span className="kicker text-accent text-xs uppercase font-bold tracking-widest">
                  Theatrical &amp; Premiere Schedule
                </span>
              </div>
              <h2 className="font-display font-bold italic text-2xl sm:text-3xl text-white">
                Latest Releases
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.("calendar")}
              className="kicker text-xs font-bold uppercase text-accent hover:text-white flex items-center gap-1 cursor-pointer"
            >
              Open Full Calendar <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {latestReleases.map((mov) => (
              <div
                key={mov.id}
                onClick={() => (onSelectMovie ? onSelectMovie(mov) : onNavigate?.("calendar"))}
                className="bg-[#1A1A20] border border-[#2B2B35] hover:border-accent p-3.5 cursor-pointer flex flex-col justify-between transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="kicker text-[10px] text-accent font-bold uppercase">
                      {mov.region || "Global"}
                    </span>
                    <span className="text-[10px] font-mono text-[#AAA]">
                      {mov.releaseDate || "TBD"}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-sm text-white line-clamp-2 mb-1">
                    {mov.title}
                  </h3>
                  {mov.director && (
                    <p className="font-serif italic text-[11px] text-[#999] line-clamp-1">
                      Dir. {mov.director}
                    </p>
                  )}
                </div>
                {mov.genre && mov.genre.length > 0 && (
                  <div className="pt-2 mt-2 border-t border-[#26262F] text-[10px] kicker text-[#CCC] truncate">
                    {mov.genre.slice(0, 2).join(" • ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
