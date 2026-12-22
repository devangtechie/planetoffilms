// src/components/admin/WpHomeContentEditor.tsx
// Full Home Page Content Editor: lets Admins/Editors customize every section, heading, subtitle,
// image override, pinned stories, ticker items, hot topics, box office leaderboard, OTT pills,
// festival circuits, newsletter copy, calendar strip, custom banner, and section order/visibility.

import React, { useEffect, useState } from "react";
import { MEDIA_ACCEPT_ATTR, isVideoUrl } from "../../lib/mediaAccept";
import {
  Save,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Image as ImageIcon,
  Layout,
  CheckCircle2,
  Search,
  Edit3,
  Eye,
  EyeOff,
  Monitor,
  List,
  X,
  Trophy,
  Film,
  Flame,
  Mail,
  Tv,
  Calendar,
  Sparkles,
} from "lucide-react";
import { Article, BoxOfficeRegion, HomePageConfig } from "../../types";
import {
  BOX_OFFICE_REGIONS,
  DEFAULT_HOME_CONFIG,
  HOME_SECTION_LABELS,
  mergeHomeConfig,
} from "../../lib/homeConfigDefaults";
import { fetchAdminPosts, uploadMedia } from "../../lib/api";

interface WpHomeContentEditorProps {
  homeConfig: HomePageConfig;
  articles: Article[];
  onSaveHomeConfig: (cfg: HomePageConfig) => Promise<HomePageConfig | null>;
  onOpenMediaPicker: (onPicked: (url: string) => void) => void;
  onRefreshLibrary: () => Promise<void> | void;
}

const EDITOR_SECTIONS = [
  { id: "layout", label: "Order & Visibility" },
  { id: "articles", label: "Articles per Section" },
  { id: "hero", label: "1. Hero Carousel" },
  { id: "ticker", label: "2. Live Wire Ticker" },
  { id: "highlights", label: "3. Curated Highlights" },
  { id: "trending", label: "4. Trending & Hot Topics" },
  { id: "features", label: "5. Feature Stories" },
  { id: "boxOffice", label: "6. Box Office Table" },
  { id: "ott", label: "7. OTT Releases" },
  { id: "latest", label: "8. Latest, Poll & Wire" },
  { id: "festivals", label: "9. Festivals & Awards" },
  { id: "hiddenGems", label: "10. Hidden Gems" },
  { id: "webStories", label: "11. Web Stories Section" },
  { id: "reviews", label: "12. Reviews & Analysis" },
  { id: "newsletter", label: "13. Newsletter Section" },
  { id: "calendar", label: "14. Horizon Calendar" },
  { id: "customBanner", label: "15. Custom Promo Banner" },
];

