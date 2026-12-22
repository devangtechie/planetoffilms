// src/components/HomeView.tsx
// Comprehensive Homepage satisfying all SOW Section 1 requirements:
// • Hero Section (Top Stories Carousel with Auto-Advance & Controls)
// • Feature Stories & In-Depth Articles
// • Latest Feed
// • Dedicated Box Office & Theatrical Pulse Widget
// • Review Roundups & Critical Verdicts
// • Movie Analysis & Deconstructions
// • Dedicated Festivals & Awards Circuit Widget
// • What to Watch (OTT Releases Slider)
// • Google Web Stories
// • Dedicated Newsletter Section
// • Trending Content Modules (6 Ranked Cards + High-Velocity Tags)
// • Related Content Carousels and Sliders (with Left/Right Navigation Controls)

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Article, Author, Poll, MovieCalendarEntry, WebStory, OttListing, AdSlotsConfig, HomePageConfig, BoxOfficeRegion } from "../types";
import { DEFAULT_OTT_LISTINGS } from "./WhatToWatchView";
import { buildOttDossier } from "../lib/ottToDossier";
import { Translations } from "../i18n";
import { formatDate, formatCategory, getReviewConsensus } from "../lib/formatters";
import { matchesWpCategoryFilter } from "../lib/wpCategories";
import { BOX_OFFICE_REGIONS, DEFAULT_HOME_CONFIG, mergeHomeConfig } from "../lib/homeConfigDefaults";
import AdSlotBanner from "./AdSlotBanner";
import {
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Star,
  Film,
  Trophy,
  ExternalLink,
  Mail,
  CheckCircle2,
  Sparkles,
  BarChart3,
  Clapperboard,
  Tv,
  Flame,
  Check,
} from "lucide-react";
import { subscribeNewsletter } from "../lib/api";

interface HomeViewProps {
  articles: Article[];
  authors: Author[];
  polls: Poll[];
  calendar: MovieCalendarEntry[];
  webStories?: WebStory[];
  ottListings?: OttListing[];
  adSlots?: AdSlotsConfig | null;
  homeConfig?: HomePageConfig | null;
  onSelectArticle: (art: Article) => void;
  onSelectMovie?: (mov: MovieCalendarEntry) => void;
  onSelectWebStory?: (story: WebStory) => void;
  onNavigate: (page: string) => void;
  t: Translations;
  lang: string;
}

interface BoxOfficeLeaderboardItem {
  rank: number;
  title: string;
  distributor: string;
  weekend: string;
  domestic: string;
  worldwide: string;
  change: string;
  isPositive: boolean;
}

const BOX_OFFICE_LEADERBOARD: BoxOfficeLeaderboardItem[] = [
  {
    rank: 1,
    title: "Dune: Part Three",
    distributor: "Warner Bros. / Legendary",
    weekend: "$82.5M",
    domestic: "$245.8M",
    worldwide: "$612.4M",
    change: "+14%",
    isPositive: true,
  },
  {
    rank: 2,
    title: "Avengers: Doomsday",
    distributor: "Marvel Studios / Disney",
    weekend: "$68.2M",
    domestic: "$410.5M",
    worldwide: "$1,085.2M",
    change: "-28%",
    isPositive: false,
  },
  {
    rank: 3,
    title: "Ramayana: Part 1",
    distributor: "Namit Malhotra / Prime Focus",
    weekend: "$34.1M",
    domestic: "$72.0M",
    worldwide: "$198.5M",
    change: "NEW",
    isPositive: true,
  },
  {
    rank: 4,
    title: "Wife & Dog",
    distributor: "Guy Ritchie / Black Bear",
    weekend: "$19.4M",
    domestic: "$48.2M",
    worldwide: "$88.6M",
    change: "-18%",
    isPositive: false,
  },
  {
    rank: 5,
    title: "Mouthwashing: The Movie",
    distributor: "A24 / Neon",
    weekend: "$11.8M",
    domestic: "$26.4M",
    worldwide: "$41.2M",
    change: "NEW",
    isPositive: true,
  },
];

const DEFAULT_WEB_STORIES: WebStory[] = [
  {
    id: "ws_1",
    title: "10 Most Anticipated Sci-Fi Epics of 2026",
    slug: "most-anticipated-scifi-2026",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2025/01/vertigo.png",
    link: "https://planetoffilms.com",
  },
  {
    id: "ws_2",
    title: "Cannes Palme d'Or Contenders Ranking",
    slug: "cannes-palme-dor-contenders",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2025/01/ben-hur.png",
    link: "https://planetoffilms.com",
  },
  {
    id: "ws_3",
    title: "Highest Grossing Theatrical Openings Ranked",
    slug: "highest-grossing-openings",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2025/01/sayonara.png",
    link: "https://planetoffilms.com",
  },
  {
    id: "ws_4",
    title: "Every Christopher Nolan Film Ranked by Box Office",
    slug: "christopher-nolan-box-office",
    posterUrl: "https://planetoffilms.com/wp-content/uploads/2025/01/the-ten-commandments.png",
    link: "https://planetoffilms.com",
  },
  {
    id: "ws_5",
    title: "Top 10 Female Directors Shaping Modern Cinema",
    slug: "top-female-directors",
    posterUrl: "/movie_collage.png",
    link: "https://planetoffilms.com",
  },
  {
    id: "ws_6",
    title: "Method Acting & Transformative Screen Roles",
    slug: "transformative-screen-roles",
    posterUrl: "/movie_collage.png",
    link: "https://planetoffilms.com",
  },
];

