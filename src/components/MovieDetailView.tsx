// src/components/MovieDetailView.tsx
// Dedicated Movie Detail Page matching https://planetoffilms.com/movies/one-night-only/
// Displays full movie poster, release date, director, cast, country, genre, synopsis,
// and related upcoming releases.

import React, { useEffect } from "react";
import { MovieCalendarEntry, Article } from "../types";
import { Calendar, User, Film, Globe, Tag, ChevronRight, Share2, Sparkles, ArrowLeft, Clapperboard, Play } from "lucide-react";
import { formatDate } from "../lib/formatters";
import { isVideoUrl } from "../lib/mediaAccept";

function getTrailerEmbed(rawUrl?: string): { kind: "iframe" | "video" | "link"; src: string } | null {
  const url = String(rawUrl || "").trim();
  if (!url) return null;

  // YouTube (watch, youtu.be, shorts, embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
  );
  if (ytMatch && ytMatch[1]) {
    return { kind: "iframe", src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0` };
  }

  // Vimeo
  const vmMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vmMatch && vmMatch[1]) {
    return { kind: "iframe", src: `https://player.vimeo.com/video/${vmMatch[1]}` };
  }

  // Direct uploaded or remote video file
  if (isVideoUrl(url)) {
    return { kind: "video", src: url };
  }

  // Fallback external trailer link
  return { kind: "link", src: url };
}

interface MovieDetailViewProps {
  movie: MovieCalendarEntry;
  calendar: MovieCalendarEntry[];
  articles: Article[];
  onSelectMovie: (m: MovieCalendarEntry) => void;
  onSelectArticle: (a: Article) => void;
  onNavigate: (page: string) => void;
}

