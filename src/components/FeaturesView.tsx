// src/components/FeaturesView.tsx
// Comprehensive Features Hub satisfying all SOW requirements:
// Top Featured Story, In-Depth Articles, Feature Stories, Editor Picks,
// Trending Stories, Related Content Modules, Sidebar Recommendations,
// and Cross-linking to News, Trade, and Movie Calendar.

import React, { useState } from "react";
import { Article, Author, MovieCalendarEntry } from "../types";
import { ChevronRight, ArrowRight, TrendingUp, Sparkles, BookOpen, Film, BarChart3, Newspaper, Clock } from "lucide-react";
import { matchesWpCategoryFilter } from "../lib/wpCategories";

const FEATURE_FILTERS = [
  { key: "all", label: "All Features" },
  { key: "POF Features", label: "POF Features" },
  { key: "Top Feature", label: "Top Feature" },
  { key: "Special Feature", label: "Special Feature" },
  { key: "In Depth", label: "In Depth" },
  { key: "top5agathachristie", label: "top5agathachristie" },
  { key: "Uncategorized", label: "Uncategorized" },
];

interface FeaturesViewProps {
  articles: Article[];
  authors: Author[];
  calendar: MovieCalendarEntry[];
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

export default function FeaturesView({
  articles,
  authors,
  calendar,
  onSelectArticle,
  onNavigate,
}: FeaturesViewProps) {
  const [selectedSubtopic, setSelectedSubtopic] = useState<string>("all");

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name ?? "Editorial Board";

  // Filter feature stories (supports multi-section checkbox placement + WP categories)
  const featurePool = articles.filter(
    (a) =>
      a.category === "features" ||
      a.sections?.includes("features") ||
      a.subcategory?.toLowerCase().includes("feature") ||
      a.subcategory?.toLowerCase().includes("agatha") ||
      a.subcategory?.toLowerCase().includes("in depth") ||
      a.isHero
  );

  const basePool = featurePool.length >= 10 ? featurePool : articles;
  const subtopicMatched =
    selectedSubtopic === "all"
      ? basePool
      : articles.filter((a) => matchesWpCategoryFilter(a, selectedSubtopic));
  const fallbackPool = subtopicMatched.length > 0 ? subtopicMatched : basePool;

  // 1. Top Featured Story
  const topFeatured = fallbackPool.find((a) => a.isHero) || fallbackPool[0];

  // 2. Editor Picks
  const editorPicks = fallbackPool.filter((a) => a.isEditorPick && a.id !== topFeatured?.id).slice(0, 4);
  const finalEditorPicks = editorPicks.length >= 2 ? editorPicks : fallbackPool.slice(1, 5);

  // 3. In-Depth Articles (Long-form journalism)
  const inDepthArticles = fallbackPool.slice(1, 5);

  // 4. Trending Features
  const trendingFeatures = fallbackPool.filter((a) => a.isTrending && a.id !== topFeatured?.id).slice(0, 5);
  const finalTrending = trendingFeatures.length >= 3 ? trendingFeatures : fallbackPool.slice(5, 10);

  // 5. General Feature Stories Grid
  const generalFeatures = fallbackPool.slice(selectedSubtopic === "all" ? 5 : 1, 26);

  // Cross-link data
  const latestTradeStory = articles.find((a) => a.category === "trade") || articles[2];
  const latestNewsStory = articles.find((a) => a.category === "news") || articles[3];
  const upcomingBigFilm = calendar.find((m) => m.releaseDate && m.region === "usa") || calendar[0];

  return (
    <div className="animate-fade-in space-y-16">
      {/* ─── MASTHEAD HEADER ─── */}
      <div className="border-b border-[#2A2A2A] pb-6 text-center max-w-4xl mx-auto">
        <span className="kicker text-accent tracking-[0.25em] mb-2 block uppercase font-bold text-xs">
          Special Features & Essays
        </span>
        <h1 className="masthead-title text-4xl md:text-6xl text-white font-black mb-3 tracking-tight">
          In-Depth Cinema Journalism
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-normal">
          Long-form criticism, filmmaker masterclasses, retrospective studies, and philosophical deep dives into contemporary screen culture.
        </p>
        <div className="mag-rule bg-accent mx-auto mt-6" />
      </div>

      {/* ─── CATEGORY FILTER BAR (POF FEATURES & SPECIALS) ─── */}
      <div className="bg-[#F9F7F4] border border-[#DDD9D0] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FEATURE_FILTERS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelectedSubtopic(tab.key)}
              className={`kicker text-xs px-3.5 py-1.5 transition uppercase cursor-pointer ${
                selectedSubtopic === tab.key
                  ? "bg-[#0E0E0E] text-white font-bold"
                  : "bg-white border border-[#DDD9D0] text-[#666] hover:text-black hover:border-black"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="kicker text-[11px] text-[#CCC]">
          {subtopicMatched.length} Stories
        </span>
      </div>

      {/* ─── 1. TOP FEATURED STORY (HERO SPLIT) ─── */}
      {topFeatured && (
        <section
          onClick={() => onSelectArticle(topFeatured)}
          className="group cursor-pointer border border-[#DDD9D0] bg-[#0E0E0E] text-white overflow-hidden card-hover-lift"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto overflow-hidden relative min-h-[350px]">
              <img
                src={topFeatured.image}
                alt={topFeatured.title}
                className="w-full h-full object-cover group-hover:scale-105 transition duration-700 opacity-90 group-hover:opacity-100"
              />
              <div className="absolute top-4 left-4 bg-accent text-black font-bold kicker px-3 py-1 text-xs uppercase tracking-wider">
                Top Featured Story
              </div>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 md:p-10 lg:p-12 flex flex-col justify-center bg-[#0E0E0E] border-t lg:border-t-0 lg:border-l border-[#222]">
              <span className="kicker text-accent text-xs mb-2 sm:mb-3 block">
                {topFeatured.subcategory || topFeatured.category} · Cover Essay
              </span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl md:text-4xl lg:text-5xl leading-tight mb-3 sm:mb-5 group-hover:text-accent transition-colors break-words line-clamp-3">
                {topFeatured.title}
              </h2>
              <p className="font-serif text-[#AAA] text-sm sm:text-base leading-relaxed line-clamp-3 mb-4 sm:mb-6">
                {topFeatured.summary}
              </p>
              <div className="flex items-center justify-between border-t border-[#222] pt-4 mt-auto">
                <span className="font-serif italic text-sm text-[#CCC]">
                  By {getAuthorName(topFeatured.authorId)}
                </span>
                <span className="flex items-center gap-2 kicker text-accent font-bold group-hover:translate-x-1 transition-transform">
                  Read Full Feature <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ─── 2. IN-DEPTH ARTICLES (LONG READS) ─── */}
      <section className="space-y-8">
        <div className="flex items-end justify-between border-b border-[#333] pb-3">
          <div>
            <span className="kicker text-accent mb-1 block">Long-Form Journalism</span>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-white">
              In-Depth Articles & Analyses
            </h2>
          </div>
          <span className="kicker text-[#CCC] hidden sm:block">10–18 Min Read Times</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {inDepthArticles.map((art, idx) => (
            <div
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="group cursor-pointer border border-[#DDD9D0] bg-white p-5 flex flex-col h-full card-hover-lift"
            >
              <div className="w-full aspect-[16/9] hover-image-zoom bg-[#222] overflow-hidden mb-4 relative">
                <img src={art.image} alt={art.title} className="w-full h-full object-cover" loading="lazy" />
                <div className="absolute bottom-2 right-2 bg-black/80 backdrop-blur text-white text-[10px] kicker px-2 py-0.5 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-accent" /> 12 Min
                </div>
              </div>

              <span className="kicker text-accent text-[11px] mb-1.5 block">
                Deep Dive 0{idx + 1}
              </span>
              <h3 className="font-display font-bold text-xl leading-tight text-[#0E0E0E] headline-hover mb-2.5">
                {art.title}
              </h3>
              <p className="font-serif text-[#666] text-xs line-clamp-3 leading-relaxed mb-4">
                {art.summary}
              </p>
              <div className="mt-auto pt-3 border-t border-[#F0ECE1] flex items-center justify-between text-[11px] kicker text-[#AAA]">
                <span>{getAuthorName(art.authorId)}</span>
                <span>{new Date(art.publishDate).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── 3. TWO-COLUMN: FEATURE STORIES FEED + SIDEBAR ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Main Feed: Feature Stories (Spans 8) */}
        <div className="lg:col-span-8 space-y-10">
          <div className="border-b border-[#333] pb-3 flex items-center justify-between">
            <h2 className="font-display font-bold italic text-3xl text-white">
              Feature Stories & Dispatches
            </h2>
            <span className="kicker text-[#CCC]">{generalFeatures.length} Articles</span>
          </div>

          <div className="space-y-8">
            {generalFeatures.map((art) => (
              <article
                key={art.id}
                onClick={() => onSelectArticle(art)}
                className="group cursor-pointer flex flex-col sm:flex-row gap-6 p-4 border border-[#DDD9D0] bg-white card-hover-lift items-center"
              >
                <div className="w-full sm:w-56 aspect-[16/10] hover-image-zoom bg-[#222] flex-shrink-0 overflow-hidden">
                  <img src={art.image} alt={art.title} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <div className="flex-1 flex flex-col">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="kicker text-accent text-xs uppercase">{art.subcategory || "Essay"}</span>
                    <span className="text-[#CCC]">·</span>
                    <span className="kicker text-[#AAA] text-xs">{new Date(art.publishDate).toLocaleDateString()}</span>
                  </div>
                  <h3 className="font-display font-bold text-2xl text-[#0E0E0E] headline-hover leading-tight mb-2">
                    {art.title}
                  </h3>
                  <p className="font-serif text-[#666] text-sm line-clamp-2 leading-relaxed mb-3">
                    {art.summary}
                  </p>
                  <span className="kicker text-[#999] text-xs italic">
                    By {getAuthorName(art.authorId)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Sidebar: Editor Picks, Trending & Cross-links (Spans 4) */}
        <aside className="lg:col-span-4 space-y-12">
          {/* A. Editor Picks */}
          <div className="bg-[#F9F7F4] border border-[#DDD9D0] p-6 space-y-6">
            <div className="border-b border-[#DDD9D0] pb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <h3 className="font-sans font-bold text-base uppercase tracking-wider text-[#0E0E0E]">
                Editor's Picks
              </h3>
            </div>

            <div className="space-y-5">
              {finalEditorPicks.map((pick, i) => (
                <div
                  key={pick.id}
                  onClick={() => onSelectArticle(pick)}
                  className="group cursor-pointer border-b border-[#EAE6DE] pb-4 last:border-0 last:pb-0"
                >
                  <span className="kicker text-accent text-[10px] block mb-1">Pick 0{i + 1}</span>
                  <h4 className="font-display font-bold text-base text-[#0E0E0E] headline-hover leading-snug mb-1">
                    {pick.title}
                  </h4>
                  <p className="font-serif text-xs text-[#777] line-clamp-2">{pick.summary}</p>
                </div>
              ))}
            </div>
          </div>

          {/* B. Trending Features */}
          <div className="border border-[#DDD9D0] bg-white p-6 space-y-6">
            <div className="border-b border-[#DDD9D0] pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent" />
                <h3 className="font-sans font-bold text-base uppercase tracking-wider text-[#0E0E0E]">
                  Trending Stories
                </h3>
              </div>
              <span className="kicker text-xs text-[#AAA]">Top Read</span>
            </div>

            <div className="space-y-4">
              {finalTrending.map((tr, idx) => (
                <div
                  key={tr.id}
                  onClick={() => onSelectArticle(tr)}
                  className="group cursor-pointer flex items-start gap-4 pb-3 border-b border-[#F0ECE1] last:border-0"
                >
                  <span className="font-display font-black text-3xl text-accent/60 leading-none group-hover:text-accent transition-colors">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="font-display font-bold text-sm text-[#0E0E0E] headline-hover leading-tight mb-1">
                      {tr.title}
                    </h4>
                    <p className="kicker text-[11px] text-[#888]">{getAuthorName(tr.authorId)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* C. Sidebar Recommendations: Cross-Linking */}
          <div className="bg-[#0E0E0E] text-white p-6 space-y-6">
            <div className="border-b border-[#222] pb-3">
              <span className="kicker text-accent text-[11px] uppercase tracking-widest block mb-1">
                Connected Coverage
              </span>
              <h3 className="font-display font-bold text-xl text-white">
                Across Planet of Films
              </h3>
            </div>

            <div className="space-y-4">
              {/* Link to News */}
              <div
                onClick={() => onNavigate("news")}
                className="cursor-pointer border border-[#222] p-4 hover:border-accent transition group bg-[#141414]"
              >
                <div className="flex items-center justify-between kicker text-accent text-[11px] mb-1">
                  <span className="flex items-center gap-1.5"><Newspaper className="w-3.5 h-3.5" /> Latest News</span>
                  <ChevronRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                </div>
                <h5 className="font-sans font-bold text-sm text-white group-hover:text-accent transition">
                  {latestNewsStory.title}
                </h5>
              </div>

              {/* Link to Trade */}
              <div
                onClick={() => onNavigate("trade")}
                className="cursor-pointer border border-[#222] p-4 hover:border-accent transition group bg-[#141414]"
              >
                <div className="flex items-center justify-between kicker text-accent text-[11px] mb-1">
                  <span className="flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5" /> Box Office & Trade</span>
                  <ChevronRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                </div>
                <h5 className="font-sans font-bold text-sm text-white group-hover:text-accent transition">
                  {latestTradeStory.title}
                </h5>
              </div>

              {/* Link to Movie Calendar */}
              {upcomingBigFilm && (
                <div
                  onClick={() => onNavigate("movie-calendar")}
                  className="cursor-pointer border border-[#222] p-4 hover:border-accent transition group bg-[#141414]"
                >
                  <div className="flex items-center justify-between kicker text-accent text-[11px] mb-1">
                    <span className="flex items-center gap-1.5"><Film className="w-3.5 h-3.5" /> Movie Calendar</span>
                    <ChevronRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <h5 className="font-sans font-bold text-sm text-white group-hover:text-accent transition">
                    {upcomingBigFilm.title} ({upcomingBigFilm.releaseDate || "TBD"})
                  </h5>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
