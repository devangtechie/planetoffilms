// src/components/admin/WpSearchConsolePanel.tsx
// Google Search Console & Page Indexing Suite inside Admin Panel.
// Connects via Google Service Account JSON (zero hardcoded secrets) for live
// GSC Performance, URL Inspection, Sitemap Submission, and Google Indexing API + IndexNow.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileCode,
  Globe,
  KeyRound,
  Link2,
  RefreshCw,
  Search,
  Send,
  Settings,
  Trash2,
  Upload,
} from "lucide-react";
import type { Article } from "../../types";
import {
  disconnectGoogleIntegration,
  fetchGoogleIntegrationStatus,
  fetchGscPerformance,
  fetchGscSitemaps,
  GoogleIntegrationStatus,
  IndexingLogEntry,
  inspectGscUrl,
  saveGoogleIntegrationConfig,
  submitGscSitemap,
  submitUrlsForIndexing,
} from "../../lib/api";
import { formatDateTime } from "../../lib/formatters";

interface WpSearchConsolePanelProps {
  articles: Article[];
  isAdminOnly: boolean;
  onConnectionChanged?: () => void;
}

type GscTab = "performance" | "indexing" | "sitemaps" | "connect";

const BASE_SITE_URL = "https://planetoffilms.com";

const KNOWN_SITEMAPS = [
  { label: "Main Sitemap", url: `${BASE_SITE_URL}/sitemap.xml` },
  { label: "Sitemap Index", url: `${BASE_SITE_URL}/sitemap_index.xml` },
  { label: "Google News Sitemap", url: `${BASE_SITE_URL}/news-sitemap.xml` },
  { label: "Web Stories Sitemap", url: `${BASE_SITE_URL}/web-stories-sitemap.xml` },
];

