// src/components/admin/WpEditorialPageManager.tsx
// Admin curator for the /editorial page (heading, subtitle, curated article order)

import React, { useEffect, useState } from "react";
import { PenTool, Save, Search, Plus, Trash, ArrowUp, ArrowDown } from "lucide-react";
import { Article, HomePageConfig } from "../../types";
import { saveHomeConfig } from "../../lib/api";
import { mergeHomeConfig } from "../../lib/homeConfigDefaults";

interface WpEditorialPageManagerProps {
  homeConfig: HomePageConfig;
  articles: Article[];
  onSaved: (next: HomePageConfig) => void;
}

export default function WpEditorialPageManager({
  homeConfig,
  articles,
  onSaved,
}: WpEditorialPageManagerProps) {
  const [draft, setDraft] = useState<HomePageConfig>(() => mergeHomeConfig(homeConfig));
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<Article[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setDraft(mergeHomeConfig(homeConfig));
  }, [homeConfig]);

  const ed = draft.editorialPage || {
    kicker: "Columns, Opinion Essays & Bureau Voices",
    title: "Editorial",
    subtitle: "Long-form critical essays, staff perspectives, and writer profiles from the Planet of Films editorial bureau.",
    sectionHeading: "Latest Editorial Dispatches",
    curatedArticleIds: [],
    showAutoFallback: true,
  };

  const updateEd = (patch: Partial<NonNullable<HomePageConfig["editorialPage"]>>) => {
    setDraft((prev) => ({
      ...prev,
      editorialPage: { ...ed, ...patch },
    }));
  };

  useEffect(() => {
    const q = searchQ.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}&mode=headline&limit=20`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!cancelled && data && Array.isArray(data.articles)) {
            setSearchResults(data.articles);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [searchQ]);

  const allKnown = new Map<string, Article>();
  for (const a of [...articles, ...(draft.resolvedPinnedArticles || []), ...searchResults]) {
    if (a?.id) allKnown.set(a.id, a);
  }

  const addArticle = (id: string) => {
    if (ed.curatedArticleIds.includes(id)) return;
    updateEd({ curatedArticleIds: [...ed.curatedArticleIds, id] });
  };

  const removeArticle = (id: string) => {
    updateEd({ curatedArticleIds: ed.curatedArticleIds.filter((x) => x !== id) });
  };

  const moveArticle = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= ed.curatedArticleIds.length) return;
    const next = [...ed.curatedArticleIds];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    updateEd({ curatedArticleIds: next });
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await saveHomeConfig(draft);
      const merged = mergeHomeConfig(saved || draft);
      setDraft(merged);
      onSaved(merged);
      setNotice("Editorial Page updated live!");
    } catch (err: any) {
      setError(err?.message || "Failed to save Editorial Page settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C3C4C7] pb-4">
        <div>
          <h2 className="text-2xl font-normal text-[#1D2327] flex items-center gap-2">
            <PenTool className="w-5 h-5 text-[#2271B1]" /> Editorial Page Manager
          </h2>
          <p className="text-xs text-[#646970]">
            Choose the heading and the exact articles that appear on <strong>/editorial</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Editorial Page"}
        </button>
      </div>

      {notice && <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">{notice}</div>}
      {error && <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">{error}</div>}

      {/* Page Header Copy */}
      <div className="bg-white border border-[#C3C4C7] p-5 space-y-3 text-xs">
        <h3 className="font-semibold text-sm text-[#1D2327] border-b border-[#DCDCDE] pb-2">Page Headings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium mb-1">Small Top Label (Kicker)</label>
            <input
              type="text"
              value={ed.kicker}
              onChange={(e) => updateEd({ kicker: e.target.value })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Main Page Title</label>
            <input
              type="text"
              value={ed.title}
              onChange={(e) => updateEd({ title: e.target.value })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium mb-1">Subtitle / Description</label>
            <textarea
              rows={2}
              value={ed.subtitle}
              onChange={(e) => updateEd({ subtitle: e.target.value })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Grid Section Heading</label>
            <input
              type="text"
              value={ed.sectionHeading}
              onChange={(e) => updateEd({ sectionHeading: e.target.value })}
              className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
            />
          </div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={ed.showAutoFallback}
                onChange={(e) => updateEd({ showAutoFallback: e.target.checked })}
                className="accent-[#2271B1]"
              />
              Auto-fill remaining slots with latest Features/Essays
            </label>
          </div>
        </div>
      </div>

      {/* Selected Curated Articles */}
      <div className="bg-white border border-[#C3C4C7] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#DCDCDE] pb-2">
          <h3 className="font-semibold text-sm text-[#1D2327]">
            Articles Selected for Editorial Page ({ed.curatedArticleIds.length})
          </h3>
          <span className="text-[11px] text-[#646970]">Use arrows to change display order</span>
        </div>

        {ed.curatedArticleIds.length === 0 ? (
          <p className="text-[#646970] py-4 text-center bg-[#FAFAFA] border border-dashed border-[#C3C4C7]">
            No articles pinned yet. Search below and click <strong>+ Add</strong> to choose exactly what appears on <strong>/editorial</strong>.
          </p>
        ) : (
          <div className="divide-y divide-[#F0F0F1] border border-[#DCDCDE]">
            {ed.curatedArticleIds.map((id, idx) => {
              const art = allKnown.get(id);
              return (
                <div key={id} className="p-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono font-bold text-[#646970] w-6">#{idx + 1}</span>
                    {art?.image && (
                      <img src={art.image} alt="" className="w-12 h-8 object-cover rounded-xs bg-[#EEE] flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1D2327] truncate">{art?.title || id}</div>
                      {art?.slug && <div className="text-[10px] text-[#646970] font-mono">/{art.category}/{art.slug}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button type="button" onClick={() => moveArticle(idx, -1)} disabled={idx === 0} className="p-1 text-[#50575E] hover:text-[#2271B1] disabled:opacity-30 cursor-pointer" title="Move Up">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => moveArticle(idx, 1)} disabled={idx === ed.curatedArticleIds.length - 1} className="p-1 text-[#50575E] hover:text-[#2271B1] disabled:opacity-30 cursor-pointer" title="Move Down">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => removeArticle(id)} className="p-1 text-red-600 hover:bg-red-50 rounded-sm cursor-pointer" title="Remove">
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Search All 2,194+ Posts to Add */}
        <div className="pt-2 space-y-2">
          <label className="block font-semibold text-[#1D2327]">Add Articles from Database</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8C8F94] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search any article headline to add to Editorial page..."
              className="w-full border border-[#8C8F94] pl-8 pr-3 py-2 rounded-sm"
            />
          </div>
          {searching && <p className="text-[11px] text-[#646970]">Searching full database...</p>}
          {searchResults.length > 0 && (
            <div className="border border-[#DCDCDE] divide-y divide-[#F0F0F1] max-h-64 overflow-y-auto">
              {searchResults.map((art) => {
                const already = ed.curatedArticleIds.includes(art.id);
                return (
                  <div key={art.id} className="p-2.5 flex items-center justify-between gap-3 hover:bg-[#F6F7F7]">
                    <div className="min-w-0">
                      <div className="font-medium text-[#1D2327] truncate">{art.title}</div>
                      <div className="text-[10px] text-[#646970]">{art.subcategory || art.category}</div>
                    </div>
                    <button
                      type="button"
                      disabled={already}
                      onClick={() => addArticle(art.id)}
                      className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        already
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                          : "bg-[#2271B1] hover:bg-[#135E96] text-white"
                      }`}
                    >
                      {already ? "Added" : <><Plus className="w-3 h-3" /> Add</>}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
