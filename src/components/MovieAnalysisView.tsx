// src/components/MovieAnalysisView.tsx
// Review Round Up / POF Movie Analysis Hub with full WordPress category filter toolbar

import React, { useState } from "react";
import { Article, Author } from "../types";
import { Search } from "lucide-react";
import { matchesWpCategoryFilter } from "../lib/wpCategories";

interface MovieAnalysisViewProps {
  articles: Article[];
  authors: Author[];
  onSelectArticle: (art: Article) => void;
}

const ANALYSIS_FILTERS = [
  { key: "all", label: "All Review Round Up" },
  { key: "Film Reviews", label: "Film Reviews" },
  { key: "POF Movie Analysis", label: "Review Round Up Archive" },
  { key: "Movie Analysis", label: "Critical Breakdowns" },
  { key: "Festival and Awards", label: "Festival and Awards" },
  { key: "Special Mention", label: "Special Mention" },
  { key: "This Friday", label: "This Friday" },
  { key: "What to Watch", label: "What to Watch" },
  { key: "top5agathachristie", label: "top5agathachristie" },
  { key: "Uncategorized", label: "Uncategorized" },
];

export default function MovieAnalysisView({
  articles,
  authors,
  onSelectArticle,
}: MovieAnalysisViewProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name ?? "Film Critic";

  const analysisPool = articles.filter(
    (a) =>
      a.category === "movie-analysis" ||
      a.sections?.includes("movie-analysis") ||
      matchesWpCategoryFilter(a, "POF Movie Analysis")
  );
  const basePool = analysisPool.length > 0 ? analysisPool : articles;

  const filtered = (selectedFilter === "all" ? basePool : articles).filter((art) => {
    if (selectedFilter !== "all" && !matchesWpCategoryFilter(art, selectedFilter)) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        (art.tags && art.tags.some((t) => t.toLowerCase().includes(q)))
      );
    }
    return true;
  });

  return (
    <div className="animate-fade-in space-y-8">
      <div className="border-b border-[#2A2A2A] pb-4">
        <h2 className="masthead-title text-4xl md:text-5xl text-white font-black mb-3 tracking-tight">
          Review Round Up &amp; Critical Verdicts
        </h2>
        <p className="font-serif text-[#DDD9D0] font-normal text-base md:text-lg">
          Comprehensive review roundups, critical breakdowns, This Friday picks, What to Watch guides, and verdict dissections.
        </p>
        <span className="mag-rule bg-accent" />
      </div>

      {/* Category Filter Toolbar */}
      <div className="bg-[#F9F7F4] border border-[#DDD9D0] p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {ANALYSIS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setSelectedFilter(f.key)}
              className={`kicker text-xs px-3 py-1.5 transition uppercase cursor-pointer ${
                selectedFilter === f.key
                  ? "bg-[#0E0E0E] text-white font-bold"
                  : "bg-white border border-[#DDD9D0] text-[#666] hover:text-black hover:border-black"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 bg-white border border-[#DDD9D0]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#999]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter reviews..."
            className="w-full bg-transparent py-2 pl-9 pr-3 kicker text-[#0E0E0E] text-xs focus:outline-none placeholder-[#BBB]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DDD9D0] p-12 text-center">
          <p className="font-serif text-[#666] text-base">
            No articles found for "{selectedFilter}".
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedFilter("all");
              setSearchQuery("");
            }}
            className="mt-4 px-4 py-2 bg-[#0E0E0E] text-white kicker text-xs uppercase cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {filtered.slice(0, 24).map((art) => (
            <div
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="group cursor-pointer border border-[#DDD9D0] bg-white p-4 flex flex-col card-hover-lift"
            >
              <div className="w-full aspect-[16/9] hover-image-zoom bg-neutral-900 mb-4 overflow-hidden">
                <img src={art.image} alt={art.title} className="w-full h-full object-cover" loading="lazy" />
              </div>
              <span className="kicker text-accent text-xs mb-1">
                {art.subcategory || "Review Round Up"}
              </span>
              <h3 className="font-display font-bold text-xl text-[#0E0E0E] headline-hover leading-tight mb-2">
                {art.title}
              </h3>
              <p className="font-serif text-[#666] text-xs line-clamp-2 leading-relaxed mb-3">
                {art.summary}
              </p>
              <span className="mt-auto pt-2 border-t border-[#F0ECE1] font-serif italic text-[11px] text-[#888]">
                By {getAuthorName(art.authorId)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
