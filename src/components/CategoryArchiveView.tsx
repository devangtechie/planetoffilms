// src/components/CategoryArchiveView.tsx
// Unified Category Archive handler for /category/:slug (e.g. /category/hollywood-news, /category/festivaland-awards)

import React, { useEffect, useMemo, useState } from "react";
import { Article, Author, FestivalAwardEntry } from "../types";
import { ALL_WP_CATEGORY_OPTIONS, matchesWpCategoryFilter } from "../lib/wpCategories";
import { formatDate, formatCategory } from "../lib/formatters";
import { fetchArticles } from "../lib/api";
import { Search, ChevronLeft, ChevronRight, Award, MapPin, Calendar, FolderOpen } from "lucide-react";

interface CategoryArchiveViewProps {
  categorySlug: string;
  articles: Article[];
  authors: Author[];
  festivalsAwards?: FestivalAwardEntry[];
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

const SLUG_ALIASES: Record<string, { filterName: string; title: string; subtitle: string; isFestival?: boolean }> = {
  "hollywood-news": {
    filterName: "Hollywood News",
    title: "Hollywood News",
    subtitle: "Latest studio deals, casting announcements, premieres, and North American cinema dispatches.",
  },
  "bollywood-news": {
    filterName: "Bollywood News",
    title: "Bollywood News",
    subtitle: "Hindi cinema dispatches, box office collections, announcements, and industry trade updates.",
  },
  "festivaland-awards": {
    filterName: "Festival and Awards",
    title: "Festival & Awards",
    subtitle: "Accredited dispatches, awards season intelligence, and official festival circuit entries.",
    isFestival: true,
  },
  "festival-and-awards": {
    filterName: "Festival and Awards",
    title: "Festival & Awards",
    subtitle: "Accredited dispatches, awards season intelligence, and official festival circuit entries.",
    isFestival: true,
  },
  "festivals-awards": {
    filterName: "Festival and Awards",
    title: "Festival & Awards",
    subtitle: "Accredited dispatches, awards season intelligence, and official festival circuit entries.",
    isFestival: true,
  },
  "review-round-up": {
    filterName: "Film Reviews",
    title: "Review Round Up",
    subtitle: "Comprehensive review roundups, critical verdicts, and consensus coverage.",
  },
};

const ITEMS_PER_PAGE = 12;

export default function CategoryArchiveView({
  categorySlug,
  articles,
  authors,
  festivalsAwards = [],
  onSelectArticle,
  onNavigate,
}: CategoryArchiveViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [fullPool, setFullPool] = useState<Article[]>(articles);

  const normalizedSlug = (categorySlug || "").toLowerCase().replace(/[^a-z0-9-]+/g, "");
  const aliasMeta = SLUG_ALIASES[normalizedSlug];
  const matchedOption = ALL_WP_CATEGORY_OPTIONS.find(
    (opt) => opt.slug.toLowerCase() === normalizedSlug
  );

  const displayTitle =
    aliasMeta?.title ||
    matchedOption?.name ||
    formatCategory(normalizedSlug.replace(/-/g, " "));
  const filterKey = aliasMeta?.filterName || matchedOption?.name || normalizedSlug;
  const isFestivalCategory =
    Boolean(aliasMeta?.isFestival) ||
    normalizedSlug.includes("festival") ||
    normalizedSlug.includes("award");

  useEffect(() => {
    setPage(1);
  }, [categorySlug, searchQuery]);

  // Fetch deeper archive so newly published & older category articles always show
  useEffect(() => {
    let active = true;
    fetchArticles({ limit: 200, sort: "newest" }).then((rows) => {
      if (active && Array.isArray(rows) && rows.length > 0) {
        const merged = new Map<string, Article>();
        for (const a of rows) merged.set(a.id, a);
        for (const a of articles) {
          if (!merged.has(a.id)) merged.set(a.id, a);
        }
        setFullPool(Array.from(merged.values()));
      }
    });
    return () => {
      active = false;
    };
  }, [articles]);

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name || "Editorial Staff";

  const matchedArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...fullPool]
      .filter((art) => {
        const slugClean = normalizedSlug.replace(/-/g, "");
        const wpMatch =
          matchesWpCategoryFilter(art, filterKey) ||
          art.category?.toLowerCase() === normalizedSlug ||
          (art.subcategory || "").toLowerCase().replace(/[^a-z0-9]+/g, "") === slugClean ||
          (art.wpCategories || []).some(
            (c) => c.toLowerCase().replace(/[^a-z0-9]+/g, "") === slugClean
          ) ||
          (art.sections || []).some(
            (s) => s.toLowerCase().includes(normalizedSlug.replace("-news", ""))
          ) ||
          (art.tags || []).some(
            (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "").includes(slugClean.replace("news", ""))
          );

        if (!wpMatch) return false;
        if (!q) return true;
        return (
          art.title.toLowerCase().includes(q) ||
          art.summary.toLowerCase().includes(q) ||
          (art.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime());
  }, [fullPool, filterKey, normalizedSlug, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(matchedArticles.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visibleArticles = matchedArticles.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="animate-fade-in space-y-10">
      <div className="border-b border-[#2A2A2A] pb-6">
        <div className="flex items-center gap-2 text-xs kicker text-accent font-bold uppercase mb-2">
          <FolderOpen className="w-4 h-4" />
          <span>Category Archive • /{normalizedSlug}</span>
        </div>
        <h1 className="masthead-title text-4xl md:text-5xl text-white font-black mb-3 tracking-tight">
          {displayTitle}
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-3xl">
          {aliasMeta?.subtitle ||
            `All published Planet of Films coverage filed under ${displayTitle}, sorted newest first.`}
        </p>
      </div>

      {/* Festival & Awards Entries Directory when inside /category/festivaland-awards */}
      {isFestivalCategory && festivalsAwards.length > 0 && (
        <section className="bg-[#121216] border border-[#26262F] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#26262F] pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-accent" />
              <h2 className="font-display font-bold text-2xl text-white">
                Official Festival &amp; Awards Circuit Entries
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("festivals-awards")}
              className="kicker text-xs text-accent hover:text-white font-bold uppercase cursor-pointer"
            >
              Open Full Tracker →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {festivalsAwards.map((fest) => (
              <div key={fest.id} className="bg-[#1A1A20] border border-[#2B2B35] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="kicker text-[10px] text-accent font-bold uppercase">
                    {fest.category} · {fest.year}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 bg-[#0E0E0E] text-[#DDD9D0] border border-[#333] uppercase">
                    {fest.status}
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-white leading-snug">{fest.name}</h3>
                <p className="text-xs text-[#AAA] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-accent" /> {fest.dates}
                </p>
                <p className="text-xs text-[#AAA] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-accent" /> {fest.location}
                </p>
                <p className="text-[11px] font-serif text-[#DDD9D0] pt-1 border-t border-[#26262F]">
                  Top Honor: <strong className="text-accent">{fest.topAward}</strong>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search & Count Bar */}
      <div className="bg-[#FAF9F5] border border-[#DDD9D0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-xs kicker text-[#555]">
          Showing <strong className="text-[#0E0E0E]">{visibleArticles.length}</strong> of{" "}
          <strong className="text-[#0E0E0E]">{matchedArticles.length}</strong> published articles (newest first)
        </div>
        <div className="relative w-full sm:w-72 bg-white border border-[#DDD9D0]">
          <Search className="w-4 h-4 text-[#999] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search in ${displayTitle}...`}
            className="w-full py-2 pl-9 pr-3 text-xs text-[#0E0E0E] focus:outline-none"
          />
        </div>
      </div>

      {/* Articles Grid */}
      {visibleArticles.length === 0 ? (
        <div className="border border-dashed border-[#444] p-12 text-center space-y-3">
          <p className="font-serif italic text-[#AAA] text-lg">
            No published articles found in {displayTitle}.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("articles")}
            className="bg-accent text-black kicker text-xs font-bold uppercase px-5 py-2.5 cursor-pointer"
          >
            Browse All Articles
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleArticles.map((art) => (
            <article
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="bg-white border border-[#DDD9D0] p-4 flex flex-col justify-between cursor-pointer group card-hover-lift"
            >
              <div>
                <div className="w-full aspect-[16/9] bg-[#141414] overflow-hidden mb-3">
                  <img
                    src={art.image}
                    alt={art.imageAlt || art.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <span className="kicker text-[10px] text-accent font-bold uppercase block mb-1">
                  {formatCategory(art.subcategory || art.category)}
                </span>
                <h3 className="font-display font-bold text-xl text-[#0E0E0E] group-hover:text-accent transition leading-snug mb-2 line-clamp-2">
                  {art.title}
                </h3>
                <p className="font-serif text-xs text-[#555] line-clamp-3 mb-4">
                  {art.summary}
                </p>
              </div>
              <div className="pt-3 border-t border-[#F0ECE1] flex items-center justify-between text-[11px] kicker text-[#777]">
                <span>By {getAuthorName(art.authorId)}</span>
                <span>{formatDate(art.publishDate, "medium")}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-4 py-2 border border-[#444] text-white text-xs kicker font-bold uppercase flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <span className="text-xs kicker text-[#CCC]">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-4 py-2 border border-[#444] text-white text-xs kicker font-bold uppercase flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
