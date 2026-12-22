import React, { useState, useMemo } from "react";
import { Plus, Search, Tv, Image as ImageIcon, ExternalLink, Film } from "lucide-react";
import { Article, OttListing } from "../../types";
import {
  createOttListing,
  updateOttListing,
  deleteOttListing,
  uploadMedia,
  fetchMediaLibrary,
} from "../../lib/api";
import { MEDIA_ACCEPT_ATTR } from "../../lib/mediaAccept";
import { formatDateTime } from "../../lib/formatters";

interface WpWhatToWatchManagerProps {
  listings: OttListing[];
  articles: Article[];
  onRefresh: () => Promise<void> | void;
  onRefreshMedia: (items: any[]) => void;
  onOpenMediaPicker: (onSelectUrl: (url: string) => void) => void;
}

const OTT_PLATFORM_PRESETS = [
  "Netflix",
  "Prime Video",
  "Apple TV",
  "Disney+ Hotstar",
  "MUBI",
  "SonyLIV",
  "Paramount+",
  "Max",
  "Hulu",
  "Peacock",
  "JioCinema",
  "MGM+",
];

const OTT_BADGE_PRESETS = ["Streaming", "New Release", "Critic Pick", "Trending", "Exclusive"];

export default function WpWhatToWatchManager({
  listings,
  articles,
  onRefresh,
  onRefreshMedia,
  onOpenMediaPicker,
}: WpWhatToWatchManagerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editingItem, setEditingItem] = useState<OttListing | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [badge, setBadge] = useState("Streaming");
  const [publishedAt, setPublishedAt] = useState("");
  const [platforms, setPlatforms] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [trailerUrl, setTrailerUrl] = useState("");
  const [articleSlug, setArticleSlug] = useState("");
  const [summary, setSummary] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [articleSearch, setArticleSearch] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const resetForm = () => {
    setIsEditing(false);
    setEditingItem(null);
    setTitle("");
    setSlug("");
    setBadge("Streaming");
    setPublishedAt("");
    setPlatforms("");
    setPosterUrl("");
    setTrailerUrl("");
    setArticleSlug("");
    setSummary("");
    setArticleSearch("");
  };

  const startNew = () => {
    resetForm();
    setError("");
    setNotice("");
    setPublishedAt(new Date().toISOString().split("T")[0]);
    setIsEditing(true);
  };

  const startEdit = (item: OttListing) => {
    setError("");
    setNotice("");
    setEditingItem(item);
    setTitle(item.title || "");
    setSlug(item.slug || "");
    setBadge(item.badge || "Streaming");
    setPublishedAt(item.publishedAt ? item.publishedAt.split("T")[0] : "");
    setPlatforms((item.platforms || []).join(", "));
    setPosterUrl(item.posterUrl || "");
    setTrailerUrl(item.trailerUrl || "");
    setArticleSlug(item.articleSlug || "");
    setSummary(item.summary || "");
    setArticleSearch("");
    setIsEditing(true);
  };

  const togglePlatformChip = (name: string) => {
    const existing = platforms.split(",").map((p) => p.trim()).filter(Boolean);
    const has = existing.some((p) => p.toLowerCase() === name.toLowerCase());
    const next = has
      ? existing.filter((p) => p.toLowerCase() !== name.toLowerCase())
      : [...existing, name];
    setPlatforms(next.join(", "));
  };

  const handleUploadPoster = (file: File | null) => {
    if (!file) return;
    setIsUploading(true);
    setError("");
    const reader = new FileReader();
    reader.onerror = () => {
      setIsUploading(false);
      setError("Could not read image file.");
    };
    reader.onload = async () => {
      try {
        const res = await uploadMedia(String(reader.result || ""), file.name);
        if (res && res.url) {
          setPosterUrl(res.url);
          const latest = await fetchMediaLibrary();
          onRefreshMedia(latest || []);
        } else {
          setError(res?.error || "Poster upload failed.");
        }
      } catch (err: any) {
        setError(err?.message || "Poster upload failed.");
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!title.trim()) {
      setError("Please enter a title.");
      return;
    }
    const platformList = platforms
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (platformList.length === 0) {
      setError("Please add at least one OTT platform (e.g. Netflix, Prime Video).");
      return;
    }

    setIsSaving(true);
    try {
      const payload: Partial<OttListing> = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        badge: badge.trim() || "Streaming",
        publishedAt: publishedAt
          ? (editingItem?.publishedAt && editingItem.publishedAt.startsWith(publishedAt)
              ? editingItem.publishedAt
              : `${publishedAt}T${new Date().toISOString().split("T")[1]}`)
          : new Date().toISOString(),
        platforms: platformList,
        posterUrl: posterUrl.trim() || null,
        trailerUrl: trailerUrl.trim(),
        articleSlug: articleSlug.trim(),
        summary: summary.trim(),
      };
      const saved = editingItem
        ? await updateOttListing(editingItem.id, payload)
        : await createOttListing(payload);
      setNotice(`${editingItem ? "Updated" : "Added"} "${saved.title}" in What to Watch.`);
      resetForm();
      await onRefresh();
    } catch (err: any) {
      setError(err?.message || "Failed to save What to Watch entry.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (item: OttListing) => {
    if (!confirm(`Delete "${item.title}" from What to Watch?`)) return;
    setError("");
    try {
      await deleteOttListing(item.id);
      setNotice(`Deleted "${item.title}" from What to Watch.`);
      await onRefresh();
    } catch (err: any) {
      setError(err?.message || "Failed to delete entry.");
    }
  };

  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      const matchesPlatform =
        platformFilter === "all" ||
        (item.platforms || []).some((p) => p.toLowerCase().includes(platformFilter.toLowerCase()));
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.platforms || []).some((p) => p.toLowerCase().includes(q)) ||
        (item.articleSlug || "").toLowerCase().includes(q);
      return matchesPlatform && matchesSearch;
    });
  }, [listings, platformFilter, searchQuery]);

  const matchingArticleOptions = useMemo(() => {
    const q = articleSearch.toLowerCase().trim();
    const list = q
      ? articles.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.slug.toLowerCase().includes(q)
        )
      : articles;
    return list.slice(0, 40);
  }, [articles, articleSearch]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C3C4C7] pb-4">
        <div>
          <h2 className="text-2xl font-normal text-[#1D2327] flex items-center gap-2">
            <Tv className="w-5 h-5 text-[#2271B1]" /> What to Watch / OTT ({listings.length})
          </h2>
          <p className="text-xs text-[#646970]">
            Manage streaming cards, platforms, posters, badges, and linked articles that open when readers click a card.
          </p>
        </div>
        {!isEditing && (
          <button
            type="button"
            onClick={startNew}
            className="flex items-center gap-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add OTT Card
          </button>
        )}
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">
          {error}
        </div>
      )}

      {isEditing ? (
        <div className="bg-white border border-[#C3C4C7] p-6 max-w-4xl">
          <h3 className="text-sm font-semibold text-[#1D2327] mb-4">
            {editingItem ? `Edit OTT Card: "${editingItem.title}"` : "Add New What to Watch Card"}
          </h3>
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium mb-1">Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  placeholder="e.g. Dune: Part Two (2024)"
                  className="w-full border border-[#8C8F94] px-3 py-2 text-sm rounded-sm"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  URL Slug <span className="text-[#646970] font-normal">(optional — auto-generated)</span>
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="dune-part-two"
                  className="w-full border border-[#8C8F94] px-3 py-2 font-mono text-[11px] rounded-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block font-medium">Badge Label</label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="Streaming"
                  className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm"
                />
                <div className="flex flex-wrap gap-1">
                  {OTT_BADGE_PRESETS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBadge(b)}
                      className={`px-2 py-0.5 text-[10px] border rounded-sm cursor-pointer ${
                        badge === b
                          ? "bg-[#2271B1] text-white border-[#2271B1] font-semibold"
                          : "bg-[#F6F7F7] border-[#C3C4C7] text-[#50575E]"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Release / Listed Date</label>
                <input
                  type="date"
                  value={publishedAt}
                  onChange={(e) => setPublishedAt(e.target.value)}
                  className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-medium">Platforms * (comma-separated or click chips)</label>
              <input
                type="text"
                value={platforms}
                onChange={(e) => setPlatforms(e.target.value)}
                required
                placeholder="Netflix, Prime Video"
                className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm"
              />
              <div className="flex flex-wrap gap-1.5">
                {OTT_PLATFORM_PRESETS.map((p) => {
                  const active = platforms
                    .split(",")
                    .map((x) => x.trim().toLowerCase())
                    .includes(p.toLowerCase());
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePlatformChip(p)}
                      className={`px-2 py-0.5 text-[10px] border rounded-sm cursor-pointer ${
                        active
                          ? "bg-[#2271B1] text-white border-[#2271B1] font-semibold"
                          : "bg-[#F6F7F7] border-[#C3C4C7] text-[#50575E] hover:border-[#2271B1]"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-medium">Poster Image (/uploads/... or URL)</label>
              <div className="flex gap-3 items-start">
                <div className="w-16 aspect-[2/3] bg-[#F0F0F1] border border-[#C3C4C7] flex-shrink-0 overflow-hidden flex items-center justify-center text-[10px] text-[#646970]">
                  {posterUrl ? (
                    <img src={posterUrl} alt="Poster preview" className="w-full h-full object-cover" />
                  ) : (
                    <span>No Poster</span>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    value={posterUrl}
                    onChange={(e) => setPosterUrl(e.target.value)}
                    placeholder="/uploads/... or https://..."
                    className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm font-mono text-[11px]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" /> {isUploading ? "Uploading..." : "Upload Poster"}
                      <input
                        type="file"
                        accept={MEDIA_ACCEPT_ATTR}
                        disabled={isUploading}
                        className="hidden"
                        onChange={(e) => {
                          handleUploadPoster(e.target.files?.[0] || null);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenMediaPicker((u) => setPosterUrl(u))}
                      className="px-2.5 py-1 border border-[#8C8F94] bg-[#F6F7F7] rounded-sm cursor-pointer"
                    >
                      Media Library
                    </button>
                    {posterUrl && (
                      <button
                        type="button"
                        onClick={() => setPosterUrl("")}
                        className="px-2.5 py-1 border border-red-300 text-red-600 bg-white rounded-sm cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-[#F6F7F7] border border-[#C3C4C7] space-y-2 rounded-sm">
              <label className="block font-semibold text-[#1D2327]">
                Official Trailer Video Link <span className="text-[#646970] font-normal">(YouTube, Vimeo, direct MP4/WebM URL, or upload video)</span>
              </label>
              <input
                type="text"
                value={trailerUrl}
                onChange={(e) => setTrailerUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/... or /uploads/trailer.mp4"
                className="w-full border border-[#8C8F94] px-3 py-2 bg-white font-mono text-[11px] rounded-sm"
              />
              <div className="flex flex-wrap gap-2">
                <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
                  <Film className="w-3 h-3" /> {isUploading ? "Uploading..." : "Upload Trailer Video"}
                  <input
                    type="file"
                    accept={MEDIA_ACCEPT_ATTR}
                    disabled={isUploading}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (file) {
                        setIsUploading(true);
                        setError("");
                        const reader = new FileReader();
                        reader.onload = async () => {
                          try {
                            const res = await uploadMedia(String(reader.result || ""), file.name);
                            if (res?.url) {
                              setTrailerUrl(res.url);
                              const latest = await fetchMediaLibrary();
                              onRefreshMedia(latest || []);
                            } else {
                              setError(res?.error || "Trailer upload failed.");
                            }
                          } catch (err: any) {
                            setError(err?.message || "Trailer upload failed.");
                          } finally {
                            setIsUploading(false);
                          }
                        };
                        reader.readAsDataURL(file);
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onOpenMediaPicker((u) => setTrailerUrl(u))}
                  className="px-2.5 py-1 border border-[#8C8F94] bg-white rounded-sm cursor-pointer"
                >
                  Media Library
                </button>
                {trailerUrl && (
                  <button
                    type="button"
                    onClick={() => setTrailerUrl("")}
                    className="px-2.5 py-1 border border-red-300 text-red-600 bg-white rounded-sm cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="p-3.5 bg-[#F6F7F7] border border-[#C3C4C7] space-y-2 rounded-sm">
              <label className="block font-semibold text-[#1D2327]">
                Linked Article (Opens when reader clicks this card)
              </label>
              <input
                type="text"
                value={articleSlug}
                onChange={(e) => setArticleSlug(e.target.value)}
                placeholder="Paste article slug or ID (e.g. cliff-booth-review-roundup-brad-pitt)"
                className="w-full border border-[#8C8F94] px-3 py-2 bg-white font-mono text-[11px] rounded-sm"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  placeholder="Search existing articles to pick..."
                  className="border border-[#C3C4C7] px-2.5 py-1.5 bg-white text-xs rounded-sm"
                />
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setArticleSlug(e.target.value);
                  }}
                  className="border border-[#C3C4C7] px-2.5 py-1.5 bg-white text-xs rounded-sm"
                >
                  <option value="">-- Quick Pick Article ({matchingArticleOptions.length}) --</option>
                  {matchingArticleOptions.map((a) => (
                    <option key={a.id} value={a.slug}>
                      {a.title} ({a.slug})
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-[#646970]">
                If left blank, clicking the card automatically matches an article by title (or opens a streaming spotlight view).
              </p>
            </div>

            <div>
              <label className="block font-medium mb-1">Short Editorial Note / Summary (optional)</label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Why viewers should stream this title (shown if no linked article exists)."
                className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm"
              />
            </div>

            <div className="flex gap-2 pt-3 border-t border-[#DCDCDE]">
              <button
                type="submit"
                disabled={isSaving || isUploading}
                className="bg-[#2271B1] text-white font-semibold px-5 py-2 rounded-sm cursor-pointer disabled:opacity-50"
              >
                {isSaving ? "Saving..." : editingItem ? "Update OTT Card" : "Publish OTT Card"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="border border-[#8C8F94] bg-[#F6F7F7] px-4 py-2 rounded-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-[#C3C4C7] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#646970] absolute left-3 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, platform, or linked article..."
                className="w-full border border-[#8C8F94] pl-9 pr-3 py-1.5 text-xs rounded-sm"
              />
            </div>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="border border-[#8C8F94] px-3 py-1.5 text-xs bg-white rounded-sm"
            >
              <option value="all">All Platforms ({listings.length})</option>
              {OTT_PLATFORM_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#C3C4C7] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7] text-[#1D2327]">
                <tr>
                  <th className="p-3">Poster</th>
                  <th className="p-3">Title &amp; Badge</th>
                  <th className="p-3">Platforms</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Linked Article (Click Target)</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F1]">
                {filteredListings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#646970]">
                      No What to Watch cards match your search/filter.
                    </td>
                  </tr>
                ) : (
                  filteredListings.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F6F7F7]">
                      <td className="p-3 w-16">
                        <div className="w-10 aspect-[2/3] bg-[#F0F0F1] border border-[#DCDCDE] overflow-hidden flex items-center justify-center">
                          {item.posterUrl ? (
                            <img src={item.posterUrl} alt={item.title} className="w-full h-full object-cover" loading="lazy" />
                          ) : (
                            <Film className="w-4 h-4 text-[#8C8F94]" />
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-[#1D2327]">{item.title}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-[10px] uppercase font-semibold bg-[#1D2327] text-[#C5A059] px-1.5 py-0.5 rounded-sm">
                            {item.badge || "Streaming"}
                          </span>
                          <span className="text-[10px] font-mono text-[#646970]">{item.slug}</span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {(item.platforms || []).map((p) => (
                            <span key={p} className="text-[10px] font-semibold bg-[#F0F6FC] text-[#2271B1] px-1.5 py-0.5 rounded-sm">
                              {p}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 text-[#646970] whitespace-nowrap">
                        {formatDateTime(item.publishedAt)}
                      </td>
                      <td className="p-3">
                        {item.articleSlug ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-mono">
                            <ExternalLink className="w-3 h-3 flex-shrink-0" /> {item.articleSlug}
                          </span>
                        ) : (
                          <span className="text-[10px] text-amber-700">Auto-match by title</span>
                        )}
                      </td>
                      <td className="p-3 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="text-[#2271B1] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="text-red-600 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