export default function WpHomeContentEditor({
  homeConfig,
  articles,
  onSaveHomeConfig,
  onOpenMediaPicker,
  onRefreshLibrary,
}: WpHomeContentEditorProps) {
  const [draft, setDraft] = useState<HomePageConfig>(() => mergeHomeConfig(homeConfig));
  const [viewMode, setViewMode] = useState<"visual" | "classic">("visual");
  const [activeGroup, setActiveGroup] = useState("layout");
  const [visualSelectedSection, setVisualSelectedSection] = useState<string | null>("hero");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [errorNotice, setErrorNotice] = useState("");
  const [boxOfficeEditRegion, setBoxOfficeEditRegion] = useState<BoxOfficeRegion>("usa");
  const [knownArticlesMap, setKnownArticlesMap] = useState<Record<string, Article>>({});

  useEffect(() => {
    setDraft(mergeHomeConfig(homeConfig));
  }, [homeConfig]);

  useEffect(() => {
    setKnownArticlesMap((prev) => {
      const next = { ...prev };
      for (const a of articles) next[a.id] = a;
      for (const a of homeConfig?.resolvedPinnedArticles || []) {
        if (a?.id) next[a.id] = a;
      }
      return next;
    });
  }, [articles, homeConfig?.resolvedPinnedArticles]);

  const registerKnownArticles = (list: Article[]) => {
    setKnownArticlesMap((prev) => {
      const next = { ...prev };
      for (const a of list) {
        if (a?.id) next[a.id] = a;
      }
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSavedNotice("");
    setErrorNotice("");
    try {
      const saved = await onSaveHomeConfig(draft);
      if (saved) {
        setDraft(mergeHomeConfig(saved));
        setSavedNotice("Home Page content saved and live on website.");
      } else {
        setErrorNotice("Could not save Home Page changes.");
      }
    } catch (err: any) {
      setErrorNotice(err?.message || "Could not save Home Page changes.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!confirm("Reset all Home Page headings, tables, and section order to factory defaults?")) {
      return;
    }
    const fresh = mergeHomeConfig(DEFAULT_HOME_CONFIG);
    setDraft(fresh);
    setSavedNotice("Loaded defaults — click Save All Changes to publish.");
  };

  const uploadImageField = async (file: File | null, onUrl: (url: string) => void) => {
    if (!file) return;
    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await uploadMedia(String(reader.result || ""), file.name);
        if (res?.url) {
          onUrl(res.url);
          await onRefreshLibrary();
        } else {
          alert(res?.error || "Image upload failed.");
        }
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const getEnabledFlag = (key: string): boolean => {
    return (draft as any)[key]?.enabled !== false;
  };

  const setEnabledFlag = (key: string, val: boolean) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...((prev as any)[key] || {}), enabled: val },
    }));
  };

  const moveOrder = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.sectionOrder.length) return;
    const next = [...draft.sectionOrder];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setDraft({ ...draft, sectionOrder: next });
  };

  const resolvePreviewArticles = (pinnedIds: string[] = [], count = 3, predicate?: (a: Article) => boolean): Array<{ article: Article; isPinned: boolean }> => {
    const out: Array<{ article: Article; isPinned: boolean }> = [];
    const seen = new Set<string>();
    for (const id of pinnedIds) {
      const a = knownArticlesMap[id] || articles.find((x) => x.id === id);
      if (a && !seen.has(a.id)) {
        seen.add(a.id);
        out.push({ article: a, isPinned: true });
      }
    }
    const published = articles.filter((a) => !a.status || a.status === "published");
    const preferred = predicate ? published.filter(predicate) : published;
    for (const a of [...preferred, ...published]) {
      if (out.length >= count) break;
      if (!seen.has(a.id)) {
        seen.add(a.id);
        out.push({ article: a, isPinned: false });
      }
    }
    return out.slice(0, count);
  };

  const openVisualEdit = (sectionKey: string) => {
    setVisualSelectedSection(sectionKey);
  };

  const renderVisualSectionCard = (sectionKey: string, orderIdx: number) => {
    const isEnabled = getEnabledFlag(sectionKey);
    const isSelected = visualSelectedSection === sectionKey;
    const isCustomBanner = sectionKey === "customBanner";
    const sectionTitle = isCustomBanner ? "Custom Promo Banner" : (HOME_SECTION_LABELS[sectionKey] || sectionKey);

    const previewItems = (() => {
      if (sectionKey === "hero") return resolvePreviewArticles(draft.hero.pinnedArticleIds, 3);
      if (sectionKey === "highlights") return resolvePreviewArticles(draft.highlights.articleIds, 2);
      if (sectionKey === "trending") return resolvePreviewArticles(draft.trending.pinnedArticleIds, 4, (a) => Boolean(a.isTrending));
      if (sectionKey === "features") return resolvePreviewArticles(draft.features.pinnedArticleIds, 3, (a) => a.category === "features" || Boolean(a.isEditorPick));
      if (sectionKey === "boxOffice") return resolvePreviewArticles(draft.boxOffice.pinnedArticleIds, 3, (a) => a.category === "trade");
      if (sectionKey === "latest") return resolvePreviewArticles(draft.latest.pinnedArticleIds, 4);
      if (sectionKey === "festivals") return resolvePreviewArticles(draft.festivals.pinnedArticleIds, 3, (a) => a.category === "festivals-awards");
      if (sectionKey === "hiddenGems") return resolvePreviewArticles(draft.hiddenGems.pinnedArticleIds, 4, (a) => a.category === "movie-analysis" || a.category === "features");
      if (sectionKey === "reviews") return resolvePreviewArticles(draft.reviews.pinnedArticleIds, 3, (a) => a.title.toLowerCase().includes("review"));
      if (sectionKey === "analysis") return resolvePreviewArticles(draft.analysis.pinnedArticleIds, 3, (a) => a.category === "movie-analysis");
      return [];
    })();

    const activeBoRows =
      draft.boxOffice.regionalLeaderboards?.[boxOfficeEditRegion] ||
      (boxOfficeEditRegion === "usa"
        ? draft.boxOffice.leaderboard
        : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards?.[boxOfficeEditRegion]) ||
      [];

    return (
      <div
        key={`${sectionKey}_${orderIdx}`}
        onClick={() => openVisualEdit(sectionKey)}
        className={`group relative rounded-sm transition-all cursor-pointer border-2 ${
          isSelected
            ? "border-[#2271B1] ring-2 ring-[#2271B1]/25 shadow-md"
            : isEnabled
              ? "border-transparent hover:border-[#2271B1]/60 shadow-sm"
              : "border-dashed border-[#8C8F94] opacity-60 hover:opacity-90"
        }`}
      >
        {/* Visual Builder Floating Control Header Bar */}
        <div
          className={`px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
            isSelected ? "bg-[#2271B1] text-white" : "bg-[#1D2327] text-[#F0F0F1]"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 min-w-0">
            {!isCustomBanner && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 bg-white/15 rounded-sm font-bold">
                #{orderIdx + 1}
              </span>
            )}
            <span className="font-semibold truncate">{sectionTitle}</span>
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded-sm font-bold uppercase ${
                isEnabled ? "bg-emerald-500/20 text-emerald-200" : "bg-red-500/30 text-red-200"
              }`}
            >
              {isEnabled ? "LIVE ON HOME" : "HIDDEN"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {!isCustomBanner && (
              <>
                <button
                  type="button"
                  onClick={() => moveOrder(orderIdx, -1)}
                  disabled={orderIdx === 0}
                  title="Move Section Up"
                  className="p-1 bg-white/10 hover:bg-white/25 rounded-sm disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveOrder(orderIdx, 1)}
                  disabled={orderIdx === draft.sectionOrder.length - 1}
                  title="Move Section Down"
                  className="p-1 bg-white/10 hover:bg-white/25 rounded-sm disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setEnabledFlag(sectionKey, !isEnabled)}
              title={isEnabled ? "Hide Section" : "Show Section"}
              className="px-2 py-0.5 bg-white/10 hover:bg-white/25 rounded-sm inline-flex items-center gap-1 cursor-pointer"
            >
              {isEnabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{isEnabled ? "Hide" : "Show"}</span>
            </button>
            <button
              type="button"
              onClick={() => openVisualEdit(sectionKey)}
              className="px-2.5 py-0.5 bg-[#C5A059] hover:bg-white text-[#0E0E0E] font-bold rounded-sm inline-flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3 h-3" /> Edit Section
            </button>
          </div>
        </div>

        {/* Faithful Miniature Visual Replica of Each Homepage Section */}
        {sectionKey === "hero" && (
          <div className="bg-[#0E0E0E] text-white p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-7 space-y-2.5">
              <span className="inline-block px-2 py-0.5 bg-[#C5A059] text-[#0E0E0E] text-[10px] font-bold uppercase tracking-widest">
                {draft.hero.badgeLabel || "Lead Dispatch"}
              </span>
              <h3 className="font-display font-bold text-xl sm:text-2xl leading-tight">
                {draft.hero.customTitle?.trim() || previewItems[0]?.article.title || "Hero Top Story Headline"}
              </h3>
              <p className="text-xs text-[#AAA] line-clamp-2">
                {draft.hero.customSummary?.trim() || previewItems[0]?.article.summary || "Main homepage showcase summary appears here."}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-block px-3 py-1 bg-[#C5A059] text-[#0E0E0E] text-[10px] font-bold uppercase tracking-wider">
                  {draft.hero.readMoreLabel || "Read Full Story"} →
                </span>
                <span className="text-[10px] text-[#888] font-mono">
                  {draft.hero.maxSlides} slides · {draft.hero.autoAdvanceSec}s auto
                </span>
              </div>
            </div>
            <div className="md:col-span-5 grid grid-cols-2 gap-2">
              <div className="col-span-2 aspect-[16/9] bg-[#1A1A1E] overflow-hidden border border-[#2A2A2A] relative">
                <img
                  src={draft.hero.customImage?.trim() || previewItems[0]?.article.image || "/movie_collage.png"}
                  alt=""
                  className="w-full h-full object-cover"
                />
                {previewItems[0]?.isPinned && (
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-[#2271B1] text-white text-[9px] font-bold rounded-sm">
                    PINNED #1
                  </span>
                )}
              </div>
              {previewItems.slice(1, 3).map(({ article, isPinned }, i) => (
                <div key={article.id} className="bg-[#18181B] border border-[#2A2A2A] p-2 text-[10px]">
                  <span className="text-[#C5A059] font-bold uppercase block">
                    Slide #{i + 2} {isPinned ? "· PINNED" : "· AUTO"}
                  </span>
                  <div className="text-white font-medium line-clamp-1">{article.title}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {sectionKey === "ticker" && (
          <div className="bg-[#111] text-white px-4 py-2.5 flex items-center gap-3 overflow-hidden">
            <span className="bg-[#C5A059] text-[#0E0E0E] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0">
              {draft.ticker.label || "LIVE WIRE"}
            </span>
            <div className="flex items-center gap-4 text-xs text-[#DDD] truncate">
              {draft.ticker.customItems.length > 0 ? (
                draft.ticker.customItems.map((tk, i) => (
                  <span key={tk.id || i} className="truncate">• {tk.text || "Untitled bullet"}</span>
                ))
              ) : (
                <span className="text-[#999] italic">
                  Streaming up to {draft.ticker.maxItems} trending dispatches automatically (click Edit to add custom breaking lines)
                </span>
              )}
            </div>
          </div>
        )}

        {sectionKey === "highlights" && (
          <div className="bg-[#F9F7F4] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {previewItems.map(({ article, isPinned }, idx) => (
              <div key={article.id} className="bg-white border border-[#DDD9D0] p-3 flex gap-3 items-center">
                <img src={article.image} alt="" className="w-20 h-14 object-cover bg-[#222] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[9px] font-bold uppercase text-[#C5A059]">
                    Highlight #{idx + 1} ({isPinned ? "Pinned" : "Auto"})
                  </span>
                  <div className="font-display font-bold text-xs text-[#0E0E0E] line-clamp-2">{article.title}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {(sectionKey === "trending" || sectionKey === "features" || sectionKey === "reviews" || sectionKey === "analysis") && (
          <div className="bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE6DE] pb-2">
              <div>
                {"kicker" in (draft as any)[sectionKey] && (
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] block">
                    {(draft as any)[sectionKey].kicker}
                  </span>
                )}
                <h4 className="font-display font-bold italic text-lg text-[#0E0E0E]">
                  {(draft as any)[sectionKey].title}
                </h4>
              </div>
              {sectionKey === "trending" && (
                <div className="flex flex-wrap gap-1">
                  {draft.trending.hotTopics.slice(0, 5).map((ht, i) => (
                    <span key={i} className="px-2 py-0.5 bg-[#FAF8F5] border border-[#DDD9D0] text-[10px] font-semibold">
                      {ht.tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {previewItems.map(({ article, isPinned }) => (
                <div key={article.id} className="border border-[#EAE6DE] bg-[#FAF8F5] p-2.5 space-y-1.5">
                  <div className="aspect-[16/9] bg-[#222] overflow-hidden relative">
                    <img src={article.image} alt="" className="w-full h-full object-cover" />
                    <span className={`absolute top-1 left-1 px-1.5 py-0.5 text-[8px] font-bold uppercase ${isPinned ? "bg-[#2271B1] text-white" : "bg-black/75 text-white"}`}>
                      {isPinned ? "Pinned" : "Auto"}
                    </span>
                  </div>
                  <div className="font-display font-bold text-xs text-[#0E0E0E] line-clamp-2">{article.title}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {sectionKey === "boxOffice" && (
          <div className="bg-[#0E0E0E] text-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222] pb-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] block">
                  {draft.boxOffice.kicker}
                </span>
                <h4 className="font-display font-bold italic text-lg">{draft.boxOffice.title}</h4>
              </div>
              <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                {BOX_OFFICE_REGIONS.map((reg) => (
                  <button
                    key={reg.key}
                    type="button"
                    onClick={() => setBoxOfficeEditRegion(reg.key)}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-sm cursor-pointer ${
                      boxOfficeEditRegion === reg.key ? "bg-[#C5A059] text-black" : "bg-[#1A1A1E] text-[#AAA]"
                    }`}
                  >
                    {reg.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-[11px]">
              <div className="md:col-span-7 bg-[#141418] border border-[#222] p-2.5 space-y-1">
                {activeBoRows.slice(0, 5).map((r, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-[#222] last:border-0 py-1">
                    <span className="truncate font-semibold">#{r.rank} {r.title}</span>
                    <span className="font-mono text-[#C5A059] shrink-0">{r.weekend} · WW {r.worldwide}</span>
                  </div>
                ))}
              </div>
              <div className="md:col-span-5 bg-[#141418] border border-[#222] p-2.5 space-y-1.5">
                <div className="text-[10px] text-[#C5A059] font-bold uppercase">{draft.boxOffice.analysisHeading}</div>
                {previewItems.map(({ article, isPinned }) => (
                  <div key={article.id} className="truncate text-[#DDD]">
                    <span className="text-[9px] text-[#C5A059] mr-1">[{isPinned ? "PIN" : "AUTO"}]</span>
                    {article.title}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {sectionKey === "ott" && (
          <div className="bg-[#0E0E0E] text-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] block">
                {draft.ott.kicker}
              </span>
              <h4 className="font-display font-bold italic text-lg flex items-center gap-2">
                <Tv className="w-4 h-4 text-[#C5A059]" /> {draft.ott.title}
              </h4>
              <p className="text-[11px] text-[#AAA] line-clamp-1">{draft.ott.bannerText}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {draft.ott.platforms.map((p, i) => (
                <span key={i} className="px-2 py-0.5 border border-[#333] bg-[#18181B] text-[10px] font-semibold">
                  {p}
                </span>
              ))}
            </div>
          </div>
        )}

        {sectionKey === "latest" && (
          <div className="bg-[#FAF8F5] p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8 space-y-2">
              <div className="border-b border-[#DDD9D0] pb-1.5 flex items-center justify-between">
                <h4 className="font-display font-bold italic text-lg text-[#0E0E0E]">{draft.latest.title}</h4>
                <span className="text-[10px] font-bold text-[#C5A059] uppercase">
                  Filters: {draft.latest.showCategoryFilters ? "ON" : "OFF"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {previewItems.map(({ article, isPinned }) => (
                  <div key={article.id} className="bg-white border border-[#DDD9D0] p-2 flex gap-2 items-center">
                    <img src={article.image} alt="" className="w-12 h-10 object-cover bg-[#222] shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[8px] font-bold uppercase text-[#2271B1]">{isPinned ? "Pinned" : "Auto"}</span>
                      <div className="text-[11px] font-semibold text-[#0E0E0E] line-clamp-2">{article.title}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="md:col-span-4 space-y-2">
              <div className="bg-white border border-[#DDD9D0] p-2.5 text-[11px]">
                <div className="font-bold text-[#C5A059] text-[10px] uppercase">{draft.latest.pollKicker}</div>
                <div className="text-[#0E0E0E] font-medium">
                  Widget: {draft.latest.showPollWidget ? "Visible" : "Hidden"}
                </div>
              </div>
              <div className="bg-[#0E0E0E] text-white p-2.5 text-[11px]">
                <div className="font-bold text-[#C5A059] text-[10px] uppercase">{draft.latest.fastWireTitle}</div>
                <div className="text-[#AAA]">
                  Fast Wire: {draft.latest.showFastWire ? `${draft.latest.fastWireArticleIds.length || "Auto"} bulletins` : "Hidden"}
                </div>
              </div>
            </div>
          </div>
        )}

        {sectionKey === "festivals" && (
          <div className="bg-[#0E0E0E] text-white p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] block">
                  {draft.festivals.kicker}
                </span>
                <h4 className="font-display font-bold italic text-lg flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#C5A059]" /> {draft.festivals.title}
                </h4>
              </div>
              <div className="flex flex-wrap gap-1">
                {draft.festivals.circuits.slice(0, 5).map((c, i) => (
                  <span key={i} className="px-2 py-0.5 bg-[#1C1C22] border border-[#333] text-[10px] text-[#C5A059]">
                    {c.label}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-[#AAA] line-clamp-1">{draft.festivals.subtitle}</p>
          </div>
        )}

        {sectionKey === "hiddenGems" && (
          <div className="bg-[#121214] text-white p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] block">
                {draft.hiddenGems.kicker}
              </span>
              <h4 className="font-display font-bold italic text-lg flex items-center gap-1.5">
                <Film className="w-4 h-4 text-[#C5A059]" /> {draft.hiddenGems.title}
              </h4>
            </div>
            <span className="px-2.5 py-1 bg-[#1E1E24] border border-[#333] text-[10px] font-bold text-[#C5A059]">
              {draft.hiddenGems.rightBadge} · {previewItems.length} films
            </span>
          </div>
        )}

        {sectionKey === "webStories" && (
          <div className="bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] block">
                {draft.webStories.kicker}
              </span>
              <h4 className="font-display font-bold italic text-lg text-[#0E0E0E] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C5A059]" /> {draft.webStories.title}
              </h4>
              <p className="text-[11px] text-[#666] line-clamp-1">{draft.webStories.subtitle}</p>
            </div>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="w-10 h-16 bg-[#141416] border border-[#C5A059]/40 rounded-sm flex items-end p-1 text-[8px] text-white">
                  Story {n}
                </div>
              ))}
            </div>
          </div>
        )}

        {sectionKey === "newsletter" && (
          <div className="bg-[#0E0E0E] text-white p-5 text-center space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] inline-flex items-center gap-1">
              <Mail className="w-3 h-3" /> {draft.newsletter.kicker}
            </span>
            <h4 className="font-display font-bold italic text-xl">{draft.newsletter.title}</h4>
            <p className="text-xs text-[#AAA] max-w-xl mx-auto line-clamp-1">{draft.newsletter.description}</p>
            <div className="inline-flex items-center gap-2 pt-1">
              <span className="px-3 py-1 bg-[#1A1A1E] border border-[#333] text-[10px] text-[#777]">
                {draft.newsletter.inputPlaceholder}
              </span>
              <span className="px-3 py-1 bg-[#C5A059] text-black text-[10px] font-bold uppercase">
                {draft.newsletter.buttonLabel}
              </span>
            </div>
          </div>
        )}

        {sectionKey === "calendar" && (
          <div className="bg-[#F2EFE9] p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#777] block">
                {draft.calendar.kicker}
              </span>
              <h4 className="font-display font-bold italic text-lg text-[#0E0E0E] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#C5A059]" /> {draft.calendar.title}
              </h4>
            </div>
            <span className="px-2.5 py-1 bg-white border border-[#DDD9D0] text-[10px] font-bold text-[#0E0E0E]">
              Showing {draft.calendar.maxItems} upcoming films · {draft.calendar.ctaLabel}
            </span>
          </div>
        )}

        {sectionKey === "customBanner" && (
          <div
            className={`p-4 flex items-center justify-between gap-3 ${
              draft.customBanner.theme === "dark"
                ? "bg-[#0E0E0E] text-white"
                : draft.customBanner.theme === "light"
                  ? "bg-[#FAF8F5] text-[#0E0E0E]"
                  : "bg-[#C5A059] text-[#0E0E0E]"
            }`}
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest block opacity-80">
                {draft.customBanner.kicker} (Position: {draft.customBanner.position})
              </span>
              <h4 className="font-display font-bold text-lg">{draft.customBanner.title}</h4>
              <p className="text-xs opacity-85 line-clamp-1">{draft.customBanner.subtitle}</p>
            </div>
            <span className="px-3 py-1 bg-black text-white text-[10px] font-bold uppercase shrink-0">
              {draft.customBanner.ctaLabel || "Open"}
            </span>
          </div>
        )}
      </div>
    );
  };

  const panelKey =
    viewMode === "visual"
      ? (visualSelectedSection === "analysis" ? "reviews" : (visualSelectedSection || ""))
      : activeGroup;

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="bg-white border border-[#C3C4C7] p-4 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20 shadow-sm">
        <div>
          <h2 className="text-xl font-semibold text-[#1D2327] flex items-center gap-2">
            <Layout className="w-5 h-5 text-[#2271B1]" />
            Visual Home Page Builder
          </h2>
          <p className="text-xs text-[#646970]">
            Click any Home Page block below to edit headlines, buttons, pinned stories, Box Office rows, order &amp; visibility directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-[#8C8F94] rounded-sm overflow-hidden bg-[#F6F7F7]">
            <button
              type="button"
              onClick={() => setViewMode("visual")}
              className={`px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === "visual" ? "bg-[#2271B1] text-white" : "text-[#1D2327] hover:bg-white"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Visual Homepage View
            </button>
            <button
              type="button"
              onClick={() => setViewMode("classic")}
              className={`px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === "classic" ? "bg-[#2271B1] text-white" : "text-[#1D2327] hover:bg-white"
              }`}
            >
              <List className="w-3.5 h-3.5" /> Classic Form View
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-xs font-medium text-[#1D2327] rounded-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isUploading}
            className="px-4 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {isSaving ? "Saving..." : "Save All Changes"}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2.5 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}
      {errorNotice && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2.5 text-xs">
          {errorNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {viewMode === "visual" ? (
          <div className={`${visualSelectedSection ? "lg:col-span-7" : "lg:col-span-12"} space-y-3`}>
            <div className="bg-[#0E0E0E] text-white px-4 py-2.5 border border-[#333] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#C5A059]" />
                <span className="font-display font-bold tracking-wide">PLANET OF FILMS · LIVE HOME PAGE PREVIEW</span>
              </div>
              <button
                type="button"
                onClick={() => openVisualEdit("customBanner")}
                className="px-2.5 py-1 bg-[#1D2327] hover:bg-[#2271B1] border border-[#3C434A] text-[11px] rounded-sm cursor-pointer"
              >
                Edit Custom Promo Banner
              </button>
            </div>

            {draft.sectionOrder.map((key, idx) => (
              <React.Fragment key={key}>
                {renderVisualSectionCard(key, idx)}
                {key === "highlights" && draft.customBanner.position === "top" && renderVisualSectionCard("customBanner", idx)}
                {key === "latest" && draft.customBanner.position === "middle" && renderVisualSectionCard("customBanner", idx)}
                {key === "analysis" && draft.customBanner.position === "bottom" && renderVisualSectionCard("customBanner", idx)}
              </React.Fragment>
            ))}
          </div>
        ) : (
          <div className="lg:col-span-3 bg-white border border-[#C3C4C7] divide-y divide-[#F0F0F1] text-xs">
            {EDITOR_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveGroup(sec.id)}
                className={`w-full text-left px-3.5 py-2.5 transition cursor-pointer flex items-center justify-between ${
                  activeGroup === sec.id
                    ? "bg-[#2271B1] text-white font-semibold"
                    : "text-[#1D2327] hover:bg-[#F6F7F7]"
                }`}
              >
                <span>{sec.label}</span>
                {sec.id !== "layout" && sec.id !== "reviews" && sec.id !== "articles" && (
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded-sm uppercase ${
                      getEnabledFlag(sec.id)
                        ? activeGroup === sec.id
                          ? "bg-white/20 text-white"
                          : "bg-emerald-100 text-emerald-800"
                        : "bg-neutral-200 text-neutral-700"
                    }`}
                  >
                    {getEnabledFlag(sec.id) ? "ON" : "OFF"}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {(viewMode === "classic" || visualSelectedSection) && (
          <div
            className={`${
              viewMode === "visual"
                ? "lg:col-span-5 border-2 border-[#2271B1] lg:sticky lg:top-20 max-h-[82vh] overflow-y-auto shadow-lg"
                : "lg:col-span-9 border border-[#C3C4C7]"
            } bg-white p-5 text-xs space-y-4`}
          >
            {viewMode === "visual" && visualSelectedSection && (
              <div className="flex items-center justify-between border-b border-[#DCDCDE] pb-2.5">
                <div className="font-semibold text-sm text-[#1D2327] flex items-center gap-1.5">
                  <Edit3 className="w-4 h-4 text-[#2271B1]" />
                  Editing: {visualSelectedSection === "customBanner" ? "Custom Promo Banner" : (HOME_SECTION_LABELS[visualSelectedSection] || visualSelectedSection)}
                </div>
                <button
                  type="button"
                  onClick={() => setVisualSelectedSection(null)}
                  className="p-1 border border-[#C3C4C7] hover:bg-[#F6F7F7] rounded-sm cursor-pointer"
                  title="Close Inspector"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          {/* GROUP: SECTION ORDER & VISIBILITY */}
          {panelKey === "layout" && (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1D2327]">Homepage Section Display Order &amp; Visibility</h3>
                <p className="text-[#646970]">Reorder sections Up/Down or turn any Home Page block On/Off.</p>
              </div>
              <div className="divide-y divide-[#F0F0F1] border border-[#DCDCDE]">
                {draft.sectionOrder.map((key, idx) => (
                  <div key={key} className="p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[11px] bg-[#F0F0F1] px-2 py-0.5 rounded-sm font-semibold">
                        #{idx + 1}
                      </span>
                      <span className="font-medium text-[#1D2327]">
                        {HOME_SECTION_LABELS[key] || key}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={getEnabledFlag(key)}
                          onChange={(e) => setEnabledFlag(key, e.target.checked)}
                        />
                        <span>Visible</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setActiveGroup(key === "analysis" ? "reviews" : key)}
                        className="text-[#2271B1] hover:underline cursor-pointer"
                      >
                        Edit Content
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveOrder(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 border border-[#C3C4C7] rounded-sm disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveOrder(idx, 1)}
                          disabled={idx === draft.sectionOrder.length - 1}
                          className="p-1 border border-[#C3C4C7] rounded-sm disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* GROUP 0.5: ALL HOME PAGE SECTIONS ARTICLE ASSIGNMENT */}
          {panelKey === "articles" && (
            <div className="space-y-4">
              <div className="border-b border-[#F0F0F1] pb-3">
                <h3 className="text-sm font-semibold text-[#1D2327]">
                  Assign Specific Articles to Each Home Page Section
                </h3>
                <p className="text-[11px] text-[#646970] mt-0.5">
                  Search any of your published posts and pin them to exact slots on the Home Page. Leave a section empty to keep automatic selection.
                </p>
              </div>

              <ArticleMultiPicker
                label="1. Hero Top Stories Carousel (lead slides)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.hero.pinnedArticleIds || []}
                max={8}
                onChange={(ids) => setDraft({ ...draft, hero: { ...draft.hero, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="3. Curated Split Highlights (2 cards below ticker)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.highlights.articleIds || []}
                max={2}
                onChange={(ids) => setDraft({ ...draft, highlights: { ...draft.highlights, articleIds: ids } })}
              />
              <ArticleMultiPicker
                label="4. Trending Content Modules"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.trending.pinnedArticleIds || []}
                max={12}
                onChange={(ids) => setDraft({ ...draft, trending: { ...draft.trending, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="5. Feature Stories & Editor's Picks Carousel"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.features.pinnedArticleIds || []}
                max={16}
                onChange={(ids) => setDraft({ ...draft, features: { ...draft.features, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="6. Box Office — Industry Trade Analysis"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.boxOffice.pinnedArticleIds || []}
                max={6}
                onChange={(ids) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="8A. The Latest Feed (1 Lead + 4 Cards)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.latest.pinnedArticleIds || []}
                max={5}
                onChange={(ids) => setDraft({ ...draft, latest: { ...draft.latest, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="8B. Fast Wire & Bulletins Sidebar"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.latest.fastWireArticleIds || []}
                max={6}
                onChange={(ids) => setDraft({ ...draft, latest: { ...draft.latest, fastWireArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="9. Festivals & Awards Circuit"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.festivals.pinnedArticleIds || []}
                max={4}
                onChange={(ids) => setDraft({ ...draft, festivals: { ...draft.festivals, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="10. Hidden Gems Filmstrip Carousel"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.hiddenGems.pinnedArticleIds || []}
                max={8}
                onChange={(ids) => setDraft({ ...draft, hiddenGems: { ...draft.hiddenGems, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="12. Review Roundups & Verdicts"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.reviews.pinnedArticleIds || []}
                max={4}
                onChange={(ids) => setDraft({ ...draft, reviews: { ...draft.reviews, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="13. Review Round Up & Thematic Deconstructions"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.analysis.pinnedArticleIds || []}
                max={3}
                onChange={(ids) => setDraft({ ...draft, analysis: { ...draft.analysis, pinnedArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 1: HERO CAROUSEL */}
          {panelKey === "hero" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Hero Top Stories Carousel"
                enabled={draft.hero.enabled}
                onToggle={(v) => setDraft({ ...draft, hero: { ...draft.hero, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Badge Label" value={draft.hero.badgeLabel} onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, badgeLabel: v } })} />
                <FieldInput label="CTA Read More Label" value={draft.hero.readMoreLabel} onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, readMoreLabel: v } })} />
                <FieldNumber label="Max Slides (1-8)" min={1} max={8} value={draft.hero.maxSlides} onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, maxSlides: v } })} />
                <FieldNumber label="Auto-Advance Seconds" min={3} max={30} value={draft.hero.autoAdvanceSec} onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, autoAdvanceSec: v } })} />
              </div>

              <div className="border border-[#DCDCDE] bg-[#F9F9F9] p-3.5 space-y-3 rounded-sm">
                <div className="font-semibold text-[#1D2327]">Optional Lead Slide (#1) Custom Override</div>
                <FieldInput
                  label="Custom Lead Headline (leave empty to use article title)"
                  value={draft.hero.customTitle}
                  onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, customTitle: v } })}
                />
                <FieldTextarea
                  label="Custom Lead Summary (leave empty to use article summary)"
                  value={draft.hero.customSummary}
                  onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, customSummary: v } })}
                />
                <MediaField
                  label="Custom Lead Banner Image (optional)"
                  value={draft.hero.customImage}
                  isUploading={isUploading}
                  onChange={(v) => setDraft({ ...draft, hero: { ...draft.hero, customImage: v } })}
                  onUpload={(f) => uploadImageField(f, (url) => setDraft((p) => ({ ...p, hero: { ...p.hero, customImage: url } })))}
                  onOpenPicker={() => onOpenMediaPicker((url) => setDraft((p) => ({ ...p, hero: { ...p.hero, customImage: url } })))}
                />
              </div>

              <ArticleMultiPicker
                label="Pin Specific Articles to Hero Carousel (optional — overrides auto hero selection)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.hero.pinnedArticleIds}
                max={8}
                onChange={(ids) => setDraft({ ...draft, hero: { ...draft.hero, pinnedArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 2: LIVE WIRE TICKER */}
          {panelKey === "ticker" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Live Wire Trending Ticker"
                enabled={draft.ticker.enabled}
                onToggle={(v) => setDraft({ ...draft, ticker: { ...draft.ticker, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Ticker Badge Label" value={draft.ticker.label} onChange={(v) => setDraft({ ...draft, ticker: { ...draft.ticker, label: v } })} />
                <FieldNumber label="Auto Articles Limit" min={3} max={20} value={draft.ticker.maxItems} onChange={(v) => setDraft({ ...draft, ticker: { ...draft.ticker, maxItems: v } })} />
              </div>

              <div className="space-y-2 border-t border-[#F0F0F1] pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Custom Ticker Headlines (optional — leave empty to stream trending articles)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        ticker: {
                          ...draft.ticker,
                          customItems: [...draft.ticker.customItems, { id: `tk_${Date.now()}`, text: "", url: "" }],
                        },
                      })
                    }
                    className="px-2.5 py-1 bg-[#2271B1] text-white rounded-sm inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Ticker Line
                  </button>
                </div>
                {draft.ticker.customItems.map((item, idx) => (
                  <div key={item.id || idx} className="flex flex-wrap gap-2 items-center">
                    <input
                      type="text"
                      value={item.text}
                      placeholder="Breaking ticker headline..."
                      onChange={(e) => {
                        const next = [...draft.ticker.customItems];
                        next[idx] = { ...item, text: e.target.value };
                        setDraft({ ...draft, ticker: { ...draft.ticker, customItems: next } });
                      }}
                      className="flex-1 min-w-[200px] border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
                    />
                    <input
                      type="text"
                      value={item.url || ""}
                      placeholder="Link URL (optional)"
                      onChange={(e) => {
                        const next = [...draft.ticker.customItems];
                        next[idx] = { ...item, url: e.target.value };
                        setDraft({ ...draft, ticker: { ...draft.ticker, customItems: next } });
                      }}
                      className="w-48 border border-[#8C8F94] px-2.5 py-1.5 rounded-sm font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          ticker: {
                            ...draft.ticker,
                            customItems: draft.ticker.customItems.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* GROUP 3: CURATED SPLIT HIGHLIGHTS */}
          {panelKey === "highlights" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Curated Split Highlights (2 Large Cards below Ticker)"
                enabled={draft.highlights.enabled}
                onToggle={(v) => setDraft({ ...draft, highlights: { ...draft.highlights, enabled: v } })}
              />
              <ArticleMultiPicker
                label="Choose up to 2 Curated Spotlight Articles (leave empty for automatic selection)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.highlights.articleIds}
                max={2}
                onChange={(ids) => setDraft({ ...draft, highlights: { ...draft.highlights, articleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 4: TRENDING CONTENT MODULES */}
          {panelKey === "trending" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Trending Content Modules"
                enabled={draft.trending.enabled}
                onToggle={(v) => setDraft({ ...draft, trending: { ...draft.trending, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.trending.kicker} onChange={(v) => setDraft({ ...draft, trending: { ...draft.trending, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.trending.title} onChange={(v) => setDraft({ ...draft, trending: { ...draft.trending, title: v } })} />
                <FieldInput label="Right Note" value={draft.trending.rightNote} onChange={(v) => setDraft({ ...draft, trending: { ...draft.trending, rightNote: v } })} />
                <FieldInput label="Hot Topics Label" value={draft.trending.hotTopicsLabel} onChange={(v) => setDraft({ ...draft, trending: { ...draft.trending, hotTopicsLabel: v } })} />
                <FieldNumber label="Cards Count" min={3} max={12} value={draft.trending.maxItems} onChange={(v) => setDraft({ ...draft, trending: { ...draft.trending, maxItems: v } })} />
              </div>

              <div className="space-y-2 border-t border-[#F0F0F1] pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Hot Topics Filter Pills</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        trending: {
                          ...draft.trending,
                          hotTopics: [...draft.trending.hotTopics, { tag: "#Cinema2026", page: "news" }],
                        },
                      })
                    }
                    className="px-2.5 py-1 bg-[#2271B1] text-white rounded-sm inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Pill
                  </button>
                </div>
                {draft.trending.hotTopics.map((ht, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      value={ht.tag}
                      onChange={(e) => {
                        const next = [...draft.trending.hotTopics];
                        next[idx] = { ...ht, tag: e.target.value };
                        setDraft({ ...draft, trending: { ...draft.trending, hotTopics: next } });
                      }}
                      placeholder="#TagName"
                      className="flex-1 border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
                    />
                    <input
                      type="text"
                      value={ht.page}
                      onChange={(e) => {
                        const next = [...draft.trending.hotTopics];
                        next[idx] = { ...ht, page: e.target.value };
                        setDraft({ ...draft, trending: { ...draft.trending, hotTopics: next } });
                      }}
                      placeholder="Target page (e.g. trade, features)"
                      className="w-48 border border-[#8C8F94] px-2.5 py-1.5 rounded-sm font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          trending: {
                            ...draft.trending,
                            hotTopics: draft.trending.hotTopics.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <ArticleMultiPicker
                label="Choose Specific Articles for Trending Section (optional)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.trending.pinnedArticleIds || []}
                max={12}
                onChange={(ids) => setDraft({ ...draft, trending: { ...draft.trending, pinnedArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 5: FEATURE STORIES */}
          {panelKey === "features" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Feature Stories & Editor's Picks Carousel"
                enabled={draft.features.enabled}
                onToggle={(v) => setDraft({ ...draft, features: { ...draft.features, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.features.kicker} onChange={(v) => setDraft({ ...draft, features: { ...draft.features, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.features.title} onChange={(v) => setDraft({ ...draft, features: { ...draft.features, title: v } })} />
                <FieldInput label="View All CTA Label" value={draft.features.ctaLabel} onChange={(v) => setDraft({ ...draft, features: { ...draft.features, ctaLabel: v } })} />
                <FieldInput label="Card Badge Prefix" value={draft.features.badgePrefix} onChange={(v) => setDraft({ ...draft, features: { ...draft.features, badgePrefix: v } })} />
                <FieldNumber label="Slides Count" min={3} max={16} value={draft.features.maxItems} onChange={(v) => setDraft({ ...draft, features: { ...draft.features, maxItems: v } })} />
              </div>
              <ArticleMultiPicker
                label="Choose Specific Articles for Feature Stories Carousel (optional)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.features.pinnedArticleIds || []}
                max={16}
                onChange={(ids) => setDraft({ ...draft, features: { ...draft.features, pinnedArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 6: BOX OFFICE & LEADERBOARD */}
          {panelKey === "boxOffice" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Box Office & Theatrical Pulse"
                enabled={draft.boxOffice.enabled}
                onToggle={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.boxOffice.kicker} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.boxOffice.title} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, title: v } })} />
                <FieldInput label="CTA Label" value={draft.boxOffice.ctaLabel} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, ctaLabel: v } })} />
                <FieldInput label="Table Period Badge" value={draft.boxOffice.tablePeriodBadge} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, tablePeriodBadge: v } })} />
                <FieldInput label="Table Kicker" value={draft.boxOffice.tableKicker} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, tableKicker: v } })} />
                <FieldInput label="Table Subtitle" value={draft.boxOffice.tableSubtitle} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, tableSubtitle: v } })} />
                <FieldInput label="Trade Column Heading" value={draft.boxOffice.analysisHeading} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, analysisHeading: v } })} />
                <FieldInput label="Trade Column Badge" value={draft.boxOffice.analysisBadge} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, analysisBadge: v } })} />
              </div>
              <FieldTextarea label="Section Subtitle" value={draft.boxOffice.subtitle} onChange={(v) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, subtitle: v } })} />

              {(() => {
                const activeRows =
                  draft.boxOffice.regionalLeaderboards?.[boxOfficeEditRegion] ||
                  (boxOfficeEditRegion === "usa"
                    ? draft.boxOffice.leaderboard
                    : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards?.[boxOfficeEditRegion]) ||
                  [];
                const updateRegionRows = (nextRows: typeof activeRows) =>
                  setDraft({
                    ...draft,
                    boxOffice: {
                      ...draft.boxOffice,
                      ...(boxOfficeEditRegion === "usa" ? { leaderboard: nextRows } : {}),
                      regionalLeaderboards: {
                        ...(draft.boxOffice.regionalLeaderboards || {}),
                        [boxOfficeEditRegion]: nextRows,
                      },
                    },
                  });

                return (
                  <div className="space-y-3 border-t border-[#F0F0F1] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold block">
                          Top Theatrical Leaderboard Rows ({BOX_OFFICE_REGIONS.find((r) => r.key === boxOfficeEditRegion)?.label})
                        </span>
                        <span className="text-[11px] text-[#646970]">
                          Choose a region tab to customize its Box Office table for both Home Page and Trade Hub.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateRegionRows([
                            ...activeRows,
                            {
                              rank: activeRows.length + 1,
                              title: "New Film",
                              distributor: "Studio",
                              weekend: "$10.0M",
                              domestic: "$10.0M",
                              worldwide: "$20.0M",
                              change: "NEW",
                              isPositive: true,
                            },
                          ])
                        }
                        className="px-2.5 py-1 bg-[#2271B1] text-white rounded-sm inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add Movie Row
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {BOX_OFFICE_REGIONS.map((reg) => (
                        <button
                          key={reg.key}
                          type="button"
                          onClick={() => setBoxOfficeEditRegion(reg.key)}
                          className={`px-3 py-1 text-xs font-semibold rounded-sm border cursor-pointer ${
                            boxOfficeEditRegion === reg.key
                              ? "bg-[#2271B1] text-white border-[#2271B1]"
                              : "bg-white text-[#1D2327] border-[#C3C4C7] hover:bg-[#F6F7F7]"
                          }`}
                        >
                          {reg.label}
                        </button>
                      ))}
                    </div>

                    {activeRows.map((row, idx) => (
                      <div key={idx} className="grid grid-cols-2 sm:grid-cols-7 gap-2 items-center bg-[#F9F9F9] p-2 border border-[#DCDCDE] rounded-sm">
                        <input
                          type="text"
                          value={row.title}
                          placeholder="Film title"
                          onChange={(e) => {
                            const next = [...activeRows];
                            next[idx] = { ...row, title: e.target.value, rank: idx + 1 };
                            updateRegionRows(next);
                          }}
                          className="col-span-2 sm:col-span-2 border border-[#8C8F94] px-2 py-1 rounded-sm bg-white"
                        />
                        <input
                          type="text"
                          value={row.distributor}
                          placeholder="Distributor"
                          onChange={(e) => {
                            const next = [...activeRows];
                            next[idx] = { ...row, distributor: e.target.value };
                            updateRegionRows(next);
                          }}
                          className="border border-[#8C8F94] px-2 py-1 rounded-sm bg-white"
                        />
                        <input
                          type="text"
                          value={row.weekend}
                          placeholder="Weekend"
                          onChange={(e) => {
                            const next = [...activeRows];
                            next[idx] = { ...row, weekend: e.target.value };
                            updateRegionRows(next);
                          }}
                          className="border border-[#8C8F94] px-2 py-1 rounded-sm bg-white"
                        />
                        <input
                          type="text"
                          value={row.domestic}
                          placeholder={BOX_OFFICE_REGIONS.find((r) => r.key === boxOfficeEditRegion)?.localColLabel || "Local Gross"}
                          onChange={(e) => {
                            const next = [...activeRows];
                            next[idx] = { ...row, domestic: e.target.value };
                            updateRegionRows(next);
                          }}
                          className="border border-[#8C8F94] px-2 py-1 rounded-sm bg-white"
                        />
                        <input
                          type="text"
                          value={row.worldwide}
                          placeholder="Worldwide"
                          onChange={(e) => {
                            const next = [...activeRows];
                            next[idx] = { ...row, worldwide: e.target.value };
                            updateRegionRows(next);
                          }}
                          className="border border-[#8C8F94] px-2 py-1 rounded-sm bg-white"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={row.change}
                            placeholder="+14%"
                            onChange={(e) => {
                              const next = [...activeRows];
                              next[idx] = { ...row, change: e.target.value, isPositive: !e.target.value.startsWith("-") };
                              updateRegionRows(next);
                            }}
                            className="w-16 border border-[#8C8F94] px-1.5 py-1 rounded-sm bg-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateRegionRows(
                                activeRows
                                  .filter((_, i) => i !== idx)
                                  .map((r, i) => ({ ...r, rank: i + 1 }))
                              )
                            }
                            className="text-red-600 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}

              <ArticleMultiPicker
                label="Choose Specific Articles for Industry Trade Analysis Column (optional)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.boxOffice.pinnedArticleIds || []}
                max={6}
                onChange={(ids) => setDraft({ ...draft, boxOffice: { ...draft.boxOffice, pinnedArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 7: OTT RELEASES */}
          {panelKey === "ott" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="What to Watch (OTT Releases Slider)"
                enabled={draft.ott.enabled}
                onToggle={(v) => setDraft({ ...draft, ott: { ...draft.ott, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.ott.kicker} onChange={(v) => setDraft({ ...draft, ott: { ...draft.ott, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.ott.title} onChange={(v) => setDraft({ ...draft, ott: { ...draft.ott, title: v } })} />
                <FieldInput label="CTA Label" value={draft.ott.ctaLabel} onChange={(v) => setDraft({ ...draft, ott: { ...draft.ott, ctaLabel: v } })} />
                <FieldInput label="Under-Line Banner Text" value={draft.ott.bannerText} onChange={(v) => setDraft({ ...draft, ott: { ...draft.ott, bannerText: v } })} />
              </div>
              <FieldTextarea label="Section Subtitle" value={draft.ott.subtitle} onChange={(v) => setDraft({ ...draft, ott: { ...draft.ott, subtitle: v } })} />
              <FieldInput
                label="OTT Filter Platforms (comma-separated)"
                value={draft.ott.platforms.join(", ")}
                onChange={(v) =>
                  setDraft({
                    ...draft,
                    ott: {
                      ...draft.ott,
                      platforms: v.split(",").map((p) => p.trim()).filter(Boolean),
                    },
                  })
                }
              />
            </div>
          )}

          {/* GROUP 8: THE LATEST, POLL WIDGET & FAST WIRE */}
          {panelKey === "latest" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="The Latest Feed + Sidebar Poll & Fast Wire"
                enabled={draft.latest.enabled}
                onToggle={(v) => setDraft({ ...draft, latest: { ...draft.latest, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Feed Kicker" value={draft.latest.kicker} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, kicker: v } })} />
                <FieldInput label="Feed Heading" value={draft.latest.title} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, title: v } })} />
                <FieldInput label="Feed CTA Label" value={draft.latest.ctaLabel} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, ctaLabel: v } })} />
                <FieldInput label="Poll Kicker" value={draft.latest.pollKicker} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, pollKicker: v } })} />
                <FieldInput label="Poll Badge Text" value={draft.latest.pollBadge} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, pollBadge: v } })} />
                <FieldInput label="Poll Footer Link Text" value={draft.latest.pollFooterCta} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, pollFooterCta: v } })} />
                <FieldInput label="Fast Wire Heading" value={draft.latest.fastWireTitle} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, fastWireTitle: v } })} />
                <FieldInput label="Fast Wire Link Text" value={draft.latest.fastWireCta} onChange={(v) => setDraft({ ...draft, latest: { ...draft.latest, fastWireCta: v } })} />
              </div>
              <div className="flex flex-wrap gap-5 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.latest.showCategoryFilters}
                    onChange={(e) => setDraft({ ...draft, latest: { ...draft.latest, showCategoryFilters: e.target.checked } })}
                  />
                  Show Category Filter Strip
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.latest.showPollWidget}
                    onChange={(e) => setDraft({ ...draft, latest: { ...draft.latest, showPollWidget: e.target.checked } })}
                  />
                  Show Active Poll Sidebar Widget
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.latest.showFastWire}
                    onChange={(e) => setDraft({ ...draft, latest: { ...draft.latest, showFastWire: e.target.checked } })}
                  />
                  Show Fast Wire &amp; Bulletins
                </label>
              </div>
              <ArticleMultiPicker
                label="Choose Articles for The Latest Main Feed (1 Lead + 4 Cards, optional)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.latest.pinnedArticleIds || []}
                max={5}
                onChange={(ids) => setDraft({ ...draft, latest: { ...draft.latest, pinnedArticleIds: ids } })}
              />
              <ArticleMultiPicker
                label="Choose Articles for Fast Wire & Bulletins Sidebar (optional)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.latest.fastWireArticleIds || []}
                max={6}
                onChange={(ids) => setDraft({ ...draft, latest: { ...draft.latest, fastWireArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 9: FESTIVALS & AWARDS */}
          {panelKey === "festivals" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Festivals & Awards Circuit Widget"
                enabled={draft.festivals.enabled}
                onToggle={(v) => setDraft({ ...draft, festivals: { ...draft.festivals, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.festivals.kicker} onChange={(v) => setDraft({ ...draft, festivals: { ...draft.festivals, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.festivals.title} onChange={(v) => setDraft({ ...draft, festivals: { ...draft.festivals, title: v } })} />
                <FieldInput label="CTA Label" value={draft.festivals.ctaLabel} onChange={(v) => setDraft({ ...draft, festivals: { ...draft.festivals, ctaLabel: v } })} />
                <FieldInput label="Circuits Prefix Label" value={draft.festivals.circuitsLabel} onChange={(v) => setDraft({ ...draft, festivals: { ...draft.festivals, circuitsLabel: v } })} />
              </div>
              <FieldTextarea label="Section Subtitle" value={draft.festivals.subtitle} onChange={(v) => setDraft({ ...draft, festivals: { ...draft.festivals, subtitle: v } })} />

              <div className="space-y-2 border-t border-[#F0F0F1] pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Circuit Pill Buttons</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        festivals: {
                          ...draft.festivals,
                          circuits: [...draft.festivals.circuits, { label: "New Festival", tag: "festival" }],
                        },
                      })
                    }
                    className="px-2.5 py-1 bg-[#2271B1] text-white rounded-sm inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Circuit Pill
                  </button>
                </div>
                {draft.festivals.circuits.map((c, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      value={c.label}
                      onChange={(e) => {
                        const next = [...draft.festivals.circuits];
                        next[idx] = { ...c, label: e.target.value };
                        setDraft({ ...draft, festivals: { ...draft.festivals, circuits: next } });
                      }}
                      className="flex-1 border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          festivals: {
                            ...draft.festivals,
                            circuits: draft.festivals.circuits.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <ArticleMultiPicker
                label="Choose Specific Articles for Festivals & Awards Spotlight (optional)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.festivals.pinnedArticleIds || []}
                max={4}
                onChange={(ids) => setDraft({ ...draft, festivals: { ...draft.festivals, pinnedArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 10: HIDDEN GEMS */}
          {panelKey === "hiddenGems" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Hidden Gems Filmstrip Carousel"
                enabled={draft.hiddenGems.enabled}
                onToggle={(v) => setDraft({ ...draft, hiddenGems: { ...draft.hiddenGems, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.hiddenGems.kicker} onChange={(v) => setDraft({ ...draft, hiddenGems: { ...draft.hiddenGems, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.hiddenGems.title} onChange={(v) => setDraft({ ...draft, hiddenGems: { ...draft.hiddenGems, title: v } })} />
                <FieldInput label="Right Badge" value={draft.hiddenGems.rightBadge} onChange={(v) => setDraft({ ...draft, hiddenGems: { ...draft.hiddenGems, rightBadge: v } })} />
              </div>
              <ArticleMultiPicker
                label="Choose Specific Articles for Hidden Gems Carousel (optional)"
                articles={articles}
                knownArticlesMap={knownArticlesMap}
                onCacheArticles={registerKnownArticles}
                selectedIds={draft.hiddenGems.pinnedArticleIds || []}
                max={8}
                onChange={(ids) => setDraft({ ...draft, hiddenGems: { ...draft.hiddenGems, pinnedArticleIds: ids } })}
              />
            </div>
          )}

          {/* GROUP 11: WEB STORIES SECTION HEADINGS */}
          {panelKey === "webStories" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Google Web Stories Section (Home Carousel)"
                enabled={draft.webStories.enabled}
                onToggle={(v) => setDraft({ ...draft, webStories: { ...draft.webStories, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.webStories.kicker} onChange={(v) => setDraft({ ...draft, webStories: { ...draft.webStories, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.webStories.title} onChange={(v) => setDraft({ ...draft, webStories: { ...draft.webStories, title: v } })} />
                <FieldInput label="View All CTA Label" value={draft.webStories.ctaLabel} onChange={(v) => setDraft({ ...draft, webStories: { ...draft.webStories, ctaLabel: v } })} />
              </div>
              <FieldTextarea label="Section Subtitle" value={draft.webStories.subtitle} onChange={(v) => setDraft({ ...draft, webStories: { ...draft.webStories, subtitle: v } })} />
            </div>
          )}

          {/* GROUP 12: REVIEWS & ANALYSIS */}
          {panelKey === "reviews" && (
            <div className="space-y-6">
              <div className="space-y-3 border-b border-[#F0F0F1] pb-5">
                <SectionEnableHeader
                  title="Review Roundups & Verdicts"
                  enabled={draft.reviews.enabled}
                  onToggle={(v) => setDraft({ ...draft, reviews: { ...draft.reviews, enabled: v } })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FieldInput label="Section Kicker" value={draft.reviews.kicker} onChange={(v) => setDraft({ ...draft, reviews: { ...draft.reviews, kicker: v } })} />
                  <FieldInput label="Section Heading" value={draft.reviews.title} onChange={(v) => setDraft({ ...draft, reviews: { ...draft.reviews, title: v } })} />
                  <FieldInput label="CTA Label" value={draft.reviews.ctaLabel} onChange={(v) => setDraft({ ...draft, reviews: { ...draft.reviews, ctaLabel: v } })} />
                </div>
                <ArticleMultiPicker
                  label="Choose Specific Articles for Review Roundups (optional)"
                  articles={articles}
                  knownArticlesMap={knownArticlesMap}
                  onCacheArticles={registerKnownArticles}
                  selectedIds={draft.reviews.pinnedArticleIds || []}
                  max={4}
                  onChange={(ids) => setDraft({ ...draft, reviews: { ...draft.reviews, pinnedArticleIds: ids } })}
                />
              </div>

              <div className="space-y-3">
                <SectionEnableHeader
                  title="Review Round Up & Thematic Deconstructions"
                  enabled={draft.analysis.enabled}
                  onToggle={(v) => setDraft({ ...draft, analysis: { ...draft.analysis, enabled: v } })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FieldInput label="Section Heading" value={draft.analysis.title} onChange={(v) => setDraft({ ...draft, analysis: { ...draft.analysis, title: v } })} />
                  <FieldInput label="CTA Label" value={draft.analysis.ctaLabel} onChange={(v) => setDraft({ ...draft, analysis: { ...draft.analysis, ctaLabel: v } })} />
                  <FieldInput label="Card Kicker" value={draft.analysis.cardKicker} onChange={(v) => setDraft({ ...draft, analysis: { ...draft.analysis, cardKicker: v } })} />
                </div>
                <ArticleMultiPicker
                  label="Choose Specific Articles for Thematic Deconstructions (optional)"
                  articles={articles}
                  knownArticlesMap={knownArticlesMap}
                  onCacheArticles={registerKnownArticles}
                  selectedIds={draft.analysis.pinnedArticleIds || []}
                  max={3}
                  onChange={(ids) => setDraft({ ...draft, analysis: { ...draft.analysis, pinnedArticleIds: ids } })}
                />
              </div>
            </div>
          )}

          {/* GROUP 13: NEWSLETTER */}
          {panelKey === "newsletter" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Newsletter Dispatch Section"
                enabled={draft.newsletter.enabled}
                onToggle={(v) => setDraft({ ...draft, newsletter: { ...draft.newsletter, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Kicker" value={draft.newsletter.kicker} onChange={(v) => setDraft({ ...draft, newsletter: { ...draft.newsletter, kicker: v } })} />
                <FieldInput label="Main Heading" value={draft.newsletter.title} onChange={(v) => setDraft({ ...draft, newsletter: { ...draft.newsletter, title: v } })} />
                <FieldInput label="Email Placeholder" value={draft.newsletter.inputPlaceholder} onChange={(v) => setDraft({ ...draft, newsletter: { ...draft.newsletter, inputPlaceholder: v } })} />
                <FieldInput label="Subscribe Button Label" value={draft.newsletter.buttonLabel} onChange={(v) => setDraft({ ...draft, newsletter: { ...draft.newsletter, buttonLabel: v } })} />
              </div>
              <FieldTextarea label="Description Copy" value={draft.newsletter.description} onChange={(v) => setDraft({ ...draft, newsletter: { ...draft.newsletter, description: v } })} />
              <FieldInput
                label="Feature Highlights (3 bullet points, comma-separated)"
                value={draft.newsletter.bullets.join(", ")}
                onChange={(v) =>
                  setDraft({
                    ...draft,
                    newsletter: {
                      ...draft.newsletter,
                      bullets: v.split(",").map((b) => b.trim()).filter(Boolean),
                    },
                  })
                }
              />
              <FieldInput label="Bottom Privacy Footnote" value={draft.newsletter.footnote} onChange={(v) => setDraft({ ...draft, newsletter: { ...draft.newsletter, footnote: v } })} />
            </div>
          )}

          {/* GROUP 14: HORIZON CALENDAR */}
          {panelKey === "calendar" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="On the Global Horizon (Calendar Strip)"
                enabled={draft.calendar.enabled}
                onToggle={(v) => setDraft({ ...draft, calendar: { ...draft.calendar, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Section Kicker" value={draft.calendar.kicker} onChange={(v) => setDraft({ ...draft, calendar: { ...draft.calendar, kicker: v } })} />
                <FieldInput label="Section Heading" value={draft.calendar.title} onChange={(v) => setDraft({ ...draft, calendar: { ...draft.calendar, title: v } })} />
                <FieldInput label="CTA Label" value={draft.calendar.ctaLabel} onChange={(v) => setDraft({ ...draft, calendar: { ...draft.calendar, ctaLabel: v } })} />
                <FieldNumber label="Upcoming Films Shown" min={2} max={10} value={draft.calendar.maxItems} onChange={(v) => setDraft({ ...draft, calendar: { ...draft.calendar, maxItems: v } })} />
              </div>
            </div>
          )}

          {/* GROUP 15: CUSTOM PROMOTIONAL BANNER */}
          {panelKey === "customBanner" && (
            <div className="space-y-4">
              <SectionEnableHeader
                title="Custom Promotional / Editorial Banner"
                enabled={draft.customBanner.enabled}
                onToggle={(v) => setDraft({ ...draft, customBanner: { ...draft.customBanner, enabled: v } })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput label="Kicker Badge" value={draft.customBanner.kicker} onChange={(v) => setDraft({ ...draft, customBanner: { ...draft.customBanner, kicker: v } })} />
                <FieldInput label="Banner Headline" value={draft.customBanner.title} onChange={(v) => setDraft({ ...draft, customBanner: { ...draft.customBanner, title: v } })} />
                <FieldInput label="CTA Button Label" value={draft.customBanner.ctaLabel} onChange={(v) => setDraft({ ...draft, customBanner: { ...draft.customBanner, ctaLabel: v } })} />
                <FieldInput label="CTA Link URL" value={draft.customBanner.ctaUrl} onChange={(v) => setDraft({ ...draft, customBanner: { ...draft.customBanner, ctaUrl: v } })} />
                <div>
                  <label className="block font-medium text-[#1D2327] mb-1">Banner Theme</label>
                  <select
                    value={draft.customBanner.theme}
                    onChange={(e) => setDraft({ ...draft, customBanner: { ...draft.customBanner, theme: e.target.value as any } })}
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white"
                  >
                    <option value="gold">Luxury Gold Accent</option>
                    <option value="dark">Obsidian Dark</option>
                    <option value="light">Warm Editorial Cream</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#1D2327] mb-1">Placement Position</label>
                  <select
                    value={draft.customBanner.position}
                    onChange={(e) => setDraft({ ...draft, customBanner: { ...draft.customBanner, position: e.target.value as any } })}
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white"
                  >
                    <option value="top">Top (Below Curated Highlights)</option>
                    <option value="middle">Middle (Above Festivals Circuit)</option>
                    <option value="bottom">Bottom (Above Newsletter)</option>
                  </select>
                </div>
              </div>
              <FieldTextarea label="Banner Description" value={draft.customBanner.subtitle} onChange={(v) => setDraft({ ...draft, customBanner: { ...draft.customBanner, subtitle: v } })} />
              <MediaField
                label="Optional Banner Side Image"
                value={draft.customBanner.imageUrl}
                isUploading={isUploading}
                onChange={(v) => setDraft({ ...draft, customBanner: { ...draft.customBanner, imageUrl: v } })}
                onUpload={(f) => uploadImageField(f, (url) => setDraft((p) => ({ ...p, customBanner: { ...p.customBanner, imageUrl: url } })))}
                onOpenPicker={() => onOpenMediaPicker((url) => setDraft((p) => ({ ...p, customBanner: { ...p.customBanner, imageUrl: url } })))}
              />
            </div>
          )}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionEnableHeader({
  title,
  enabled,
  onToggle,
}: {
  title: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0F1] pb-2.5">
      <h3 className="text-sm font-semibold text-[#1D2327]">{title}</h3>
      <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
        <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
        <span>Visible on Home Page</span>
      </label>
    </div>
  );
}

function FieldInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block font-medium text-[#1D2327] mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white"
      />
    </div>
  );
}

function FieldTextarea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block font-medium text-[#1D2327] mb-1">{label}</label>
      <textarea
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white"
      />
    </div>
  );
}

function FieldNumber({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="block font-medium text-[#1D2327] mb-1">{label}</label>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || min)}
        className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white"
      />
    </div>
  );
}

function MediaField({
  label,
  value,
  isUploading,
  onChange,
  onUpload,
  onOpenPicker,
}: {
  label: string;
  value: string;
  isUploading: boolean;
  onChange: (v: string) => void;
  onUpload: (f: File | null) => void;
  onOpenPicker: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="font-medium text-[#1D2327]">{label}</label>
        {value && (
          <button type="button" onClick={() => onChange("")} className="text-red-600 hover:underline cursor-pointer">
            Clear
          </button>
        )}
      </div>
      {value && (
        <div className="w-48 aspect-video bg-white border border-[#C3C4C7] overflow-hidden">
          {isVideoUrl(value) ? (
            <video src={value} controls muted playsInline preload="metadata" className="w-full h-full object-cover bg-black" />
          ) : (
            <img src={value} alt="Preview" className="w-full h-full object-cover" />
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
          <ImageIcon className="w-3 h-3" /> {isUploading ? "Uploading..." : "Upload Media"}
          <input
            type="file"
            accept={MEDIA_ACCEPT_ATTR}
            disabled={isUploading}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              onUpload(f);
              e.target.value = "";
            }}
          />
        </label>
        <button
          type="button"
          onClick={onOpenPicker}
          className="px-2.5 py-1 border border-[#8C8F94] bg-white rounded-sm cursor-pointer"
        >
          Choose from Media Library
        </button>
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="/uploads/... or https://..."
        className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm font-mono text-[11px]"
      />
    </div>
  );
}

function ArticleMultiPicker({
  label,
  articles,
  knownArticlesMap = {},
  onCacheArticles,
  selectedIds,
  max,
  onChange,
}: {
  label: string;
  articles: Article[];
  knownArticlesMap?: Record<string, Article>;
  onCacheArticles?: (list: Article[]) => void;
  selectedIds: string[];
  max: number;
  onChange: (ids: string[]) => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [remoteMatches, setRemoteMatches] = useState<Article[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [pickId, setPickId] = useState("");

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setRemoteMatches(null);
      setIsSearching(false);
      return;
    }
    let cancelled = false;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetchAdminPosts({ search: q, status: "published", limit: 40 });
        if (!cancelled) {
          const items = res.items || [];
          setRemoteMatches(items);
          if (onCacheArticles && items.length > 0) {
            onCacheArticles(items);
          }
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const pool = remoteMatches !== null
    ? remoteMatches
    : articles.filter((a) => !a.status || a.status === "published");

  const availableOptions = pool.filter((a) => !selectedIds.includes(a.id)).slice(0, 80);

  const chosen = selectedIds.map((id) => ({
    id,
    article: knownArticlesMap[id] || articles.find((a) => a.id === id) || remoteMatches?.find((a) => a.id === id),
  }));

  const moveChosen = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= selectedIds.length) return;
    const next = [...selectedIds];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onChange(next);
  };

  return (
    <div className="border-t border-[#F0F0F1] pt-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block font-semibold text-[#1D2327]">{label}</label>
        <span className="text-[11px] text-[#646970]">
          {selectedIds.length} / {max} pinned {selectedIds.length === 0 ? "(Auto)" : ""}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[#646970] absolute left-2.5 top-2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search any published article by title or topic..."
            className="w-full pl-7 pr-2.5 py-1.5 border border-[#8C8F94] rounded-sm bg-white text-xs"
          />
        </div>
        <select
          value={pickId}
          onChange={(e) => setPickId(e.target.value)}
          className="flex-1 min-w-[220px] border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white text-xs"
        >
          <option value="">
            {isSearching
              ? "Searching all articles..."
              : `Select published post (${availableOptions.length} shown)...`}
          </option>
          {availableOptions.map((a) => (
            <option key={a.id} value={a.id}>
              [{a.category}] {a.title.slice(0, 72)}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!pickId || selectedIds.length >= max}
          onClick={() => {
            if (!pickId) return;
            const picked = availableOptions.find((a) => a.id === pickId);
            if (picked && onCacheArticles) onCacheArticles([picked]);
            onChange([...selectedIds, pickId]);
            setPickId("");
          }}
          className="px-3 py-1.5 bg-[#1D2327] text-white font-semibold rounded-sm disabled:opacity-40 cursor-pointer text-xs"
        >
          + Add Article
        </button>
      </div>

      {chosen.length > 0 && (
        <div className="space-y-1.5">
          {chosen.map(({ id, article }, idx) => (
            <div
              key={id}
              className="flex items-center justify-between gap-2 bg-[#F6F7F7] border border-[#DCDCDE] px-2.5 py-1.5 rounded-sm"
            >
              <span className="truncate font-medium text-xs">
                #{idx + 1} · {article ? article.title : `Article (${id})`}
                {article?.category ? (
                  <span className="ml-2 text-[10px] uppercase text-[#646970]">[{article.category}]</span>
                ) : null}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => moveChosen(idx, -1)}
                  disabled={idx === 0}
                  className="p-0.5 border border-[#C3C4C7] bg-white rounded-sm disabled:opacity-30 cursor-pointer"
                  title="Move Up"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => moveChosen(idx, 1)}
                  disabled={idx === chosen.length - 1}
                  className="p-0.5 border border-[#C3C4C7] bg-white rounded-sm disabled:opacity-30 cursor-pointer"
                  title="Move Down"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(selectedIds.filter((itemId) => itemId !== id))}
                  className="text-red-600 hover:underline cursor-pointer text-xs ml-1"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
