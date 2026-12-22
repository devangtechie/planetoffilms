import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode,
  Globe,
  RefreshCw,
  Save,
  Search,
  X,
} from "lucide-react";
import type { SitemapPostEntry, SitemapState } from "../../types";
import {
  fetchAdminSitemapPreview,
} from "../../lib/api";

export interface AdminSitemapSummary {
  state: SitemapState;
  endpoints: Array<{ id: string; name: string; path: string; description: string }>;
  posts: SitemapPostEntry[];
  writtenDirsCount?: number;
}

interface WpSitemapManagerProps {
  summary: AdminSitemapSummary | null;
  onRefresh: (search?: string) => Promise<void>;
  onGenerate: () => Promise<void>;
  onUpdateSettings: (settings: { autoGenerate?: boolean; baseUrl?: string }) => Promise<void>;
}

export function WpSitemapManager({
  summary,
  onRefresh,
  onGenerate,
  onUpdateSettings,
}: WpSitemapManagerProps) {
  const [search, setSearch] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [autoGenerate, setAutoGenerate] = useState<boolean>(
    summary?.state.autoGenerate !== false
  );
  const [baseUrlInput, setBaseUrlInput] = useState<string>(
    summary?.state.baseUrl || "https://planetoffilms.com"
  );
  const [statusMessage, setStatusMessage] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [previewTitle, setPreviewTitle] = useState("");
  const [previewXml, setPreviewXml] = useState("");
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  useEffect(() => {
    if (summary?.state) {
      setAutoGenerate(summary.state.autoGenerate !== false);
      setBaseUrlInput(summary.state.baseUrl || "https://planetoffilms.com");
    }
  }, [summary?.state.autoGenerate, summary?.state.baseUrl]);

  const state = summary?.state;
  const endpoints = summary?.endpoints || [];
  const posts = summary?.posts || [];

  const handleGenerateClick = async () => {
    setIsGenerating(true);
    setStatusMessage("");
    try {
      await onGenerate();
      setStatusMessage("XML Sitemaps regenerated successfully (sitemap.xml, sitemap_index.xml, post-sitemap.xml, news-sitemap.xml, web-stories-sitemap.xml).");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSettingsSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setStatusMessage("");
    try {
      await onUpdateSettings({ autoGenerate, baseUrl: baseUrlInput.trim() });
      setStatusMessage("XML Sitemap settings saved and sitemaps synced.");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRefresh(search.trim());
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      // Fallback ignored in non-HTTPS contexts
    }
  };

  const openXmlPreview = async (
    type: "main" | "index" | "posts" | "news" | "stories" | "single",
    title: string,
    slug?: string
  ) => {
    setIsLoadingPreview(true);
    setPreviewTitle(title);
    setPreviewXml("");
    try {
      const xml = await fetchAdminSitemapPreview(type, slug);
      setPreviewXml(xml || "Unable to load XML preview.");
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const downloadXml = async (
    type: "main" | "index" | "posts" | "news" | "stories" | "single",
    filename: string,
    slug?: string
  ) => {
    const xml = await fetchAdminSitemapPreview(type, slug);
    if (!xml) return;
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-normal text-[#1D2327] flex items-center gap-2">
            <FileCode className="w-6 h-6 text-[#2271B1]" /> XML Sitemap Generator &amp; Auto-Index
          </h2>
          <p className="text-xs text-[#646970]">
            Automatically generates &amp; updates XML sitemaps for the website and creates a live sitemap URL for each new published post.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onRefresh(search.trim())}
            className="px-3 py-2 border border-[#8C8F94] bg-white hover:bg-[#F6F7F7] text-[#1D2327] text-xs font-medium rounded-sm cursor-pointer"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={handleGenerateClick}
            disabled={isGenerating}
            className="px-4 py-2 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isGenerating ? "animate-spin" : ""}`} />
            {isGenerating ? "Generating XML..." : "Generate XML Sitemap Now"}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-emerald-50 border-l-4 border-emerald-600 px-4 py-2.5 text-xs text-emerald-900 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {statusMessage}
          </span>
          <button type="button" onClick={() => setStatusMessage("")} className="cursor-pointer text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Status + Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-[#C3C4C7] p-3 rounded-sm">
          <div className="text-[11px] text-[#646970]">Total Sitemap URLs</div>
          <div className="text-xl font-bold text-[#1D2327]">{state?.totalUrls ?? 0}</div>
        </div>
        <div className="bg-white border border-[#C3C4C7] p-3 rounded-sm">
          <div className="text-[11px] text-[#646970]">Published Posts</div>
          <div className="text-xl font-bold text-[#2271B1]">{state?.articleCount ?? 0}</div>
        </div>
        <div className="bg-white border border-[#C3C4C7] p-3 rounded-sm">
          <div className="text-[11px] text-[#646970]">Google News URLs</div>
          <div className="text-xl font-bold text-emerald-700">{state?.newsCount ?? 0}</div>
        </div>
        <div className="bg-white border border-[#C3C4C7] p-3 rounded-sm">
          <div className="text-[11px] text-[#646970]">Web Stories</div>
          <div className="text-xl font-bold text-[#1D2327]">{state?.webStoriesCount ?? 0}</div>
        </div>
        <div className="bg-white border border-[#C3C4C7] p-3 rounded-sm">
          <div className="text-[11px] text-[#646970]">Movie Releases</div>
          <div className="text-xl font-bold text-[#1D2327]">{state?.calendarCount ?? 0}</div>
        </div>
        <div className="bg-white border border-[#C3C4C7] p-3 rounded-sm">
          <div className="text-[11px] text-[#646970]">Pages &amp; Categories</div>
          <div className="text-xl font-bold text-[#1D2327]">
            {(state?.coreRoutesCount ?? 0) + (state?.categoriesCount ?? 0)}
          </div>
        </div>
      </div>

      {/* Auto-Generation Info + Settings */}
      <form
        onSubmit={handleSettingsSave}
        className="bg-white border border-[#C3C4C7] rounded-sm p-4 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F0F0F1]">
          <div className="flex items-center gap-2 font-semibold text-[#1D2327]">
            <Globe className="w-4 h-4 text-[#2271B1]" />
            Automatic Post Sitemap Rules
            <span
              className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-sm ${
                state?.autoGenerate !== false
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {state?.autoGenerate !== false ? "Auto-Generate Active" : "Paused"}
            </span>
          </div>
          <div className="text-[11px] text-[#646970]">
            Last Generated:{" "}
            <strong className="text-[#1D2327]">
              {state?.lastGeneratedAt ? new Date(state.lastGeneratedAt).toLocaleString() : "N/A"}
            </strong>
            {state?.triggerReason ? ` · Trigger: ${state.triggerReason}` : ""}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <label className="md:col-span-5 flex items-center gap-2.5 p-2.5 bg-[#F6F7F7] border border-[#DCDCDE] rounded-sm cursor-pointer">
            <input
              type="checkbox"
              checked={autoGenerate}
              onChange={(e) => setAutoGenerate(e.target.checked)}
              className="w-4 h-4 accent-[#2271B1]"
            />
            <span>
              <strong className="block text-[#1D2327]">Auto-create XML sitemap on every new post</strong>
              <span className="text-[11px] text-[#646970]">
                Updates /sitemap.xml, /post-sitemap.xml, /news-sitemap.xml &amp; creates /post-sitemap/[slug].xml automatically.
              </span>
            </span>
          </label>

          <div className="md:col-span-5">
            <label className="block font-semibold text-[#1D2327] mb-1">Canonical Sitemap Base URL</label>
            <input
              type="url"
              value={baseUrlInput}
              onChange={(e) => setBaseUrlInput(e.target.value)}
              placeholder="https://planetoffilms.com"
              className="w-full px-3 py-1.5 border border-[#8C8F94] rounded-sm text-xs text-[#1D2327]"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isSavingSettings}
              className="w-full px-3 py-1.5 bg-[#1D2327] hover:bg-black text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save
            </button>
          </div>
        </div>
      </form>

      {/* Main XML Sitemap Files */}
      <div className="bg-white border border-[#C3C4C7] rounded-sm overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F6F7F7] border-b border-[#DCDCDE] font-semibold text-xs text-[#1D2327]">
          Live XML Sitemap Files (Auto-Updated)
        </div>
        <div className="divide-y divide-[#F0F0F1] text-xs">
          {endpoints.map((ep) => {
            const fullUrl = `${window.location.origin}${ep.path}`;
            const xmlType = ep.id as "main" | "index" | "posts" | "news" | "stories";
            return (
              <div key={ep.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#1D2327] flex items-center gap-2">
                    {ep.name}
                    <code className="px-1.5 py-0.5 bg-[#F0F0F1] text-[#2271B1] rounded-sm text-[11px]">
                      {ep.path}
                    </code>
                  </div>
                  <div className="text-[11px] text-[#646970] mt-0.5">{ep.description}</div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openXmlPreview(xmlType, `${ep.name} (${ep.path})`)}
                    className="px-2.5 py-1 border border-[#8C8F94] bg-white hover:bg-[#F6F7F7] text-[#1D2327] rounded-sm flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview XML
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadXml(xmlType, ep.path.replace(/^\//, ""))}
                    className="px-2.5 py-1 border border-[#8C8F94] bg-white hover:bg-[#F6F7F7] text-[#1D2327] rounded-sm flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(ep.id, fullUrl)}
                    className="px-2.5 py-1 border border-[#8C8F94] bg-white hover:bg-[#F6F7F7] text-[#1D2327] rounded-sm flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> {copiedKey === ep.id ? "Copied" : "Copy URL"}
                  </button>
                  <a
                    href={ep.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 bg-[#2271B1] hover:bg-[#135E96] text-white rounded-sm flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open XML
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-Post Automatic XML Sitemaps */}
      <div className="bg-white border border-[#C3C4C7] rounded-sm overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F6F7F7] border-b border-[#DCDCDE] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-xs text-[#1D2327]">
              Per-Post Automatic XML Sitemaps ({posts.length} latest shown)
            </div>
            <div className="text-[11px] text-[#646970]">
              Har naye published post ke liye automatic individual XML sitemap (`/post-sitemap/[slug].xml`) aur main index entry banti hai.
            </div>
          </div>
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#646970] absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search post title or slug..."
                className="pl-7 pr-2.5 py-1 border border-[#8C8F94] bg-white text-xs rounded-sm w-56"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1 bg-[#2271B1] text-white text-xs rounded-sm cursor-pointer"
            >
              Filter
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F7F7] border-b border-[#DCDCDE]">
              <tr>
                <th className="p-2.5">Post Title</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Lastmod</th>
                <th className="p-2.5">Individual Post Sitemap</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {posts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-5 text-center text-[#646970]">
                    No matching posts found.
                  </td>
                </tr>
              ) : (
                posts.map((post) => {
                  const isPub = post.status === "published";
                  return (
                    <tr key={post.id} className="border-t border-[#F0F0F1] hover:bg-[#F6F7F7]">
                      <td className="p-2.5">
                        <div className="font-medium text-[#1D2327] line-clamp-1">{post.title}</div>
                        <div className="text-[11px] text-[#646970] font-mono">{post.loc}</div>
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-sm ${
                            isPub
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {isPub ? "In Sitemap" : post.status}
                        </span>
                      </td>
                      <td className="p-2.5 whitespace-nowrap text-[#646970]">{post.lastmod}</td>
                      <td className="p-2.5 font-mono text-[11px] text-[#2271B1]">
                        {isPub ? post.postSitemapUrl : "Auto-created on publish"}
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap">
                        {isPub ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openXmlPreview("single", `Post Sitemap: ${post.title}`, post.slug)
                              }
                              className="px-2 py-1 border border-[#8C8F94] bg-white hover:bg-[#F0F0F1] rounded-sm cursor-pointer"
                            >
                              Preview
                            </button>
                            <a
                              href={post.postSitemapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 bg-[#2271B1] text-white rounded-sm inline-flex items-center gap-1"
                            >
                              Open <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#646970]">Draft excluded</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live XML Preview Modal */}
      {(previewTitle || isLoadingPreview) && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#C3C4C7] rounded-sm w-full max-w-4xl max-h-[85vh] flex flex-col shadow-xl">
            <div className="px-4 py-3 bg-[#1D2327] text-white flex items-center justify-between">
              <span className="text-xs font-semibold">{previewTitle}</span>
              <div className="flex items-center gap-2">
                {previewXml && (
                  <button
                    type="button"
                    onClick={() => copyText("modal-xml", previewXml)}
                    className="px-2.5 py-1 bg-[#2C3338] hover:bg-[#3C434A] text-[11px] rounded-sm flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> {copiedKey === "modal-xml" ? "Copied" : "Copy XML"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPreviewTitle("");
                    setPreviewXml("");
                  }}
                  className="text-gray-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto flex-1 bg-[#0F172A] text-emerald-300 text-[11px] font-mono leading-relaxed">
              {isLoadingPreview ? "Generating XML preview..." : <pre className="whitespace-pre-wrap break-all">{previewXml}</pre>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
