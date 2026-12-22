// src/components/ArticlesArchiveView.tsx
// Full Paginated Article Archive (/articles) sorted newest-first from the server API

import React, { useEffect, useState } from "react";
import { Article, Author } from "../types";
import { fetchArticlesPage } from "../lib/api";
import { formatDate, formatCategory } from "../lib/formatters";
import { Search, ChevronLeft, ChevronRight, Newspaper } from "lucide-react";

interface ArticlesArchiveViewProps {
  initialArticles: Article[];
  authors: Author[];
  onSelectArticle: (art: Article) => void;
}

const CATEGORIES = [
  { key: "all", label: "All Categories" },
  { key: "news", label: "News" },
  { key: "features", label: "Features" },
  { key: "trade", label: "Box Office & Trade" },
  { key: "movie-analysis", label: "Review Round Up" },
  { key: "festivals-awards", label: "Festivals & Awards" },
];

export default function ArticlesArchiveView({
  initialArticles,
  authors,
  onSelectArticle,
}: ArticlesArchiveViewProps) {
  const [items, setItems] = useState<Article[]>(initialArticles.slice(0, 18));
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(initialArticles.length);
  const [category, setCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchArticlesPage({
      page,
      limit: 18,
      sort: "newest",
      ...(category !== "all" ? { category: category as any } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
    }).then((res) => {
      if (!active) return;
      if (res && Array.isArray(res.items)) {
        setItems(res.items);
        setTotalPages(Math.max(1, res.totalPages || 1));
        setTotalCount(res.total ?? res.items.length);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [page, category, debouncedSearch]);

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name || "Editorial Staff";

  return (
    <div className="animate-fade-in space-y-8">
      <div className="border-b border-[#2A2A2A] pb-6">
        <div className="flex items-center gap-2 text-xs kicker text-accent font-bold uppercase mb-2">
          <Newspaper className="w-4 h-4" />
          <span>Complete Publication Wire • Sorted Newest First</span>
        </div>
        <h1 className="masthead-title text-4xl md:text-5xl text-white font-black mb-3 tracking-tight">
          All Published Articles
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg">
          Browse every published story, review, trade dispatch, and festival report across Planet of Films.
        </p>
      </div>

      {/* Category & Search Toolbar */}
      <div className="bg-[#FAF9F5] border border-[#DDD9D0] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                setCategory(c.key);
                setPage(1);
              }}
              className={`kicker text-xs px-3 py-1.5 uppercase cursor-pointer transition ${
                category === c.key
                  ? "bg-[#0E0E0E] text-white font-bold"
                  : "bg-white border border-[#DDD9D0] text-[#555] hover:text-black"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72 bg-white border border-[#DDD9D0]">
          <Search className="w-4 h-4 text-[#999] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search archive..."
            className="w-full py-2 pl-9 pr-3 text-xs text-[#0E0E0E] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center justify-between text-xs kicker text-[#AAA]">
        <span>
          Page <strong className="text-white">{page}</strong> of <strong className="text-white">{totalPages}</strong> · {totalCount} total published posts
        </span>
        {loading && <span className="text-accent">Updating archive...</span>}
      </div>

      {items.length === 0 && !loading ? (
        <div className="border border-dashed border-[#444] p-12 text-center font-serif italic text-[#AAA]">
          No published articles match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((art) => (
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

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="px-4 py-2 border border-[#444] text-white text-xs kicker font-bold uppercase flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <span className="text-xs kicker text-[#CCC]">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="px-4 py-2 border border-[#444] text-white text-xs kicker font-bold uppercase flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