export default function HomeView({
  articles,
  authors,
  polls,
  calendar,
  webStories = [],
  ottListings = [],
  adSlots,
  homeConfig,
  onSelectArticle,
  onSelectMovie,
  onSelectWebStory,
  onNavigate,
  t,
  lang,
}: HomeViewProps) {
  const cfg = useMemo(() => mergeHomeConfig(homeConfig), [homeConfig]);
  const [pollVotes, setPollVotes] = useState<Record<string, string>>({});
  const [showPollResults, setShowPollResults] = useState(false);
  const [pollSubmitted, setPollSubmitted] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [isTickerPaused, setIsTickerPaused] = useState(false);
  const [selectedOttPlatform, setSelectedOttPlatform] = useState<string>("all");

  // Slider refs for interactive carousels
  const featuresSliderRef = useRef<HTMLDivElement>(null);
  const ottSliderRef = useRef<HTMLDivElement>(null);
  const gemsSliderRef = useRef<HTMLDivElement>(null);
  const storiesSliderRef = useRef<HTMLDivElement>(null);

  const scrollSlider = (ref: React.RefObject<HTMLDivElement | null>, amount: number) => {
    const el = ref.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (amount < 0 && el.scrollLeft <= 4 && maxScroll > 4) {
      el.scrollTo({ left: maxScroll, behavior: "smooth" });
    } else if (amount > 0 && el.scrollLeft >= maxScroll - 4 && maxScroll > 4) {
      el.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      el.scrollBy({ left: amount, behavior: "smooth" });
    }
  };

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name ?? "Editorial Staff";

  const getImageFocalClass = (src = "", focal?: string) => {
    if (focal === "top") return "object-top";
    if (focal === "bottom") return "object-bottom";
    if (focal === "center") return "object-center";
    if (
      src.includes("ramcharan") ||
      src.includes("rc17") ||
      src.includes("portrait") ||
      src.includes("faces") ||
      src.includes("person")
    ) {
      return "object-top";
    }
    return "object-center";
  };

  const availableArticles = useMemo(() => {
    const map = new Map<string, Article>();
    for (const a of articles) map.set(a.id, a);
    for (const a of cfg.resolvedPinnedArticles || []) {
      if (a?.id && !map.has(a.id)) map.set(a.id, a);
    }
    return Array.from(map.values());
  }, [articles, cfg.resolvedPinnedArticles]);

  // ─── TOP STORIES HERO CAROUSEL STATE & AUTO-CYCLE ───
  const heroStories = useMemo(() => {
    const maxSlides = Math.min(8, Math.max(1, cfg.hero.maxSlides || 5));
    const list: Article[] = [];
    const sorted = [...articles].sort(
      (a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime()
    );
    // 0. Respect manually pinned hero articles from Home Page Editor
    for (const pinnedId of cfg.hero.pinnedArticleIds || []) {
      const found = availableArticles.find((a) => a.id === pinnedId);
      if (found && list.length < maxSlides && !list.some((x) => x.id === found.id)) {
        list.push(found);
      }
    }
    // 1. The absolute freshest breaking story
    if (list.length < maxSlides && sorted[0] && !list.some((x) => x.id === sorted[0].id)) {
      list.push(sorted[0]);
    }
    // 2. Prioritize explicitly flagged isHero articles
    sorted.filter((a) => a.isHero).forEach((a) => {
      if (list.length < maxSlides && !list.some((x) => x.id === a.id)) {
        list.push(a);
      }
    });
    // 3. Fill up to maxSlides with newest breaking articles
    for (const a of sorted) {
      if (list.length >= maxSlides) break;
      if (!list.some((x) => x.id === a.id)) {
        list.push(a);
      }
    }
    return list;
  }, [articles, availableArticles, cfg.hero.maxSlides, cfg.hero.pinnedArticleIds]);

  const [activeHeroIndex, setActiveHeroIndex] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const [latestCategoryFilter, setLatestCategoryFilter] = useState<string>("all");
  const [activeBoxOfficeRegion, setActiveBoxOfficeRegion] = useState<BoxOfficeRegion>("usa");

  // Auto-advance hero carousel
  useEffect(() => {
    if (heroStories.length <= 1 || isHeroPaused) return;
    const ms = Math.max(3, Number(cfg.hero.autoAdvanceSec) || 7) * 1000;
    const interval = setInterval(() => {
      setActiveHeroIndex((prev) => (prev + 1) % heroStories.length);
    }, ms);
    return () => clearInterval(interval);
  }, [heroStories.length, isHeroPaused, cfg.hero.autoAdvanceSec]);

  const currentHero = heroStories[activeHeroIndex] || heroStories[0] || articles[0];

  // ─── STRICT DEDUPLICATION ACROSS ALL HOMEPAGE MODULES (MEMOIZED) ───
  const {
    secondStory,
    thirdStory,
    finalTrending,
    finalEditorPicks,
    boxOfficeArts,
    latestArticles,
    fastWireArticles,
    finalFestivals,
    finalReviews,
    finalAnalysis,
    hiddenGems,
  } = useMemo(() => {
    const usedArticleIds = new Set<string>();
    const byId = new Map<string, Article>(
      availableArticles.map((a) => [a.id, a] as [string, Article])
    );

    const fillSection = (
      pinnedIds: string[] | undefined,
      limit: number,
      predicate?: (a: Article) => boolean,
      allowReuseIfShort = false
    ): Article[] => {
      const out: Article[] = [];
      for (const id of pinnedIds || []) {
        if (out.length >= limit) break;
        const found = byId.get(id);
        if (found && !out.some((x) => x.id === found.id)) {
          out.push(found);
          usedArticleIds.add(found.id);
        }
      }
      if (predicate && out.length < limit) {
        for (const a of articles) {
          if (out.length >= limit) break;
          if (!usedArticleIds.has(a.id) && predicate(a)) {
            out.push(a);
            usedArticleIds.add(a.id);
          }
        }
      }
      if (out.length < limit) {
        for (const a of articles) {
          if (out.length >= limit) break;
          if (!usedArticleIds.has(a.id)) {
            out.push(a);
            usedArticleIds.add(a.id);
          }
        }
      }
      if (allowReuseIfShort && out.length < limit) {
        for (const a of articles) {
          if (out.length >= limit) break;
          if (!out.some((x) => x.id === a.id)) {
            out.push(a);
          }
        }
      }
      return out;
    };

    // Reserve hero stories to prevent duplicates across homepage
    heroStories.forEach((a) => usedArticleIds.add(a.id));

    // 2. Curated Highlights (Split Cards - supports pinned picks from Home Page Editor)
    const manualHighlights = (cfg.highlights.articleIds || [])
      .map((id) => byId.get(id))
      .filter((a): a is Article => Boolean(a));
    const second = manualHighlights[0] || articles.find((a) => !usedArticleIds.has(a.id)) || articles[1];
    if (second) usedArticleIds.add(second.id);
    const third = manualHighlights[1] || articles.find((a) => !usedArticleIds.has(a.id)) || articles[2];
    if (third) usedArticleIds.add(third.id);

    // 4. Trending Content Modules
    const trendingLimit = Math.min(12, Math.max(3, Number(cfg.trending.maxItems) || 6));
    const fTrending = fillSection(cfg.trending.pinnedArticleIds, trendingLimit, (a) => Boolean(a.isTrending));

    // 5. Feature Stories & Editor's Picks (Carousel 1)
    const featuresLimit = Math.min(16, Math.max(3, Number(cfg.features.maxItems) || 6));
    const fEditorPicks = fillSection(
      cfg.features.pinnedArticleIds,
      featuresLimit,
      (a) => Boolean(a.isEditorPick || a.category === "features")
    );

    // 6. Box Office & Trade Articles (Leaderboard Wire + Sidebar)
    const bOfficeArts = fillSection(
      cfg.boxOffice.pinnedArticleIds,
      6,
      (a) =>
        a.category === "trade" ||
        a.title.toLowerCase().includes("box office") ||
        a.title.toLowerCase().includes("theatrical") ||
        Boolean(a.tags?.some((t) => t.toLowerCase().includes("box office") || t.toLowerCase().includes("trade")))
    );

    // 7. The Latest Feed (1 Lead + 4 Secondary = 5 cards) & Fast Wire Sidebar
    const lArticles = fillSection(cfg.latest.pinnedArticleIds, 5);
    const manualFastWire = (cfg.latest.fastWireArticleIds || [])
      .map((id) => byId.get(id))
      .filter((a): a is Article => Boolean(a));
    const fWire = manualFastWire.length > 0 ? manualFastWire.slice(0, 6) : lArticles.slice(1, 5);

    // 8. Festivals & Awards Spotlight (4 cards for prestige grid)
    const fFestivals = fillSection(
      cfg.festivals.pinnedArticleIds,
      4,
      (a) =>
        a.category === "festivals-awards" ||
        Boolean(a.subcategory?.toLowerCase().includes("festival")) ||
        Boolean(
          a.tags?.some((t) =>
            ["festival", "cannes", "oscar", "venice"].some((k) => t.toLowerCase().includes(k))
          )
        )
    );

    // 9. Review Roundups (4 cards)
    const fReviews = fillSection(
      cfg.reviews.pinnedArticleIds,
      4,
      (a) =>
        a.title.toLowerCase().includes("review") ||
        Boolean(a.subcategory?.toLowerCase().includes("review")) ||
        Boolean(a.tags?.some((t) => t.toLowerCase().includes("review")))
    );

    // 10. Movie Analysis & Thematic Deconstructions (3 cards in 3-column grid)
    const fAnalysis = fillSection(
      cfg.analysis.pinnedArticleIds,
      3,
      (a) =>
        (a.category === "movie-analysis" ||
          Boolean(a.subcategory?.toLowerCase().includes("analysis")) ||
          Boolean(a.subcategory?.toLowerCase().includes("deconstruction")) ||
          Boolean(
            a.tags?.some((t) =>
              ["analysis", "deconstruction", "thematic", "breakdown", "retrospective"].some((k) =>
                t.toLowerCase().includes(k)
              )
            )
          )) &&
        !a.title.toLowerCase().includes("review"),
      true
    );

    // 11. Hidden Gems / Curated Cinephile Selections (Filmstrip Carousel - 8 cards)
    const hGems = fillSection(
      cfg.hiddenGems.pinnedArticleIds,
      8,
      (a) =>
        a.category === "movie-analysis" ||
        a.category === "features" ||
        Boolean(a.subcategory?.toLowerCase().includes("retrospective")) ||
        Boolean(
          a.tags?.some((t) =>
            ["classic", "director", "cinema", "masterpiece", "retrospective", "gem", "foreign", "film", "tiffcom"].some(
              (k) => t.toLowerCase().includes(k)
            )
          )
        ),
      true
    );

    return {
      secondStory: second,
      thirdStory: third,
      finalTrending: fTrending,
      finalEditorPicks: fEditorPicks,
      boxOfficeArts: bOfficeArts,
      latestArticles: lArticles,
      fastWireArticles: fWire,
      finalFestivals: fFestivals,
      finalReviews: fReviews,
      finalAnalysis: fAnalysis,
      hiddenGems: hGems,
    };
  }, [
    articles,
    availableArticles,
    heroStories,
    cfg.highlights.articleIds,
    cfg.trending.maxItems,
    cfg.trending.pinnedArticleIds,
    cfg.features.maxItems,
    cfg.features.pinnedArticleIds,
    cfg.boxOffice.pinnedArticleIds,
    cfg.latest.pinnedArticleIds,
    cfg.latest.fastWireArticleIds,
    cfg.festivals.pinnedArticleIds,
    cfg.reviews.pinnedArticleIds,
    cfg.analysis.pinnedArticleIds,
    cfg.hiddenGems.pinnedArticleIds,
  ]);

  // 3. Ticker (Trending items, strictly excludes the current active Hero Article)
  const tickerArticles = articles.filter((a) => a.isTrending && a.id !== currentHero?.id);

  // What to Watch (OTT) filter
  const rawOtt = ottListings.length > 0 ? ottListings : DEFAULT_OTT_LISTINGS;
  const displayOtt =
    selectedOttPlatform === "all"
      ? rawOtt
      : rawOtt.filter((o) => o.platforms.some((p) => p.toLowerCase().includes(selectedOttPlatform.toLowerCase())));

  const displayWebStories = webStories.length > 0 ? webStories : DEFAULT_WEB_STORIES;
  const activePoll = polls[0];

  const HOME_FEED_FILTERS = [
    "all",
    "Top News",
    "Trending",
    "Most Popular",
    "Bollywood News",
    "Hollywood News",
    "South Indian Cinema News",
    "Regional Cinema News",
    "World Cinema News",
    "Box Office",
    "Top Trade News",
    "In Depth",
    "Special Feature",
    "Top Feature",
    "Movie Analysis",
    "Film Reviews",
    "Festival and Awards",
    "Special Mention",
    "This Friday",
    "What to Watch",
    "top5agathachristie",
    "Uncategorized",
  ];

  const filteredLatestFeed =
    latestCategoryFilter === "all"
      ? latestArticles
      : articles.filter((a) => matchesWpCategoryFilter(a, latestCategoryFilter));

  // Theatrical Calendar: strictly filter for future upcoming releases and sort chronological ascending
  const todayStr = new Date().toISOString().split("T")[0];
  const upcomingFiltered = calendar.filter((m) => m.releaseDate && m.releaseDate >= todayStr && !m.isArchived);
  const calendarMax = Math.min(10, Math.max(2, Number(cfg.calendar.maxItems) || 5));
  const comingSoonArts = (upcomingFiltered.length > 0 ? upcomingFiltered : calendar.filter((m) => !m.isArchived).length > 0 ? calendar.filter((m) => !m.isArchived) : calendar)
    .sort((a, b) => (a.releaseDate || "").localeCompare(b.releaseDate || ""))
    .slice(0, calendarMax);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    setNewsletterLoading(true);
    const res = await subscribeNewsletter(newsletterEmail);
    setNewsletterLoading(false);
    if (res && res.success) {
      setNewsletterSubscribed(true);
      setNewsletterEmail("");
    }
  };

  if (heroStories.length === 0 && !currentHero) return null;

  const customBannerBlock = cfg.customBanner.enabled ? (
    <section
      key="custom-banner"
      className={`p-6 md:p-10 border ${
        cfg.customBanner.theme === "dark"
          ? "bg-[#0E0E0E] text-white border-[#222]"
          : cfg.customBanner.theme === "light"
          ? "bg-[#FAF8F5] text-[#0E0E0E] border-[#DDD9D0]"
          : "bg-[#121216] text-white border-accent"
      }`}
    >
      <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 flex-1">
          {cfg.customBanner.kicker && (
            <span className="kicker text-accent text-xs uppercase tracking-widest font-bold block">
              {cfg.customBanner.kicker}
            </span>
          )}
          <h3 className="font-display font-bold text-2xl md:text-3xl leading-tight">
            {cfg.customBanner.title}
          </h3>
          {cfg.customBanner.subtitle && (
            <p className={`font-serif text-sm max-w-2xl ${cfg.customBanner.theme === "light" ? "text-[#555]" : "text-[#CCC]"}`}>
              {cfg.customBanner.subtitle}
            </p>
          )}
          {cfg.customBanner.ctaLabel && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  const url = cfg.customBanner.ctaUrl || "/";
                  if (url.startsWith("http")) window.open(url, "_blank", "noopener,noreferrer");
                  else onNavigate(url.replace(/^\//, "") || "home");
                }}
                className="bg-accent text-black font-sans font-bold text-xs uppercase tracking-wider px-5 py-2.5 hover:bg-white transition cursor-pointer"
              >
                {cfg.customBanner.ctaLabel}
              </button>
            </div>
          )}
        </div>
        {cfg.customBanner.imageUrl && (
          <div className="w-full md:w-72 aspect-video overflow-hidden border border-white/15 flex-shrink-0">
            <img src={cfg.customBanner.imageUrl} alt={cfg.customBanner.title} className="w-full h-full object-cover" />
          </div>
        )}
      </div>
    </section>
  ) : null;

  const sectionsMap: Record<string, React.ReactNode> = {
    hero: cfg.hero.enabled ? (
      <section
        key="hero"
        className="relative w-full min-h-[500px] sm:min-h-[560px] md:min-h-[640px] lg:min-h-[78vh] flex flex-col justify-end overflow-hidden bg-[#0A0A0A] group select-none"
        onMouseEnter={() => setIsHeroPaused(true)}
        onMouseLeave={() => setIsHeroPaused(false)}
      >
        {/* Carousel Background Images with Smooth Crossfade */}
        {heroStories.map((story, idx) => {
          const isActive = idx === activeHeroIndex;
          const slideImg = idx === 0 && cfg.hero.customImage ? cfg.hero.customImage : story.image;
          return (
            <div
              key={story.id}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                isActive ? "opacity-100 z-0" : "opacity-0 pointer-events-none z-0"
              }`}
            >
              <img
                src={slideImg}
                alt={idx === 0 && cfg.hero.customTitle ? cfg.hero.customTitle : story.title}
                className={`w-full h-full object-cover transition-transform duration-1000 ${
                  isActive ? "scale-100 group-hover:scale-[1.02]" : "scale-105"
                } ${getImageFocalClass(slideImg, story.focalPoint)}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/30" />
            </div>
          );
        })}

        {/* Carousel Prev/Next Chevron Controls */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveHeroIndex((prev) => (prev - 1 + heroStories.length) % heroStories.length);
          }}
          aria-label="Previous Top Story"
          className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/60 hover:bg-accent hover:text-black text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition-all duration-300 shadow-2xl cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveHeroIndex((prev) => (prev + 1) % heroStories.length);
          }}
          aria-label="Next Top Story"
          className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/60 hover:bg-accent hover:text-black text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition-all duration-300 shadow-2xl cursor-pointer"
        >
          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* Hero Content Area */}
        <div
          className="relative z-10 p-6 sm:p-8 md:p-12 lg:p-16 max-w-[1400px] mx-auto w-full cursor-pointer"
          onClick={() => onSelectArticle(currentHero)}
        >
          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="kicker text-accent tracking-widest bg-black/80 backdrop-blur-sm px-3 py-1 border border-accent/40 text-xs font-bold uppercase">
                {cfg.hero.badgeLabel || t.topStory} · {formatCategory(currentHero.category).toUpperCase()}
              </span>
              <span className="kicker text-white/70 bg-black/50 backdrop-blur-sm px-2.5 py-1 text-[11px] font-mono border border-white/10">
                0{activeHeroIndex + 1} / 0{heroStories.length}
              </span>
              {isHeroPaused && (
                <span className="kicker text-accent/80 text-[10px] uppercase tracking-wider font-mono bg-black/60 px-2 py-0.5 border border-accent/20">
                  Paused
                </span>
              )}
            </div>

            <h1 className="font-display font-bold text-2xl sm:text-3xl md:text-5xl lg:text-6xl xl:text-[4rem] text-white leading-[1.12] mb-3 sm:mb-4 drop-shadow-xl hover:text-accent transition-colors duration-300 break-words line-clamp-3 md:line-clamp-4">
              {activeHeroIndex === 0 && cfg.hero.customTitle ? cfg.hero.customTitle : currentHero.title}
            </h1>

            <p className="font-serif text-white/90 text-sm sm:text-base md:text-lg lg:text-xl leading-relaxed max-w-3xl mb-5 sm:mb-6 line-clamp-2 sm:line-clamp-3 drop-shadow">
              {activeHeroIndex === 0 && cfg.hero.customSummary ? cfg.hero.customSummary : currentHero.summary}
            </p>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
              <span className="font-sans font-bold uppercase tracking-widest text-white border-b-2 border-accent pb-0.5 hover:text-accent transition">
                {cfg.hero.readMoreLabel || "Read Top Story"} →
              </span>
              <span className="text-white/40">|</span>
              <p className="font-serif italic text-white/80 text-xs sm:text-sm">
                By {getAuthorName(currentHero.authorId)} · {formatDate(currentHero.publishDate, "long")}
              </p>
            </div>
          </div>

          {/* Numbered Story Switcher Tabs */}
          <div className="mt-8 pt-4 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3">
            {heroStories.map((story, idx) => {
              const isSelected = idx === activeHeroIndex;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveHeroIndex(idx);
                  }}
                  className={`text-left p-2.5 transition-all duration-300 border rounded-sm flex flex-col justify-between ${
                    isSelected
                      ? "bg-black/90 border-accent shadow-lg shadow-black/50"
                      : "bg-black/40 border-white/10 hover:border-white/40 hover:bg-black/60"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-display text-sm italic font-bold ${isSelected ? "text-accent" : "text-white/50"}`}>
                      #{idx + 1}
                    </span>
                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                    )}
                  </div>
                  <p className={`font-sans text-[11px] leading-tight line-clamp-1 ${
                    isSelected ? "text-white font-semibold" : "text-white/70"
                  }`}>
                    {idx === 0 && cfg.hero.customTitle ? cfg.hero.customTitle : story.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    ) : null,

    ticker: cfg.ticker.enabled ? (
      <div
        key="ticker"
        className="bg-[#0A0A0D] text-white py-2 overflow-hidden flex items-center border-y border-[#222] w-full"
        onMouseEnter={() => setIsTickerPaused(true)}
        onMouseLeave={() => setIsTickerPaused(false)}
      >
        <div className="kicker px-4 md:px-6 flex-shrink-0 border-r border-[#222] mr-4 py-0.5 uppercase tracking-widest font-bold text-accent flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-accent" />
          <span>{cfg.ticker.label || "Live Wire"}</span>
        </div>
        <div className="ticker-wrapper flex-1 min-w-0">
          <div
            className="ticker-inner"
            style={{ animationPlayState: isTickerPaused ? "paused" : "running" }}
          >
            {cfg.ticker.customItems && cfg.ticker.customItems.filter((x) => x.text.trim()).length > 0
              ? cfg.ticker.customItems
                  .filter((x) => x.text.trim())
                  .concat(cfg.ticker.customItems.filter((x) => x.text.trim()))
                  .map((item, i) => (
                    <button
                      key={`${item.id}-${i}`}
                      type="button"
                      onClick={() => {
                        if (item.url) {
                          if (item.url.startsWith("http")) window.open(item.url, "_blank", "noopener,noreferrer");
                          else onNavigate(item.url.replace(/^\//, "") || "news");
                        }
                      }}
                      className="inline-flex items-center gap-2 px-6 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <TrendingUp className="w-4 h-4 flex-shrink-0" />
                      <span className="font-serif text-sm md:text-base font-medium">{item.text}</span>
                    </button>
                  ))
              : (tickerArticles.length > 0 ? tickerArticles : articles.filter((a) => a.id !== currentHero?.id))
                  .slice(0, Math.min(20, Math.max(3, Number(cfg.ticker.maxItems) || 10)))
                  .concat(
                    (tickerArticles.length > 0 ? tickerArticles : articles.filter((a) => a.id !== currentHero?.id)).slice(
                      0,
                      Math.min(20, Math.max(3, Number(cfg.ticker.maxItems) || 10))
                    )
                  )
                  .map((art, i) => (
                    <button
                      key={`${art.id}-${i}`}
                      onClick={() => onSelectArticle(art)}
                      className="inline-flex items-center gap-2 px-6 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <TrendingUp className="w-4 h-4 flex-shrink-0" />
                      <span className="font-serif text-sm md:text-base font-medium">{art.title}</span>
                    </button>
                  ))}
          </div>
        </div>
      </div>
    ) : null,

    highlights:
      cfg.highlights.enabled && (secondStory || thirdStory) ? (
        <section key="highlights" className="bg-[#0E0E0E] text-white py-12 px-6 md:px-12 border-b-8 border-accent">
          <div className="max-w-[1400px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-12">
            {secondStory && (
              <div
                className="flex flex-col sm:flex-row gap-6 cursor-pointer group"
                onClick={() => onSelectArticle(secondStory)}
              >
                <div className="w-full sm:w-1/2 aspect-[4/3] overflow-hidden bg-[#222]">
                  <img
                    src={secondStory.image}
                    alt={secondStory.title}
                    className={`w-full h-full object-cover grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500 group-hover:scale-105 ${getImageFocalClass(secondStory.image)}`}
                  />
                </div>
                <div className="w-full sm:w-1/2 flex flex-col justify-center">
                  <span className="kicker text-accent mb-2 block text-xs">{formatCategory(secondStory.category)}</span>
                  <h3 className="font-display font-bold text-xl sm:text-2xl lg:text-3xl leading-tight mb-2 sm:mb-3 group-hover:text-accent transition-colors break-words line-clamp-2 sm:line-clamp-3">
                    {secondStory.title}
                  </h3>
                  <p className="font-serif text-[#888] line-clamp-2 text-xs sm:text-sm leading-relaxed">{secondStory.summary}</p>
                </div>
              </div>
            )}

            {thirdStory && (
              <div
                className="flex flex-col sm:flex-row gap-6 cursor-pointer group"
                onClick={() => onSelectArticle(thirdStory)}
              >
                <div className="w-full sm:w-1/2 aspect-[4/3] overflow-hidden bg-[#222]">
                  <img
                    src={thirdStory.image}
                    alt={thirdStory.title}
                    className={`w-full h-full object-cover grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500 group-hover:scale-105 ${getImageFocalClass(thirdStory.image)}`}
                  />
                </div>
                <div className="w-full sm:w-1/2 flex flex-col justify-center">
                  <span className="kicker text-accent mb-2 block text-xs">{formatCategory(thirdStory.category)}</span>
                  <h3 className="font-display font-bold text-xl sm:text-2xl lg:text-3xl leading-tight mb-2 sm:mb-3 group-hover:text-accent transition-colors break-words line-clamp-2 sm:line-clamp-3">
                    {thirdStory.title}
                  </h3>
                  <p className="font-serif text-[#888] line-clamp-2 text-xs sm:text-sm leading-relaxed">{thirdStory.summary}</p>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : null,

    trending: cfg.trending.enabled ? (
      <section key="trending" id="trending-section" className="space-y-8 bg-[#F9F7F4] p-8 md:p-12 border border-[#DDD9D0]">
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#DDD9D0] pb-4 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Flame className="w-5 h-5 text-accent" />
              <span className="kicker text-accent tracking-widest text-xs uppercase font-bold">
                {cfg.trending.kicker}
              </span>
            </div>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-[#0E0E0E]">
              {cfg.trending.title}
            </h2>
          </div>
          <span className="kicker text-[#888] text-xs">{cfg.trending.rightNote}</span>
        </div>

        {/* Numbered Trending Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {finalTrending.map((art, idx) => (
            <div
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="group cursor-pointer bg-white border border-[#DDD9D0] p-5 flex gap-4 card-hover-lift items-start"
            >
              <span className="font-display italic font-bold text-4xl md:text-5xl text-accent/75 group-hover:text-accent transition-colors leading-none flex-shrink-0 select-none tracking-tight">
                #{idx + 1}
              </span>
              <div className="flex-1">
                <span className="kicker text-accent text-[10px] uppercase block mb-1">
                  {formatCategory(art.category)}
                </span>
                <h4 className="font-display font-bold text-lg text-[#0E0E0E] headline-hover leading-tight mb-2">
                  {art.title}
                </h4>
                <p className="font-serif text-[#666] text-xs line-clamp-2 leading-relaxed mb-3">
                  {art.summary}
                </p>
                <div className="flex items-center justify-between text-[10px] kicker text-[#AAA] pt-2 border-t border-[#F0ECE1]">
                  <span>{getAuthorName(art.authorId)}</span>
                  <span>{formatDate(art.publishDate, "medium")}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Trending High-Velocity Tags Bar */}
        <div className="pt-4 border-t border-[#DDD9D0] flex flex-wrap items-center gap-2">
          <span className="kicker text-[#888] text-xs mr-2">{cfg.trending.hotTopicsLabel}</span>
          {(cfg.trending.hotTopics || []).map((item) => (
            <button
              key={item.tag}
              onClick={() => onNavigate(item.page || "news")}
              className="kicker text-[11px] bg-white border border-[#DDD9D0] px-3 py-1 text-[#444] hover:border-black hover:text-black transition cursor-pointer"
            >
              {item.tag}
            </button>
          ))}
        </div>
      </section>
    ) : null,

    features: cfg.features.enabled ? (
      <section key="features" id="carousels-section" className="space-y-6">
        <div className="flex items-end justify-between border-b border-[#333] pb-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-accent" />
              <span className="kicker text-accent text-xs uppercase tracking-widest font-bold">
                {cfg.features.kicker}
              </span>
            </div>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-white">
              {cfg.features.title}
            </h2>
          </div>

          <button
            onClick={() => onNavigate("features")}
            className="kicker text-xs text-[#DDD9D0] hover:text-accent flex items-center gap-1 font-bold whitespace-nowrap cursor-pointer"
          >
            {cfg.features.ctaLabel} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Horizontal Sliding Carousel with Edge Navigation Controls */}
        <div className="relative group">
          <button
            type="button"
            onClick={() => scrollSlider(featuresSliderRef, -450)}
            className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-black hover:text-white text-black border border-[#DDD9D0] shadow-xl flex items-center justify-center transition-all duration-200 cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
            aria-label="Previous Feature Slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div
            ref={featuresSliderRef}
            className="flex overflow-x-auto gap-6 pb-4 -mx-4 px-4 md:-mx-8 md:px-8 snap-x hide-scrollbar scroll-smooth"
          >
            {finalEditorPicks.map((art, idx) => (
              <div
                key={art.id}
                onClick={() => onSelectArticle(art)}
                className="snap-center flex-shrink-0 w-[85vw] sm:w-[380px] md:w-[420px] border border-[#DDD9D0] bg-white p-5 cursor-pointer group card-hover-lift flex flex-col justify-between"
              >
                <div>
                  <div className="w-full aspect-[16/9] hover-image-zoom mb-4 bg-[#EAE6DE] overflow-hidden relative">
                    <img
                      src={art.image}
                      alt={art.title}
                      className={`w-full h-full object-cover ${getImageFocalClass(art.image)}`}
                      loading="lazy"
                    />
                    <div className="absolute top-3 left-3 bg-accent text-black font-bold kicker px-2.5 py-0.5 text-[10px] uppercase">
                      {cfg.features.badgePrefix} 0{idx + 1}
                    </div>
                  </div>
                  <span className="kicker text-accent text-[11px] mb-1.5 block">{formatCategory(art.category)}</span>
                  <h3 className="font-display font-bold text-2xl text-[#0E0E0E] headline-hover leading-tight mb-2 line-clamp-2">
                    {art.title}
                  </h3>
                  <p className="font-serif text-[#666] text-sm leading-relaxed line-clamp-2 mb-4">
                    {art.summary}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#F0ECE1] flex items-center justify-between text-[11px] kicker text-[#AAA]">
                  <span>By {getAuthorName(art.authorId)}</span>
                  <span>{formatDate(art.publishDate, "medium")}</span>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollSlider(featuresSliderRef, 450)}
            className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-black hover:text-white text-black border border-[#DDD9D0] shadow-xl flex items-center justify-center transition-all duration-200 cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
            aria-label="Next Feature Slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>
    ) : null,

    boxOffice: cfg.boxOffice.enabled ? (
      <section key="boxOffice" id="box-office-widget" className="space-y-6 bg-white p-6 sm:p-8 md:p-10 border border-[#DDD9D0]">
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#DDD9D0] pb-4 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <BarChart3 className="w-5 h-5 text-accent" />
              <span className="kicker text-accent tracking-widest text-xs uppercase font-bold">
                {cfg.boxOffice.kicker}
              </span>
            </div>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-[#0E0E0E]">
              {cfg.boxOffice.title}
            </h2>
            <p className="font-serif text-[#666] text-sm mt-1">
              {cfg.boxOffice.subtitle}
            </p>
          </div>
          <button
            onClick={() => onNavigate("trade")}
            className="kicker text-xs text-accent hover:text-[#0E0E0E] transition flex items-center gap-1 font-bold whitespace-nowrap self-start md:self-end cursor-pointer"
          >
            {cfg.boxOffice.ctaLabel} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2-Column Split: Theatrical Leaderboard (Table) + Trade Analysis Wire Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Top 5 Theatrical Leaderboard (7 Cols) */}
          <div className="lg:col-span-7 bg-[#0E0E0E] text-white p-5 sm:p-6 border border-[#222]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#222] mb-3">
              <div>
                <span className="kicker text-accent text-[11px] uppercase tracking-wider font-bold block">
                  {cfg.boxOffice.tableKicker}
                </span>
                <span className="text-white/60 text-xs font-serif">{cfg.boxOffice.tableSubtitle}</span>
              </div>
              <span className="kicker text-[10px] text-white/50 bg-[#1C1C1C] px-2 py-0.5 border border-[#333]">
                {cfg.boxOffice.tablePeriodBadge}
              </span>
            </div>

            {/* Region Tabs: USA, India, China, Korea, UK */}
            <div className="flex flex-wrap items-center gap-1.5 pb-3 mb-3 border-b border-[#1E1E1E]">
              {BOX_OFFICE_REGIONS.map((reg) => (
                <button
                  key={reg.key}
                  type="button"
                  onClick={() => setActiveBoxOfficeRegion(reg.key)}
                  className={`kicker text-[10px] px-3 py-1.5 uppercase tracking-wider font-bold transition-colors cursor-pointer ${
                    activeBoxOfficeRegion === reg.key
                      ? "bg-accent text-black"
                      : "bg-[#181818] text-white/70 hover:text-white border border-[#2B2B2B]"
                  }`}
                >
                  {reg.label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#2A2A2A] text-white/40 kicker text-[10px] uppercase">
                    <th className="py-2.5 pr-2">#</th>
                    <th className="py-2.5 px-2">Film &amp; Distributor</th>
                    <th className="py-2.5 px-2 text-right">Weekend</th>
                    <th className="py-2.5 px-2 text-right hidden sm:table-cell">
                      {BOX_OFFICE_REGIONS.find((r) => r.key === activeBoxOfficeRegion)?.localColLabel || "Domestic"}
                    </th>
                    <th className="py-2.5 pl-2 text-right">Worldwide</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1C1C] font-sans">
                  {(
                    cfg.boxOffice.regionalLeaderboards?.[activeBoxOfficeRegion] ||
                    (activeBoxOfficeRegion === "usa"
                      ? cfg.boxOffice.leaderboard
                      : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards?.[activeBoxOfficeRegion]) ||
                    BOX_OFFICE_LEADERBOARD
                  ).map((item, idx) => (
                    <tr key={`${item.rank}-${idx}`} className="hover:bg-[#181818] transition-colors group">
                      <td className="py-3 pr-2 font-mono font-bold text-accent text-sm">
                        0{item.rank || idx + 1}
                      </td>
                      <td className="py-3 px-2">
                        <div className="font-bold text-white group-hover:text-accent transition-colors line-clamp-1">
                          {item.title}
                        </div>
                        <div className="text-[10px] text-white/50 kicker">{item.distributor}</div>
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-bold text-white">
                        {item.weekend}
                        <span className={`block text-[9px] font-mono ${
                          item.change === "NEW" ? "text-accent" : item.isPositive ? "text-emerald-400" : "text-rose-400"
                        }`}>
                          {item.change}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-white/70 hidden sm:table-cell">
                        {item.domestic}
                      </td>
                      <td className="py-3 pl-2 text-right font-mono font-bold text-accent">
                        {item.worldwide}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Trade Stories Showcase (5 Cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#DDD9D0]">
              <span className="kicker text-[#666] text-xs font-bold uppercase tracking-wider">
                {cfg.boxOffice.analysisHeading}
              </span>
              <span className="kicker text-[10px] text-accent">{cfg.boxOffice.analysisBadge}</span>
            </div>

            <div className="space-y-3">
              {boxOfficeArts.slice(0, 3).map((art, idx) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="group cursor-pointer p-3 border border-[#E5E0D6] bg-[#FAF8F5] hover:bg-white hover:border-black transition-all flex gap-3.5 items-center card-hover-lift"
                >
                  <div className="w-20 aspect-square sm:w-24 sm:aspect-[4/3] bg-[#222] flex-shrink-0 overflow-hidden relative">
                    <img
                      src={art.image}
                      alt={art.title}
                      className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${getImageFocalClass(art.image)}`}
                    />
                    <div className="absolute top-1 left-1 bg-black/85 backdrop-blur text-accent border border-accent/40 font-display italic font-bold px-1.5 py-0.5 text-[10px]">
                      #{idx + 1}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="kicker text-accent text-[9px] uppercase font-bold block mb-0.5">
                      {formatCategory(art.category)}
                    </span>
                    <h4 className="font-display font-bold text-sm text-[#0E0E0E] group-hover:text-accent transition-colors leading-snug line-clamp-2 mb-1">
                      {art.title}
                    </h4>
                    <span className="kicker text-[10px] text-[#888] block">
                      {formatDate(art.publishDate, "medium")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    ) : null,

    ott: cfg.ott.enabled ? (
      <section key="ott" id="ott-section" className="bg-[#0E0E0E] text-white py-14 px-6 md:px-12 border border-[#222]">
        <div className="max-w-[1400px] mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#222] pb-4 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Tv className="w-5 h-5 text-accent" />
                <span className="kicker text-accent tracking-widest text-xs uppercase font-bold">
                  {cfg.ott.kicker}
                </span>
              </div>
              <h2 className="font-display font-bold italic text-3xl md:text-4xl text-white">
                {cfg.ott.title}
              </h2>
              <p className="font-serif text-[#AAA] text-sm mt-1">
                {cfg.ott.subtitle}
              </p>
            </div>

            <div className="flex items-center gap-4 flex-shrink-0">
              <button
                onClick={() => onNavigate("what-to-watch")}
                className="kicker text-xs text-accent hover:text-white transition flex items-center gap-1 whitespace-nowrap flex-shrink-0 font-bold cursor-pointer"
              >
                {cfg.ott.ctaLabel} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* OTT Platform Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <span className="kicker text-[#CCC] text-xs mr-1">Platform Filter:</span>
            {["all", ...(cfg.ott.platforms || [])].map((plat) => (
              <button
                key={plat}
                onClick={() => setSelectedOttPlatform(plat)}
                className={`kicker text-xs px-3 py-1 uppercase tracking-wider transition rounded-sm cursor-pointer ${
                  selectedOttPlatform === plat
                    ? "bg-accent text-black font-bold"
                    : "bg-[#181818] text-[#DDD9D0] hover:text-white border border-[#333]"
                }`}
              >
                {plat === "all" ? "All Platforms" : plat}
              </button>
            ))}
          </div>

          {/* Under-the-line Latest Releases Subtitle Banner */}
          <div className="flex items-center justify-between pt-2 border-t border-[#222]">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              <span className="kicker text-[11px] uppercase tracking-wider text-accent font-bold">
                {cfg.ott.bannerText}
              </span>
            </div>
            <span className="kicker text-[10px] text-[#CCC] hidden sm:inline">
              Swipe or use edge arrows to explore
            </span>
          </div>

          {/* OTT Interactive Slider with Edge Navigation Controls */}
          <div className="relative group">
            <button
              type="button"
              onClick={() => scrollSlider(ottSliderRef, -320)}
              className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#181818]/95 hover:bg-accent hover:text-black text-white border border-[#333] shadow-2xl backdrop-blur flex items-center justify-center transition-all cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
              aria-label="Previous OTT Slide"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div
              ref={ottSliderRef}
              className="flex overflow-x-auto gap-5 pb-2 -mx-2 px-2 snap-x hide-scrollbar scroll-smooth"
            >
              {displayOtt.map((ott) => (
                <div
                  key={ott.id}
                  onClick={() => {
                    const dossier = buildOttDossier(ott, calendar, articles);
                    if (onSelectMovie) {
                      onSelectMovie(dossier);
                    } else {
                      onNavigate("what-to-watch");
                    }
                  }}
                  className="snap-center flex-shrink-0 w-44 md:w-56 border border-[#222] bg-[#141414] p-3.5 card-hover-lift cursor-pointer flex flex-col justify-between group hover:border-accent transition"
                >
                  <div>
                    <div className="w-full aspect-[2/3] bg-neutral-900 mb-3 overflow-hidden">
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
                        <div className="w-full h-full flex items-center justify-center text-white/40">
                          <Film className="w-8 h-8" />
                        </div>
                      )}
                    </div>
                    <h4 className="font-display font-bold text-base text-white mb-2 line-clamp-1">{ott.title}</h4>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {ott.platforms.map((p, i) => (
                      <span key={i} className="text-[10px] kicker bg-[#2A2A2A] text-accent px-2 py-0.5 uppercase">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => scrollSlider(ottSliderRef, 320)}
              className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#181818]/95 hover:bg-accent hover:text-black text-white border border-[#333] shadow-2xl backdrop-blur flex items-center justify-center transition-all cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
              aria-label="Next OTT Slide"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>
    ) : null,

    latest: cfg.latest.enabled ? (
      <section key="latest" className="bg-[#F9F7F4] p-6 sm:p-8 md:p-10 border border-[#DDD9D0]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Main Feed (Spans 8) */}
          <div className="lg:col-span-8">
            <div className="flex items-end justify-between border-b border-[#DDD9D0] pb-3 mb-4">
              <div>
                <span className="kicker text-accent text-xs mb-1 block">{cfg.latest.kicker}</span>
                <h2 className="font-display font-bold italic text-3xl md:text-4xl text-[#0E0E0E]">
                  {cfg.latest.title || t.theLatest}
                </h2>
              </div>
              <button
                onClick={() => onNavigate("news")}
                className="kicker text-[#888] hover:text-[#0E0E0E] flex items-center gap-1 cursor-pointer"
              >
                {cfg.latest.ctaLabel} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* WordPress Category Filter Strip */}
            {cfg.latest.showCategoryFilters && (
              <div className="flex flex-wrap gap-1.5 pb-6 mb-6 border-b border-[#EAE6DE]">
                {HOME_FEED_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLatestCategoryFilter(cat)}
                    className={`kicker text-[10px] px-2.5 py-1 transition uppercase cursor-pointer ${
                      latestCategoryFilter === cat
                        ? "bg-[#0E0E0E] text-white font-bold"
                        : "bg-[#F9F7F4] border border-[#DDD9D0] text-[#555] hover:border-[#0E0E0E] hover:text-black"
                    }`}
                  >
                    {cat === "all" ? "All Categories" : cat}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-8">
              {filteredLatestFeed[0] ? (
                <article
                  onClick={() => onSelectArticle(filteredLatestFeed[0])}
                  className="cursor-pointer group flex flex-col gap-4 pb-8 border-b border-[#DDD9D0]"
                >
                  <div className="w-full aspect-[16/9] hover-image-zoom bg-[#EAE6DE] overflow-hidden">
                    <img
                      src={filteredLatestFeed[0].image}
                      alt={filteredLatestFeed[0].title}
                      className={`w-full h-full object-cover ${getImageFocalClass(filteredLatestFeed[0].image)}`}
                    />
                  </div>
                  <div>
                    <span className="kicker text-accent mb-2 block">
                      {filteredLatestFeed[0].subcategory || formatCategory(filteredLatestFeed[0].category)}
                    </span>
                    <h3 className="font-display font-bold text-3xl md:text-4xl text-[#0E0E0E] leading-tight headline-hover mb-3">
                      {filteredLatestFeed[0].title}
                    </h3>
                    <p className="font-serif text-[#666] text-base leading-relaxed line-clamp-3 mb-3">
                      {filteredLatestFeed[0].summary}
                    </p>
                    <span className="font-serif italic text-xs text-[#999]">
                      By {getAuthorName(filteredLatestFeed[0].authorId)} · {formatDate(filteredLatestFeed[0].publishDate, "long")}
                    </span>
                  </div>
                </article>
              ) : (
                <div className="p-8 border border-[#DDD9D0] bg-[#F9F7F4] text-center">
                  <p className="font-serif text-sm text-[#666]">
                    No articles published under "{latestCategoryFilter}" yet.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredLatestFeed.slice(1, 5).map((art) => (
                  <article
                    key={art.id}
                    onClick={() => onSelectArticle(art)}
                    className="cursor-pointer group flex flex-col gap-3 p-4 border border-[#DDD9D0] bg-white card-hover-lift"
                  >
                    <div className="w-full aspect-[16/10] hover-image-zoom bg-[#EAE6DE] overflow-hidden">
                      <img
                        src={art.image}
                        alt={art.title}
                        className={`w-full h-full object-cover ${getImageFocalClass(art.image)}`}
                      />
                    </div>
                    <div>
                      <span className="kicker text-accent text-[11px] mb-1 block">
                        {art.subcategory || formatCategory(art.category)}
                      </span>
                      <h4 className="font-display font-bold text-lg text-[#0E0E0E] leading-tight headline-hover mb-2">
                        {art.title}
                      </h4>
                      <p className="font-serif text-[#666] text-xs line-clamp-2">{art.summary}</p>
                      <span className="font-serif italic text-[10px] text-[#AAA] mt-2 block">
                        {formatDate(art.publishDate, "medium")}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar (Spans 4) */}
          <aside className="lg:col-span-4 space-y-10">
            {/* Active Poll Widget */}
            {cfg.latest.showPollWidget && activePoll && (
              <div className="bg-[#0E0E0E] text-white p-6 border border-[#222]">
                <div className="mb-4 pb-3 border-b border-[#222]">
                  <span className="kicker text-[#CCC] text-xs block mb-1">
                    {cfg.latest.pollKicker} · <span className="text-accent">{cfg.latest.pollBadge}</span>
                  </span>
                  <div className="w-8 h-px bg-accent mt-2" />
                </div>
                {activePoll.image && (
                  <div className="w-full aspect-[16/9] bg-neutral-900 border border-[#222] overflow-hidden mb-4">
                    <img src={activePoll.image} alt={activePoll.question} className="w-full h-full object-cover" />
                  </div>
                )}
                <h4 className="font-display font-bold italic text-xl text-white leading-tight mb-5">
                  {activePoll.question}
                </h4>
                <div className="space-y-3">
                  {activePoll.options.map((opt) => {
                    const isSelected = pollVotes[activePoll.id] === opt.id;
                    const totalVotes = (activePoll.totalVotes || 100) + (pollSubmitted ? 1 : 0);
                    const optVotes = (opt.votes || 25) + (isSelected && pollSubmitted ? 1 : 0);
                    const pct = Math.round((optVotes / totalVotes) * 100);
                    return (
                      <div
                        key={opt.id}
                        onClick={() => {
                          if (!pollSubmitted) {
                            setPollVotes((prev) => ({ ...prev, [activePoll.id]: opt.id }));
                          }
                        }}
                        className={`cursor-pointer p-3 border text-xs font-sans transition-all ${
                          isSelected ? "border-accent bg-accent/5 text-white" : "border-[#222] text-[#AAA] hover:border-[#444] hover:text-white"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2.5">
                            <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                              isSelected ? "border-accent bg-accent/20" : "border-[#555]"
                            }`}>
                              {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-accent" />}
                            </span>
                            <span className="font-medium">{opt.text}</span>
                          </div>
                          {(pollSubmitted || showPollResults) && (
                            <span className="font-mono text-accent text-xs font-bold">{pct}%</span>
                          )}
                        </div>
                        {(pollSubmitted || showPollResults) && (
                          <div className="h-1 bg-[#222] overflow-hidden mt-1.5">
                            <div className="h-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (pollVotes[activePoll.id]) setPollSubmitted(true);
                    }}
                    disabled={!pollVotes[activePoll.id] || pollSubmitted}
                    className="flex-1 bg-accent text-black font-sans font-bold text-xs uppercase tracking-wider py-2.5 hover:bg-white transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {pollSubmitted ? "Vote Recorded" : "Cast Vote"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPollResults(!showPollResults)}
                    className="px-3 py-2.5 border border-[#333] text-xs font-sans text-[#AAA] hover:text-white hover:border-[#555] transition uppercase"
                  >
                    {showPollResults ? "Hide" : "Results"}
                  </button>
                </div>

                <button
                  onClick={() => onNavigate("polls")}
                  className="mt-4 w-full kicker text-xs text-[#888] hover:text-accent transition-colors text-center block pt-2 border-t border-[#1C1C1C] cursor-pointer"
                >
                  {cfg.latest.pollFooterCta} →
                </button>
              </div>
            )}

            {/* Fast Wire & News Bulletins */}
            {cfg.latest.showFastWire && (
              <div className="border border-[#DDD9D0] bg-white p-6 space-y-4">
                <div className="border-b border-[#DDD9D0] pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-accent" />
                    <h4 className="font-sans font-bold text-sm uppercase tracking-wider text-[#0E0E0E]">
                      {cfg.latest.fastWireTitle}
                    </h4>
                  </div>
                  <span
                    onClick={() => onNavigate("news")}
                    className="kicker text-[10px] text-accent hover:underline cursor-pointer"
                  >
                    {cfg.latest.fastWireCta} →
                  </span>
                </div>
              <div className="space-y-3 text-xs">
                {fastWireArticles.map((art, i) => (
                  <div
                    key={art.id}
                    onClick={() => onSelectArticle(art)}
                    className="cursor-pointer group border-b border-[#F0ECE1] pb-2 last:border-0"
                  >
                    <span className="font-display italic font-bold text-accent text-sm mr-2">{i + 1}.</span>
                    <h5 className="font-sans font-bold text-[#0E0E0E] group-hover:text-accent transition leading-snug">
                      {art.title}
                    </h5>
                  </div>
                ))}
              </div>
            </div>
            )}

            {/* Sidebar Rectangle Ad Slot (300x250) */}
            <AdSlotBanner adSlots={adSlots} placement="sidebar" className="pt-2" />
          </aside>
        </div>
      </section>
    ) : null,

    festivals: cfg.festivals.enabled ? (
      <section key="festivals" id="festivals-widget" className="space-y-8 bg-[#0E0E0E] text-white p-8 md:p-12 border border-[#222]">
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#222] pb-4 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Trophy className="w-5 h-5 text-accent" />
              <span className="kicker text-accent tracking-widest text-xs uppercase font-bold">
                {cfg.festivals.kicker}
              </span>
            </div>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-white">
              {cfg.festivals.title}
            </h2>
            <p className="font-serif text-[#AAA] text-sm mt-1">
              {cfg.festivals.subtitle}
            </p>
          </div>
          <button
            onClick={() => onNavigate("festivals-awards")}
            className="kicker text-xs text-accent hover:text-white transition flex items-center gap-1 font-bold whitespace-nowrap self-start md:self-end cursor-pointer"
          >
            {cfg.festivals.ctaLabel} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Prestige Circuit Pills */}
        <div className="flex flex-wrap items-center gap-2.5 pb-2">
          <span className="kicker text-[#CCC] text-xs mr-1 uppercase">{cfg.festivals.circuitsLabel}</span>
          {(cfg.festivals.circuits || []).map((circuit, idx) => (
            <button
              key={`${circuit.tag}-${idx}`}
              onClick={() => onNavigate("festivals-awards")}
              className="kicker text-xs bg-[#161616] hover:bg-accent hover:text-black text-white/80 border border-[#2A2A2A] px-3.5 py-1.5 transition rounded-sm flex items-center gap-1.5 cursor-pointer"
            >
              <span>{circuit.label}</span>
            </button>
          ))}
        </div>

        {/* 4-Card Visual Prestige Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {finalFestivals.slice(0, 4).map((art, idx) => (
            <div
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="group cursor-pointer bg-[#141414] border border-[#222] hover:border-accent p-4 flex flex-col justify-between transition-all duration-300 card-hover-lift"
            >
              <div>
                <div className="w-full aspect-[16/10] bg-[#1C1C1C] overflow-hidden mb-3.5 relative">
                  <img
                    src={art.image}
                    alt={art.title}
                    className={`w-full h-full object-cover grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500 ${getImageFocalClass(art.image)}`}
                    loading="lazy"
                  />
                  <div className="absolute top-2 left-2 bg-black/85 backdrop-blur text-accent px-2 py-0.5 kicker text-[10px] font-bold flex items-center gap-1.5 border border-accent/40">
                    <Trophy className="w-3 h-3 text-accent" />
                    <span>Official Selection · #{idx + 1}</span>
                  </div>
                </div>

                <span className="kicker text-accent text-[10px] uppercase font-bold block mb-1">
                  {art.subcategory ? formatCategory(art.subcategory) : "Festival Circuit"}
                </span>

                <h4 className="font-display font-bold text-lg text-white group-hover:text-accent transition-colors leading-tight mb-2 line-clamp-2">
                  {art.title}
                </h4>

                <p className="font-serif text-[#CCC] text-xs line-clamp-2 leading-relaxed mb-3">
                  {art.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-[#222] flex items-center justify-between text-[11px] kicker text-[#DDD9D0]">
                <span>By {getAuthorName(art.authorId)}</span>
                <span>{formatDate(art.publishDate, "medium")}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    ) : null,

    hiddenGems: cfg.hiddenGems.enabled ? (
      <section key="hiddenGems" className="py-14 bg-[#0E0E0E] text-white -mx-4 md:-mx-8 px-6 md:px-12 overflow-hidden">
        <div className="max-w-[1400px] mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#222] pb-4 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Film className="w-5 h-5 text-accent" />
                <span className="kicker text-accent tracking-widest text-xs uppercase font-bold">
                  {cfg.hiddenGems.kicker}
                </span>
              </div>
              <h2 className="font-display font-bold italic text-3xl md:text-4xl text-white">
                {cfg.hiddenGems.title}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="kicker text-xs text-[#CCC]">{cfg.hiddenGems.rightBadge}</span>
            </div>
          </div>

          {/* 35mm Filmstrip Sprockets Design Container with Edge Navigation Controls */}
          <div className="relative border-y border-[#333] py-4 bg-[#111]">
            <button
              type="button"
              onClick={() => scrollSlider(gemsSliderRef, -380)}
              className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#181818]/95 hover:bg-accent hover:text-black text-white border border-[#333] shadow-2xl backdrop-blur flex items-center justify-center transition-all cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
              aria-label="Previous Filmstrip Slide"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div
              ref={gemsSliderRef}
              className="flex overflow-x-auto gap-6 pb-2 snap-x hide-scrollbar scroll-smooth"
            >
              {hiddenGems.map((art) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="snap-center flex-shrink-0 w-72 md:w-80 bg-black border border-[#222] p-4 cursor-pointer group card-hover-lift"
                >
                  <div className="w-full aspect-[16/9] hover-image-zoom bg-[#222] overflow-hidden mb-3 relative">
                    <img
                      src={art.image}
                      alt={art.title}
                      className="w-full h-full object-cover grayscale opacity-75 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500"
                    />
                    <div className="absolute top-2 left-2 bg-accent text-black font-bold kicker px-2 py-0.5 text-[9px] uppercase">
                      {art.category}
                    </div>
                  </div>
                  <h4 className="font-display font-bold text-base text-white leading-tight headline-hover mb-1.5 line-clamp-1">
                    {art.title}
                  </h4>
                  <p className="font-serif text-[#CCC] text-xs line-clamp-2">{art.summary}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => scrollSlider(gemsSliderRef, 380)}
              className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#181818]/95 hover:bg-accent hover:text-black text-white border border-[#333] shadow-2xl backdrop-blur flex items-center justify-center transition-all cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
              aria-label="Next Filmstrip Slide"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>
    ) : null,

    webStories: cfg.webStories.enabled ? (
      <section key="webStories" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#333] pb-3 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Film className="w-5 h-5 text-accent" />
              <span className="kicker text-accent tracking-widest text-xs uppercase font-bold">
                {cfg.webStories.kicker}
              </span>
            </div>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-white">
              {cfg.webStories.title}
            </h2>
            <p className="font-serif text-[#DDD9D0] text-sm mt-1">
              {cfg.webStories.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate("web-stories")}
              className="kicker text-xs text-[#DDD9D0] hover:text-accent transition flex items-center gap-1 font-bold cursor-pointer"
            >
              {cfg.webStories.ctaLabel} ({displayWebStories.length}) <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative group">
          <button
            type="button"
            onClick={() => scrollSlider(storiesSliderRef, -320)}
            className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-black hover:text-white text-black border border-[#DDD9D0] shadow-xl flex items-center justify-center transition cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
            aria-label="Previous Stories Slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div
            ref={storiesSliderRef}
            className="flex overflow-x-auto gap-4 pb-4 -mx-4 px-4 md:-mx-8 md:px-8 snap-x hide-scrollbar scroll-smooth"
          >
            {displayWebStories.map((story) => {
              const hasNativeSlides = Boolean(story.slides && story.slides.length > 0) || (story.link || "").startsWith("/web-stories/");
              return hasNativeSlides && onSelectWebStory ? (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onSelectWebStory(story)}
                  className="snap-center flex-shrink-0 w-36 md:w-44 border border-[#DDD9D0] bg-[#0E0E0E] p-2 card-hover-lift block text-white group text-left cursor-pointer"
                >
                  <div className="w-full aspect-[9/16] bg-neutral-900 mb-2 overflow-hidden relative">
                    {story.posterUrl ? (
                      <img
                        src={story.posterUrl}
                        alt={story.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/40">
                        <Film className="w-6 h-6" />
                      </div>
                    )}
                    <div className="absolute bottom-2 right-2 bg-accent text-black p-1 rounded-full">
                      <ExternalLink className="w-3 h-3" />
                    </div>
                  </div>
                  <h4 className="font-sans font-bold text-xs text-white line-clamp-2 leading-tight group-hover:text-accent transition">
                    {story.title}
                  </h4>
                </button>
              ) : (
                <a
                  key={story.id}
                  href={story.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="snap-center flex-shrink-0 w-36 md:w-44 border border-[#DDD9D0] bg-[#0E0E0E] p-2 card-hover-lift block text-white group"
                >
                  <div className="w-full aspect-[9/16] bg-neutral-900 mb-2 overflow-hidden relative">
                    {story.posterUrl ? (
                      <img
                        src={story.posterUrl}
                        alt={story.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/40">
                        <Film className="w-6 h-6" />
                      </div>
                    )}
                    <div className="absolute bottom-2 right-2 bg-accent text-black p-1 rounded-full">
                      <ExternalLink className="w-3 h-3" />
                    </div>
                  </div>
                  <h4 className="font-sans font-bold text-xs text-white line-clamp-2 leading-tight group-hover:text-accent transition">
                    {story.title}
                  </h4>
                </a>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollSlider(storiesSliderRef, 320)}
            className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-black hover:text-white text-black border border-[#DDD9D0] shadow-xl flex items-center justify-center transition cursor-pointer opacity-95 hover:opacity-100 hover:scale-105"
            aria-label="Next Stories Slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>
    ) : null,

    reviews: cfg.reviews.enabled ? (
      <section key="reviews" className="space-y-8 bg-[#F9F7F4] p-8 md:p-12 border border-[#DDD9D0]">
        <div className="flex items-end justify-between border-b border-[#DDD9D0] pb-3">
          <div>
            <span className="kicker text-accent text-xs mb-1 block font-bold uppercase tracking-widest">
              Critic Recommendation · {cfg.reviews.kicker}
            </span>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-[#0E0E0E]">
              {cfg.reviews.title}
            </h2>
          </div>
          <button
            onClick={() => onNavigate("review-round-up")}
            className="kicker text-[#888] hover:text-[#0E0E0E] flex items-center gap-1 cursor-pointer"
          >
            {cfg.reviews.ctaLabel} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {finalReviews.map((art) => {
            const consensus = getReviewConsensus(art.title, art.summary);
            return (
              <div
                key={art.id}
                onClick={() => onSelectArticle(art)}
                className="group cursor-pointer border border-[#DDD9D0] bg-white p-4 flex flex-col justify-between card-hover-lift"
              >
                <div>
                  <div className="w-full aspect-[16/10] hover-image-zoom bg-[#222] overflow-hidden mb-3 relative">
                    <img
                      src={art.image}
                      alt={art.title}
                      className={`w-full h-full object-cover ${getImageFocalClass(art.image)}`}
                      loading="lazy"
                    />
                    <div className="absolute top-2 right-2 bg-black/85 backdrop-blur text-accent px-2 py-0.5 kicker text-[10px] font-bold flex items-center gap-1 border border-accent/40 shadow-sm">
                      <Star className="w-3 h-3 fill-accent" /> {consensus.badge}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="kicker text-accent text-[10px] uppercase font-bold">{formatCategory(art.category)}</span>
                    {consensus.isRetrospective && (
                      <span className="kicker bg-neutral-200 text-neutral-800 text-[9px] px-1.5 py-0.5 uppercase tracking-wider font-semibold">
                        Retrospective Analysis
                      </span>
                    )}
                  </div>
                  <h4 className="font-display font-bold text-lg text-[#0E0E0E] headline-hover leading-tight mb-2">
                    {art.title}
                  </h4>
                  <p className="font-serif text-[#666] text-xs line-clamp-3 leading-relaxed mb-4">
                    {art.summary}
                  </p>
                </div>
                <div className="pt-2.5 border-t border-[#F0ECE1] flex items-center justify-between text-[11px] kicker">
                  <span className="font-bold text-[#0E0E0E]">{consensus.verdict}</span>
                  <span className="text-[#888]">{formatDate(art.publishDate, "medium")}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    ) : null,

    analysis: cfg.analysis.enabled ? (
      <section key="analysis" className="space-y-6 border border-[#DDD9D0] bg-white p-6 md:p-8">
        <div className="border-b border-[#DDD9D0] pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-accent" />
            <h3 className="font-display font-bold italic text-2xl md:text-3xl text-[#0E0E0E]">
              {cfg.analysis.title}
            </h3>
          </div>
          <span
            onClick={() => onNavigate("review-round-up")}
            className="kicker text-xs text-accent hover:underline cursor-pointer font-bold"
          >
            {cfg.analysis.ctaLabel} →
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {finalAnalysis.map((art) => (
            <div
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="group cursor-pointer flex flex-col justify-between p-4 border border-[#EAE6DE] bg-[#FAF8F5] hover:bg-white hover:border-black transition-all card-hover-lift"
            >
              <div>
                <div className="w-full aspect-[16/10] bg-[#222] overflow-hidden mb-3">
                  <img
                    src={art.image}
                    alt={art.title}
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${getImageFocalClass(art.image)}`}
                  />
                </div>
                <span className="kicker text-accent text-[10px] uppercase font-bold block mb-1">{cfg.analysis.cardKicker}</span>
                <h4 className="font-display font-bold text-base text-[#0E0E0E] headline-hover leading-snug mb-1.5 line-clamp-2">
                  {art.title}
                </h4>
                <p className="font-serif text-xs text-[#777] line-clamp-2 mb-3">{art.summary}</p>
              </div>
              <span className="kicker text-[10px] text-[#AAA] block pt-2 border-t border-[#EAE6DE]">
                {formatDate(art.publishDate, "medium")}
              </span>
            </div>
          ))}
        </div>
      </section>
    ) : null,

    newsletter: cfg.newsletter.enabled ? (
      <section key="newsletter" id="newsletter-section" className="bg-[#0E0E0E] text-white p-8 md:p-14 border-t-4 border-accent relative overflow-hidden shadow-xl">
        <div className="max-w-3xl mx-auto text-center space-y-6 relative z-10">
          <div className="w-14 h-14 bg-accent text-black rounded-full flex items-center justify-center mx-auto mb-2 shadow-lg">
            <Mail className="w-7 h-7" />
          </div>
          <span className="kicker text-accent text-xs uppercase tracking-[0.25em] font-bold block">
            {cfg.newsletter.kicker}
          </span>
          <h2 className="font-display font-bold italic text-3xl md:text-5xl text-white leading-tight">
            {cfg.newsletter.title}
          </h2>
          <p className="font-serif text-[#DDD] text-base leading-relaxed max-w-2xl mx-auto">
            {cfg.newsletter.description}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left max-w-2xl mx-auto text-xs text-[#CCC] py-2">
            {(cfg.newsletter.bullets || []).map((b, i) => (
              <div key={i} className="flex items-center gap-2">
                <Check className="w-4 h-4 text-accent flex-shrink-0" />
                <span>{b}</span>
              </div>
            ))}
          </div>

          {newsletterSubscribed ? (
            <div className="bg-[#1A1A1A] border border-accent p-4 flex items-center justify-center gap-2 text-accent kicker text-sm max-w-lg mx-auto">
              <CheckCircle2 className="w-5 h-5" />
              <span>Subscription confirmed! Check your email to verify your double opt-in.</span>
            </div>
          ) : (
            <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto">
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={cfg.newsletter.inputPlaceholder}
                required
                className="flex-1 bg-[#1A1A1A] border border-[#333] px-4 py-3 font-sans text-xs text-white placeholder-[#777] focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                disabled={newsletterLoading}
                className="bg-accent text-black font-sans font-bold text-xs uppercase tracking-wider px-6 py-3 hover:bg-white transition disabled:opacity-50 cursor-pointer"
              >
                {newsletterLoading ? "Joining..." : cfg.newsletter.buttonLabel}
              </button>
            </form>
          )}

          <p className="kicker text-[#CCC] text-[10px]">
            {cfg.newsletter.footnote}
          </p>
        </div>
      </section>
    ) : null,

    calendar:
      cfg.calendar.enabled && comingSoonArts.length > 0 ? (
        <section key="calendar" className="py-14 bg-[#F2EFE9] -mx-4 md:-mx-8 px-6 md:px-12 border-t border-[#DDD9D0]">
          <div className="max-w-[1400px] mx-auto">
            <div className="flex items-end justify-between mb-8">
              <div>
                <span className="kicker text-accent font-bold uppercase tracking-widest mb-1 block">
                  Latest Releases · {cfg.calendar.kicker}
                </span>
                <h3 className="font-display font-bold italic text-3xl text-[#0E0E0E] leading-tight">
                  {cfg.calendar.title}
                </h3>
                <span className="mag-rule" />
              </div>
              <button
                onClick={() => onNavigate("calendar")}
                className="kicker text-accent hover:text-[#0E0E0E] flex items-center gap-1 font-bold cursor-pointer"
              >
                {cfg.calendar.ctaLabel} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
              {comingSoonArts.map((entry, idx) => (
                <div
                  key={entry.id ?? idx}
                  onClick={() => {
                    if (onSelectMovie) onSelectMovie(entry);
                    else onNavigate("movie-calendar");
                  }}
                  className="bg-white border border-[#DDD9D0] p-4 card-hover-lift cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 bg-[#0E0E0E] text-white flex flex-col items-center justify-center flex-shrink-0 border border-[#222]">
                      <span className="font-display font-bold text-sm leading-none text-accent">
                        {entry.releaseDate ? new Date(entry.releaseDate).getDate() : "TBD"}
                      </span>
                      <span className="kicker text-[#AAA] text-[8px] uppercase">
                        {entry.releaseDate ? new Date(entry.releaseDate).toLocaleString("default", { month: "short" }) : "DATE"}
                      </span>
                      <span className="text-[8px] text-[#777] font-mono leading-none mt-0.5">
                        {entry.releaseDate ? new Date(entry.releaseDate).getFullYear() : "2026"}
                      </span>
                    </div>
                    <div>
                      <span className="kicker text-accent text-[10px] uppercase font-bold block">
                        {entry.region || "USA"}
                      </span>
                      <span className="text-[9px] text-[#888] font-mono">Confirmed</span>
                    </div>
                  </div>
                  <h4 className="font-sans font-bold text-xs uppercase tracking-wide text-[#0E0E0E] line-clamp-1 mb-1">
                    {entry.title}
                  </h4>
                  {entry.director && (
                    <p className="font-serif italic text-[#888] text-[11px] line-clamp-1">
                      Dir. {entry.director}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null,
  };

  return (
    <div className="animate-fade-in space-y-16">
      {cfg.sectionOrder.map((key) => {
        const node = sectionsMap[key];
        if (!node) return null;
        return (
          <React.Fragment key={key}>
            {node}
            {key === "highlights" && cfg.customBanner.position === "top" && customBannerBlock}
            {key === "latest" && (
              <>
                <AdSlotBanner adSlots={adSlots} placement="inFeed" className="my-2" />
                {cfg.customBanner.position === "middle" && customBannerBlock}
              </>
            )}
            {key === "analysis" && cfg.customBanner.position === "bottom" && customBannerBlock}
          </React.Fragment>
        );
      })}
    </div>
  );
}
