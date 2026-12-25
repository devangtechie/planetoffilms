// src/components/MovieCalendarView.tsx
// Comprehensive Movie Calendar satisfying all SOW Section 4 requirements:
// • 6 Regions: USA, India (Hindi), South India, Europe, East Asia, Rest of the World
// • Country-wise Filtering
// • Search Functionality
// • Release Date Sorting
// • Film Detail Pages / Modals
// • Genre Classification
// • Related Articles Integration
// • Automatic Archiving of Past Releases

import React, { useState } from "react";
import { MovieCalendarEntry, Article, CalendarRegion } from "../types";
import { Search, ChevronDown, ChevronRight, Calendar, User, Film, Globe, X, Tag, ArrowUpDown, Archive, Newspaper } from "lucide-react";

interface MovieCalendarViewProps {
  calendar: MovieCalendarEntry[];
  articles?: Article[];
  onSelectArticle?: (art: Article) => void;
  onSelectMovie?: (movie: MovieCalendarEntry) => void;
}

const REGIONS: Array<{ key: string; label: string }> = [
  { key: "all", label: "All Regions" },
  { key: "usa", label: "USA (Hollywood)" },
  { key: "india", label: "India (Hindi)" },
  { key: "south-india", label: "South India" },
  { key: "europe", label: "Europe (UK, France, Spain, Germany)" },
  { key: "east-asia", label: "East Asia (China, Korea, Japan)" },
  { key: "world", label: "Rest of the World" },
];

const COUNTRIES = [
  { key: "all", label: "All Countries" },
  { key: "united states", label: "United States" },
  { key: "united kingdom", label: "United Kingdom" },
  { key: "india", label: "India" },
  { key: "france", label: "France" },
  { key: "germany", label: "Germany" },
  { key: "japan", label: "Japan" },
  { key: "south korea", label: "South Korea" },
  { key: "china", label: "China" },
  { key: "spain", label: "Spain" },
  { key: "italy", label: "Italy" },
  { key: "australia", label: "Australia" },
  { key: "canada", label: "Canada" },
];

const GENRES = [
  { key: "all", label: "All Genres" },
  { key: "action", label: "Action" },
  { key: "drama", label: "Drama" },
  { key: "sci-fi", label: "Sci-Fi" },
  { key: "thriller", label: "Thriller" },
  { key: "comedy", label: "Comedy" },
  { key: "horror", label: "Horror" },
  { key: "art-house", label: "Art-House" },
  { key: "animation", label: "Animation" },
  { key: "documentary", label: "Documentary" },
];

