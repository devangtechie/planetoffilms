// src/components/admin/WpFestivalPageCurator.tsx
// Admin curator for /festivals-awards: Create/Edit/Delete Award Spotlights &
// choose which articles appear inside "Circuit Dispatches & Reviews".

import React, { useEffect, useState } from "react";
import { Trophy, Plus, Trash, Edit3, Save, Search, ArrowUp, ArrowDown, X } from "lucide-react";
import { Article, AwardSpotlightItem, HomePageConfig } from "../../types";
import { saveHomeConfig } from "../../lib/api";
import { mergeHomeConfig } from "../../lib/homeConfigDefaults";

interface WpFestivalPageCuratorProps {
  homeConfig: HomePageConfig;
  articles: Article[];
  onSaved: (next: HomePageConfig) => void;
}

export default function WpFestivalPageCurator({
  homeConfig,
  articles,
  onSaved,
}: WpFestivalPageCuratorProps) {
  const [draft, setDraft] = useState<HomePageConfig>(() => mergeHomeConfig(homeConfig));
  const [editingSpot, setEditingSpot] = useState<AwardSpotlightItem | null>(null);
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<Article[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setDraft(mergeHomeConfig(homeConfig));
  }, [homeConfig]);

  const fp = draft.festivalsPage || { spotlights: [], circuitDispatchArticleIds: [] };

  const updateFp = (patch: Partial<NonNullable<HomePageConfig["festivalsPage"]>>) => {
    setDraft((prev) => ({
      ...prev,
      festivalsPage: { ...fp, ...patch },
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

  const startNewSpotlight = () => {
    setEditingSpot({
      id: `spot_${Date.now()}`,
      badge: "Awards Spotlight",
      subtitle: "Awards Season Intelligence",
      title: "",
      summary: "",
      image: "",
      authorName: "",
      articleSlug: "",
      active: true,
    });
  };

  const commitSpotlight = () => {
    if (!editingSpot || !editingSpot.title.trim()) {
      setError("Spotlight title is required.");
      return;
    }
    const exists = fp.spotlights.some((s) => s.id === editingSpot.id);
    const nextList = exists
      ? fp.spotlights.map((s) => (s.id === editingSpot.id ? editingSpot : s))
      : [editingSpot, ...fp.spotlights];
    updateFp({ spotlights: nextList });
    setEditingSpot(null);
    setError("");
  };

  const deleteSpotlight = (id: string) => {
    updateFp({ spotlights: fp.spotlights.filter((s) => s.id !== id) });
  };

  const addDispatch = (id: string) => {
    if (fp.circuitDispatchArticleIds.includes(id)) return;
    updateFp({ circuitDispatchArticleIds: [...fp.circuitDispatchArticleIds, id] });
  };

  const removeDispatch = (id: string) => {
    updateFp({ circuitDispatchArticleIds: fp.circuitDispatchArticleIds.filter((x) => x !== id) });
  };

  const moveDispatch = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fp.circuitDispatchArticleIds.length) return;
    const next = [...fp.circuitDispatchArticleIds];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    updateFp({ circuitDispatchArticleIds: next });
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
      setNotice("Award Spotlights & Circuit Dispatches saved live!");
    } catch (err: any) {
      setError(err?.message || "Failed to save Festival & Awards page curation.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 mt-8 pt-6 border-t-2 border-[#C3C4C7]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#1D2327] flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-600" /> Award Spotlights &amp; Circuit Dispatches Curator
          </h3>
          <p className="text-xs text-[#646970]">
            Create/edit custom <strong>Award Spotlight</strong> banners and pick exact articles for <strong>Circuit Dispatches &amp; Reviews</strong> on <strong>/festivals-awards</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Spotlights & Dispatches"}
        </button>
      </div>

      {notice && <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">{notice}</div>}
      {error && <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">{error}</div>}

      {/* Award Spotlights CRUD */}
      <div className="bg-white border border-[#C3C4C7] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#DCDCDE] pb-2">
          <span className="font-semibold text-sm text-[#1D2327]">
            Award Spotlights ({fp.spotlights.length})
          </span>
          <button
            type="button"
            onClick={startNewSpotlight}
            className="px-3 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Award Spotlight
          </button>
        </div>

        {editingSpot && (
          <div className="bg-[#F6F9FC] border border-[#2271B1] p-4 rounded-sm space-y-3">
            <div className="flex items-center justify-between">
              <strong className="text-[#1D2327]">Edit Award Spotlight</strong>
              <button type="button" onClick={() => setEditingSpot(null)} className="text-[#646970] hover:text-black cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Badge Label</label>
                <input
                  type="text"
                  value={editingSpot.badge}
                  onChange={(e) => setEditingSpot({ ...editingSpot, badge: e.target.value })}
                  placeholder="Awards Spotlight"
                  className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Category / Subtitle</label>
                <input
                  type="text"
                  value={editingSpot.subtitle}
                  onChange={(e) => setEditingSpot({ ...editingSpot, subtitle: e.target.value })}
                  placeholder="Oscars 2027 Coverage"
                  className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Headline / Title *</label>
                <input
                  type="text"
                  value={editingSpot.title}
                  onChange={(e) => setEditingSpot({ ...editingSpot, title: e.target.value })}
                  className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Short Summary</label>
                <textarea
                  rows={2}
                  value={editingSpot.summary}
                  onChange={(e) => setEditingSpot({ ...editingSpot, summary: e.target.value })}
                  className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Image URL</label>
                <input
                  type="text"
                  value={editingSpot.image}
                  onChange={(e) => setEditingSpot({ ...editingSpot, image: e.target.value })}
                  placeholder="/uploads/... or https://..."
                  className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Linked Article Slug (optional)</label>
                <input
                  type="text"
                  value={editingSpot.articleSlug || ""}
                  onChange={(e) => setEditingSpot({ ...editingSpot, articleSlug: e.target.value })}
                  placeholder="e.g. oscars-2027-shortlist"
                  className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 font-mono rounded-sm"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Author / Byline (optional)</label>
                <input
                  type="text"
                  value={editingSpot.authorName || ""}
                  onChange={(e) => setEditingSpot({ ...editingSpot, authorName: e.target.value })}
                  className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={editingSpot.active}
                    onChange={(e) => setEditingSpot({ ...editingSpot, active: e.target.checked })}
                    className="accent-[#2271B1]"
                  />
                  Active (Show on Festivals &amp; Awards page)
                </label>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={commitSpotlight}
                className="px-3.5 py-1.5 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer"
              >
                Apply Spotlight
              </button>
              <button
                type="button"
                onClick={() => setEditingSpot(null)}
                className="px-3.5 py-1.5 border border-[#8C8F94] bg-white rounded-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {fp.spotlights.length === 0 ? (
          <p className="text-[#646970] py-3 text-center bg-[#FAFAFA] border border-dashed border-[#C3C4C7]">
            No custom Award Spotlight created yet. Click <strong>New Award Spotlight</strong> to add one (remember to click Save).
          </p>
        ) : (
          <div className="space-y-2">
            {fp.spotlights.map((sp) => (
              <div key={sp.id} className="border border-[#DCDCDE] p-3 flex items-center justify-between gap-3 bg-[#FAFAFA]">
                <div className="flex items-center gap-3 min-w-0">
                  {sp.image && <img src={sp.image} alt="" className="w-16 h-10 object-cover rounded-xs bg-[#DDD] flex-shrink-0" />}
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1D2327] truncate">{sp.title}</div>
                    <div className="text-[10px] text-[#646970]">
                      {sp.badge} · {sp.active ? "Active" : "Hidden"} {sp.articleSlug ? `· /${sp.articleSlug}` : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button type="button" onClick={() => setEditingSpot(sp)} className="px-2.5 py-1 border border-[#2271B1] text-[#2271B1] rounded-sm inline-flex items-center gap-1 cursor-pointer">
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                  <button type="button" onClick={() => deleteSpotlight(sp.id)} className="p-1 text-red-600 hover:bg-red-50 rounded-sm cursor-pointer">
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Circuit Dispatches & Reviews Picker */}
      <div className="bg-white border border-[#C3C4C7] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#DCDCDE] pb-2">
          <span className="font-semibold text-sm text-[#1D2327]">
            Circuit Dispatches &amp; Reviews — Pinned Articles ({fp.circuitDispatchArticleIds.length})
          </span>
          <span className="text-[11px] text-[#646970]">Shown first inside Circuit Dispatches &amp; Reviews</span>
        </div>

        {fp.circuitDispatchArticleIds.length > 0 && (
          <div className="divide-y divide-[#F0F0F1] border border-[#DCDCDE]">
            {fp.circuitDispatchArticleIds.map((id, idx) => {
              const art = allKnown.get(id);
              return (
                <div key={id} className="p-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-mono font-bold text-[#646970]">#{idx + 1}</span>
                    <span className="font-semibold text-[#1D2327] truncate">{art?.title || id}</span>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button type="button" onClick={() => moveDispatch(idx, -1)} disabled={idx === 0} className="p-1 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => moveDispatch(idx, 1)} disabled={idx === fp.circuitDispatchArticleIds.length - 1} className="p-1 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => removeDispatch(id)} className="p-1 text-red-600 cursor-pointer"><Trash className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8C8F94] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search any article headline to pin in Circuit Dispatches & Reviews..."
            className="w-full border border-[#8C8F94] pl-8 pr-3 py-2 rounded-sm"
          />
        </div>
        {searching && <p className="text-[11px] text-[#646970]">Searching...</p>}
        {searchResults.length > 0 && (
          <div className="border border-[#DCDCDE] divide-y divide-[#F0F0F1] max-h-56 overflow-y-auto">
            {searchResults.map((art) => {
              const already = fp.circuitDispatchArticleIds.includes(art.id);
              return (
                <div key={art.id} className="p-2.5 flex items-center justify-between gap-3 hover:bg-[#F6F7F7]">
                  <span className="font-medium text-[#1D2327] truncate">{art.title}</span>
                  <button
                    type="button"
                    disabled={already}
                    onClick={() => addDispatch(art.id)}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold cursor-pointer ${
                      already ? "bg-emerald-50 text-emerald-700" : "bg-[#2271B1] text-white"
                    }`}
                  >
                    {already ? "Pinned" : "+ Pin"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
