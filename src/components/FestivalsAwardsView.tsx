// src/components/FestivalsAwardsView.tsx
// Comprehensive Festival & Awards Hub satisfying all SOW requirements:
// Oscars, BAFTA, Golden Globe Awards, Busan International Film Festival, Other International Festivals,
// Festival News, Awards News, Festival Coverage Pages, Awards Coverage Pages,
// Festival Calendar, Related Stories Modules, and Archive Functionality.

import React, { useState } from "react";
import { Article, Author, FestivalAwardEntry, HomePageConfig } from "../types";
import { Award, Trophy, Calendar, Globe, MapPin, ChevronRight, Clock, Star, Filter } from "lucide-react";
import { matchesWpCategoryFilter } from "../lib/wpCategories";

interface FestivalsAwardsViewProps {
  articles: Article[];
  authors: Author[];
  festivalsAwards?: FestivalAwardEntry[];
  homeConfig?: HomePageConfig;
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

interface FestivalEvent {
  name: string;
  dates: string;
  location: string;
  category: "Festival" | "Awards";
  topAward: string;
  status: "Upcoming" | "Active" | "Concluded";
  year: number;
}

const FESTIVAL_CALENDAR: FestivalEvent[] = [
  { name: "Sundance Film Festival", dates: "January 22 – February 1, 2026", location: "Park City, Utah, USA", category: "Festival", topAward: "Grand Jury Prize", status: "Concluded", year: 2026 },
  { name: "Berlinale (Berlin International Film Festival)", dates: "February 12 – 22, 2026", location: "Berlin, Germany", category: "Festival", topAward: "Golden Bear", status: "Concluded", year: 2026 },
  { name: "BAFTA Film Awards", dates: "February 15, 2026", location: "Royal Festival Hall, London, UK", category: "Awards", topAward: "Best Film", status: "Concluded", year: 2026 },
  { name: "98th Academy Awards (Oscars)", dates: "March 15, 2026", location: "Dolby Theatre, Hollywood, USA", category: "Awards", topAward: "Best Picture", status: "Concluded", year: 2026 },
  { name: "Cannes Film Festival", dates: "May 12 – 23, 2026", location: "Cannes, France", category: "Festival", topAward: "Palme d'Or", status: "Upcoming", year: 2026 },
  { name: "Venice International Film Festival", dates: "August 26 – September 5, 2026", location: "Venice Lido, Italy", category: "Festival", topAward: "Golden Lion", status: "Upcoming", year: 2026 },
  { name: "Toronto International Film Festival (TIFF)", dates: "September 10 – 20, 2026", location: "Toronto, Canada", category: "Festival", topAward: "People's Choice Award", status: "Upcoming", year: 2026 },
  { name: "Busan International Film Festival (BIFF)", dates: "October 7 – 16, 2026", location: "Busan, South Korea", category: "Festival", topAward: "New Currents Award", status: "Upcoming", year: 2026 },
  { name: "84th Golden Globe Awards", dates: "January 10, 2027", location: "Beverly Hills, California, USA", category: "Awards", topAward: "Best Motion Picture", status: "Upcoming", year: 2027 },
];

export default function FestivalsAwardsView({
  articles,
  authors,
  festivalsAwards,
  homeConfig,
  onSelectArticle,
  onNavigate,
}: FestivalsAwardsViewProps) {
  const [selectedPillar, setSelectedPillar] = useState<string>("all");
  const [selectedType, setSelectedType] = useState<"all" | "festivals" | "awards">("all");
  const [selectedYear, setSelectedYear] = useState<number | "all">("all");

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name ?? "Festival Correspondent";

  // Filter pool across all articles (always includes WP Festival/Award categories & tags)
  const festivalArticles = articles.filter(
    (a) =>
      a.category === "festivals-awards" ||
      a.sections?.includes("festivals-awards") ||
      matchesWpCategoryFilter(a, "Festival and Awards") ||
      matchesWpCategoryFilter(a, "Special Mention") ||
      /(festival|award|oscar|academy|bafta|golden globe|cannes|venice|berlinale|tiff|sundance|busan|biff)/i.test(
        `${a.title} ${a.summary || ""} ${a.subcategory || ""} ${(a.tags || []).join(" ")}`
      )
  );

  const pool = festivalArticles.length > 0 ? festivalArticles : articles;

  // Accurate Pillar & Type filtering (NO silent fallback that hides filter results!)
  const filteredArticles = pool.filter((art) => {
    const text = `${art.title} ${art.summary || ""} ${art.subcategory || ""} ${(art.tags || []).join(" ")}`.toLowerCase();

    if (selectedPillar === "festival-and-awards" && !matchesWpCategoryFilter(art, "Festival and Awards")) return false;
    if (selectedPillar === "special-mention" && !matchesWpCategoryFilter(art, "Special Mention")) return false;
    if (selectedPillar === "oscars" && !/(oscar|academy award)/.test(text)) return false;
    if (selectedPillar === "bafta" && !/(bafta|british academy)/.test(text)) return false;
    if (selectedPillar === "golden-globes" && !/(golden globe)/.test(text)) return false;
    if (selectedPillar === "busan" && !/(busan|biff)/.test(text)) return false;
    if (
      selectedPillar === "other-festivals" &&
      /(oscar|academy award|bafta|golden globe)/.test(text)
    ) {
      return false;
    }

    if (selectedType === "festivals") {
      const isFest = /(festival|cannes|venice|berlinale|tiff|sundance|busan|biff|locarno|karlovy|rotterdam)/.test(text);
      if (!isFest) return false;
    }
    if (selectedType === "awards") {
      const isAward = /(award|oscar|academy|bafta|golden globe|nominee|nomination|winner|trophy|emmy|filmfare|national award)/.test(text);
      if (!isAward) return false;
    }

    return true;
  });

  // Merge Admin-pinned Circuit Dispatches & Reviews at the top (only when showing "All Circuit Stories")
  const knownById = new Map<string, Article>();
  for (const a of [...articles, ...(homeConfig?.resolvedPinnedArticles || [])]) {
    if (a?.id) knownById.set(a.id, a);
  }
  const pinnedDispatchIds = homeConfig?.festivalsPage?.circuitDispatchArticleIds || [];
  const pinnedDispatches = pinnedDispatchIds
    .map((id) => knownById.get(id))
    .filter(Boolean) as Article[];

  const activeSpotlights = (homeConfig?.festivalsPage?.spotlights || []).filter((s) => s.active);
  const customLeadSpotlight = activeSpotlights[0] || null;

  const isFiltered = selectedPillar !== "all" || selectedType !== "all";
  const leadHero = isFiltered ? filteredArticles[0] : (customLeadSpotlight ? null : filteredArticles[0]);

  const feedStories = (() => {
    if (isFiltered) return filteredArticles.slice(1);
    const base = customLeadSpotlight ? filteredArticles : filteredArticles.slice(1);
    if (pinnedDispatches.length === 0) return base;
    const pinnedSet = new Set(pinnedDispatches.map((p) => p.id));
    return [...pinnedDispatches, ...base.filter((a) => !pinnedSet.has(a.id))];
  })();

  const calendarSource: FestivalEvent[] =
    Array.isArray(festivalsAwards) && festivalsAwards.length > 0
      ? festivalsAwards.map((f) => ({
          name: f.name,
          dates: f.dates,
          location: f.location,
          category: f.category === "Awards" ? "Awards" : "Festival",
          topAward: f.topAward,
          status:
            f.status === "Active" || f.status === "Concluded" ? f.status : "Upcoming",
          year: Number(f.year) || 2026,
        }))
      : FESTIVAL_CALENDAR;
  const availableYears = Array.from(new Set(calendarSource.map((f) => f.year))).sort((a, b) => a - b);
  const filteredCalendar =
    selectedYear === "all"
      ? calendarSource
      : calendarSource.filter((f) => f.year === selectedYear);

  return (
    <div className="animate-fade-in space-y-16">
      {/* ─── MASTHEAD HEADER ─── */}
      <div className="border-b border-[#2A2A2A] pb-6 text-center max-w-4xl mx-auto">
        <span className="kicker text-accent tracking-[0.25em] mb-2 block uppercase font-bold text-xs">
          International Circuit & Awards Season
        </span>
        <h1 className="masthead-title text-4xl md:text-6xl text-white font-black mb-3 tracking-tight">
          Festivals & Awards
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-normal">
          Premier dispatches from Cannes, Venice, and Busan, coupled with rigorous Academy Awards forecasts, BAFTA analysis, and Golden Globes coverage.
        </p>
        <div className="mag-rule bg-accent mx-auto mt-6" />
      </div>

      {/* ─── SOW NAVIGATION TABS (Oscars, BAFTA, Golden Globes, Busan, Other) ─── */}
      <div className="bg-[#F9F7F4] border border-[#DDD9D0] p-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "all", label: "All Circuit Stories" },
            { key: "festival-and-awards", label: "Festival and Awards" },
            { key: "special-mention", label: "Special Mention" },
            { key: "oscars", label: "The Oscars" },
            { key: "bafta", label: "BAFTA Awards" },
            { key: "golden-globes", label: "Golden Globes" },
            { key: "busan", label: "Busan (BIFF)" },
            { key: "other-festivals", label: "Cannes, Venice & World Festivals" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedPillar(tab.key)}
              className={`kicker text-xs px-3.5 py-1.5 transition-colors uppercase ${
                selectedPillar === tab.key
                  ? "bg-[#0E0E0E] text-white font-bold"
                  : "bg-white border border-[#DDD9D0] text-[#666] hover:text-black hover:border-black"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Festival News vs Awards News Toggle */}
        <div className="flex items-center gap-1 bg-white border border-[#DDD9D0] p-1">
          <button
            onClick={() => setSelectedType("all")}
            className={`kicker text-[11px] px-2.5 py-1 uppercase ${
              selectedType === "all" ? "bg-[#0E0E0E] text-white" : "text-[#777] hover:text-black"
            }`}
          >
            All News
          </button>
          <button
            onClick={() => setSelectedType("festivals")}
            className={`kicker text-[11px] px-2.5 py-1 uppercase ${
              selectedType === "festivals" ? "bg-[#0E0E0E] text-white" : "text-[#777] hover:text-black"
            }`}
          >
            Festival News
          </button>
          <button
            onClick={() => setSelectedType("awards")}
            className={`kicker text-[11px] px-2.5 py-1 uppercase ${
              selectedType === "awards" ? "bg-[#0E0E0E] text-white" : "text-[#777] hover:text-black"
            }`}
          >
            Awards News
          </button>
        </div>
      </div>

      {/* ─── 1. CUSTOM ADMIN AWARD SPOTLIGHT (if configured) OR LEAD ARTICLE ─── */}
      {!isFiltered && customLeadSpotlight ? (
        <section
          onClick={() => {
            if (customLeadSpotlight.articleSlug) {
              const found = articles.find((a) => a.slug === customLeadSpotlight.articleSlug);
              if (found) {
                onSelectArticle(found);
                return;
              }
              onNavigate(`festivals-awards/${customLeadSpotlight.articleSlug}`);
            }
          }}
          className={`group border border-[#DDD9D0] bg-[#0E0E0E] text-white overflow-hidden card-hover-lift ${
            customLeadSpotlight.articleSlug ? "cursor-pointer" : ""
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto overflow-hidden relative min-h-[350px] bg-[#141414]">
              {customLeadSpotlight.image && (
                <img
                  src={customLeadSpotlight.image}
                  alt={customLeadSpotlight.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
                />
              )}
              <div className="absolute top-4 left-4 bg-accent text-black font-bold kicker px-3 py-1 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" /> {customLeadSpotlight.badge || "Awards Spotlight"}
              </div>
            </div>
            <div className="lg:col-span-5 p-6 sm:p-8 md:p-10 lg:p-12 flex flex-col justify-center border-t lg:border-t-0 lg:border-l border-[#222]">
              <span className="kicker text-accent text-xs mb-2 sm:mb-3 block">
                {customLeadSpotlight.subtitle || "Awards Season Intelligence"}
              </span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl md:text-4xl lg:text-5xl leading-tight mb-3 sm:mb-4 group-hover:text-accent transition-colors break-words line-clamp-3">
                {customLeadSpotlight.title}
              </h2>
              <p className="font-serif text-[#AAA] text-sm sm:text-base leading-relaxed line-clamp-3 mb-4 sm:mb-6">
                {customLeadSpotlight.summary}
              </p>
              <div className="pt-4 border-t border-[#222] flex items-center justify-between text-xs kicker text-[#CCC]">
                <span>{customLeadSpotlight.authorName ? `By ${customLeadSpotlight.authorName}` : "Planet of Films Awards Desk"}</span>
                {customLeadSpotlight.articleSlug && (
                  <span className="text-accent font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    Read Dispatch →
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : leadHero ? (
        <section
          onClick={() => onSelectArticle(leadHero)}
          className="group cursor-pointer border border-[#DDD9D0] bg-[#0E0E0E] text-white overflow-hidden card-hover-lift"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto overflow-hidden relative min-h-[350px]">
              <img
                src={leadHero.image}
                alt={leadHero.title}
                className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
              />
              <div className="absolute top-4 left-4 bg-accent text-black font-bold kicker px-3 py-1 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" /> Awards Spotlight
              </div>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-8 md:p-10 lg:p-12 flex flex-col justify-center border-t lg:border-t-0 lg:border-l border-[#222]">
              <span className="kicker text-accent text-xs mb-2 sm:mb-3 block">
                {leadHero.subcategory || "Awards Season Intelligence"}
              </span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl md:text-4xl lg:text-5xl leading-tight mb-3 sm:mb-4 group-hover:text-accent transition-colors break-words line-clamp-3">
                {leadHero.title}
              </h2>
              <p className="font-serif text-[#AAA] text-sm sm:text-base leading-relaxed line-clamp-3 mb-4 sm:mb-6">
                {leadHero.summary}
              </p>
              <div className="pt-4 border-t border-[#222] flex items-center justify-between text-xs kicker text-[#CCC]">
                <span>By {getAuthorName(leadHero.authorId)}</span>
                <span className="text-accent font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Read Dispatch →
                </span>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="border border-[#2A2A2A] bg-[#121216] p-8 text-center space-y-3">
          <p className="font-serif text-[#DDD9D0] text-base">
            No articles matched this Festival / Award filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedPillar("all");
              setSelectedType("all");
            }}
            className="bg-accent text-black kicker text-xs font-bold uppercase px-4 py-2 cursor-pointer"
          >
            Show All Circuit Stories
          </button>
        </div>
      )}

      {/* ─── 2. FESTIVAL CALENDAR COMPONENT (SOW FEATURE) ─── */}
      <section className="bg-[#0E0E0E] text-white p-8 md:p-12 border border-[#222] space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#222] pb-6 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-5 h-5 text-accent" />
              <span className="kicker text-accent text-xs uppercase tracking-widest font-bold">
                International Circuit Schedule
              </span>
            </div>
            <h2 className="font-display font-bold italic text-3xl md:text-4xl text-white">
              Global Film Festival Calendar
            </h2>
          </div>

          {/* Archive year selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="kicker text-xs text-[#CCC] flex items-center gap-1">
              <Filter className="w-3 h-3" /> Season:
            </span>
            <button
              onClick={() => setSelectedYear("all")}
              className={`kicker text-xs px-3 py-1 border transition-colors ${
                selectedYear === "all"
                  ? "bg-accent text-black font-bold border-accent"
                  : "bg-transparent text-white border-[#333] hover:border-white"
              }`}
            >
              All
            </button>
            {availableYears.map((yr) => (
              <button
                key={yr}
                onClick={() => setSelectedYear(yr)}
                className={`kicker text-xs px-3 py-1 border transition-colors ${
                  selectedYear === yr
                    ? "bg-accent text-black font-bold border-accent"
                    : "bg-transparent text-white border-[#333] hover:border-white"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCalendar.map((fest) => (
            <div
              key={fest.name}
              className="border border-[#222] bg-[#141414] p-5 card-hover-lift flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span
                    className={`kicker text-[10px] px-2 py-0.5 uppercase font-bold ${
                      fest.status === "Active"
                        ? "bg-green-600 text-white"
                        : fest.status === "Upcoming"
                        ? "bg-accent text-black"
                        : "bg-[#2A2A2A] text-[#DDD9D0]"
                    }`}
                  >
                    {fest.status}
                  </span>
                  <span className="kicker text-[#CCC] text-[10px] uppercase">{fest.category}</span>
                </div>

                <h3 className="font-display font-bold text-xl text-white mb-2 leading-tight">
                  {fest.name}
                </h3>
                <p className="font-serif italic text-xs text-[#AAA] mb-3 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-accent flex-shrink-0" /> {fest.location}
                </p>
                <p className="font-mono text-xs text-[#DDD] mb-3">
                  {fest.dates}
                </p>
              </div>

              <div className="pt-3 border-t border-[#222] flex items-center justify-between text-[11px] kicker">
                <span className="text-[#CCC]">Grand Prize:</span>
                <span className="text-accent font-bold">{fest.topAward}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── 3. AWARDS COVERAGE & SPOTLIGHT FEED ─── */}
      <section className="space-y-8">
        <div className="border-b border-[#333] pb-3 flex items-center justify-between">
          <h2 className="font-display font-bold italic text-3xl text-white">
            Circuit Dispatches & Reviews
          </h2>
          <span className="kicker text-[#CCC]">{feedStories.length} Stories</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {feedStories.map((art) => (
            <div
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="group cursor-pointer border border-[#DDD9D0] bg-white p-5 flex flex-col justify-between card-hover-lift"
            >
              <div>
                <div className="w-full aspect-[16/9] hover-image-zoom bg-[#222] overflow-hidden mb-4">
                  <img src={art.image} alt={art.title} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <span className="kicker text-accent text-xs mb-1.5 block">
                  {art.subcategory || "Festival Circuit"}
                </span>
                <h3 className="font-display font-bold text-xl text-[#0E0E0E] headline-hover leading-tight mb-2">
                  {art.title}
                </h3>
                <p className="font-serif text-[#666] text-xs line-clamp-3 leading-relaxed mb-4">
                  {art.summary}
                </p>
              </div>
              <div className="pt-3 border-t border-[#F0ECE1] flex items-center justify-between text-[11px] kicker text-[#AAA]">
                <span>{getAuthorName(art.authorId)}</span>
                <span>{new Date(art.publishDate).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