export default function MovieCalendarView({
  calendar,
  articles = [],
  onSelectArticle,
  onSelectMovie,
}: MovieCalendarViewProps) {
  const [selectedRegion, setSelectedRegion] = useState<string>("all");
  const [selectedCountry, setSelectedCountry] = useState<string>("all");
  const [selectedGenre, setSelectedGenre] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"upcoming" | "archived" | "all">("upcoming");
  const [sortOrder, setSortOrder] = useState<"date-asc" | "date-desc" | "title-asc">("date-asc");
  const [selectedMovie, setSelectedMovie] = useState<MovieCalendarEntry | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];
  const isPastRelease = (movie: MovieCalendarEntry) =>
    Boolean(movie.isArchived || (movie.releaseDate && movie.releaseDate < todayStr));

  const filteredFilms = calendar.filter((movie) => {
    // 1. Region match
    const matchesRegion =
      selectedRegion === "all" ||
      movie.region === selectedRegion ||
      (selectedRegion === "europe" && (
        movie.region === "europe" ||
        /spain|france|germany|united kingdom|uk|italy|ireland/i.test(`${movie.description || ""} ${movie.region || ""}`)
      )) ||
      (selectedRegion === "world" && (!movie.region || movie.region === "world"));

    // 2. Country match (checks explicit movie.country first, then description/region)
    let matchesCountry = true;
    if (selectedCountry !== "all") {
      const blob = `${movie.country || ""} ${movie.description || ""} ${movie.region || ""}`.toLowerCase();
      matchesCountry = blob.includes(selectedCountry);
    }

    // 3. Genre match
    let matchesGenre = true;
    if (selectedGenre !== "all") {
      const gList = (movie.genre || []).map((g) => g.toLowerCase());
      const descLower = (movie.description || "").toLowerCase();
      matchesGenre = gList.includes(selectedGenre) || descLower.includes(selectedGenre);
    }

    // 4. Search match
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      movie.title.toLowerCase().includes(q) ||
      movie.director.toLowerCase().includes(q) ||
      (movie.cast && movie.cast.some((c) => c.toLowerCase().includes(q)));

    // 5. Status filter
    let matchesStatus = true;
    if (selectedStatus === "upcoming") {
      matchesStatus = !isPastRelease(movie);
    } else if (selectedStatus === "archived") {
      matchesStatus = isPastRelease(movie);
    }

    return matchesRegion && matchesCountry && matchesGenre && matchesSearch && matchesStatus;
  });

  // Sorting
  const sortedFilms = [...filteredFilms].sort((a, b) => {
    if (sortOrder === "title-asc") {
      return a.title.localeCompare(b.title);
    }
    if (sortOrder === "date-desc") {
      if (!a.releaseDate) return 1;
      if (!b.releaseDate) return -1;
      return b.releaseDate.localeCompare(a.releaseDate);
    }
    // Default: date-asc (closest release first, TBD last)
    if (!a.releaseDate && !b.releaseDate) return 0;
    if (!a.releaseDate) return 1;
    if (!b.releaseDate) return -1;
    return a.releaseDate.localeCompare(b.releaseDate);
  });

  const formatDisplayDate = (d: string | null) => {
    if (!d) return "Release Date: TBD";
    try {
      const parts = d.split("-").map(Number);
      if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
        const dt = new Date(parts[0], parts[1] - 1, parts[2]);
        return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      }
      return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    } catch {
      return d;
    }
  };

  // Find related articles for selected movie (manual links first, then auto-match)
  const getRelatedArticles = (movie: MovieCalendarEntry) => {
    if (!articles || articles.length === 0) return [];
    const manualRefs = (movie.relatedArticles || []).map((r) => r.trim().toLowerCase()).filter(Boolean);
    const manualMatches = manualRefs.length > 0
      ? articles.filter((art) => manualRefs.includes(art.id.toLowerCase()) || manualRefs.includes(art.slug.toLowerCase()))
      : [];
    const seen = new Set(manualMatches.map((a) => a.id));
    const titleWords = movie.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const dirWords = movie.director && movie.director !== "Unknown" ? movie.director.toLowerCase().split(/\s+/) : [];

    const autoMatches = articles.filter((art) => {
      if (seen.has(art.id)) return false;
      const text = `${art.title} ${art.summary} ${(art.tags || []).join(" ")}`.toLowerCase();
      const matchesTitle = titleWords.some((w) => text.includes(w));
      const matchesDir = dirWords.length > 0 && dirWords.every((w) => text.includes(w));
      return matchesTitle || matchesDir;
    });

    return [...manualMatches, ...autoMatches].slice(0, 3);
  };

  const renderCard = (movie: MovieCalendarEntry) => {
    const isTbd = !movie.releaseDate;
    const isArchived = isPastRelease(movie);

    return (
      <div
        key={movie.id}
        onClick={() => {
          if (onSelectMovie) onSelectMovie(movie);
          else setSelectedMovie(movie);
        }}
        className="group border border-[#DDD9D0] bg-white p-3 flex flex-col h-full card-hover-lift cursor-pointer transition-shadow hover:shadow-md"
      >
        <div className="w-full aspect-[2/3] hover-image-zoom relative mb-3 bg-[#EAE6DE] overflow-hidden">
          {movie.posterUrl ? (
            <img src={movie.posterUrl} alt={movie.title} className="w-full h-full object-cover" loading="lazy" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-[#999] bg-[#EFECE6]">
              <Film className="w-10 h-10 mb-2 opacity-50" />
              <span className="text-xs font-serif italic text-center">{movie.title}</span>
            </div>
          )}

          {movie.region && (
            <div className="absolute top-2 right-2 bg-[#0E0E0E] text-accent kicker px-2 py-0.5 text-[10px] uppercase shadow-sm">
              {movie.region}
            </div>
          )}
          {isTbd && (
            <div className="absolute top-2 left-2 bg-yellow-500 text-black kicker font-bold px-2 py-0.5 text-[10px] uppercase shadow-sm">
              TBD
            </div>
          )}
          {isArchived && selectedStatus !== "upcoming" && (
            <div className="absolute top-2 left-2 bg-neutral-800 text-white kicker px-2 py-0.5 text-[10px] uppercase shadow-sm">
              Archived
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col">
          <span className={`kicker mb-1 block text-xs ${isTbd ? "text-yellow-600 font-bold" : "text-accent"}`}>
            {formatDisplayDate(movie.releaseDate)}
          </span>

          <h4 className="font-display font-bold text-lg leading-tight text-[#0E0E0E] mb-1.5 headline-hover line-clamp-2">
            {movie.title}
          </h4>

          {movie.director && movie.director !== "Unknown" && (
            <p className="kicker text-[#888] text-[11px] mb-2">Dir. {movie.director}</p>
          )}

          {movie.genre && movie.genre.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {movie.genre.slice(0, 2).map((g) => (
                <span key={g} className="text-[10px] bg-[#F3F0E8] text-[#555] px-1.5 py-0.5 rounded">
                  {g}
                </span>
              ))}
            </div>
          )}

          <div className="mt-auto pt-2 border-t border-[#F0ECE1]">
            <p className="font-serif text-[#666] text-xs line-clamp-2 leading-relaxed">
              {(movie.description || movie.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || (movie.cast && movie.cast.length > 0 ? `Starring ${movie.cast.join(", ")}` : "Click for synopsis & details.")}
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fade-in space-y-10">
      {/* ─── MASTHEAD HEADER ─── */}
      <div className="pb-4 mb-6 max-w-4xl mx-auto text-center border-b border-[#2A2A2A]">
        <span className="kicker text-accent tracking-[0.25em] mb-2 block uppercase font-bold text-xs">
          Global Theatrical & Streaming Schedule
        </span>
        <h1 className="masthead-title text-4xl md:text-6xl text-white font-black mb-3 tracking-tight">
          Movie Calendar
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-normal">
          Comprehensive premiere schedules, region classification, country filters, and genre tracking across Hollywood, Bollywood, South India, European art-house, and East Asian cinema.
        </p>
        <div className="mag-rule bg-accent mx-auto mt-6" />
      </div>

      {/* ─── SOW 6 REGION TABS ─── */}
      <div className="flex flex-wrap items-center justify-center gap-2 border-b border-[#DDD9D0] pb-4">
        {REGIONS.map((r) => (
          <button
            key={r.key}
            onClick={() => setSelectedRegion(r.key)}
            className={`kicker text-xs px-4 py-2 transition-colors uppercase ${
              selectedRegion === r.key
                ? "bg-[#0E0E0E] text-white font-bold shadow-sm"
                : "bg-[#F3F0E8] text-[#666] hover:bg-[#EAE6DE] hover:text-black"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* ─── FILTER TOOLBAR: Search, Country, Genre, Sort, Archive ─── */}
      <div className="bg-[#F9F7F4] border border-[#DDD9D0] p-4 flex flex-wrap gap-4 items-center justify-between">
        {/* Search */}
        <div className="relative w-full sm:w-64 bg-white border border-[#DDD9D0]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#999]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title, director, cast..."
            className="w-full bg-transparent py-2 pl-9 pr-3 kicker text-[#0E0E0E] text-xs focus:outline-none placeholder-[#BBB]"
          />
        </div>

        {/* Country Filter */}
        <div className="relative w-44 bg-white border border-[#DDD9D0]">
          <select
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            className="w-full bg-transparent appearance-none py-2 pl-3 pr-7 kicker text-[#0E0E0E] text-xs focus:outline-none cursor-pointer"
          >
            {COUNTRIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#999] pointer-events-none" />
        </div>

        {/* Genre Filter */}
        <div className="relative w-40 bg-white border border-[#DDD9D0]">
          <select
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            className="w-full bg-transparent appearance-none py-2 pl-3 pr-7 kicker text-[#0E0E0E] text-xs focus:outline-none cursor-pointer"
          >
            {GENRES.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#999] pointer-events-none" />
        </div>

        {/* Sort Order */}
        <div className="relative w-48 bg-white border border-[#DDD9D0]">
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as any)}
            className="w-full bg-transparent appearance-none py-2 pl-3 pr-7 kicker text-[#0E0E0E] text-xs focus:outline-none cursor-pointer"
          >
            <option value="date-asc">Release Date (Upcoming First)</option>
            <option value="date-desc">Release Date (Latest to Oldest)</option>
            <option value="title-asc">Title (A to Z)</option>
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#999] pointer-events-none" />
        </div>

        {/* SOW Feature: Automatic Archiving of Past Releases Toggle */}
        <div className="flex items-center gap-1 bg-white border border-[#DDD9D0] p-1">
          <button
            onClick={() => setSelectedStatus("upcoming")}
            className={`kicker text-[11px] px-3 py-1.5 transition-colors uppercase font-bold ${
              selectedStatus === "upcoming" ? "bg-[#0E0E0E] text-white" : "text-[#777] hover:text-black"
            }`}
          >
            Upcoming Only ({calendar.filter((m) => !isPastRelease(m)).length})
          </button>
          <button
            onClick={() => setSelectedStatus("archived")}
            className={`kicker text-[11px] px-3 py-1.5 transition-colors uppercase flex items-center gap-1 font-bold ${
              selectedStatus === "archived" ? "bg-[#0E0E0E] text-white" : "text-[#777] hover:text-black"
            }`}
          >
            <Archive className="w-3 h-3" /> Archived ({calendar.filter((m) => isPastRelease(m)).length})
          </button>
          <button
            onClick={() => setSelectedStatus("all")}
            className={`kicker text-[11px] px-3 py-1.5 transition-colors uppercase font-bold ${
              selectedStatus === "all" ? "bg-[#0E0E0E] text-white" : "text-[#777] hover:text-black"
            }`}
          >
            All Films ({calendar.length})
          </button>
        </div>
      </div>

      {/* ─── FILM GRID RESULTS ─── */}
      {sortedFilms.length === 0 ? (
        <div className="text-center py-20 border border-[#DDD9D0] border-dashed bg-white p-8">
          <p className="font-serif italic text-lg text-[#999] mb-4">
            No films match your selected region, country, or genre filters.
          </p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedRegion("all");
              setSelectedCountry("all");
              setSelectedGenre("all");
              setSelectedStatus("upcoming");
            }}
            className="kicker text-[#0E0E0E] border-b border-accent pb-0.5 hover:text-accent transition-colors"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#333] pb-2">
            <span className="kicker text-accent font-bold">
              Showing {sortedFilms.length} Films
            </span>
            <span className="kicker text-[#CCC]">
              {selectedStatus === "upcoming" ? "Scheduled Upcoming Premieres" : selectedStatus === "archived" ? "Archived Past Releases" : "All Theatrical Listings"}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-5">
            {sortedFilms.map(renderCard)}
          </div>
        </div>
      )}

      {/* ─── SOW FEATURE: FILM DETAIL MODAL WITH RELATED ARTICLES ─── */}
      {selectedMovie && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDD9D0] max-w-3xl w-full max-h-[90vh] overflow-y-auto relative animate-scale-up shadow-2xl">
            <button
              onClick={() => setSelectedMovie(null)}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-[#0E0E0E] text-white flex items-center justify-center hover:bg-accent hover:text-black transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col md:flex-row">
              <div className="w-full md:w-64 aspect-[2/3] bg-[#0E0E0E] flex-shrink-0 relative">
                {selectedMovie.posterUrl ? (
                  <img src={selectedMovie.posterUrl} alt={selectedMovie.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/50">
                    <Film className="w-12 h-12" />
                  </div>
                )}
              </div>

              <div className="p-6 md:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-accent text-black font-bold kicker px-2 py-0.5 text-[10px] uppercase">
                      {selectedMovie.region || "World"}
                    </span>
                    <span className="kicker text-[#888] text-xs">
                      {formatDisplayDate(selectedMovie.releaseDate)}
                    </span>
                  </div>

                  <h3 className="masthead-title text-2xl md:text-3xl text-[#0E0E0E] mb-3 leading-tight">
                    {selectedMovie.title}
                  </h3>

                  <div className="space-y-1.5 mb-4 text-xs font-sans text-[#555]">
                    {selectedMovie.director && (
                      <p><strong className="text-[#0E0E0E]">Director:</strong> {selectedMovie.director}</p>
                    )}
                    {selectedMovie.cast && selectedMovie.cast.length > 0 && (
                      <p><strong className="text-[#0E0E0E]">Cast:</strong> {selectedMovie.cast.join(", ")}</p>
                    )}
                    {selectedMovie.genre && selectedMovie.genre.length > 0 && (
                      <p><strong className="text-[#0E0E0E]">Genre:</strong> {selectedMovie.genre.join(", ")}</p>
                    )}
                  </div>

                  <div className="font-serif text-sm text-[#444] leading-relaxed mb-6">
                    {(selectedMovie.description || selectedMovie.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "Official synopsis currently in editorial preparation."}
                  </div>

                  {/* SOW Feature: Related Articles Integration */}
                  {(() => {
                    const related = getRelatedArticles(selectedMovie);
                    if (related.length === 0) return null;

                    return (
                      <div className="border-t border-[#DDD9D0] pt-4 mb-4">
                        <span className="kicker text-accent text-[11px] uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                          <Newspaper className="w-3.5 h-3.5" /> Related Coverage
                        </span>
                        <div className="space-y-2">
                          {related.map((art) => (
                            <div
                              key={art.id}
                              onClick={() => {
                                setSelectedMovie(null);
                                if (onSelectArticle) onSelectArticle(art);
                              }}
                              className="group/rel cursor-pointer flex items-center justify-between text-xs hover:text-accent transition"
                            >
                              <span className="font-sans font-bold text-[#0E0E0E] group-hover/rel:text-accent line-clamp-1">
                                {art.title}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 flex-shrink-0 text-[#999] group-hover/rel:text-accent" />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="pt-4 border-t border-[#DDD9D0] flex justify-between items-center">
                  <span className="kicker text-[#999] text-[10px]">Planet of Films Film ID: {selectedMovie.id}</span>
                  <button
                    onClick={() => setSelectedMovie(null)}
                    className="kicker bg-[#0E0E0E] text-white px-4 py-2 hover:bg-accent hover:text-black transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
