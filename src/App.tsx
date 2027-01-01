import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Search, Menu, X, Facebook, Instagram, Linkedin, ChevronLeft, ChevronRight, Globe, Check, Film, Tv, Award, TrendingUp, ExternalLink, Home, Calendar, Smartphone, Download, MapPin, Mail, Phone, Users } from "lucide-react";
import { Language, LanguageConfig, languages, getTranslation } from "./i18n";

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

import { Article, Author, MovieCalendarEntry, Poll, WebStory, OttListing, Category, AdSlotsConfig, HomePageConfig, FestivalAwardEntry } from "./types";
import { 
  fetchArticles, fetchAuthors, fetchCalendar, fetchPolls, 
  fetchWebStories, fetchWebStoryDetail, fetchOttListings, fetchCategories, fetchArticleDetail,
  fetchLiveWordPressPosts, fetchLiveWordPressMovies,
  fetchAdSlots, trackPageView, trackEngagement, fetchHomeConfig, fetchFestivalsAwards
} from "./lib/api";
import { mergeHomeConfig } from "./lib/homeConfigDefaults";
import { buildOttDossier } from "./lib/ottToDossier";
import { applySiteTranslation, stopSiteTranslationObserver } from "./lib/domTranslator";
import AdSlotBanner from "./components/AdSlotBanner";
import WebStoryPlayerModal from "./components/WebStoryPlayerModal";

import HomeView from "./components/HomeView";
import CookieBanner from "./components/CookieBanner";

