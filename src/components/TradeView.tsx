// src/components/TradeView.tsx
// Comprehensive Box Office & Trade Hub satisfying all SOW requirements:
// Trade News, Box Office Updates, Box Office Widget, Industry Analysis,
// Market Reports, Trending Stories, Related Content Modules, and Sidebar Recommendations.

import React, { useState } from "react";
import { Article, Author, BoxOfficeRegion, HomePageConfig } from "../types";
import { TrendingUp, BarChart2, DollarSign, Globe2, ArrowUpRight, ArrowDownRight, Building2, ChevronRight, Award } from "lucide-react";
import { matchesWpCategoryFilter } from "../lib/wpCategories";
import { BOX_OFFICE_REGIONS, DEFAULT_HOME_CONFIG, mergeHomeConfig } from "../lib/homeConfigDefaults";

const TRADE_FILTERS = [
  { key: "all", label: "All Trade" },
  { key: "POF Trade", label: "POF Trade" },
  { key: "Box Office", label: "Box Office" },
  { key: "Top Trade News", label: "Top Trade News" },
  { key: "Uncategorized", label: "Uncategorized" },
];

interface TradeViewProps {
  articles: Article[];
  authors: Author[];
  homeConfig?: HomePageConfig | null;
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

interface BoxOfficeRow {
  rank: number;
  title: string;
  weekendGross: string;
  totalGross: string;
  change: string;
  isPositive: boolean;
  studio: string;
  weeksOut: number;
}

const BOX_OFFICE_DOMESTIC: BoxOfficeRow[] = [
  { rank: 1, title: "Dune: Part Two", weekendGross: "$82.5M", totalGross: "$282.1M", change: "-34%", isPositive: false, studio: "Warner Bros.", weeksOut: 3 },
  { rank: 2, title: "Kung Fu Panda 4", weekendGross: "$57.9M", totalGross: "$107.7M", change: "+4%", isPositive: true, studio: "Universal", weeksOut: 2 },
  { rank: 3, title: "Godzilla x Kong: The New Empire", weekendGross: "$31.4M", totalGross: "$135.0M", change: "-42%", isPositive: false, studio: "Warner Bros.", weeksOut: 4 },
  { rank: 4, title: "Civil War", weekendGross: "$25.7M", totalGross: "$68.2M", change: "+15%", isPositive: true, studio: "A24", weeksOut: 2 },
  { rank: 5, title: "Challengers", weekendGross: "$15.0M", totalGross: "$50.1M", change: "-18%", isPositive: false, studio: "MGM / Amazon", weeksOut: 3 },
];

const BOX_OFFICE_INTERNATIONAL: BoxOfficeRow[] = [
  { rank: 1, title: "Dune: Part Two", weekendGross: "$104.2M", totalGross: "$412.0M", change: "-28%", isPositive: false, studio: "Warner Bros.", weeksOut: 3 },
  { rank: 2, title: "Godzilla x Kong", weekendGross: "$48.0M", totalGross: "$210.5M", change: "-35%", isPositive: false, studio: "Warner Bros.", weeksOut: 4 },
  { rank: 3, title: "Kung Fu Panda 4", weekendGross: "$39.6M", totalGross: "$168.4M", change: "+10%", isPositive: true, studio: "Universal", weeksOut: 2 },
  { rank: 4, title: "Stree 2 (India/Overseas)", weekendGross: "$22.1M", totalGross: "$98.6M", change: "+24%", isPositive: true, studio: "Maddock Films", weeksOut: 3 },
  { rank: 5, title: "The Boy and the Heron", weekendGross: "$14.5M", totalGross: "$172.0M", change: "-12%", isPositive: false, studio: "Toho / GKIDS", weeksOut: 8 },
];

export default function TradeView({
  articles,
  authors,
  homeConfig,
  onSelectArticle,
  onNavigate,
}: TradeViewProps) {
  const [activeRegion, setActiveRegion] = useState<BoxOfficeRegion>("usa");
  const [activeMarket, setActiveMarket] = useState<string>("all");
  const cfg = mergeHomeConfig(homeConfig);

  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name ?? "Trade Analyst";

  // Filter trade articles (supports multi-section checkbox placement + WP trade categories)
  const tradePool = articles.filter(
    (a) =>
      a.category === "trade" ||
      a.sections?.includes("trade") ||
      a.subcategory?.toLowerCase().includes("trade") ||
      a.subcategory?.toLowerCase().includes("box") ||
      a.title.toLowerCase().includes("box office")
  );

  const basePool = tradePool.length >= 8 ? tradePool : articles;
  const marketMatched =
    activeMarket === "all"
      ? basePool
      : articles.filter((a) => matchesWpCategoryFilter(a, activeMarket));
  const pool = marketMatched.length > 0 ? marketMatched : basePool;

  // 1. Lead Trade News
  const leadTrade = pool[0];

  // 2. Box Office Updates
  const boxOfficeUpdates = pool.slice(1, 4);

  // 3. Industry Analysis
  const industryAnalysis = pool.slice(4, 7);

  // 4. Market Reports
  const marketReports = pool.slice(7, 10);

  // 5. Trending Trade Stories
  const trendingTrade = pool.slice(10, 15);

  const activeRegionRows =
    cfg.boxOffice.regionalLeaderboards?.[activeRegion] ||
    (activeRegion === "usa"
      ? cfg.boxOffice.leaderboard
      : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards?.[activeRegion]) ||
    BOX_OFFICE_DOMESTIC.map((r) => ({
      rank: r.rank,
      title: r.title,
      distributor: r.studio,
      weekend: r.weekendGross,
      domestic: r.totalGross,
      worldwide: r.totalGross,
      change: r.change,
      isPositive: r.isPositive,
    }));

  return (
    <div className="animate-fade-in space-y-16">
      {/* ─── MASTHEAD HEADER ─── */}
      <div className="border-b border-[#2A2A2A] pb-6 text-center max-w-4xl mx-auto">
        <span className="kicker text-accent tracking-[0.25em] mb-2 block uppercase font-bold text-xs">
          Financial Intelligence & Industry Analytics
        </span>
        <h1 className="masthead-title text-4xl md:text-6xl text-white font-black mb-3 tracking-tight">
          Box Office &amp; Film Trade
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-2xl mx-auto leading-relaxed font-normal">
          Theatrical grosses, studio balance sheets, streaming market valuations, international co-productions, and territorial distribution analytics.
        </p>
        <div className="mag-rule bg-accent mx-auto mt-6" />
      </div>

      {/* ─── CATEGORY FILTER BAR (POF TRADE) ─── */}
      <div className="bg-[#F9F7F4] border border-[#DDD9D0] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TRADE_FILTERS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveMarket(tab.key)}
              className={`kicker text-xs px-3.5 py-1.5 transition uppercase cursor-pointer ${
                activeMarket === tab.key
                  ? "bg-[#0E0E0E] text-white font-bold"
                  : "bg-white border border-[#DDD9D0] text-[#666] hover:text-black hover:border-black"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="kicker text-[11px] text-[#CCC]">
          {marketMatched.length} Reports
        </span>
      </div>

      {/* ─── 1. LEAD TRADE STORY + BOX OFFICE WIDGET (TWO-COLUMN HERO) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Lead Trade Story (Spans 7) */}
        {leadTrade && (
          <div
            onClick={() => onSelectArticle(leadTrade)}
            className="lg:col-span-7 group cursor-pointer border border-[#DDD9D0] bg-[#0E0E0E] text-white p-6 md:p-8 flex flex-col justify-between card-hover-lift"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="kicker text-accent text-xs uppercase tracking-wider bg-[#1A1A1A] px-3 py-1 border border-[#333]">
                  Lead Trade Dispatch
                </span>
                <span className="kicker text-[#888] text-xs">
                  {new Date(leadTrade.publishDate).toLocaleDateString()}
                </span>
              </div>

              <div className="w-full aspect-[16/9] hover-image-zoom bg-[#222] overflow-hidden mb-6">
                <img
                  src={leadTrade.image}
                  alt={leadTrade.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
                />
              </div>

              <h2 className="font-display font-bold text-2xl md:text-4xl text-white group-hover:text-accent transition-colors leading-tight mb-4">
                {leadTrade.title}
              </h2>
              <p className="font-serif text-[#AAA] text-sm md:text-base leading-relaxed line-clamp-3 mb-6">
                {leadTrade.summary}
              </p>
            </div>

            <div className="pt-4 border-t border-[#222] flex items-center justify-between">
              <span className="font-serif italic text-sm text-[#CCC]">
                Report by {getAuthorName(leadTrade.authorId)}
              </span>
              <span className="flex items-center gap-1.5 kicker text-accent font-bold group-hover:translate-x-1 transition-transform">
                Read Trade Analysis <ChevronRight className="w-4 h-4" />
              </span>
            </div>
          </div>
        )}

        {/* Right: BOX OFFICE WIDGET (Spans 5) */}
        <div className="lg:col-span-5 border border-[#DDD9D0] bg-white p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="border-b border-[#DDD9D0] pb-3 mb-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart2 className="w-5 h-5 text-accent" />
                  <h3 className="font-sans font-bold text-base uppercase tracking-wider text-[#0E0E0E]">
                    Box Office Tracker
                  </h3>
                </div>
                <span className="kicker text-[10px] text-[#666] uppercase">
                  {BOX_OFFICE_REGIONS.find((r) => r.key === activeRegion)?.label} Chart
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1 bg-[#F3F0E8] p-1 rounded">
                {BOX_OFFICE_REGIONS.map((reg) => (
                  <button
                    key={reg.key}
                    type="button"
                    onClick={() => setActiveRegion(reg.key)}
                    className={`kicker text-[10px] px-2.5 py-1 transition-colors uppercase cursor-pointer ${
                      activeRegion === reg.key
                        ? "bg-[#0E0E0E] text-white font-bold"
                        : "text-[#666] hover:text-black"
                    }`}
                  >
                    {reg.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="kicker text-[#888] text-[11px] mb-4">
              Weekend Estimates & Cume Grosses ({BOX_OFFICE_REGIONS.find((r) => r.key === activeRegion)?.label} Box Office)
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EAE6DE] text-[#999] kicker">
                    <th className="py-2 font-normal">#</th>
                    <th className="py-2 font-normal">Title &amp; Studio</th>
                    <th className="py-2 font-normal text-right">Weekend</th>
                    <th className="py-2 font-normal text-right">
                      {BOX_OFFICE_REGIONS.find((r) => r.key === activeRegion)?.localColLabel || "Total Cume"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F0E8]">
                  {activeRegionRows.map((row, idx) => (
                    <tr key={`${row.rank}-${idx}`} className="hover:bg-[#F9F7F4] transition-colors">
                      <td className="py-3 font-mono font-bold text-[#0E0E0E]">{row.rank || idx + 1}</td>
                      <td className="py-3 pr-2">
                        <span className="font-sans font-bold text-[#0E0E0E] block leading-tight">
                          {row.title}
                        </span>
                        <span className="text-[10px] kicker text-[#888]">{row.distributor}</span>
                      </td>
                      <td className="py-3 text-right">
                        <span className="font-mono font-bold text-[#0E0E0E] block">{row.weekend}</span>
                        <span
                          className={`text-[10px] kicker inline-flex items-center ${
                            row.isPositive ? "text-green-600" : "text-neutral-500"
                          }`}
                        >
                          {row.isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {row.change}
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-accent">
                        {row.domestic}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#DDD9D0] flex items-center justify-between text-[11px] kicker text-[#888]">
            <span>Updated Every Monday 10:00 AM EST</span>
            <span className="text-accent font-bold cursor-pointer hover:underline" onClick={() => onNavigate("trade")}>
              Full Breakdown →
            </span>
          </div>
        </div>
      </div>

      {/* ─── 2. BOX OFFICE UPDATES (THREE-CARD STRIP) ─── */}
      <section className="space-y-6">
        <div className="border-b border-[#333] pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-accent" />
            <h2 className="font-display font-bold italic text-3xl text-white">
              Box Office Updates & Records
            </h2>
          </div>
          <span className="kicker text-[#CCC]">Global Theatrical Trends</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {boxOfficeUpdates.map((art) => (
            <div
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="group cursor-pointer border border-[#DDD9D0] bg-white p-5 card-hover-lift flex flex-col justify-between"
            >
              <div>
                <div className="w-full aspect-[16/9] hover-image-zoom bg-[#222] overflow-hidden mb-4">
                  <img src={art.image} alt={art.title} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <span className="kicker text-accent text-[11px] mb-1.5 block">Box Office Analysis</span>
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

      {/* ─── 3. INDUSTRY ANALYSIS & MARKET REPORTS ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left Column: Industry Analysis & Market Reports (Spans 8) */}
        <div className="lg:col-span-8 space-y-12">
          {/* Industry Analysis Section */}
          <div className="space-y-6">
            <div className="border-b border-[#333] pb-3">
              <span className="kicker text-accent mb-1 block">Studio Economics</span>
              <h2 className="font-display font-bold italic text-3xl text-white">
                Industry Analysis & Executive Strategies
              </h2>
            </div>

            <div className="space-y-6">
              {industryAnalysis.map((art) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="group cursor-pointer p-5 border border-[#DDD9D0] bg-white card-hover-lift flex flex-col sm:flex-row gap-5 items-center"
                >
                  <div className="w-full sm:w-48 aspect-[16/10] hover-image-zoom bg-[#222] flex-shrink-0 overflow-hidden">
                    <img src={art.image} alt={art.title} className="w-full h-full object-cover" loading="lazy" />
                  </div>
                  <div className="flex-1">
                    <span className="kicker text-accent text-xs mb-1 block">Strategy Report</span>
                    <h3 className="font-display font-bold text-2xl text-[#0E0E0E] headline-hover leading-tight mb-2">
                      {art.title}
                    </h3>
                    <p className="font-serif text-[#666] text-xs line-clamp-2 leading-relaxed mb-3">
                      {art.summary}
                    </p>
                    <span className="kicker text-[#AAA] text-xs">{new Date(art.publishDate).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Market Reports Section */}
          <div className="space-y-6">
            <div className="border-b border-[#333] pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe2 className="w-5 h-5 text-accent" />
                <h2 className="font-display font-bold italic text-3xl text-white">
                  Regional Market Reports
                </h2>
              </div>
              <span className="kicker text-[#CCC]">Territory Growth</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {marketReports.map((art, idx) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="group cursor-pointer border border-[#DDD9D0] bg-[#F9F7F4] p-5 card-hover-lift flex flex-col justify-between"
                >
                  <div>
                    <span className="kicker text-[#0E0E0E] bg-white border border-[#DDD9D0] px-2.5 py-0.5 text-[10px] uppercase font-bold inline-block mb-3">
                      {idx === 0 ? "North America" : idx === 1 ? "Asia-Pacific & India" : idx === 2 ? "Europe / EMEA" : "Latin America"}
                    </span>
                    <h4 className="font-display font-bold text-lg text-[#0E0E0E] headline-hover leading-tight mb-2">
                      {art.title}
                    </h4>
                    <p className="font-serif text-[#666] text-xs line-clamp-3 leading-relaxed mb-4">
                      {art.summary}
                    </p>
                  </div>
                  <span className="kicker text-accent text-xs font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    Read Market Dossier →
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Trending Stories & Studio Index Sidebar (Spans 4) */}
        <aside className="lg:col-span-4 space-y-10">
          {/* Trending Trade Stories */}
          <div className="border border-[#DDD9D0] bg-white p-6 space-y-5">
            <div className="border-b border-[#DDD9D0] pb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-accent" />
              <h3 className="font-sans font-bold text-base uppercase tracking-wider text-[#0E0E0E]">
                Trending Trade Stories
              </h3>
            </div>

            <div className="space-y-4">
              {trendingTrade.map((art, idx) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="group cursor-pointer flex items-start gap-4 pb-3 border-b border-[#F0ECE1] last:border-0"
                >
                  <span className="font-display font-black text-2xl text-accent/60 leading-none group-hover:text-accent transition-colors">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="font-display font-bold text-sm text-[#0E0E0E] headline-hover leading-tight mb-1">
                      {art.title}
                    </h4>
                    <span className="kicker text-[10px] text-[#AAA]">{new Date(art.publishDate).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Studio Market Share Widget (CMS-Managed) */}
          <div className="bg-[#0E0E0E] text-white p-6 space-y-5">
            <div className="border-b border-[#222] pb-3 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-accent" />
              <h3 className="font-display font-bold text-lg text-white">
                {cfg.boxOffice.studioMarketShareTitle || "Studio Market Share (2025–26)"}
              </h3>
            </div>

            <div className="space-y-3 font-sans text-xs">
              {(cfg.boxOffice.studioMarketShare && cfg.boxOffice.studioMarketShare.length > 0
                ? cfg.boxOffice.studioMarketShare
                : DEFAULT_HOME_CONFIG.boxOffice.studioMarketShare || []
              ).map((s) => {
                const numericPct = Math.min(100, Math.max(0, parseFloat(String(s.share || "0").replace(/[^0-9.]/g, "")) || 0));
                return (
                  <div key={s.studio} className="border-b border-[#222] pb-2 last:border-0">
                    <div className="flex justify-between items-center mb-1 gap-2">
                      <span className="text-[#CCC] truncate">{s.studio}</span>
                      <span className="font-mono font-bold text-accent whitespace-nowrap">
                        {s.share}{s.gross ? <span className="text-[#AAA] font-normal ml-1.5">({s.gross})</span> : null}
                      </span>
                    </div>
                    <div className="w-full bg-[#222] h-1 overflow-hidden">
                      <div className="bg-accent h-full" style={{ width: `${numericPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
