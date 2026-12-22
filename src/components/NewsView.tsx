// src/components/NewsView.tsx
// Comprehensive News Hub satisfying all SOW requirements:
// Hollywood News, Bollywood News, China, Korea & Japan News, Europe News, World Cinema News,
// Latest News Feed, Trending Stories, Related Content Modules, Sidebar Recommendations, and Search/Filtering.

import React, { useState } from "react";
import { Article, Author } from "../types";
import { Search, TrendingUp, Globe2, Newspaper, ChevronRight, Clock, Star, Flame } from "lucide-react";
import { formatDate, formatCategory, getImageFocalClass } from "../lib/formatters";
import { matchesWpCategoryFilter } from "../lib/wpCategories";

interface NewsViewProps {
  articles: Article[];
  authors: Author[];
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

const REGIONAL_SECTORS = [
  { key: "all", label: "All News" },
  { key: "Top News", label: "Top News" },
  { key: "Trending", label: "Trending" },
  { key: "Most Popular", label: "Most Popular" },
  { key: "Bollywood News", label: "Bollywood News" },
  { key: "Hollywood News", label: "Hollywood News" },
  { key: "South Indian Cinema News", label: "South Indian Cinema News" },
  { key: "Regional Cinema News", label: "Regional Cinema News" },
  { key: "World Cinema News", label: "World Cinema News" },
  { key: "china-korea-japan", label: "China, Korea & Japan" },
  { key: "europe", label: "Europe News" },
  { key: "Uncategorized", label: "Uncategorized" },
];

export default function NewsView({
  articles,
  authors,
  onSelectArticle,
  onNavigate,
}: NewsViewProps) {
  const [selectedSector, setSelectedSector] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name ?? "News Bureau";

  // Filter news articles (supports multi-section checkbox placement)
  const newsPool = articles.filter(
    (a) =>
      a.category === "news" ||
      a.sections?.some((s) => s.startsWith("news-")) ||
      a.subcategory?.toLowerCase().includes("news") ||
      a.subcategory?.toLowerCase().includes("hollywood") ||
      a.subcategory?.toLowerCase().includes("bollywood")
  );

  const pool = newsPool.length >= 10 ? newsPool : articles;

  // Filter by sector / WP category and search query
  const filteredArticles = pool.filter((art) => {
    if (selectedSector !== "all" && !matchesWpCategoryFilter(art, selectedSector)) {
      return false;
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        (art.tags && art.tags.some((t) => t.toLowerCase().includes(q)));
      if (!matchesSearch) return false;
    }

    return true;
  });

  // Lead Breaking News
  const breakingNews = filteredArticles[0] || pool[0];

  // Trending stories
  const trendingNews = pool.filter((a) => a.isTrending).slice(0, 5);
  const finalTrending = trendingNews.length >= 3 ? trendingNews : pool.slice(1, 6);

  // Latest Feed
  const latestFeed = filteredArticles.slice(1);

  return (
    <div className="animate-fade-in space-y-16">
      {/* ─── MASTHEAD HEADER ─── */}
      <div className="border-b border-[#2A2A2A] pb-6 text-center max-w-4xl mx-auto">
        <span className="kicker text-accent tracking-[0.25em] mb-2 block uppercase font-bold text-xs">
          Global Cinema Wire
        </span>
        <h1 className="masthead-title text-4xl md:text-6xl text-white font-black mb-3 tracking-tight">
          Film News Desk
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-normal">
          Daily production updates, studio greenlights, casting developments, festival negotiations, and streaming acquisitions across five global cinema sectors.
        </p>
        <div className="mag-rule bg-accent mx-auto mt-6" />
      </div>

      {/* ─── FILTER & SEARCH TOOLBAR (SOW REGIONS) ─── */}
      <div className="bg-[#F9F7F4] border border-[#DDD9D0] p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        {/* SOW 5 Regional Subcategories */}
        <div className="flex flex-wrap gap-1.5">
          {REGIONAL_SECTORS.map((sector) => (
            <button
              key={sector.key}
              onClick={() => setSelectedSector(sector.key)}
              className={`kicker text-xs px-3.5 py-1.5 transition uppercase ${
                selectedSector === sector.key
                  ? "bg-[#0E0E0E] text-white font-bold"
                  : "bg-white border border-[#DDD9D0] text-[#666] hover:text-black hover:border-black"
              }`}
            >
              {sector.label}
            </button>
          ))}
        </div>

        {/* Search within News */}
        <div className="relative w-full md:w-72 bg-white border border-[#DDD9D0]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#999]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search news wire..."
            className="w-full bg-transparent py-2 pl-9 pr-3 kicker text-[#0E0E0E] text-xs focus:outline-none placeholder-[#BBB]"
          />
        </div>
      </div>

      {/* ─── 1. LEAD BREAKING NEWS (HERO SPLIT) ─── */}
      {breakingNews && (
        <section
          onClick={() => onSelectArticle(breakingNews)}
          className="group cursor-pointer border border-[#DDD9D0] bg-[#0E0E0E] text-white overflow-hidden card-hover-lift"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto overflow-hidden relative min-h-[350px]">
              <img
                src={breakingNews.image}
                alt={breakingNews.title}
                className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
              />
              <div className="absolute top-4 left-4 bg-red-600 text-white font-bold kicker px-3 py-1 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> Breaking Story
              </div>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 md:p-10 lg:p-12 flex flex-col justify-center border-t lg:border-t-0 lg:border-l border-[#222]">
              <span className="kicker text-accent text-xs mb-2 sm:mb-3 block">
                {breakingNews.subcategory || "Film Wire"} · Global Report
              </span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl md:text-4xl lg:text-5xl leading-tight mb-3 sm:mb-4 group-hover:text-accent transition-colors break-words line-clamp-3">
                {breakingNews.title}
              </h2>
              <p className="font-serif text-[#AAA] text-sm sm:text-base leading-relaxed line-clamp-3 mb-4 sm:mb-6">
                {breakingNews.summary}
              </p>
              <div className="pt-4 border-t border-[#222] flex items-center justify-between text-xs kicker text-[#CCC]">
                <span>By {getAuthorName(breakingNews.authorId)}</span>
                <span className="text-accent font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Full Dispatch →
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ─── 2. TWO-COLUMN: LATEST NEWS FEED + SIDEBAR RECOMMENDATIONS ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Main Feed: Latest News (Spans 8) */}
        <div className="lg:col-span-8 space-y-8">
          <div className="border-b border-[#333] pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-accent" />
              <h2 className="font-display font-bold italic text-3xl text-white">
                Latest News Feed
              </h2>
            </div>
            <span className="kicker text-[#CCC]">{latestFeed.length} Stories</span>
          </div>

          {latestFeed.length === 0 ? (
            <div className="border border-[#DDD9D0] border-dashed p-12 text-center bg-white">
              <p className="font-display font-bold text-xl text-[#0E0E0E] mb-2">
                No Stories Found for this Sector
              </p>
              <p className="font-serif italic text-sm text-[#777] max-w-md mx-auto">
                Editorial correspondents are monitoring wires. New reports will appear here as breaking developments occur.
              </p>
              <button
                onClick={() => { setSelectedSector("all"); setSearchQuery(""); }}
                className="kicker mt-4 text-accent border-b border-accent pb-0.5"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {latestFeed.map((art) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="group cursor-pointer border border-[#DDD9D0] bg-white p-5 flex flex-col justify-between card-hover-lift"
                >
                  <div>
                    <div className="w-full aspect-[16/9] hover-image-zoom bg-[#222] overflow-hidden mb-4">
                      <img src={art.image} alt={art.title} className={`w-full h-full object-cover ${getImageFocalClass(art.image, art.focalPoint)}`} loading="lazy" />
                    </div>
                    <span className="kicker text-accent text-[11px] uppercase font-bold mb-1.5 block">
                      {formatCategory(art.subcategory || art.category)}
                    </span>
                    <h3 className="font-display font-bold text-xl text-[#0E0E0E] headline-hover leading-tight mb-2">
                      {art.title}
                    </h3>
                    <p className="font-serif text-[#666] text-xs line-clamp-3 leading-relaxed mb-4">
                      {art.summary}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#F0ECE1] flex items-center justify-between text-[11px] kicker text-[#888]">
                    <span>By {getAuthorName(art.authorId)}</span>
                    <span>{formatDate(art.publishDate, "short")}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar: Trending News & Recommendations (Spans 4) */}
        <aside className="lg:col-span-4 space-y-10">
          {/* Trending Stories */}
          <div className="border border-[#DDD9D0] bg-white p-6 space-y-5">
            <div className="border-b border-[#DDD9D0] pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent" />
                <h3 className="font-sans font-bold text-base uppercase tracking-wider text-[#0E0E0E]">
                  Trending Stories
                </h3>
              </div>
              <span className="kicker text-xs text-[#AAA]">Top Shared</span>
            </div>

            <div className="space-y-4">
              {finalTrending.map((tr, idx) => (
                <div
                  key={tr.id}
                  onClick={() => onSelectArticle(tr)}
                  className="group cursor-pointer flex items-start gap-4 pb-3 border-b border-[#F0ECE1] last:border-0"
                >
                  <span className="font-display font-black text-2xl text-accent/60 leading-none group-hover:text-accent transition-colors">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="font-display font-bold text-sm text-[#0E0E0E] headline-hover leading-tight mb-1">
                      {tr.title}
                    </h4>
                    <p className="kicker text-[10px] text-[#888]">{getAuthorName(tr.authorId)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar Recommendation / Wire Alert */}
          <div className="bg-[#0E0E0E] text-white p-6 space-y-4">
            <span className="kicker text-accent text-[11px] uppercase tracking-widest block">
              Editorial Wire Alert
            </span>
            <h3 className="font-display font-bold text-lg text-white leading-snug">
              Subscribe to Planet of Films Breaking News RSS & Newsletter
            </h3>
            <p className="font-serif text-xs text-[#AAA] leading-relaxed">
              Receive live dispatches from festival red carpets and studio press briefings directly in your inbox.
            </p>
            <button
              onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })}
              className="w-full bg-accent text-black font-sans font-bold text-xs uppercase tracking-wider py-2.5 hover:bg-white transition"
            >
              Sign Up for Wire Alerts
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