export default function MovieDetailView({
  movie,
  calendar,
  articles,
  onSelectMovie,
  onSelectArticle,
  onNavigate,
}: MovieDetailViewProps) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [movie]);

  const relatedMovies = calendar
    .filter((m) => m.id !== movie.id && (m.region === movie.region || m.genre?.some((g) => movie.genre?.includes(g))))
    .slice(0, 5);

  const fallbackMovies = relatedMovies.length >= 3 ? relatedMovies : calendar.filter((m) => m.id !== movie.id).slice(0, 5);

  const manualRelatedRefs = (movie.relatedArticles || []).map((r) => r.trim().toLowerCase()).filter(Boolean);
  const manualRelatedArticles = manualRelatedRefs.length > 0
    ? articles.filter((a) => manualRelatedRefs.includes(a.id.toLowerCase()) || manualRelatedRefs.includes(a.slug.toLowerCase()))
    : [];
  const manualRelatedIds = new Set(manualRelatedArticles.map((a) => a.id));
  const spotlightNews = [
    ...manualRelatedArticles,
    ...articles.filter(
      (a) =>
        !manualRelatedIds.has(a.id) &&
        (a.title.toLowerCase().includes(movie.title.toLowerCase()) || a.category === "news" || a.isTrending)
    ),
  ].slice(0, 4);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    alert("Movie Link Copied to Clipboard!");
  };

  const getRegionName = (reg?: string) => {
    switch (reg) {
      case "usa": return "United States (Hollywood)";
      case "india": return "India (Hindi Cinema)";
      case "south-india": return "South India (Tamil/Telugu/Malayalam/Kannada)";
      case "europe": return "Europe (UK / France / Spain / Germany)";
      case "east-asia": return "East Asia (Japan / Korea / China)";
      default: return "World Cinema";
    }
  };

  return (
    <div className="animate-fade-in bg-white w-full py-6 px-4 md:px-8 text-[#0E0E0E]">
      <div className="max-w-[1300px] mx-auto space-y-12 pb-16">
        {/* ─── BREADCRUMB NAVIGATION ─── */}
      <div className="flex items-center space-x-2 text-xs font-sans font-bold tracking-widest uppercase text-[#888] py-4 border-b border-[#DDD9D0]">
        <button onClick={() => onNavigate("home")} className="hover:text-accent transition-colors text-[#0E0E0E] cursor-pointer">
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5" />
        <button
          onClick={() => onNavigate(movie.source === "what-to-watch" ? "what-to-watch" : "movie-calendar")}
          className="hover:text-accent transition-colors text-[#0E0E0E] cursor-pointer"
        >
          {movie.source === "what-to-watch" ? "What to Watch" : "Movie Calendar"}
        </button>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#888] truncate max-w-xs">{movie.title}</span>
      </div>

      {/* ─── MOVIE TITLE & TAGLINE ─── */}
      <div className="border-b border-[#DDD9D0] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="bg-[#0E0E0E] text-accent kicker px-3 py-1 text-xs font-bold uppercase tracking-wider">
              {movie.source === "what-to-watch"
                ? (movie.badge || "STREAMING")
                : (movie.region ? movie.region.toUpperCase() : "CINEMA PREMIERE")}
            </span>
            <span className="bg-[#F0ECE1] text-[#333] kicker px-2.5 py-1 text-xs font-semibold">
              {movie.releaseDate ? formatDate(movie.releaseDate, "full") : "Release Date: TBD"}
            </span>
          </div>

          <button
            onClick={handleShare}
            className="flex items-center gap-1.5 kicker text-xs text-[#0E0E0E] hover:text-accent transition border border-[#DDD9D0] px-3.5 py-1.5 bg-white cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Film</span>
          </button>
        </div>

        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-black leading-tight tracking-tight mb-2">
          {movie.title}
        </h1>
        <p className="font-serif italic text-lg sm:text-xl text-[#333]">
          {movie.source === "what-to-watch"
            ? "Official Streaming Profile & Intelligence Dossier"
            : "Official Theatrical Profile & Intelligence Dossier"}
        </p>
      </div>

      {/* ─── TWO-COLUMN MAIN PROFILE (POSTER & SPECS + SYNOPSIS) ─── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 xl:gap-14 items-start">
        {/* Left Column: Vertical Poster + Specifications Card (Spans 4) */}
        <div className="w-full md:col-span-4 space-y-6 min-w-0">
          {/* Vertical Movie Poster */}
          <div className="w-full aspect-[2/3] bg-[#0E0E0E] overflow-hidden border border-[#DDD9D0] shadow-xl relative group">
            {movie.posterUrl ? (
              <img
                src={movie.posterUrl}
                alt={movie.title}
                className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/movie_collage.png";
                }}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-white/50">
                <Film className="w-16 h-16 mb-3 text-accent" />
                <span className="font-display text-lg text-center text-white">{movie.title}</span>
              </div>
            )}
            <div className="absolute top-3 left-3 bg-black/85 backdrop-blur text-accent px-2.5 py-1 kicker text-[10px] font-bold uppercase tracking-wider border border-accent/40">
              Official Poster
            </div>
          </div>

          {/* Film Specifications Card */}
          <div className="bg-[#FAF8F5] border border-[#DDD9D0] p-6 space-y-4">
            <h3 className="font-sans font-bold text-xs uppercase tracking-widest text-[#0E0E0E] border-b border-[#DDD9D0] pb-2">
              Film Specifications
            </h3>

            <div className="space-y-3 text-xs font-sans">
              {movie.platforms && movie.platforms.length > 0 && (
                <div>
                  <span className="text-[#888] uppercase tracking-wider block text-[10px] mb-1">Where to Watch (OTT)</span>
                  <div className="flex flex-wrap gap-1.5">
                    {movie.platforms.map((p) => (
                      <span key={p} className="bg-[#0E0E0E] text-accent px-2.5 py-0.5 text-[11px] font-bold uppercase kicker">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="text-[#888] uppercase tracking-wider block text-[10px] mb-0.5">Release Date</span>
                <p className="font-bold text-[#0E0E0E] text-sm">
                  {movie.releaseDate ? formatDate(movie.releaseDate, "full") : "To Be Announced (TBD)"}
                </p>
              </div>

              <div>
                <span className="text-[#888] uppercase tracking-wider block text-[10px] mb-0.5">Director</span>
                <p className="font-bold text-[#0E0E0E] text-sm">
                  {movie.director && movie.director !== "Unknown" ? movie.director : "Confidential / Industry Wire"}
                </p>
              </div>

              <div>
                <span className="text-[#888] uppercase tracking-wider block text-[10px] mb-0.5">Lead Cast</span>
                <p className="font-medium text-[#222] text-xs leading-relaxed">
                  {movie.cast && movie.cast.length > 0 ? movie.cast.join(", ") : "Ensemble Cast & Characters"}
                </p>
              </div>

              <div>
                <span className="text-[#888] uppercase tracking-wider block text-[10px] mb-0.5">Origin Country / Territory</span>
                <p className="font-bold text-[#0E0E0E]">
                  {movie.country ? `${movie.country} · ${getRegionName(movie.region)}` : getRegionName(movie.region)}
                </p>
              </div>

              <div>
                <span className="text-[#888] uppercase tracking-wider block text-[10px] mb-0.5">Genres</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {(movie.genre && movie.genre.length > 0 ? movie.genre : ["Cinema", "Feature"]).map((g) => (
                    <span key={g} className="bg-white border border-[#DDD9D0] px-2 py-0.5 text-[11px] font-medium text-[#333]">
                      {g}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[#888] uppercase tracking-wider block text-[10px] mb-0.5">Theatrical Status</span>
                <p className="font-bold text-accent">
                  {movie.theatricalStatus || (movie.isArchived ? "Released / Archived" : "Confirmed Premiere Schedule")}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: In-Depth Synopsis, Narrative & Production Notes (Spans 8) */}
        <div className="w-full md:col-span-8 space-y-8 min-w-0">
          {/* Official Trailer Video Embed */}
          {(() => {
            const trailer = getTrailerEmbed(movie.trailerUrl);
            if (!trailer) return null;
            return (
              <div className="bg-[#0E0E0E] border border-[#222] p-4 sm:p-6 space-y-3 shadow-xl">
                <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-2.5">
                  <div className="flex items-center gap-2">
                    <Play className="w-4 h-4 text-accent fill-accent" />
                    <h2 className="font-display font-bold italic text-xl md:text-2xl text-white">
                      Official Trailer
                    </h2>
                  </div>
                  <a
                    href={movie.trailerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="kicker text-[10px] text-accent hover:underline font-bold uppercase"
                  >
                    Open Video Link ↗
                  </a>
                </div>
                {trailer.kind === "iframe" ? (
                  <div className="relative w-full aspect-video bg-black overflow-hidden">
                    <iframe
                      src={trailer.src}
                      title={`${movie.title} Official Trailer`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="absolute inset-0 w-full h-full border-0"
                    />
                  </div>
                ) : trailer.kind === "video" ? (
                  <div className="w-full aspect-video bg-black overflow-hidden">
                    <video
                      src={trailer.src}
                      controls
                      playsInline
                      preload="metadata"
                      poster={movie.posterUrl || undefined}
                      className="w-full h-full object-contain bg-black"
                    />
                  </div>
                ) : (
                  <a
                    href={trailer.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-accent hover:bg-white text-black font-sans font-bold text-xs uppercase tracking-wider px-5 py-3 transition"
                  >
                    <Play className="w-4 h-4 fill-current" /> Watch Official Trailer
                  </a>
                )}
              </div>
            );
          })()}

          {/* Synopsis Section */}
          <div className="bg-white border border-[#DDD9D0] p-6 sm:p-8 md:p-10 space-y-6">
            <div className="border-b border-[#DDD9D0] pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clapperboard className="w-5 h-5 text-accent" />
                <h2 className="font-display font-bold italic text-2xl md:text-3xl text-black">
                  Synopsis &amp; Production Overview
                </h2>
              </div>
              <span className="kicker text-[11px] text-[#888] uppercase tracking-wider font-bold">
                Dossier
              </span>
            </div>

            {/* Synopsis Body */}
            <div className="font-serif text-lg text-[#1F1F1F] leading-relaxed space-y-5 clearfix">
              {movie.content ? (
                <div 
                  dangerouslySetInnerHTML={{ __html: movie.content }} 
                  className="prose-article article-content clearfix space-y-4 [&>p]:leading-relaxed [&>p]:mb-4"
                />
              ) : (
                <>
                  <p className="text-xl font-medium leading-relaxed text-black">
                    {movie.description || `${movie.title} is an upcoming major cinematic premiere directed by ${movie.director}.`}
                  </p>
                  <p>
                    Set against an expansive narrative canvas, the film brings together a stellar creative team and ensemble cast to explore complex human themes, visual storytelling, and high-stakes drama.
                  </p>
                  {movie.cast && movie.cast.length > 0 && (
                    <p>
                      Starring <strong>{movie.cast.join(", ")}</strong>, the production has garnered major industry buzz across festival circuits and theatrical trade markets.
                    </p>
                  )}
                  <p>
                    Scheduled for international release in <strong>{movie.releaseDate ? formatDate(movie.releaseDate, "full") : "2026/2027"}</strong>, the project represents a significant milestone in global cinema distribution.
                  </p>
                </>
              )}
            </div>

            {/* Theatrical Highlights Box */}
            <div className="mt-8 pt-6 border-t border-[#F0ECE1] grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#FAF9F5] p-4 border">
              <div>
                <span className="kicker text-accent text-[10px] block mb-1">DISTRIBUTION</span>
                <p className="font-sans font-bold text-xs text-[#0E0E0E]">{movie.distribution || "Wide Theatrical Release"}</p>
              </div>
              <div>
                <span className="kicker text-accent text-[10px] block mb-1">PROJECTION FORMATS</span>
                <p className="font-sans font-bold text-xs text-[#0E0E0E]">{movie.projectionFormats || "IMAX / Standard DCP / 4K"}</p>
              </div>
              <div>
                <span className="kicker text-accent text-[10px] block mb-1">AUDIENCE STATUS</span>
                <p className="font-sans font-bold text-xs text-[#0E0E0E]">{movie.audienceStatus || "Highly Anticipated"}</p>
              </div>
            </div>
          </div>

          {/* Spotlight Cinema News Related to this Film / Industry */}
          <div className="bg-[#FAF8F5] border border-[#DDD9D0] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#DDD9D0] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent" />
                <h3 className="font-display font-bold italic text-xl text-[#0E0E0E]">
                  Related Cinema Coverage &amp; Industry Wire
                </h3>
              </div>
              <button
                onClick={() => onNavigate("news")}
                className="kicker text-xs text-accent hover:underline font-bold"
              >
                All News Wire →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {spotlightNews.map((art) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="group cursor-pointer bg-white border border-[#DDD9D0] p-3.5 flex gap-3 card-hover-lift"
                >
                  <div className="w-20 h-16 bg-[#222] overflow-hidden flex-shrink-0 relative">
                    <img src={art.image} alt={art.title} className="w-full h-full object-cover group-hover:scale-105 transition" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="kicker text-accent text-[9px] uppercase font-bold block mb-1">
                      {art.subcategory || art.category}
                    </span>
                    <h4 className="font-display font-bold text-xs text-[#0E0E0E] group-hover:text-accent transition line-clamp-2 leading-tight">
                      {art.title}
                    </h4>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ─── BOTTOM SECTION: OTHER UPCOMING RELEASES ─── */}
      <section className="border-t-2 border-[#0E0E0E] pt-10 space-y-6">
        <div className="flex items-end justify-between border-b border-[#DDD9D0] pb-3">
          <div>
            <span className="kicker text-accent text-xs uppercase tracking-widest font-bold mb-1 block">
              Theatrical Schedule
            </span>
            <h3 className="font-display font-bold italic text-2xl md:text-3xl text-black">
              More Upcoming Releases in Calendar
            </h3>
          </div>
          <button
            onClick={() => onNavigate(movie.source === "what-to-watch" ? "what-to-watch" : "movie-calendar")}
            className="kicker text-xs text-accent hover:text-black font-bold flex items-center gap-1 cursor-pointer"
          >
            {movie.source === "what-to-watch" ? "Back to What to Watch" : "Back to Calendar"} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-5">
          {fallbackMovies.map((m) => (
            <div
              key={m.id}
              onClick={() => onSelectMovie(m)}
              className="group cursor-pointer border border-[#DDD9D0] bg-white p-3 card-hover-lift flex flex-col justify-between"
            >
              <div>
                <div className="w-full aspect-[2/3] bg-neutral-900 mb-2.5 overflow-hidden relative">
                  {m.posterUrl ? (
                    <img
                      src={m.posterUrl}
                      alt={m.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/40">
                      <Film className="w-8 h-8" />
                    </div>
                  )}
                  {m.region && (
                    <div className="absolute top-1.5 right-1.5 bg-black/85 text-accent text-[9px] kicker px-1.5 py-0.5 uppercase font-bold">
                      {m.region}
                    </div>
                  )}
                </div>
                <span className="kicker text-accent text-[10px] font-bold block mb-1">
                  {m.releaseDate ? formatDate(m.releaseDate, "short") : "Release Date: TBD"}
                </span>
                <h4 className="font-display font-bold text-sm text-[#0E0E0E] group-hover:text-accent transition line-clamp-2 leading-tight">
                  {m.title}
                </h4>
              </div>
              <p className="kicker text-[#888] text-[10px] mt-2 pt-2 border-t border-[#F0ECE1]">
                Dir. {m.director || "Unknown"}
              </p>
            </div>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
