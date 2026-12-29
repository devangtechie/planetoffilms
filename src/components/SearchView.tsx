import React, { useState, useEffect, useMemo } from "react";
import { Search, User, Calendar, Film, FileText, ChevronRight, X } from "lucide-react";
import { Article, Author, MovieCalendarEntry, WebStory } from "../types";
import { formatDate, formatCategory } from "../lib/formatters";

interface SearchViewProps {
  initialQuery: string;
  articles: Article[];
  authors: Author[];
  calendar: MovieCalendarEntry[];
  webStories: WebStory[];
  onQueryChange: (q: string) => void;
  onSelectArticle: (art: Article) => void;
  onSelectMovie: (movie: MovieCalendarEntry) => void;
  onOpenWebStory: (story: WebStory) => void;
  onNavigate: (page: string) => void;
}

function toAuthorSlug(name: string): string {
  return (name || "desk")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function SearchView({
  initialQuery,
  articles,
  authors,
  calendar,
  webStories,
  onQueryChange,
  onSelectArticle,
  onSelectMovie,
  onOpenWebStory,
  onNavigate,
}: SearchViewProps) {
  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [headlineOnly, setHeadlineOnly] = useState(true); // Default ON per client request #4
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const [dbResults, setDbResults] = useState<{
    articles: Article[];
    authors: Author[];
    movies: MovieCalendarEntry[];
    webStories: WebStory[];
  } | null>(null);

  // Sync when URL query changes (e.g., browser back/forward or header search submit)
  useEffect(() => {
    setInputValue(initialQuery);
    setActiveQuery(initialQuery);
  }, [initialQuery]);

  // Query the ENTIRE backend database (all 2,194+ articles, 347+ movies, 59+ web stories, all authors)
  useEffect(() => {
    const trimmed = activeQuery.trim();
    if (!trimmed) {
      setDbResults(null);
      setIsSearchingDb(false);
      return;
    }
    let cancelled = false;
    setIsSearchingDb(true);
    const mode = headlineOnly ? "headline" : "full";
    fetch(`/api/search?q=${encodeURIComponent(trimmed)}&mode=${mode}&limit=80`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data && Array.isArray(data.articles)) {
          setDbResults({
            articles: data.articles,
            authors: Array.isArray(data.authors) ? data.authors : [],
            movies: Array.isArray(data.movies) ? data.movies : [],
            webStories: Array.isArray(data.webStories) ? data.webStories : [],
          });
        } else {
          setDbResults(null);
        }
      })
      .catch(() => {
        if (!cancelled) setDbResults(null);
      })
      .finally(() => {
        if (!cancelled) setIsSearchingDb(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeQuery, headlineOnly]);

  const applySearch = (raw: string) => {
    const trimmed = raw.trim();
    setActiveQuery(trimmed);
    onQueryChange(trimmed);
    if (typeof window !== "undefined") {
      const nextUrl = trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search";
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.pushState({ page: "search", q: trimmed }, "", nextUrl);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applySearch(inputValue);
  };

  const handleClear = () => {
    setInputValue("");
    applySearch("");
  };

  const q = activeQuery.trim().toLowerCase();

  const matchingArticles = useMemo(() => {
    if (!q) return [];
    if (dbResults) return dbResults.articles;
    return articles.filter((art) => {
      if (headlineOnly) {
        return art.title.toLowerCase().includes(q);
      }
      return (
        art.title.toLowerCase().includes(q) ||
        (art.subHeadline || "").toLowerCase().includes(q) ||
        (art.summary || "").toLowerCase().includes(q) ||
        (art.tags && art.tags.some((tag) => tag.toLowerCase().includes(q))) ||
        (art.subcategory || "").toLowerCase().includes(q) ||
        (art.category || "").toLowerCase().includes(q)
      );
    });
  }, [articles, dbResults, q, headlineOnly]);

  const matchingAuthors = useMemo(() => {
    if (!q) return [];
    if (dbResults) return dbResults.authors;
    return authors.filter((author) => {
      if (headlineOnly) {
        return author.name.toLowerCase().includes(q);
      }
      return (
        author.name.toLowerCase().includes(q) ||
        (author.role || "").toLowerCase().includes(q) ||
        (author.bio || "").toLowerCase().includes(q)
      );
    });
  }, [authors, dbResults, q, headlineOnly]);

  const matchingMovies = useMemo(() => {
    if (!q) return [];
    if (dbResults) return dbResults.movies;
    return calendar.filter((movie) => {
      if (headlineOnly) {
        return movie.title.toLowerCase().includes(q);
      }
      return (
        movie.title.toLowerCase().includes(q) ||
        (movie.director || "").toLowerCase().includes(q) ||
        (movie.cast && movie.cast.some((c) => c.toLowerCase().includes(q))) ||
        (movie.genre && movie.genre.some((g) => g.toLowerCase().includes(q))) ||
        (movie.description || "").toLowerCase().includes(q)
      );
    });
  }, [calendar, dbResults, q, headlineOnly]);

  const matchingStories = useMemo(() => {
    if (!q) return [];
    if (dbResults) return dbResults.webStories;
    return webStories.filter((story) =>
      story.title.toLowerCase().includes(q) ||
      (!headlineOnly && (story.slug || "").toLowerCase().includes(q))
    );
  }, [webStories, dbResults, q, headlineOnly]);

  const totalResults =
    matchingArticles.length +
    matchingAuthors.length +
    matchingMovies.length +
    matchingStories.length;

  return (
    <div className="animate-fade-in space-y-10 max-w-[1200px] mx-auto">
      {/* Search Header & Form */}
      <div className="bg-[#0E0E0E] border border-[#2A2A2A] p-6 sm:p-8 space-y-5">
        <div>
          <span className="kicker text-accent tracking-[0.22em] text-xs uppercase font-bold block mb-2">
            Planet of Films Archive{isSearchingDb ? " · Searching Full Database..." : ""}
          </span>
          <h1 className="masthead-title text-3xl sm:text-5xl text-white">
            {activeQuery ? (
              <>
                Search: <span className="italic text-accent">"{activeQuery}"</span>
              </>
            ) : (
              "Search Planet of Films"
            )}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#888] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search headlines, authors, movies, web stories..."
              className="w-full bg-[#18181D] border border-[#333] focus:border-accent text-white text-sm font-sans pl-10 pr-10 py-3 focus:outline-none placeholder-[#777]"
            />
            {inputValue && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#888] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="bg-accent text-black font-sans font-bold text-xs uppercase tracking-wider px-6 py-3 hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#222]">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={headlineOnly}
              onChange={(e) => setHeadlineOnly(e.target.checked)}
              className="w-4 h-4 accent-[#C5A059] cursor-pointer"
            />
            <span className="font-sans text-xs uppercase tracking-wider font-bold text-white">
              Headline Only
            </span>
            <span className="text-[11px] font-serif italic text-[#AAA]">
              {headlineOnly ? "(matching titles only)" : "(matching titles, summaries & tags)"}
            </span>
          </label>

          {activeQuery && (
            <p className="kicker text-[#CCC] text-xs">
              {totalResults} total result{totalResults === 1 ? "" : "s"}
            </p>
          )}
        </div>
      </div>

      {/* Empty prompt */}
      {!q && (
        <div className="text-center py-16 border border-dashed border-[#333] bg-[#0E0E0E]/60 px-6">
          <Search className="w-8 h-8 text-accent mx-auto mb-3 opacity-80" />
          <p className="font-serif italic text-lg text-[#DDD9D0]">
            Enter a film title, director, author, or keyword to search across Planet of Films.
          </p>
        </div>
      )}

      {/* No results */}
      {q && totalResults === 0 && (
        <div className="text-center py-16 border border-dashed border-[#333] bg-[#0E0E0E]/60 px-6 space-y-4">
          <p className="font-serif italic text-lg text-[#DDD9D0]">
            No matching results found for <span className="text-white">"{activeQuery}"</span>.
          </p>
          {headlineOnly && (
            <button
              type="button"
              onClick={() => setHeadlineOnly(false)}
              className="kicker bg-accent text-black font-bold px-4 py-2 hover:bg-white transition-colors cursor-pointer"
            >
              Try searching full text &amp; tags
            </button>
          )}
        </div>
      )}

      {/* Grouped Results */}
      {q && totalResults > 0 && (
        <div className="space-y-12">
          {/* 1. Articles */}
          {matchingArticles.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-accent" />
                  <span>Articles</span>
                  <span className="text-sm font-mono text-accent">({matchingArticles.length})</span>
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {matchingArticles.map((art) => (
                  <article
                    key={art.id}
                    onClick={() => onSelectArticle(art)}
                    className="group cursor-pointer bg-[#111116] border border-[#2A2A2A] hover:border-accent transition-colors flex flex-col overflow-hidden"
                  >
                    <div className="w-full aspect-[16/10] bg-[#1A1A22] overflow-hidden">
                      <img
                        src={art.image}
                        alt={art.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <span className="kicker text-accent text-[10px] mb-1.5 block">
                        {formatCategory(art.subcategory || art.category)}
                      </span>
                      <h3 className="font-display font-bold text-lg text-white group-hover:text-accent transition-colors leading-snug line-clamp-2 mb-2">
                        {art.title}
                      </h3>
                      {art.summary && (
                        <p className="font-serif text-xs text-[#CCC] line-clamp-2 leading-relaxed mb-3">
                          {art.summary}
                        </p>
                      )}
                      <span className="kicker text-[10px] text-[#888] mt-auto">
                        {formatDate(art.publishDate, "medium")}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* 2. Authors */}
          {matchingAuthors.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                  <User className="w-5 h-5 text-accent" />
                  <span>Authors</span>
                  <span className="text-sm font-mono text-accent">({matchingAuthors.length})</span>
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {matchingAuthors.map((author) => {
                  const slug = toAuthorSlug(author.name);
                  return (
                    <button
                      key={author.id}
                      type="button"
                      onClick={() => onNavigate(`author/${slug}`)}
                      className="group text-left bg-[#111116] border border-[#2A2A2A] hover:border-accent p-5 flex items-center gap-4 transition-colors cursor-pointer"
                    >
                      {author.avatar ? (
                        <img
                          src={author.avatar}
                          alt={author.name}
                          className="w-14 h-14 rounded-full object-cover border border-[#333] flex-shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-[#1C1C22] text-accent border border-accent/40 flex items-center justify-center font-sans font-bold text-lg flex-shrink-0">
                          {author.name.charAt(0)}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display font-bold text-lg text-white group-hover:text-accent transition-colors truncate">
                          {author.name}
                        </h3>
                        <p className="kicker text-accent text-[10px] mb-1 truncate">
                          {author.role || "Contributor"}
                        </p>
                        {author.bio && (
                          <p className="font-serif text-xs text-[#AAA] line-clamp-2">{author.bio}</p>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#666] group-hover:text-accent flex-shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Movie Calendar */}
          {matchingMovies.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                  <Calendar className="w-5 h-5 text-accent" />
                  <span>Movie Calendar</span>
                  <span className="text-sm font-mono text-accent">({matchingMovies.length})</span>
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {matchingMovies.map((movie) => (
                  <div
                    key={movie.id}
                    onClick={() => onSelectMovie(movie)}
                    className="group cursor-pointer bg-[#111116] border border-[#2A2A2A] hover:border-accent p-2.5 flex flex-col transition-colors"
                  >
                    <div className="w-full aspect-[2/3] bg-[#1A1A22] overflow-hidden mb-2.5 relative">
                      {movie.posterUrl ? (
                        <img
                          src={movie.posterUrl}
                          alt={movie.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/40">
                          <Film className="w-8 h-8" />
                        </div>
                      )}
                      {movie.region && (
                        <span className="absolute top-1.5 right-1.5 bg-black/85 text-accent kicker px-1.5 py-0.5 text-[9px] uppercase">
                          {movie.region}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-sm text-white group-hover:text-accent transition-colors line-clamp-2 leading-tight mb-1">
                      {movie.title}
                    </h3>
                    <span className="kicker text-[10px] text-[#AAA]">
                      {movie.releaseDate || "Date TBD"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. Web Stories */}
          {matchingStories.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2.5">
                  <Film className="w-5 h-5 text-accent" />
                  <span>Web Stories</span>
                  <span className="text-sm font-mono text-accent">({matchingStories.length})</span>
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {matchingStories.map((story) => {
                  const hasNativeSlides =
                    Boolean(story.slides && story.slides.length > 0) ||
                    (story.link || "").startsWith("/web-stories/");
                  return hasNativeSlides ? (
                    <button
                      key={story.id}
                      type="button"
                      onClick={() => onOpenWebStory(story)}
                      className="group cursor-pointer bg-[#111116] border border-[#2A2A2A] hover:border-accent p-2 text-left transition-colors"
                    >
                      <div className="w-full aspect-[9/16] bg-[#1A1A22] overflow-hidden mb-2">
                        {story.posterUrl ? (
                          <img
                            src={story.posterUrl}
                            alt={story.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/40">
                            <Film className="w-6 h-6" />
                          </div>
                        )}
                      </div>
                      <h3 className="font-sans font-bold text-xs text-white group-hover:text-accent line-clamp-2 leading-tight">
                        {story.title}
                      </h3>
                    </button>
                  ) : (
                    <a
                      key={story.id}
                      href={story.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group cursor-pointer bg-[#111116] border border-[#2A2A2A] hover:border-accent p-2 block transition-colors"
                    >
                      <div className="w-full aspect-[9/16] bg-[#1A1A22] overflow-hidden mb-2">
                        {story.posterUrl ? (
                          <img
                            src={story.posterUrl}
                            alt={story.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/40">
                            <Film className="w-6 h-6" />
                          </div>
                        )}
                      </div>
                      <h3 className="font-sans font-bold text-xs text-white group-hover:text-accent line-clamp-2 leading-tight">
                        {story.title}
                      </h3>
                    </a>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