export default function WpSearchConsolePanel({
  articles,
  isAdminOnly,
  onConnectionChanged,
}: WpSearchConsolePanelProps) {
  const [activeTab, setActiveTab] = useState<GscTab>("performance");
  const [status, setStatus] = useState<GoogleIntegrationStatus | null>(null);
  const [logs, setLogs] = useState<IndexingLogEntry[]>([]);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Performance state
  const [days, setDays] = useState(28);
  const [perf, setPerf] = useState<any | null>(null);
  const [loadingPerf, setLoadingPerf] = useState(false);

  // Sitemaps state
  const [gscSitemaps, setGscSitemaps] = useState<any[]>([]);
  const [loadingSitemaps, setLoadingSitemaps] = useState(false);
  const [sitemapError, setSitemapError] = useState("");
  const [sitemapNotice, setSitemapNotice] = useState("");
  const [submittingSitemap, setSubmittingSitemap] = useState("");

  // Inspect & Index state
  const [inspectInput, setInspectInput] = useState(`${BASE_SITE_URL}/`);
  const [inspectResult, setInspectResult] = useState<any | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [indexUrlsText, setIndexUrlsText] = useState("");
  const [indexingBusy, setIndexingBusy] = useState(false);
  const [indexNotice, setIndexNotice] = useState("");
  const [articleFilter, setArticleFilter] = useState("");

  // Connect Google Account form state
  const [ga4PropertyId, setGa4PropertyId] = useState("473440212");
  const [gscSiteUrl, setGscSiteUrl] = useState("https://planetoffilms.com/");
  const [serviceAccountJson, setServiceAccountJson] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    const res = await fetchGoogleIntegrationStatus();
    if (res) {
      setStatus(res.status);
      setLogs(res.logs || []);
      setGa4PropertyId(res.status.ga4PropertyId || "473440212");
      setGscSiteUrl(res.status.gscSiteUrl || "https://planetoffilms.com/");
    }
    setLoadingStatus(false);
  }, []);

  const loadPerformance = useCallback(
    async (targetDays = days) => {
      setLoadingPerf(true);
      const res = await fetchGscPerformance(targetDays);
      setPerf(res);
      setLoadingPerf(false);
    },
    [days]
  );

  const loadSitemaps = useCallback(async () => {
    setLoadingSitemaps(true);
    setSitemapError("");
    const res = await fetchGscSitemaps();
    if (res?.sitemaps) setGscSitemaps(res.sitemaps);
    if (res?.error) setSitemapError(res.error);
    setLoadingSitemaps(false);
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!status?.connected) return;
    if (activeTab === "performance") loadPerformance(days);
    if (activeTab === "sitemaps") loadSitemaps();
  }, [status?.connected, activeTab, days, loadPerformance, loadSitemaps]);

  const recentArticles = useMemo(() => {
    const q = articleFilter.trim().toLowerCase();
    return articles
      .filter((a) => !q || a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q))
      .slice(0, 15);
  }, [articles, articleFilter]);

  const handleInspect = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? inspectInput).trim();
    if (!target) return;
    setInspectInput(target);
    setInspecting(true);
    setInspectResult(null);
    const res = await inspectGscUrl(target);
    setInspectResult(res);
    setInspecting(false);
  };

  const handleSubmitIndexUrls = async (overrideUrls?: string[]) => {
    const urls = overrideUrls
      ? overrideUrls
      : indexUrlsText
          .split(/\r?\n|,/)
          .map((u) => u.trim())
          .filter(Boolean);
    if (urls.length === 0) return;

    setIndexingBusy(true);
    setIndexNotice("");
    const res = await submitUrlsForIndexing(urls, "URL_UPDATED");
    if (res.ok) {
      if (res.logs) setLogs(res.logs);
      const googleOkCount = (res.results || []).filter((r) => r.googleOk).length;
      setIndexNotice(
        status?.connected
          ? `Submitted ${urls.length} URL(s): Google Indexing API OK for ${googleOkCount}/${urls.length}, IndexNow sent for all.`
          : `IndexNow ping sent for ${urls.length} URL(s) (Bing/Yandex/Naver). Connect Google Service Account for Google Indexing API.`
      );
      if (!overrideUrls) setIndexUrlsText("");
    } else {
      setIndexNotice(res.error || "Failed to submit URLs.");
    }
    setIndexingBusy(false);
  };

  const handleSubmitSitemap = async (feedpath: string) => {
    setSubmittingSitemap(feedpath);
    setSitemapNotice("");
    setSitemapError("");
    const res = await submitGscSitemap(feedpath);
    if (res?.ok) {
      setSitemapNotice(`Submitted to Google Search Console: ${feedpath}`);
      await loadSitemaps();
    } else {
      setSitemapError(res?.error || "Failed to submit sitemap.");
    }
    setSubmittingSitemap("");
  };

  const handleJsonFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setServiceAccountJson(String(reader.result || ""));
    };
    reader.readAsText(file);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigMsg(null);
    const res = await saveGoogleIntegrationConfig({
      ga4PropertyId: ga4PropertyId.trim(),
      gscSiteUrl: gscSiteUrl.trim(),
      serviceAccountJson: serviceAccountJson.trim() || undefined,
    });
    if (res.ok && res.status) {
      setStatus(res.status);
      setServiceAccountJson("");
      setConfigMsg({
        type: "ok",
        text: res.status.connected
          ? `Connected to ${res.status.clientEmail} (GA4: ${res.status.ga4PropertyId})`
          : "Settings saved. Paste Service Account JSON to connect live Google APIs.",
      });
      onConnectionChanged?.();
    } else {
      setConfigMsg({ type: "err", text: res.error || "Failed to save settings." });
    }
    setSavingConfig(false);
  };

  const handleDisconnect = async () => {
    if (!window.confirm("Disconnect saved Google Service Account credentials?")) return;
    const res = await disconnectGoogleIntegration();
    if (res?.status) {
      setStatus(res.status);
      setPerf(null);
      setGscSitemaps([]);
      setConfigMsg({ type: "ok", text: "Google Service Account disconnected." });
      onConnectionChanged?.();
    }
  };

  // Performance SVG Chart geometry
  const perfSeries: any[] = perf?.series || [];
  const chartW = 760;
  const chartH = 200;
  const padL = 40;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const maxClicks = Math.max(1, ...perfSeries.map((d) => Number(d.clicks || 0)));
  const maxImp = Math.max(1, ...perfSeries.map((d) => Number(d.impressions || 0)));
  const clickPath = perfSeries
    .map((d, i) => {
      const x = perfSeries.length <= 1 ? padL + innerW / 2 : padL + (i / (perfSeries.length - 1)) * innerW;
      const y = padT + innerH - (Number(d.clicks || 0) / maxClicks) * innerH;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const impPath = perfSeries
    .map((d, i) => {
      const x = perfSeries.length <= 1 ? padL + innerW / 2 : padL + (i / (perfSeries.length - 1)) * innerW;
      const y = padT + innerH - (Number(d.impressions || 0) / maxImp) * innerH;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const tabs: Array<{ id: GscTab; label: string; Icon: any }> = [
    { id: "performance", label: "Search Performance", Icon: Globe },
    { id: "indexing", label: "URL Inspection & Index", Icon: Send },
    { id: "sitemaps", label: "GSC Sitemaps", Icon: FileCode },
    { id: "connect", label: "Connect Google API", Icon: KeyRound },
  ];

  return (
    <div className="space-y-5 font-sans">
      {/* Header */}
      <div className="bg-white border border-[#DADCE0] rounded-md px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#1A73E8]" />
            <h2 className="text-xl font-semibold text-[#202124]">
              Google Search Console &amp; Page Indexing
            </h2>
            {!loadingStatus && (
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                  status?.connected
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                {status?.connected ? "Connected" : "Setup Needed"}
              </span>
            )}
          </div>
          <p className="text-xs text-[#5F6368] mt-0.5">
            {status?.connected
              ? `Live GSC Property: ${status.gscSiteUrl} · GA4 Property: ${status.ga4PropertyId} · Account: ${status.clientEmail}`
              : "Connect your Google Service Account once to pull exact GA4 traffic, Search Console performance, URL inspection, and instant indexing directly in Admin."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadStatus();
            if (status?.connected && activeTab === "performance") loadPerformance(days);
            if (status?.connected && activeTab === "sitemaps") loadSitemaps();
          }}
          className="px-3 py-1.5 border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-[#202124] text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1 border-b border-[#DADCE0]">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === id
                ? "border-[#1A73E8] text-[#1A73E8] bg-white"
                : "border-transparent text-[#5F6368] hover:text-[#202124]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* Not Connected Banner (shown on API tabs) */}
      {!loadingStatus && !status?.connected && activeTab !== "connect" && activeTab !== "indexing" && (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Google Service Account not connected yet</p>
              <p className="text-amber-800 mt-0.5">
                Upload or paste your Google Service Account JSON in the <strong>Connect Google API</strong> tab to unlock exact Google Analytics 4 numbers, Search Console queries/clicks, URL inspection, and GSC sitemap status.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("connect")}
            className="px-3 py-1.5 bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold rounded-md cursor-pointer inline-flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" /> Connect Google API
          </button>
        </div>
      )}

      {/* TAB 1: SEARCH PERFORMANCE */}
      {activeTab === "performance" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#5F6368]">
              {perf?.startDate && perf?.endDate
                ? `Data from ${perf.startDate} to ${perf.endDate}`
                : "Google Search Console clicks, impressions, CTR, and average position."}
            </p>
            <div className="inline-flex bg-[#F1F3F4] rounded-md p-0.5 border border-[#DADCE0]">
              {[7, 28, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm cursor-pointer ${
                    days === d ? "bg-white text-[#1A73E8] shadow-xs" : "text-[#5F6368]"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>

          {perf?.error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 text-xs text-red-800">
              {perf.error}
            </div>
          )}

          {loadingPerf ? (
            <div className="bg-white border border-[#DADCE0] rounded-md p-10 text-center text-xs text-[#5F6368]">
              Loading live Search Console performance...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#1A73E8] uppercase">Total Clicks</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {Number(perf?.totals?.clicks || 0).toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#7C3AED] uppercase">Total Impressions</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {Number(perf?.totals?.impressions || 0).toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#1E8E3E] uppercase">Average CTR</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {perf?.totals?.ctr ?? 0}%
                  </div>
                </div>
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#E37400] uppercase">Average Position</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {perf?.totals?.position ?? 0}
                  </div>
                </div>
              </div>

              {perfSeries.length > 0 && (
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-semibold text-[#202124]">
                      Clicks (blue) vs Impressions (purple)
                    </h3>
                  </div>
                  <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-48">
                    <line x1={padL} y1={padT + innerH} x2={chartW - padR} y2={padT + innerH} stroke="#E5E7EB" />
                    <path d={impPath} fill="none" stroke="#7C3AED" strokeWidth="2" />
                    <path d={clickPath} fill="none" stroke="#1A73E8" strokeWidth="2.5" />
                  </svg>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#DADCE0] text-xs font-semibold text-[#202124]">
                    Top Search Queries
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8F9FA] text-[#5F6368]">
                        <tr>
                          <th className="text-left px-3 py-2">Query</th>
                          <th className="text-right px-2 py-2">Clicks</th>
                          <th className="text-right px-2 py-2">Impr.</th>
                          <th className="text-right px-2 py-2">CTR</th>
                          <th className="text-right px-3 py-2">Pos.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F4]">
                        {(perf?.topQueries || []).length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-3 py-6 text-center text-[#5F6368]">
                              {status?.connected ? "No query data for this range." : "Connect Google API to view live queries."}
                            </td>
                          </tr>
                        ) : (
                          (perf?.topQueries || []).map((q: any) => (
                            <tr key={q.query} className="hover:bg-[#F8F9FA]">
                              <td className="px-3 py-2 font-medium text-[#202124]">{q.query}</td>
                              <td className="px-2 py-2 text-right font-mono">{q.clicks}</td>
                              <td className="px-2 py-2 text-right font-mono">{q.impressions}</td>
                              <td className="px-2 py-2 text-right font-mono">{q.ctr}%</td>
                              <td className="px-3 py-2 text-right font-mono">{q.position}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#DADCE0] text-xs font-semibold text-[#202124]">
                    Top Indexed Pages
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8F9FA] text-[#5F6368]">
                        <tr>
                          <th className="text-left px-3 py-2">Page</th>
                          <th className="text-right px-2 py-2">Clicks</th>
                          <th className="text-right px-2 py-2">Impr.</th>
                          <th className="text-right px-3 py-2">Pos.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F4]">
                        {(perf?.topPages || []).length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-6 text-center text-[#5F6368]">
                              {status?.connected ? "No page data for this range." : "Connect Google API to view live pages."}
                            </td>
                          </tr>
                        ) : (
                          (perf?.topPages || []).map((p: any) => (
                            <tr key={p.page} className="hover:bg-[#F8F9FA]">
                              <td className="px-3 py-2 font-mono text-[11px] text-[#1A73E8] max-w-[260px] truncate">
                                <a href={p.page} target="_blank" rel="noreferrer" className="hover:underline">
                                  {p.page.replace(BASE_SITE_URL, "") || "/"}
                                </a>
                              </td>
                              <td className="px-2 py-2 text-right font-mono">{p.clicks}</td>
                              <td className="px-2 py-2 text-right font-mono">{p.impressions}</td>
                              <td className="px-3 py-2 text-right font-mono">{p.position}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: URL INSPECTION & INSTANT INDEXING */}
      {activeTab === "indexing" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* URL Inspection */}
            <div className="bg-white border border-[#DADCE0] rounded-md p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#202124] flex items-center gap-1.5">
                <Search className="w-4 h-4 text-[#1A73E8]" /> Google URL Inspection
              </h3>
              <p className="text-[11px] text-[#5F6368]">
                Check live Google index status, coverage state, canonical URL, and last crawl time.
              </p>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={inspectInput}
                  onChange={(e) => setInspectInput(e.target.value)}
                  placeholder="https://planetoffilms.com/your-article-slug"
                  className="flex-1 border border-[#DADCE0] rounded-md px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={inspecting || !status?.connected}
                  onClick={() => handleInspect()}
                  className="px-3.5 py-2 bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold rounded-md cursor-pointer disabled:opacity-50"
                >
                  {inspecting ? "Inspecting..." : "Inspect"}
                </button>
              </div>
              {!status?.connected && (
                <p className="text-[11px] text-amber-700">
                  Connect Google Service Account first to use live URL Inspection.
                </p>
              )}

              {inspectResult && (
                <div
                  className={`p-3 rounded-md border text-xs space-y-1.5 ${
                    inspectResult.ok
                      ? inspectResult.verdict === "PASS"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                        : "bg-amber-50 border-amber-200 text-amber-950"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  {inspectResult.ok ? (
                    <>
                      <div className="font-bold flex items-center justify-between gap-2">
                        <span>{inspectResult.coverageState}</span>
                        <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-white border">
                          {inspectResult.verdict}
                        </span>
                      </div>
                      <div className="text-[11px] space-y-0.5 font-mono">
                        <div>Indexing: {inspectResult.indexingState || "N/A"}</div>
                        <div>Fetch: {inspectResult.pageFetchState || "N/A"}</div>
                        <div>Robots: {inspectResult.robotsTxtState || "N/A"}</div>
                        <div>Last Crawl: {inspectResult.lastCrawlTime ? formatDateTime(inspectResult.lastCrawlTime) : "Not yet crawled"}</div>
                        <div className="truncate">Google Canonical: {inspectResult.googleCanonical || "N/A"}</div>
                      </div>
                      {inspectResult.inspectionResultLink && (
                        <a
                          href={inspectResult.inspectionResultLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#1A73E8] font-semibold hover:underline pt-1"
                        >
                          Open in Google Search Console <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </>
                  ) : (
                    <span>{inspectResult.error}</span>
                  )}
                </div>
              )}
            </div>

            {/* Instant Indexing Submission */}
            <div className="bg-white border border-[#DADCE0] rounded-md p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#202124] flex items-center gap-1.5">
                <Send className="w-4 h-4 text-emerald-600" /> Request Page Indexing
              </h3>
              <p className="text-[11px] text-[#5F6368]">
                Paste one or more URLs (one per line) to submit to <strong>Google Indexing API</strong> (when connected) + <strong>IndexNow</strong> (Bing/Yandex/Naver).
              </p>
              <textarea
                rows={4}
                value={indexUrlsText}
                onChange={(e) => setIndexUrlsText(e.target.value)}
                placeholder={"https://planetoffilms.com/article-slug\nhttps://planetoffilms.com/web-stories/story-slug"}
                className="w-full border border-[#DADCE0] rounded-md px-3 py-2 text-xs font-mono"
              />
              <button
                type="button"
                disabled={indexingBusy || !indexUrlsText.trim()}
                onClick={() => handleSubmitIndexUrls()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {indexingBusy ? "Submitting..." : "Request Indexing Now"}
              </button>
              {indexNotice && (
                <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 rounded-md">
                  {indexNotice}
                </div>
              )}
            </div>
          </div>

          {/* Quick Pick Recent Articles */}
          <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DADCE0] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#202124]">
                Quick Inspect / Index Recent Articles
              </h3>
              <input
                type="text"
                value={articleFilter}
                onChange={(e) => setArticleFilter(e.target.value)}
                placeholder="Filter articles..."
                className="border border-[#DADCE0] rounded-md px-2.5 py-1 text-xs w-52"
              />
            </div>
            <div className="divide-y divide-[#F1F3F4] max-h-80 overflow-y-auto">
              {recentArticles.map((art) => {
                const fullUrl = `${BASE_SITE_URL}/${art.slug}`;
                return (
                  <div
                    key={art.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-[#F8F9FA]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[#202124] truncate">{art.title}</div>
                      <div className="text-[10px] font-mono text-[#5F6368] truncate">{fullUrl}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!status?.connected || inspecting}
                        onClick={() => handleInspect(fullUrl)}
                        className="px-2.5 py-1 border border-[#DADCE0] bg-white hover:bg-[#F1F3F4] text-[11px] font-semibold rounded cursor-pointer disabled:opacity-40"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        disabled={indexingBusy}
                        onClick={() => handleSubmitIndexUrls([fullUrl])}
                        className="px-2.5 py-1 bg-[#1A73E8] hover:bg-[#1557B0] text-white text-[11px] font-semibold rounded cursor-pointer disabled:opacity-40"
                      >
                        Request Index
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Indexing History Log */}
          <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DADCE0] text-xs font-semibold text-[#202124]">
              Recent Indexing Requests Log ({logs.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8F9FA] text-[#5F6368]">
                  <tr>
                    <th className="text-left px-3 py-2">URL</th>
                    <th className="text-left px-3 py-2">Google API</th>
                    <th className="text-left px-3 py-2">IndexNow</th>
                    <th className="text-left px-3 py-2">By</th>
                    <th className="text-left px-3 py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F4]">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-[#5F6368]">
                        No manual indexing requests recorded yet.
                      </td>
                    </tr>
                  ) : (
                    logs.slice(0, 30).map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8F9FA]">
                        <td className="px-3 py-2 font-mono text-[11px] max-w-[260px] truncate" title={log.error || log.url}>
                          {log.url}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              log.googleOk
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {log.googleStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-emerald-700 font-semibold">
                          {log.indexNowOk ? "Sent" : "No"}
                        </td>
                        <td className="px-3 py-2 text-[#5F6368]">{log.requestedBy}</td>
                        <td className="px-3 py-2 text-[#5F6368] whitespace-nowrap">
                          {formatDateTime(log.timestamp)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GSC SITEMAPS */}
      {activeTab === "sitemaps" && (
        <div className="space-y-4">
          {sitemapNotice && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {sitemapNotice}
            </div>
          )}
          {sitemapError && (
            <div className="bg-red-50 border border-red-200 rounded-md px-3 py-2 text-xs text-red-900">
              {sitemapError}
            </div>
          )}

          <div className="bg-white border border-[#DADCE0] rounded-md p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#202124]">
              One-Click Submit Sitemaps to Google Search Console
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {KNOWN_SITEMAPS.map((sm) => (
                <div
                  key={sm.url}
                  className="border border-[#DADCE0] rounded-md px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#202124]">{sm.label}</div>
                    <div className="text-[10px] font-mono text-[#5F6368] truncate">{sm.url}</div>
                  </div>
                  <button
                    type="button"
                    disabled={!status?.connected || submittingSitemap === sm.url}
                    onClick={() => handleSubmitSitemap(sm.url)}
                    className="px-2.5 py-1 bg-[#1A73E8] hover:bg-[#1557B0] text-white text-[11px] font-semibold rounded shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    {submittingSitemap === sm.url ? "Sending..." : "Submit"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DADCE0] text-xs font-semibold text-[#202124]">
              Registered Sitemaps in Google Search Console
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8F9FA] text-[#5F6368]">
                  <tr>
                    <th className="text-left px-3 py-2">Sitemap URL</th>
                    <th className="text-left px-3 py-2">Last Downloaded</th>
                    <th className="text-right px-3 py-2">Errors</th>
                    <th className="text-right px-3 py-2">Warnings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F4]">
                  {loadingSitemaps ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-[#5F6368]">
                        Loading sitemaps from Google Search Console...
                      </td>
                    </tr>
                  ) : gscSitemaps.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-[#5F6368]">
                        {status?.connected
                          ? "No sitemaps registered yet in GSC. Use the Submit buttons above."
                          : "Connect Google API to view registered sitemaps."}
                      </td>
                    </tr>
                  ) : (
                    gscSitemaps.map((sm: any) => (
                      <tr key={sm.path} className="hover:bg-[#F8F9FA]">
                        <td className="px-3 py-2 font-mono text-[11px] text-[#1A73E8]">{sm.path}</td>
                        <td className="px-3 py-2 text-[#5F6368]">
                          {sm.lastDownloaded ? formatDateTime(sm.lastDownloaded) : "Pending"}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">{sm.errors ?? 0}</td>
                        <td className="px-3 py-2 text-right font-mono">{sm.warnings ?? 0}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CONNECT GOOGLE ACCOUNT */}
      {activeTab === "connect" && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <form
            onSubmit={handleSaveConfig}
            className="lg:col-span-3 bg-white border border-[#DADCE0] rounded-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#202124] flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-[#1A73E8]" /> Google Service Account Settings
              </h3>
              {status?.connected && isAdminOnly && !status.hasEnvJson && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="text-xs text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Disconnect
                </button>
              )}
            </div>

            {status?.connected && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 text-xs text-emerald-900 space-y-0.5">
                <div className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Connected ({status.source})
                </div>
                <div className="font-mono text-[11px]">{status.clientEmail}</div>
                {status.updatedAt && (
                  <div className="text-[10px] text-emerald-700">
                    Updated {formatDateTime(status.updatedAt)} by {status.updatedBy}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#202124] mb-1">
                  GA4 Property ID (numeric)
                </label>
                <input
                  type="text"
                  value={ga4PropertyId}
                  onChange={(e) => setGa4PropertyId(e.target.value)}
                  disabled={!isAdminOnly}
                  placeholder="473440212"
                  className="w-full border border-[#DADCE0] rounded-md px-3 py-2 text-xs font-mono disabled:bg-[#F8F9FA]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#202124] mb-1">
                  Search Console Property URL
                </label>
                <input
                  type="text"
                  value={gscSiteUrl}
                  onChange={(e) => setGscSiteUrl(e.target.value)}
                  disabled={!isAdminOnly}
                  placeholder="https://planetoffilms.com/"
                  className="w-full border border-[#DADCE0] rounded-md px-3 py-2 text-xs font-mono disabled:bg-[#F8F9FA]"
                />
              </div>
            </div>

            {isAdminOnly ? (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-[#202124]">
                      Service Account JSON Key {status?.connected ? "(leave blank to keep current)" : ""}
                    </label>
                    <label className="text-[11px] font-semibold text-[#1A73E8] hover:underline inline-flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3 h-3" /> Upload .json file
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleJsonFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <textarea
                    rows={6}
                    value={serviceAccountJson}
                    onChange={(e) => setServiceAccountJson(e.target.value)}
                    placeholder='{"type":"service_account","project_id":"...","client_email":"...@....iam.gserviceaccount.com","private_key":"-----BEGIN PRIVATE KEY-----..."}'
                    className="w-full border border-[#DADCE0] rounded-md px-3 py-2 text-[11px] font-mono"
                  />
                  <p className="text-[10px] text-[#5F6368] mt-1">
                    Stored securely in your server database (MySQL). The private key is never sent back to the browser.
                  </p>
                </div>

                {configMsg && (
                  <div
                    className={`p-2.5 rounded-md text-xs border ${
                      configMsg.type === "ok"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-red-50 border-red-200 text-red-900"
                    }`}
                  >
                    {configMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-4 py-2 bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold rounded-md cursor-pointer disabled:opacity-50"
                >
                  {savingConfig ? "Saving..." : "Save & Connect Google APIs"}
                </button>
              </>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-xs text-amber-900">
                Only <strong>Admin</strong> accounts can upload or modify Google Service Account credentials.
              </div>
            )}
          </form>

          {/* Setup Guide */}
          <div className="lg:col-span-2 bg-[#F8F9FA] border border-[#DADCE0] rounded-md p-5 space-y-3 text-xs text-[#202124]">
            <h3 className="font-semibold text-sm">3-Step One-Time Setup</h3>
            <ol className="space-y-2.5 list-decimal list-inside text-[11px] text-[#3C4043] leading-relaxed">
              <li>
                Open <strong>Google Cloud Console</strong> → enable these 3 free APIs:
                <ul className="list-disc list-inside ml-4 mt-1 font-mono text-[10px] text-[#5F6368]">
                  <li>Google Analytics Data API</li>
                  <li>Google Search Console API</li>
                  <li>Web Search Indexing API</li>
                </ul>
              </li>
              <li>
                Go to <strong>IAM &amp; Admin → Service Accounts</strong> → create one → create a <strong>JSON key</strong> and download it.
              </li>
              <li>
                Copy that Service Account&apos;s <code className="bg-white px-1 rounded">client_email</code> and add it as:
                <ul className="list-disc list-inside ml-4 mt-1 text-[#5F6368]">
                  <li><strong>Viewer</strong> in GA4 Property <code className="bg-white px-1 rounded">473440212</code></li>
                  <li><strong>Owner / Full user</strong> in Google Search Console (<code className="bg-white px-1 rounded">planetoffilms.com</code>)</li>
                </ul>
              </li>
            </ol>
            <div className="pt-2 border-t border-[#DADCE0] text-[10px] text-[#5F6368]">
              Once saved, both <strong>Website Traffic → Live GA4 Data</strong> and this <strong>Search Console</strong> tab will display the exact same real numbers as Google&apos;s dashboards.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