const FeaturesView = lazy(() => import("./components/FeaturesView"));
const TradeView = lazy(() => import("./components/TradeView"));
const FestivalsAwardsView = lazy(() => import("./components/FestivalsAwardsView"));
const NewsView = lazy(() => import("./components/NewsView"));
const MovieCalendarView = lazy(() => import("./components/MovieCalendarView"));
const MovieDetailView = lazy(() => import("./components/MovieDetailView"));
const PollsView = lazy(() => import("./components/PollsView"));
const ArticleDetailView = lazy(() => import("./components/ArticleDetailView"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const StaticPages = lazy(() => import("./components/StaticPages"));
const WhatToWatchView = lazy(() => import("./components/WhatToWatchView"));
const MovieAnalysisView = lazy(() => import("./components/MovieAnalysisView"));
const CategoryArchiveView = lazy(() => import("./components/CategoryArchiveView"));
const ArticlesArchiveView = lazy(() => import("./components/ArticlesArchiveView"));
const EditorialView = lazy(() => import("./components/EditorialView"));
const AuthorProfileView = lazy(() => import("./components/AuthorProfileView"));
const SearchView = lazy(() => import("./components/SearchView"));
const LinkInBioView = lazy(() => import("./components/LinkInBioView"));

const PRIMARY_MENU_ITEMS: Array<{ page: string; label: string }> = [
  { page: "home", label: "Home" },
  { page: "editorial", label: "Editorial" },
  { page: "news", label: "News" },
  { page: "features", label: "Features" },
  { page: "trade", label: "Box Office & Trade" },
  { page: "review-round-up", label: "Review Round Up" },
  { page: "festivals-awards", label: "Festivals & Awards" },
  { page: "calendar", label: "Movie Calendar" },
  { page: "polls", label: "Polls" },
  { page: "what-to-watch", label: "What to Watch" },
  { page: "web-stories", label: "Web Stories" },
  { page: "about", label: "About / Team" },
];

export default function App() {
  const [activePage, setActivePage] = useState<string>(() => {
    if (typeof window === "undefined") return "home";
    const norm = window.location.pathname.toLowerCase().replace(/\/+$/, "");
    if (norm === "/admin" || norm === "/editorial-vault") return "admin";
    if (norm === "" || norm === "/" || norm === "/index.html") return "home";
    const segs = norm.slice(1).split("/").filter(Boolean);
    const first = segs[0] || "";
    if (segs.length === 2 && first === "movies") return "movie-detail";
    if (segs.length === 2 && first === "what-to-watch") return "movie-detail";
    if (segs.length >= 2 && first === "category") return "category";
    if (segs.length >= 2 && first === "author") return "author";
    if (first === "web-stories") return "web-stories";
    if (first === "search") return "search";
    if (first === "links" || first === "bio") return "links";
    const articlePrefixes = new Set([
      "news", "trade", "features", "movie-analysis", "review-round-up",
      "festivals-awards", "festivaland-awards", "festival-and-awards",
      "editorial", "editorials", "article", "hollywood-news", "bollywood-news",
    ]);
    if (segs.length === 2 && articlePrefixes.has(first)) return "detail";
    if (first === "review-round-up" || first === "movie-analysis") return "review-round-up";
    if (first === "editorial" || first === "editorials") return "editorial";
    if (first === "calendar" || first === "movie-calendar") return "calendar";
    if (first === "about" || first === "about-us") return "about-us";
    if (first === "contact" || first === "contact-us") return "contact-us";
    if (first === "articles") return "articles";
    if (["news", "features", "trade", "festivals-awards", "polls", "what-to-watch", "team", "privacy-policy", "editorial-policy", "terms-of-service", "disclaimer", "cookie-policy"].includes(first)) {
      return first;
    }
    return "home";
  });
  const initData = typeof window !== "undefined" ? (window as any).__INITIAL_DATA__ : null;

  const [newsSubcategory, setNewsSubcategory] = useState<string>("all");
  const [routeParam, setRouteParam] = useState<string>(() => initData?.routeParam || "");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(() => initData?.article || null);
  const [isResolvingArticle, setIsResolvingArticle] = useState<boolean>(false);
  const [selectedMovie, setSelectedMovie] = useState<MovieCalendarEntry | null>(() => initData?.movie || null);
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return params.get("q") || "";
  });
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [modalSearchResults, setModalSearchResults] = useState<{
    articles: Article[];
    authors: Author[];
    movies: MovieCalendarEntry[];
    totalResults: number;
  } | null>(null);
  const [isModalSearching, setIsModalSearching] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const [articles, setArticles] = useState<Article[]>(() => {
    if (initData?.articles?.length) return initData.articles;
    if (initData?.latest) {
      return initData.hero ? [initData.hero, ...initData.latest] : initData.latest;
    }
    return [];
  });
  const [authors, setAuthors] = useState<Author[]>(() => initData?.authors || []);
  const [calendar, setCalendar] = useState<MovieCalendarEntry[]>(() => initData?.calendar || []);
  const [polls, setPolls] = useState<Poll[]>(() => initData?.polls || []);
  const [webStories, setWebStories] = useState<WebStory[]>(() => initData?.webStories || []);
  const [ottListings, setOttListings] = useState<OttListing[]>(() => initData?.ottListings || []);
  const [festivalsAwards, setFestivalsAwards] = useState<FestivalAwardEntry[]>(() => initData?.festivalsAwards || []);
  const [adSlots, setAdSlots] = useState<AdSlotsConfig | null>(null);
  const [homeConfig, setHomeConfig] = useState<HomePageConfig>(() => mergeHomeConfig(initData?.homeConfig));
  const [activeWebStory, setActiveWebStory] = useState<WebStory | null>(null);
  const [isLoading, setIsLoading] = useState(() => !(initData?.articles?.length || initData?.hero || initData?.latest));

  /* ─── Language ─────────────────────────────── */
  const [lang, setLang] = useState<Language>(() => {
    return (localStorage.getItem("pof-lang") as Language) || "en";
  });
  const [langOpen, setLangOpen] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);
  const t = getTranslation(lang);

  useEffect(() => {
    const cfg = languages.find(l => l.code === lang);
    document.documentElement.dir  = cfg?.rtl ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    localStorage.setItem("pof-lang", lang);
  }, [lang]);

  useEffect(() => {
    if (activePage === "admin" || isLoading) {
      stopSiteTranslationObserver();
      setIsTranslating(false);
      return;
    }
    applySiteTranslation("root_app_container", lang, setIsTranslating);
    return () => {
      stopSiteTranslationObserver();
    };
  }, [lang, activePage, isLoading, selectedArticle?.id, selectedMovie?.id, articles.length]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-lang-switcher]")) return;
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* ─── Routing + Data ───────────────────────── */
  useEffect(() => {
    loadAllData();

    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY;
          setScrolled((prev) => {
            if (!prev && y > 140) return true;
            if (prev && y < 30) return false;
            return prev;
          });
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    const ARTICLE_SECTION_SLUGS = new Set([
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
    ]);

    const applyPathToState = (rawPath: string) => {
      const norm = rawPath.toLowerCase().replace(/\/+$/, "");
      if (norm === "/admin" || norm === "/editorial-vault") {
        setActivePage("admin");
        setSelectedArticle(null);
        setSelectedMovie(null);
        return;
      }
      if (norm === "" || norm === "/" || norm === "/index.html") {
        setActivePage("home");
        setSelectedArticle(null);
        setSelectedMovie(null);
        setActiveWebStory(null);
        return;
      }

      const cleanPath = rawPath.startsWith("/") ? rawPath.slice(1) : rawPath;
      const segments = cleanPath.split("/").filter(Boolean);
      const firstSeg = (segments[0] || "").toLowerCase();
      const secondSeg = segments[1] || "";

      if (segments.length === 2 && firstSeg === "movies") {
        setActivePage("movie-detail");
        setSelectedArticle(null);
        setCalendar((currCal) => {
          const mov = currCal.find((m) => m.slug === secondSeg || String(m.id) === secondSeg);
          if (mov) setSelectedMovie(mov);
          return currCal;
        });
        return;
      }

      if (segments.length === 2 && firstSeg === "what-to-watch") {
        setActivePage("movie-detail");
        setSelectedArticle(null);
        Promise.all([fetchOttListings(), fetchCalendar({ limit: 500 }), fetchArticles({ limit: 60 })]).then(
          ([otts, cals, arts]) => {
            const foundOtt = (otts || []).find((o) => o.slug === secondSeg || String(o.id) === secondSeg);
            if (foundOtt) {
              setSelectedMovie(buildOttDossier(foundOtt, cals || [], arts || []));
            }
          }
        );
        return;
      }

      if (segments.length >= 2 && firstSeg === "category") {
        setActivePage("category");
        setRouteParam(secondSeg.toLowerCase());
        setSelectedArticle(null);
        setSelectedMovie(null);
        return;
      }

      if (segments.length >= 2 && firstSeg === "author") {
        setActivePage("author");
        setRouteParam(secondSeg.toLowerCase());
        setSelectedArticle(null);
        setSelectedMovie(null);
        return;
      }

      if (firstSeg === "web-stories" && secondSeg) {
        setActivePage("web-stories");
        setSelectedArticle(null);
        setSelectedMovie(null);
        fetchWebStoryDetail(secondSeg).then((story) => {
          if (story) setActiveWebStory(story);
        });
        return;
      }

      if (segments.length === 2 && ARTICLE_SECTION_SLUGS.has(firstSeg)) {
        setActivePage("detail");
        setSelectedMovie(null);
        if (!initData?.article || initData.article.slug !== secondSeg) {
          setIsResolvingArticle(true);
          fetchArticleDetail(secondSeg)
            .then((art) => {
              if (art) setSelectedArticle(art);
            })
            .finally(() => setIsResolvingArticle(false));
        }
        return;
      }

      // Single segment aliases & views
      setSelectedArticle(null);
      setSelectedMovie(null);
      setActiveWebStory(null);

      if (firstSeg === "review-round-up" || firstSeg === "movie-analysis") {
        setActivePage("review-round-up");
      } else if (firstSeg === "search") {
        setActivePage("search");
        const params = new URLSearchParams(window.location.search);
        setSearchQuery(params.get("q") || "");
      } else if (firstSeg === "links" || firstSeg === "bio") {
        setActivePage("links");
      } else if (firstSeg === "editorial" || firstSeg === "editorials") {
        setActivePage("editorial");
      } else if (firstSeg === "calendar" || firstSeg === "movie-calendar") {
        setActivePage("calendar");
      } else if (firstSeg === "about" || firstSeg === "about-us") {
        setActivePage("about-us");
      } else if (firstSeg === "contact" || firstSeg === "contact-us") {
        setActivePage("contact-us");
      } else if (firstSeg === "articles") {
        setActivePage("articles");
      } else if (
        [
          "news",
          "features",
          "trade",
          "festivals-awards",
          "polls",
          "what-to-watch",
          "web-stories",
          "team",
          "privacy-policy",
          "editorial-policy",
          "terms-of-service",
          "disclaimer",
          "cookie-policy",
        ].includes(firstSeg)
      ) {
        setActivePage(firstSeg);
      } else if (segments.length === 1 && firstSeg) {
        // Fallback: check if top-level slug corresponds to an article or WP category
        setActivePage("detail");
        setIsResolvingArticle(true);
        fetchArticleDetail(firstSeg)
          .then((art) => {
            if (art) {
              setSelectedArticle(art);
            } else {
              setActivePage("category");
              setRouteParam(firstSeg);
            }
          })
          .finally(() => setIsResolvingArticle(false));
      } else {
        setActivePage("home");
      }
    };

    applyPathToState(window.location.pathname);

    const handlePopState = () => {
      applyPathToState(window.location.pathname);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const loadAllData = async () => {
    // Only show full loading spinner if we have NO articles loaded yet
    if (articles.length === 0 && !initData?.articles?.length) {
      setIsLoading(true);
    }
    try {
      const [mainArts, analysisArts, auths, cal, plls, stories, ott, adsCfg, hCfg, festRes] = await Promise.all([
        fetchArticles({ limit: 60 }),
        fetchArticles({ category: "movie-analysis", limit: 20 }),
        fetchAuthors(),
        fetchCalendar({ limit: 500 }),
        fetchPolls(),
        fetchWebStories(),
        fetchOttListings(),
        fetchAdSlots(),
        fetchHomeConfig(),
        fetchFestivalsAwards(),
      ]);

      if (mainArts && mainArts.length > 0) {
        const artMap = new Map(mainArts.map((a) => [a.id, a]));
        for (const a of analysisArts || []) {
          if (!artMap.has(a.id)) artMap.set(a.id, a);
        }
        setArticles(Array.from(artMap.values()));
      }
      if (auths) setAuthors(auths);
      if (cal) {
        setCalendar(cal);
        // Resolve selectedMovie if URL opened on /movies/:slug
        const path = window.location.pathname;
        const segs = path.slice(1).split("/").filter(Boolean);
        if (segs.length === 2 && segs[0] === "movies") {
          const found = cal.find((m) => m.slug === segs[1] || String(m.id) === segs[1]);
          if (found) setSelectedMovie(found);
        }
      }
      if (plls) setPolls(plls);
      if (stories) setWebStories(stories);
      if (ott) setOttListings(ott);
      if (adsCfg) setAdSlots(adsCfg);
      if (hCfg) setHomeConfig(mergeHomeConfig(hCfg));
      if (Array.isArray(festRes)) setFestivalsAwards(festRes);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectArticle = async (art: Article) => {
    setSelectedArticle(art);
    setSelectedMovie(null);
    setActivePage("detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
    const urlCat = art.category === "movie-analysis" ? "review-round-up" : (art.category || "news");
    const path = `/${urlCat}/${art.slug}`;
    if (window.location.pathname !== path) {
      window.history.pushState({ articleId: art.id }, "", path);
    }

    // Ensure full HTML content is loaded (list views omit heavy content)
    if (!art.content || art.content.trim().length < 200) {
      const full = await fetchArticleDetail(art.slug || art.id);
      if (full) setSelectedArticle(full);
    }
  };

  const handleOpenWebStory = (story: WebStory) => {
    setActiveWebStory(story);
    const storyPath = `/web-stories/${story.slug || story.id}`;
    if (window.location.pathname !== storyPath) {
      window.history.pushState({ webStorySlug: story.slug }, "", storyPath);
    }
  };

  const handleCloseWebStory = () => {
    setActiveWebStory(null);
    if (window.location.pathname.startsWith("/web-stories/")) {
      window.history.pushState({ page: activePage }, "", activePage === "home" ? "/" : "/web-stories");
    }
  };

  const handleSelectMovie = (mov: MovieCalendarEntry) => {
    setSelectedMovie(mov);
    setSelectedArticle(null);
    setActivePage("movie-detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
    const path = mov.source === "what-to-watch"
      ? `/what-to-watch/${mov.slug || mov.id}`
      : `/movies/${mov.slug || mov.id}`;
    if (window.location.pathname !== path) {
      window.history.pushState({ movieId: mov.id, source: mov.source || "calendar" }, "", path);
    }
  };

  const handleNavigate = (page: string) => {
    const cleanTarget = (page || "home").replace(/^\//, "");
    setSelectedArticle(null);
    setSelectedMovie(null);
    setActiveWebStory(null);
    setMobileMenuOpen(false);
    setNewsSubcategory("all");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (cleanTarget.startsWith("category/")) {
      const slug = cleanTarget.slice("category/".length).split("/")[0];
      setActivePage("category");
      setRouteParam(slug.toLowerCase());
      const path = `/category/${slug}`;
      if (window.location.pathname !== path) window.history.pushState({ page: "category", slug }, "", path);
      return;
    }

    if (cleanTarget.startsWith("author/")) {
      const slug = cleanTarget.slice("author/".length).split("/")[0];
      setActivePage("author");
      setRouteParam(slug.toLowerCase());
      const path = `/author/${slug}`;
      if (window.location.pathname !== path) window.history.pushState({ page: "author", slug }, "", path);
      return;
    }

    const mappedState =
      cleanTarget === "movie-analysis"
        ? "review-round-up"
        : cleanTarget === "editorials"
        ? "editorial"
        : cleanTarget === "movie-calendar"
        ? "calendar"
        : cleanTarget === "about"
        ? "about-us"
        : cleanTarget === "contact"
        ? "contact-us"
        : cleanTarget;

    setActivePage(mappedState);
    const urlPath =
      mappedState === "home"
        ? "/"
        : mappedState === "search"
        ? (searchQuery.trim() ? `/search?q=${encodeURIComponent(searchQuery.trim())}` : "/search")
        : mappedState === "about-us" && cleanTarget === "about"
        ? "/about"
        : mappedState === "contact-us" && cleanTarget === "contact"
        ? "/contact"
        : `/${mappedState}`;
    if (window.location.pathname + window.location.search !== urlPath) {
      window.history.pushState({ page: mappedState }, "", urlPath);
    }
  };

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activePage !== "home") {
      setActivePage("home");
      setSelectedArticle(null);
      if (window.location.pathname !== "/") window.history.pushState({ page: "home" }, "", "/");
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const navigateToSearch = (query: string) => {
    const trimmed = query.trim();
    setSearchQuery(trimmed);
    setSelectedArticle(null);
    setSelectedMovie(null);
    setActiveWebStory(null);
    setIsSearchModalOpen(false);
    setMobileMenuOpen(false);
    setActivePage("search");
    window.scrollTo({ top: 0, behavior: "smooth" });
    const urlPath = trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search";
    if (window.location.pathname + window.location.search !== urlPath) {
      window.history.pushState({ page: "search", q: trimmed }, "", urlPath);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigateToSearch(searchQuery);
    }
  };

  // Full-database search for the header / Ctrl+K modal (queries all 2,194+ articles, authors & movies)
  useEffect(() => {
    if (!isSearchModalOpen) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setModalSearchResults(null);
      setIsModalSearching(false);
      return;
    }
    let cancelled = false;
    setIsModalSearching(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}&mode=headline&limit=10`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          setModalSearchResults({
            articles: Array.isArray(data.articles) ? data.articles : [],
            authors: Array.isArray(data.authors) ? data.authors : [],
            movies: Array.isArray(data.movies) ? data.movies : [],
            totalResults: Number(data.totalResults || 0),
          });
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setIsModalSearching(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isSearchModalOpen, searchQuery]);

  const globalFilteredArticles = modalSearchResults
    ? modalSearchResults.articles
    : articles.filter((art) => {
        const q = searchQuery.toLowerCase();
        return art.title.toLowerCase().includes(q);
      });

  const isLightPage = activePage === "detail" || activePage === "movie-detail";

  useEffect(() => {
    if (isLightPage) {
      document.body.style.backgroundColor = "#FFFFFF";
    } else {
      document.body.style.backgroundColor = "#07070a";
    }
  }, [isLightPage]);

  const navbarScrollRef = useRef<HTMLDivElement>(null);
  const [navCanScrollLeft, setNavCanScrollLeft] = useState(false);
  const [navCanScrollRight, setNavCanScrollRight] = useState(false);

  const syncNavbarWordBoundaries = () => {
    const container = navbarScrollRef.current;
    if (!container) return;
    const vLeft = container.scrollLeft;
    const vRight = container.scrollLeft + container.clientWidth;
    setNavCanScrollLeft(vLeft > 4);
    setNavCanScrollRight(vRight < container.scrollWidth - 4);

    const items = container.querySelectorAll<HTMLElement>("[data-nav-page]");
    items.forEach((item) => {
      const iLeft = item.offsetLeft;
      const iRight = item.offsetLeft + item.offsetWidth;
      const fitsCompletely = iLeft >= vLeft - 2 && iRight <= vRight + 2;
      item.style.opacity = fitsCompletely ? "1" : "0";
      item.style.pointerEvents = fitsCompletely ? "auto" : "none";
    });
  };

  useEffect(() => {
    const container = navbarScrollRef.current;
    if (!container) return;

    let rafId = 0;
    const scheduleSync = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncNavbarWordBoundaries);
    };

    scheduleSync();
    container.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("resize", scheduleSync);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleSync) : null;
    ro?.observe(container);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      container.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      ro?.disconnect();
    };
  }, [lang, activePage]);

  const highlightedNavPage = (() => {
    if (activePage === "detail" && selectedArticle) {
      const cat = (selectedArticle.category || "").toLowerCase();
      if (cat === "movie-analysis" || cat === "review-round-up") return "review-round-up";
      if (cat === "festivals-awards" || cat === "festivaland-awards" || cat === "festival-and-awards") return "festivals-awards";
      if (cat === "features") return "features";
      if (cat === "trade") return "trade";
      if (cat === "news") return "news";
      if (selectedArticle.postType === "blog") return "editorial";
      return "news";
    }
    if (activePage === "movie-detail") {
      return selectedMovie?.source === "what-to-watch" ? "what-to-watch" : "calendar";
    }
    if (activePage === "movie-calendar") return "calendar";
    if (activePage === "category") {
      const s = (routeParam || "").toLowerCase();
      if (s.includes("festival") || s.includes("award")) return "festivals-awards";
      if (s.includes("trade") || s.includes("box-office")) return "trade";
      if (s.includes("review") || s.includes("analysis")) return "review-round-up";
      if (s.includes("feature") || s.includes("depth")) return "features";
      return "news";
    }
    if (activePage === "author" || activePage === "editorials") return "editorial";
    if (activePage === "about-us" || activePage === "team") return "about";
    if (activePage === "movie-analysis") return "review-round-up";
    if (activePage === "articles") return "news";
    return activePage;
  })();

  // Auto-scroll navbar horizontally on mobile so that the selected tab is always visible and in view
  useEffect(() => {
    if (!navbarScrollRef.current) return;
    const activeEl = navbarScrollRef.current.querySelector<HTMLElement>(`[data-nav-page="${highlightedNavPage}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
    const tId = setTimeout(syncNavbarWordBoundaries, 250);
    return () => clearTimeout(tId);
  }, [highlightedNavPage]);

  // Live Document Title + Analytics Tracker (Public Website Routes)
  useEffect(() => {
    if (activePage === "admin" || typeof window === "undefined") return;
    if (activePage === "detail" && selectedArticle) {
      document.title = `${selectedArticle.metaTitle || selectedArticle.title} | Planet of Films`;
    } else if (activePage === "movie-detail" && selectedMovie) {
      document.title = `${selectedMovie.title} | Movie Calendar | Planet of Films`;
    } else if (activePage === "review-round-up") {
      document.title = "Review Round Up & Critical Verdicts | Planet of Films";
    } else if (activePage === "editorial") {
      document.title = "Editorial & Opinion Columns | Planet of Films";
    } else if (activePage === "calendar") {
      document.title = "Movie Calendar | Global Premiere Schedule | Planet of Films";
    } else if (activePage === "articles") {
      document.title = "All Published Articles | Planet of Films";
    } else if (activePage === "what-to-watch") {
      document.title = "What to Watch on OTT & Critic Recommendations | Planet of Films";
    } else if (activePage === "web-stories") {
      document.title = "Google Web Stories | Planet of Films";
    } else if (activePage === "news") {
      document.title = "Film News & Breaking Cinema Reports | Planet of Films";
    } else if (activePage === "features") {
      document.title = "In-Depth Film Essays & Features | Planet of Films";
    } else if (activePage === "trade") {
      document.title = "Box Office & Trade Analysis | Planet of Films";
    } else if (activePage === "festivals-awards") {
      document.title = "Festivals & Awards Circuit | Planet of Films";
    } else if (activePage === "polls") {
      document.title = "Film Community Polls | Planet of Films";
    } else if (activePage === "team") {
      document.title = "Our Editorial & Creative Team | Planet of Films";
    } else if (activePage === "about-us") {
      document.title = "About Us & Editorial Team | Planet of Films";
    } else if (activePage === "contact-us") {
      document.title = "Contact Editorial Desk | Planet of Films";
    } else if (activePage === "category" && routeParam) {
      const catPretty = routeParam
        .replace(/festivaland/gi, "Festival &")
        .replace(/-/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      document.title = `${catPretty} | Planet of Films`;
    } else if (activePage === "author" && routeParam) {
      document.title = `${routeParam.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} — Author Profile | Planet of Films`;
    } else if (activePage === "search") {
      document.title = searchQuery.trim()
        ? `Search: ${searchQuery.trim()} | Planet of Films`
        : "Search | Planet of Films";
    } else if (activePage === "links") {
      document.title = "Links | Planet of Films";
    } else if (activePage === "home") {
      document.title = "Planet of Films | Home planet for Cinephiles";
    }

    if (activePage === "admin") return;
    const currentPath = window.location.pathname + window.location.search;
    trackPageView({
      path: currentPath,
      page: activePage,
      title: document.title,
      category: selectedArticle?.category,
      slug: selectedArticle?.slug || selectedMovie?.slug,
    });

    // Real engagement timer (flushes active reading seconds on tab hide, close, or route change)
    let activeStart = document.visibilityState === "visible" ? Date.now() : 0;
    let accumulatedMs = 0;
    let flushed = false;
    const flush = () => {
      if (activeStart > 0) {
        accumulatedMs += Date.now() - activeStart;
        activeStart = 0;
      }
      const secs = Math.floor(accumulatedMs / 1000);
      if (secs >= 2 && !flushed) {
        flushed = true;
        trackEngagement(window.location.pathname, secs);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flush();
      } else if (document.visibilityState === "visible" && !flushed) {
        activeStart = Date.now();
      }
    };
    const onPageHide = () => flush();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      flush();
    };
  }, [activePage, routeParam, selectedArticle?.id, selectedMovie?.id]);

  if (activePage === "admin") {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F0F0F1] flex flex-col items-center justify-center gap-3 text-[#1D2327]">
            <div className="w-8 h-8 border-2 border-[#C3C4C7] border-t-[#2271B1] rounded-full animate-spin" />
            <p className="text-xs font-sans uppercase tracking-wider">Loading Editorial Vault...</p>
          </div>
        }
      >
        <AdminDashboard
          articles={articles}
          authors={authors}
          calendar={calendar}
          polls={polls}
          onRefreshData={loadAllData}
          onClose={() => handleNavigate("home")}
        />
      </Suspense>
    );
  }

  if (activePage === "links") {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#07070A] flex flex-col items-center justify-center gap-3 text-white">
            <div className="w-8 h-8 border-2 border-[#333] border-t-accent rounded-full animate-spin" />
            <p className="kicker text-xs uppercase tracking-wider text-[#AAA]">Loading Links...</p>
          </div>
        }
      >
        <LinkInBioView
          articles={articles}
          onSelectArticle={handleSelectArticle}
          onNavigate={handleNavigate}
        />
      </Suspense>
    );
  }

  /* ─── Magazine NavLink ─────────────────────── */
  const NavLink = ({ page, label }: { page: string; label: string }) => {
    const isActive = highlightedNavPage === page;
    return (
      <button
        data-nav-page={page}
        aria-current={isActive ? "page" : undefined}
        onClick={() => handleNavigate(page)}
        className={`text-[11px] xl:text-xs font-sans tracking-[0.11em] xl:tracking-[0.14em] uppercase transition-[opacity,color,border-color,background-color] duration-150 py-3 sm:py-3.5 px-1.5 border-b-[3px] whitespace-nowrap flex-shrink-0 cursor-pointer snap-start ${
          isActive
            ? "border-accent text-[#0E0E0E] font-bold bg-accent/15 rounded-t-sm"
            : "border-transparent text-[#555] hover:text-[#0E0E0E] font-medium"
        }`}
      >
        {label}
      </button>
    );
  };

  const currentLang = languages.find((l) => l.code === lang) || languages[0];

  return (
    <div
      className={`relative font-sans flex flex-col min-h-screen ${
        isLightPage ? "bg-white text-[#0E0E0E]" : "bg-[#07070a] text-white"
      }`}
      id="root_app_container"
    >
      {/* ═══════════════════════════════════════════
          MAGAZINE HEADER (FROZEN / STICKY AT TOP)
      ═══════════════════════════════════════════ */}
      <header className="w-full flex flex-col bg-[#FAF8F5]/98 backdrop-blur-md sticky top-0 z-50 transition-shadow duration-300 border-b border-[#DDD9D0] shadow-sm [overflow-anchor:none]">
        {/* Utility bar — hidden on mobile and collapses on scroll to stay compact */}
        <div className={`bg-[#0E0E0E] text-white transition-all duration-300 hidden md:block ${
          scrolled ? "max-h-0 opacity-0 overflow-hidden" : "max-h-12 opacity-100 py-1.5"
        }`}>
          <div className="max-w-[1400px] mx-auto px-4 md:px-8 flex items-center justify-between">
            <div className="flex items-center gap-5">
              <span className="kicker text-[#CCC] hidden md:block">
                {new Date().toLocaleDateString(lang === "en" ? "en-US" : lang, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              <button onClick={() => scrollToSection("newsletter-section")} className="kicker text-[#CCC] hover:text-accent transition-colors">
                {t.newsletters}
              </button>
              <button onClick={() => scrollToSection("ott-section")} className="kicker text-[#CCC] hover:text-accent transition-colors">
                OTT Releases
              </button>
              <button onClick={() => handleNavigate("team")} className="kicker text-[#CCC] hover:text-accent transition-colors flex items-center gap-1">
                <Users className="w-3 h-3 text-accent" />
                <span>Our Team</span>
              </button>
            </div>

            <div className="flex items-center gap-4">
              {/* Social */}
              <a href="https://www.facebook.com/share/19EJsdbd7m/" target="_blank" rel="noopener noreferrer" className="text-[#CCC] hover:text-accent transition-colors" title="Facebook"><Facebook className="w-3.5 h-3.5" /></a>
              <a href="https://x.com/planetoffilms" target="_blank" rel="noopener noreferrer" className="text-[#CCC] hover:text-accent transition-colors" title="X (Twitter)"><XIcon className="w-3.5 h-3.5" /></a>
              <a href="https://www.instagram.com/planetoffilms?dlrf=MXdydHZjNDE2enUxbQ==" target="_blank" rel="noopener noreferrer" className="text-[#CCC] hover:text-accent transition-colors" title="Instagram"><Instagram className="w-3.5 h-3.5" /></a>
              <a href="https://www.linkedin.com/company/planet-of-films/" target="_blank" rel="noopener noreferrer" className="text-[#CCC] hover:text-accent transition-colors" title="LinkedIn"><Linkedin className="w-3.5 h-3.5" /></a>

              <div className="w-px h-3.5 bg-[#333] mx-1" />

              {/* Language Switcher */}
              <div className="relative notranslate" ref={langRef} data-lang-switcher>
                <button
                  type="button"
                  onClick={() => setLangOpen((v) => !v)}
                  className="flex items-center gap-1.5 kicker text-[#CCC] hover:text-accent transition-colors cursor-pointer"
                  aria-label={t.language}
                >
                  <Globe className={`w-3.5 h-3.5 ${isTranslating ? "animate-spin text-accent" : ""}`} />
                  <span className="text-base leading-none">{currentLang.flag}</span>
                  <span className="hidden sm:inline">{lang.toUpperCase()}</span>
                  {isTranslating && <span className="text-[9px] text-accent lowercase">...</span>}
                  <ChevronRight className={`w-3 h-3 transition-transform duration-200 ${langOpen ? "rotate-90" : ""}`} />
                </button>

                {langOpen && (
                  <div className="lang-dropdown notranslate">
                    <div className="px-4 py-3 border-b border-[#DDD9D0]">
                      <p className="kicker text-[#999]">{t.language}</p>
                    </div>
                    {languages.map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => { setLang(l.code); setLangOpen(false); }}
                        className={`lang-option ${lang === l.code ? "active" : ""}`}
                      >
                        <span className="text-xl leading-none">{l.flag}</span>
                        <span className="flex-1">{l.nativeLabel}</span>
                        {lang === l.code && <Check className="w-3.5 h-3.5 text-accent flex-shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="w-px h-3.5 bg-[#333] mx-1" />

              <button
                onClick={() => scrollToSection("newsletter-section")}
                className="kicker bg-accent text-black px-3 py-1.5 hover:bg-white transition-colors"
              >
                {t.subscribe}
              </button>
            </div>
          </div>
        </div>

        {/* Masthead — magazine logo and branding */}
        <div className="w-full">
          <div className={`max-w-[1400px] mx-auto px-4 md:px-8 flex items-center justify-between transition-all duration-300 ${
            scrolled ? "py-2 md:py-2.5" : "py-3 md:py-5"
          }`}>
            <div className="flex items-center gap-3 md:gap-5">
              <button onClick={() => setMobileMenuOpen(true)} className="text-[#0E0E0E] hover:text-accent transition-colors" aria-label="Open Navigation Menu">
                <Menu className="w-6 h-6 md:w-7 md:h-7" />
              </button>
              <button onClick={() => handleNavigate("home")} className="flex items-center gap-2.5 md:gap-3 text-left cursor-pointer">
                <img
                  src="/icons/logo.png"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/pof-logo.png"; }}
                  alt="Planet of Films Logo"
                  className={`rounded-full object-cover border border-[#DDD9D0] transition-all duration-300 flex-shrink-0 ${
                    scrolled ? "w-8 h-8 md:w-10 md:h-10" : "w-10 h-10 md:w-14 md:h-14"
                  }`}
                />
                <div className="flex flex-col items-start">
                  <h1 className="sr-only">Planet of Films</h1>
                  <img
                    src="/icons/header.jpeg"
                    alt="Planet of Films"
                    className={`w-auto object-contain mix-blend-multiply transition-all duration-300 ${
                      scrolled ? "h-5 sm:h-6 md:h-7" : "h-6 sm:h-8 md:h-10"
                    }`}
                  />
                  {!scrolled && (
                    <span className="kicker text-[9px] md:text-[10px] tracking-widest text-[#777] hidden sm:block uppercase mt-0.5">
                      Home planet for Cinephiles
                    </span>
                  )}
                </div>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Desktop & Laptop Prominent Search Box with Clickable Button */}
              <div className="hidden lg:flex items-center border border-[#DDD9D0] bg-white rounded shadow-sm hover:border-[#888] focus-within:border-accent transition-all overflow-hidden">
                <button
                  type="button"
                  onClick={() => setIsSearchModalOpen(true)}
                  className="pl-3 pr-2 py-1.5 text-[#777] hover:text-accent transition-colors flex items-center"
                  title="Open Search Dialog (Ctrl + K)"
                  aria-label="Open Search Dialog"
                >
                  <Search className="w-4 h-4" />
                </button>
                <form onSubmit={handleSearchSubmit} className="flex items-center">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchArticles || "Search articles, films..."}
                    className="bg-transparent text-[#0E0E0E] font-sans text-xs focus:outline-none w-44 xl:w-56 placeholder-[#888] tracking-wider py-1.5 pr-2"
                  />
                  <button
                    type="submit"
                    className="bg-[#0E0E0E] hover:bg-accent text-white hover:text-black font-sans font-bold text-xs uppercase tracking-wider px-3.5 py-1.5 transition-colors border-l border-[#DDD9D0] flex items-center gap-1.5 cursor-pointer"
                    title="Search"
                  >
                    <span>Search</span>
                  </button>
                </form>
              </div>

              {/* Language Switcher for Mobile & Scrolled Header */}
              <div className={`relative notranslate ${scrolled ? "block" : "md:hidden"}`} data-lang-switcher>
                <button
                  type="button"
                  onClick={() => setLangOpen((v) => !v)}
                  className="flex items-center gap-1 px-2.5 py-1.5 border border-[#DDD9D0] bg-white hover:border-[#888] text-[#0E0E0E] rounded text-xs font-sans font-bold uppercase tracking-wider cursor-pointer"
                  aria-label="Translate website"
                  title="Translate website"
                >
                  <Globe className={`w-3.5 h-3.5 text-accent ${isTranslating ? "animate-spin" : ""}`} />
                  <span>{currentLang.flag}</span>
                  <span>{lang.toUpperCase()}</span>
                </button>

                {langOpen && (
                  <div className="lang-dropdown notranslate right-0">
                    <div className="px-4 py-3 border-b border-[#DDD9D0]">
                      <p className="kicker text-[#999]">{t.language}</p>
                    </div>
                    {languages.map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => { setLang(l.code); setLangOpen(false); }}
                        className={`lang-option ${lang === l.code ? "active" : ""}`}
                      >
                        <span className="text-xl leading-none">{l.flag}</span>
                        <span className="flex-1">{l.nativeLabel}</span>
                        {lang === l.code && <Check className="w-3.5 h-3.5 text-accent flex-shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Mobile / Tablet search icon button */}
              <button
                onClick={() => setIsSearchModalOpen(true)}
                className="lg:hidden p-2 text-[#0E0E0E] hover:text-accent transition rounded-full"
                aria-label="Open Search"
                title="Search Planet of Films"
              >
                <Search className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation bar — Full-Word Boundary Guard + Swipe / Scroll Arrows */}
        <div className="w-full bg-[#FAF8F5] border-t border-[#DDD9D0]/70">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8 flex items-center gap-1.5 relative">
            {navCanScrollLeft && (
              <button
                type="button"
                onClick={() => navbarScrollRef.current?.scrollBy({ left: -200, behavior: "smooth" })}
                aria-label="Scroll navigation left"
                className="flex-shrink-0 p-1 text-[#555] hover:text-[#0E0E0E] bg-[#FAF8F5] border border-[#DDD9D0] rounded-sm cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <div
              ref={navbarScrollRef}
              className="relative flex-1 flex items-center gap-4 lg:gap-5 overflow-x-auto py-1 scrollbar-none whitespace-nowrap snap-x snap-proximity"
            >
              {PRIMARY_MENU_ITEMS.map((item) => (
                <React.Fragment key={item.page}>
                  <NavLink page={item.page} label={item.label} />
                </React.Fragment>
              ))}
            </div>
            {navCanScrollRight && (
              <button
                type="button"
                onClick={() => navbarScrollRef.current?.scrollBy({ left: 200, behavior: "smooth" })}
                aria-label="Scroll navigation right"
                className="flex-shrink-0 p-1 text-[#555] hover:text-[#0E0E0E] bg-[#FAF8F5] border border-[#DDD9D0] rounded-sm cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Header Leaderboard Ad Slot (728x90) */}
      <AdSlotBanner
        adSlots={adSlots}
        placement="leaderboard"
        className="max-w-[1400px] mx-auto px-4 my-3 w-full"
      />

      {/* Mega Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] bg-[#0E0E0E] text-white flex flex-col animate-fade-in overflow-y-auto">
          <div className="p-6 md:p-8 flex justify-between items-center border-b border-[#222] sticky top-0 bg-[#0E0E0E] z-10">
            <h2 className="masthead-title text-3xl text-white">Planet of Films</h2>
            <button onClick={() => setMobileMenuOpen(false)} className="text-white hover:text-accent flex items-center gap-2">
              <span className="kicker hidden md:block">{t.close}</span>
              <X className="w-7 h-7" />
            </button>
          </div>

          <div className="p-8 md:p-12 max-w-[1400px] w-full mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
            <div>
              <h3 className="font-sans font-bold text-xl uppercase tracking-widest text-accent mb-4 border-b border-[#222] pb-2">Website Menu</h3>
              <ul className="space-y-2.5 font-serif text-base font-light">
                {PRIMARY_MENU_ITEMS.map((item) => (
                  <li key={item.page}>
                    <button
                      onClick={() => handleNavigate(item.page)}
                      className={`hover:text-accent transition-colors cursor-pointer ${
                        highlightedNavPage === item.page ? "text-accent font-semibold" : ""
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-sans font-bold text-xl uppercase tracking-widest text-accent mb-4 border-b border-[#222] pb-2">News Categories</h3>
              <ul className="space-y-3 font-serif text-base font-light">
                {[
                  ["news", "All News"],
                  ["news?sub=hollywood", "Hollywood News"],
                  ["news?sub=bollywood", "Bollywood News"],
                  ["news?sub=china-korea-japan", "China / Korea / Japan"],
                  ["news?sub=europe", "Europe Cinema News"],
                  ["news?sub=world", "World Cinema"],
                ].map(([p, l]) => (
                  <li key={p}><button onClick={() => handleNavigate(p)} className="hover:text-accent transition-colors">{l}</button></li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-sans font-bold text-xl uppercase tracking-widest text-accent mb-4 border-b border-[#222] pb-2">Multimedia & Community</h3>
              <ul className="space-y-3 font-serif text-base font-light">
                {[
                  ["#trending-section", "Trending Modules"],
                  ["#ott-section", "What to Watch Slider"],
                  ["#newsletter-section", "The Dispatch Newsletter"],
                  ["links", "Link in Bio"],
                  ["search", "Search Archive"],
                  ["contact", "Contact Editorial Desk"],
                ].map(([p, l]) => (
                  <li key={p}>
                    <button
                      onClick={() => (p.startsWith("#") ? scrollToSection(p.slice(1)) : handleNavigate(p))}
                      className="hover:text-accent transition-colors"
                    >
                      {l}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-sans font-bold text-xl uppercase tracking-widest text-accent mb-4 border-b border-[#222] pb-2">Editorial Directory</h3>
              <ul className="space-y-3 font-serif text-base font-light">
                {[
                  ["about", "About Us & Team"],
                  ["editorial-policy", "Editorial Guidelines & Standards"],
                  ["privacy-policy", "Privacy Policy"],
                  ["terms-of-service", "Terms of Service"],
                  ["cookie-policy", "Cookie Policy"],
                  ["disclaimer", "Legal & Fair Use Disclaimer"],
                  ["contact", "Contact Editorial Desk"],
                ].map(([p, l]) => (
                  <li key={p}>
                    <button
                      onClick={() => handleNavigate(p)}
                      className="hover:text-accent transition-colors"
                    >
                      {l}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════
          MAIN CONTENT AREA
      ═══════════════════════════════════════════ */}
      <main
        className={`relative z-10 flex-1 w-full ${
          isLightPage
            ? "bg-white text-[#0E0E0E] pt-0 pb-20 px-0 max-w-full"
            : "pt-4 pb-24 px-4 md:px-8 max-w-[1400px] mx-auto text-white"
        }`}
      >
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-[50vh] gap-6">
            <div className="w-10 h-10 border-2 border-[#DDD9D0] border-t-[#0E0E0E] rounded-full animate-spin" />
            <p className="font-serif italic text-[#999] text-base">{t.loadingDatabase}</p>
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <div className="w-9 h-9 border-2 border-[#DDD9D0] border-t-accent rounded-full animate-spin" />
                <p className="font-serif italic text-[#CCC]">Loading view...</p>
              </div>
            }
          >
            {/* 1. HOME VIEW */}
            {activePage === "home" && (
              <HomeView
                articles={articles}
                authors={authors}
                polls={polls}
                calendar={calendar}
                webStories={webStories}
                ottListings={ottListings}
                adSlots={adSlots}
                homeConfig={homeConfig}
                onSelectArticle={handleSelectArticle}
                onSelectMovie={handleSelectMovie}
                onSelectWebStory={handleOpenWebStory}
                onNavigate={handleNavigate}
                t={t}
                lang={lang}
              />
            )}

            {/* 2. NEWS HUB (SOW SECTION 6) */}
            {activePage === "news" && (
              <NewsView
                articles={articles}
                authors={authors}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* 3. FEATURES HUB (SOW SECTION 2) */}
            {activePage === "features" && (
              <FeaturesView
                articles={articles}
                authors={authors}
                calendar={calendar}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* 4. BOX OFFICE & TRADE HUB (SOW SECTION 3) */}
            {activePage === "trade" && (
              <TradeView
                articles={articles}
                authors={authors}
                homeConfig={homeConfig}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* 5. FESTIVALS & AWARDS HUB (SOW SECTION 7) */}
            {activePage === "festivals-awards" && (
              <FestivalsAwardsView
                articles={articles}
                authors={authors}
                festivalsAwards={festivalsAwards}
                homeConfig={homeConfig}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* 3. WHAT TO WATCH (OTT LISTINGS + CRITIC RECOMMENDATION + LATEST RELEASES) */}
            {activePage === "what-to-watch" && (
              <WhatToWatchView
                ottListings={ottListings}
                articles={articles}
                calendar={calendar}
                authors={authors}
                onSelectArticle={handleSelectArticle}
                onSelectMovie={handleSelectMovie}
                onNavigate={handleNavigate}
              />
            )}

            {/* 4. GOOGLE WEB STORIES */}
            {activePage === "web-stories" && (
              <div className="animate-fade-in space-y-8">
                <div className="border-b border-[#2A2A2A] pb-4">
                  <h2 className="masthead-title text-4xl md:text-5xl text-white font-black mb-3 tracking-tight">Google Web Stories</h2>
                  <p className="font-serif text-[#DDD9D0] font-normal text-base md:text-lg">
                    Visual tap-through cinematic micro-stories optimized for mobile discovery.
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {webStories.map((story) => {
                    const hasNativeSlides = Boolean(story.slides && story.slides.length > 0) || (story.link || "").startsWith("/web-stories/");
                    return hasNativeSlides ? (
                      <button
                        key={story.id}
                        type="button"
                        onClick={() => handleOpenWebStory(story)}
                        className="group border border-[#DDD9D0] bg-[#0E0E0E] p-2 card-hover-lift block text-white text-left cursor-pointer"
                      >
                        <div className="w-full aspect-[9/16] bg-neutral-800 mb-2 overflow-hidden relative">
                          {story.posterUrl ? (
                            <img src={story.posterUrl} alt={story.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/40"><Film className="w-6 h-6" /></div>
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
                        className="group border border-[#DDD9D0] bg-[#0E0E0E] p-2 card-hover-lift block text-white"
                      >
                        <div className="w-full aspect-[9/16] bg-neutral-800 mb-2 overflow-hidden relative">
                          {story.posterUrl ? (
                            <img src={story.posterUrl} alt={story.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/40"><Film className="w-6 h-6" /></div>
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
              </div>
            )}

            {/* 6. REVIEW ROUND UP (RENAMED FROM MOVIE ANALYSIS) */}
            {(activePage === "review-round-up" || activePage === "movie-analysis") && (
              <MovieAnalysisView
                articles={articles}
                authors={authors}
                onSelectArticle={handleSelectArticle}
              />
            )}

            {/* EDITORIAL (NEXT TO WEB STORIES IN MENU) */}
            {(activePage === "editorial" || activePage === "editorials") && (
              <EditorialView
                articles={articles}
                authors={authors}
                homeConfig={homeConfig}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* CATEGORY ARCHIVE (/category/:slug) */}
            {activePage === "category" && (
              <CategoryArchiveView
                categorySlug={routeParam}
                articles={articles}
                authors={authors}
                festivalsAwards={festivalsAwards}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* FULL ARTICLES ARCHIVE (/articles) */}
            {activePage === "articles" && (
              <ArticlesArchiveView
                initialArticles={articles}
                authors={authors}
                onSelectArticle={handleSelectArticle}
              />
            )}

            {/* AUTHOR PROFILE (/author/:slug) */}
            {activePage === "author" && (
              <AuthorProfileView
                authorSlug={routeParam}
                authors={authors}
                articles={articles}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* 7. STATIC LEGAL & INFO PAGES */}
            {["about-us", "about", "team", "contact-us", "contact", "privacy-policy", "editorial-policy", "terms-of-service", "disclaimer", "cookie-policy"].includes(activePage) && (
              <StaticPages
                page={activePage === "about" ? "about-us" : activePage === "contact" ? "contact-us" : activePage}
                authors={authors}
                onNavigate={handleNavigate}
              />
            )}

            {/* 8. MOVIE CALENDAR */}
            {(activePage === "calendar" || activePage === "movie-calendar") && (
              <MovieCalendarView
                calendar={calendar}
                articles={articles}
                onSelectArticle={handleSelectArticle}
                onSelectMovie={handleSelectMovie}
              />
            )}

            {/* 8B. DEDICATED MOVIE DOSSIER DETAIL VIEW (MATCHING https://planetoffilms.com/movies/one-night-only/) */}
            {activePage === "movie-detail" && selectedMovie && (
              <MovieDetailView
                movie={selectedMovie}
                calendar={calendar}
                articles={articles}
                onSelectMovie={handleSelectMovie}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
              />
            )}

            {/* 9. POLLS */}
            {activePage === "polls" && (
              <PollsView polls={polls} onRefreshData={loadAllData} />
            )}

            {/* 10. SEARCH RESULTS (/search?q=...) */}
            {activePage === "search" && (
              <SearchView
                initialQuery={searchQuery}
                articles={articles}
                authors={authors}
                calendar={calendar}
                webStories={webStories}
                onQueryChange={setSearchQuery}
                onSelectArticle={handleSelectArticle}
                onSelectMovie={handleSelectMovie}
                onOpenWebStory={handleOpenWebStory}
                onNavigate={handleNavigate}
              />
            )}

            {/* 11. ARTICLE READER VIEW */}
            {activePage === "detail" && selectedArticle && (
              <ArticleDetailView
                article={selectedArticle}
                authors={authors}
                articles={articles}
                webStories={webStories}
                adSlots={adSlots}
                onSelectArticle={handleSelectArticle}
                onNavigate={handleNavigate}
                t={t}
                lang={lang}
              />
            )}

            {activePage === "detail" && !selectedArticle && isResolvingArticle && (
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <div className="w-9 h-9 border-2 border-[#DDD9D0] border-t-accent rounded-full animate-spin" />
                <p className="font-serif italic text-[#888]">Loading story...</p>
              </div>
            )}
          </Suspense>
        )}
      </main>

      {/* ═══════════════════════════════════════════
          MINIMAL EDITORIAL FOOTER
      ═══════════════════════════════════════════ */}
      <footer className="bg-[#0E0E0E] text-white" style={{ borderTop: "3px solid #C5A059" }}>
        <div className="max-w-[1400px] mx-auto px-6 md:px-12 pt-14 pb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b border-[#1E1E1E]">
          <div>
            <button onClick={() => handleNavigate("home")}>
              <h2 className="masthead-title notranslate text-3xl text-white hover:text-accent transition-colors">Planet of Films</h2>
            </button>
            <p className="font-serif text-sm italic text-[#CCC] mt-1.5">{t.tagline}</p>
          </div>
          <div className="flex items-center gap-3">
            {[
              { href: "https://www.facebook.com/share/19EJsdbd7m/", Icon: Facebook, title: "Facebook" },
              { href: "https://x.com/planetoffilms", Icon: XIcon, title: "X (Twitter)" },
              { href: "https://www.instagram.com/planetoffilms?dlrf=MXdydHZjNDE2enUxbQ==", Icon: Instagram, title: "Instagram" },
              { href: "https://www.linkedin.com/company/planet-of-films/", Icon: Linkedin, title: "LinkedIn" },
            ].map(({ href, Icon, title }) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer"
                title={title}
                className="w-9 h-9 border border-[#333] flex items-center justify-center text-[#CCC] hover:text-accent hover:border-accent transition-colors">
                <Icon className="w-4 h-4" />
              </a>
            ))}
          </div>
        </div>

        <div className="max-w-[1400px] mx-auto px-6 md:px-12 py-10 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <p className="kicker text-neutral-300 font-bold mb-5 tracking-wider uppercase text-xs">{t.navigate}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {PRIMARY_MENU_ITEMS.map((item) => (
                <button
                  key={item.page}
                  onClick={() => handleNavigate(item.page)}
                  className="kicker text-neutral-300 hover:text-accent transition-colors text-xs cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <button
                onClick={() => handleNavigate("contact")}
                className="kicker text-neutral-300 hover:text-accent transition-colors text-xs cursor-pointer"
              >
                Contact
              </button>
            </div>
          </div>
          <div>
            <p className="kicker text-neutral-300 font-bold mb-5 tracking-wider uppercase text-xs">{t.newsletter}</p>
            <p className="font-serif text-sm text-neutral-300 mb-5 leading-relaxed max-w-sm">
              The Planet of Films Dispatch — Independent film journalism, box office intelligence, and festival coverage delivered weekly. Double opt-in verified.
            </p>
            <div className="flex max-w-sm">
              <input type="email" placeholder={t.newsletterPlaceholder}
                className="flex-1 bg-[#1A1A1A] border border-[#333] text-white text-sm font-sans px-4 py-2.5 focus:outline-none focus:border-accent placeholder-neutral-500 transition-colors" />
              <button className="bg-accent text-black kicker font-bold px-5 py-2.5 hover:bg-white transition-colors whitespace-nowrap">
                {t.subscribeBtn}
              </button>
            </div>
          </div>
          <div>
            <p className="kicker text-neutral-300 font-bold mb-5 tracking-wider uppercase text-xs">Registered Bureau Office</p>
            <p className="font-sans text-xs text-neutral-300 mb-2 leading-relaxed">
              1410 Parinee I, Shah Industrial Estate,<br />
              Off Veera Desai Road, Andheri West,<br />
              Mumbai- 400053
            </p>
            <div className="space-y-1.5 pt-2 border-t border-[#222] font-sans text-xs text-neutral-400">
              <p>Email: <a href="mailto:info@smileyfilms.in" className="text-accent hover:underline">info@smileyfilms.in</a></p>
              <p>Phone: <a href="tel:022-45781660" className="text-accent hover:underline">022-45781660</a></p>
            </div>
          </div>
        </div>

        <div className="border-t border-[#1E1E1E]">
          <div className="max-w-[1400px] mx-auto px-6 md:px-12 py-5 flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="kicker text-neutral-400 text-xs">{t.copyright}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {[
                [t.privacy || "Privacy Policy", "privacy-policy"],
                [t.terms || "Terms of Service", "terms-of-service"],
                ["Cookie Policy", "cookie-policy"],
                [t.editorial || "Editorial Guidelines", "editorial-policy"],
                [t.disclaimer || "Disclaimer", "disclaimer"],
              ].map(([label, page]) => (
                <button key={page} onClick={() => handleNavigate(page)}
                  className="kicker text-neutral-300 hover:text-white transition-colors text-xs">{label}</button>
              ))}
              <button
                onClick={() => window.dispatchEvent(new Event("open-cookie-settings"))}
                className="kicker text-accent hover:text-white transition-colors text-xs flex items-center gap-1 cursor-pointer"
                title="Manage Cookie Preferences"
              >
                <span>Cookie Preferences</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* ═══════════════════════════════════════════
          STICKY MOBILE BOTTOM NAVIGATION BAR (PWA)
      ═══════════════════════════════════════════ */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#0E0E0E]/95 backdrop-blur-md border-t border-[#222] lg:hidden flex justify-around items-center py-2 px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
      >
        <button
          onClick={() => handleNavigate("home")}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
            activePage === "home" ? "text-accent" : "text-[#CCC] hover:text-white"
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] kicker tracking-wider uppercase font-semibold">Home</span>
        </button>

        <button
          onClick={() => setIsSearchModalOpen(true)}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
            activePage === "search" || isSearchModalOpen ? "text-accent" : "text-[#CCC] hover:text-white"
          }`}
        >
          <Search className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] kicker tracking-wider uppercase font-semibold">Search</span>
        </button>

        <button
          onClick={() => handleNavigate("calendar")}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
            activePage === "calendar" || activePage === "movie-calendar" ? "text-accent" : "text-[#CCC] hover:text-white"
          }`}
        >
          <Calendar className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] kicker tracking-wider uppercase font-semibold">Calendar</span>
        </button>

        <button
          onClick={() => handleNavigate("what-to-watch")}
          className={`flex flex-col items-center justify-center flex-1 py-1 transition ${
            activePage === "what-to-watch" ? "text-accent" : "text-[#CCC] hover:text-white"
          }`}
        >
          <Tv className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] kicker tracking-wider uppercase font-semibold">OTT</span>
        </button>

        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center flex-1 py-1 text-[#CCC] hover:text-white transition"
        >
          <Menu className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] kicker tracking-wider uppercase font-semibold">Menu</span>
        </button>
      </nav>

      {/* ═══════════════════════════════════════════
          INSTANT SEARCH OVERLAY / MODAL
      ═══════════════════════════════════════════ */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex flex-col p-4 md:p-8 animate-fade-in">
          <div className="max-w-2xl w-full mx-auto bg-[#0E0E0E] border border-[#333] shadow-2xl p-6 relative flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-4 border-b border-[#222]">
              <div className="flex items-center gap-2">
                <Search className="w-5 h-5 text-accent" />
                <h3 className="font-display font-bold text-xl text-white">Search Planet of Films</h3>
              </div>
              <button
                onClick={() => setIsSearchModalOpen(false)}
                className="text-[#888] hover:text-white p-1"
                aria-label="Close Search"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) {
                  navigateToSearch(searchQuery);
                }
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                autoFocus
                placeholder="Search articles, directors, festivals, box office..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-[#1A1A1A] border border-[#333] text-white px-4 py-3 text-sm focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                className="bg-accent text-black font-sans font-bold text-xs uppercase px-5 py-3 hover:bg-white transition"
              >
                Search
              </button>
            </form>

            <div className="mt-4 overflow-y-auto flex-1 divide-y divide-[#222]">
              {searchQuery.trim().length > 1 && (
                <div className="py-2">
                  <p className="kicker text-[#888] text-[10px] mb-2 uppercase">
                    {isModalSearching
                      ? "Searching full archive..."
                      : `Matching Stories (${modalSearchResults ? modalSearchResults.totalResults : globalFilteredArticles.length})`}
                  </p>
                  {modalSearchResults?.authors && modalSearchResults.authors.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      {modalSearchResults.authors.slice(0, 4).map((auth) => {
                        const slug = (auth.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
                        return (
                          <button
                            key={auth.id}
                            type="button"
                            onClick={() => {
                              setIsSearchModalOpen(false);
                              handleNavigate(`author/${slug}`);
                            }}
                            className="px-2.5 py-1 bg-[#1A1A1A] border border-[#333] hover:border-accent text-xs text-white rounded flex items-center gap-1.5 cursor-pointer"
                          >
                            <Users className="w-3 h-3 text-accent" />
                            <span>{auth.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {globalFilteredArticles.slice(0, 5).map((art) => (
                    <div
                      key={art.id}
                      onClick={() => {
                        setIsSearchModalOpen(false);
                        handleSelectArticle(art);
                      }}
                      className="py-2.5 cursor-pointer group flex items-start gap-3 hover:bg-[#161616] px-2 rounded"
                    >
                      <div className="w-12 h-12 bg-[#222] flex-shrink-0 overflow-hidden">
                        <img src={art.image} alt={art.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] kicker text-accent block">{art.category}</span>
                        <h4 className="text-xs font-bold text-white group-hover:text-accent truncate">
                          {art.title}
                        </h4>
                        <p className="text-[11px] font-serif text-[#888] truncate">{art.summary}</p>
                      </div>
                    </div>
                  ))}
                  {globalFilteredArticles.length > 5 && (
                    <button
                      onClick={() => navigateToSearch(searchQuery)}
                      className="mt-2 w-full text-center text-xs text-accent hover:underline py-2 cursor-pointer"
                    >
                      View all {globalFilteredArticles.length} results →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Google Web Story Tap-Through Modal Player */}
      {activeWebStory && (
        <WebStoryPlayerModal story={activeWebStory} onClose={handleCloseWebStory} />
      )}
      {/* Cookie Consent & Privacy Preference Banner */}
      <CookieBanner onNavigate={handleNavigate} />
    </div>
  );
}
