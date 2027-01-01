// src/components/admin/WpAnalyticsPanel.tsx
// Google Analytics 4-Style Real-Time Website Traffic Auditor & Reports Suite
// Displays 100% real tracked traffic only (zero fabricated/dummy metrics).

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  Clock,
  Download,
  Eye,
  FileText,
  Globe,
  Info,
  Laptop,
  Monitor,
  RefreshCw,
  Search,
  Smartphone,
  Tablet,
  TrendingUp,
  Users,
} from "lucide-react";
import { formatDateTime } from "../../lib/formatters";
import { fetchGa4LiveReport } from "../../lib/api";

export interface AnalyticsSeriesPoint {
  date: string;
  visits: number;
  pageviews: number;
  sessions?: number;
  engagedSessions?: number;
  engagementSec?: number;
  newUsers?: number;
  returningUsers?: number;
}

export interface AnalyticsSummaryPayload {
  rangeDays?: number;
  activeVisitorsNow: number;
  activeVisitors30m?: number;
  activePages?: Array<{ path: string; hits: number }>;
  todayVisits: number;
  todayPageviews: number;
  last7dVisits: number;
  last7dPageviews: number;
  rangeVisits?: number;
  rangePageviews?: number;
  rangeSessions?: number;
  rangeEngagedSessions?: number;
  rangeEngagementSec?: number;
  totalTrackedVisits: number;
  totalTrackedPageviews: number;
  totalSessions?: number;
  engagedSessions?: number;
  engagementRate?: number;
  bounceRate?: number;
  avgEngagementSec?: number;
  pagesPerSession?: number;
  newUsers?: number;
  returningUsers?: number;
  subscriberCount?: number;
  cumulativeArticleViews: number;
  series?: AnalyticsSeriesPoint[];
  series14d: AnalyticsSeriesPoint[];
  hourly24?: Array<{ hour: string; label: string; visits: number; pageviews: number }>;
  topPages?: Array<{
    path: string;
    title: string;
    page: string;
    category?: string;
    pageviews: number;
    visits: number;
    avgDurationSec: number;
  }>;
  byPage: Record<string, number>;
  byCategory: Record<string, number>;
  bySource: Record<string, number>;
  byChannel?: Record<string, number>;
  byCampaign?: Record<string, number>;
  byBrowser?: Record<string, number>;
  byOs?: Record<string, number>;
  byLanguage?: Record<string, number>;
  byCountry?: Record<string, number>;
  byCity?: Record<string, number>;
  countries?: Array<{ code: string; name: string; pageviews: number; visits: number; sharePct: number }>;
  cities?: Array<{ name: string; hits: number }>;
  byDevice: { desktop: number; mobile: number; tablet: number };
  topArticles: Array<{
    id: string;
    title: string;
    slug: string;
    category: string;
    subcategory?: string;
    views: number;
    publishDate: string;
  }>;
  recentHits: Array<{
    path: string;
    title?: string;
    page: string;
    category?: string;
    source: string;
    channel?: string;
    device: string;
    browser?: string;
    os?: string;
    country?: string;
    countryCode?: string;
    city?: string;
    isNewUser?: boolean;
    durationSec?: number;
    timestamp: string;
  }>;
}

interface WpAnalyticsPanelProps {
  analytics: AnalyticsSummaryPayload | null;
  rangeDays?: number;
  onChangeRange?: (days: number) => void;
  onRefresh: () => void;
  onOpenGoogleSetup?: () => void;
}

type GaTab = "overview" | "realtime" | "acquisition" | "countries" | "pages" | "tech" | "audit";
type MetricKey = "pageviews" | "visits" | "sessions" | "engagement";

function countryFlag(code?: string): string {
  if (!code || !/^[A-Z]{2}$/.test(code)) return "🌐";
  return String.fromCodePoint(...code.split("").map((c) => 127397 + c.charCodeAt(0)));
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, "0")}s`;
}

const CHANNEL_COLORS: Record<string, string> = {
  Direct: "#2563EB",
  "Organic Search": "#16A34A",
  "Organic Social": "#EA580C",
  Referral: "#7C3AED",
  Email: "#DC2626",
  "Paid Campaign": "#0891B2",
  Campaign: "#4B5563",
};

function SvgDonutChart({
  items,
  centerLabel,
  centerValue,
}: {
  items: Array<{ label: string; value: number; color: string }>;
  centerLabel: string;
  centerValue: string;
}) {
  const total = Math.max(1, items.reduce((s, x) => s + x.value, 0));
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-32 h-32 flex-shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" stroke="#F1F5F9" strokeWidth="14" />
          {items
            .filter((it) => it.value > 0)
            .map((it) => {
              const frac = it.value / total;
              const dash = frac * c;
              const curOffset = offset;
              offset += dash;
              return (
                <circle
                  key={it.label}
                  cx="60"
                  cy="60"
                  r={r}
                  fill="none"
                  stroke={it.color}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${c - dash}`}
                  strokeDashoffset={-curOffset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-lg font-bold text-[#111827] leading-none">{centerValue}</span>
          <span className="text-[10px] text-[#6B7280] mt-0.5">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 text-xs">
        {items.length === 0 ? (
          <p className="text-[#6B7280]">No data recorded yet.</p>
        ) : (
          items.map((it) => {
            const pct = Math.round((it.value / total) * 1000) / 10;
            return (
              <div key={it.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#1F2937] font-medium truncate">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: it.color }} />
                  {it.label}
                </span>
                <span className="font-mono text-[#4B5563] whitespace-nowrap">
                  <strong className="text-[#111827]">{it.value.toLocaleString()}</strong> ({pct}%)
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function WpAnalyticsPanel({
  analytics,
  rangeDays = 14,
  onChangeRange,
  onRefresh,
  onOpenGoogleSetup,
}: WpAnalyticsPanelProps) {
  const [dataSource, setDataSource] = useState<"tracker" | "ga4">("tracker");
  const [ga4Report, setGa4Report] = useState<any | null>(null);
  const [ga4Loading, setGa4Loading] = useState(false);
  const [activeTab, setActiveTab] = useState<GaTab>("overview");
  const [metric, setMetric] = useState<MetricKey>("pageviews");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pageSearch, setPageSearch] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [autoLive, setAutoLive] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>(() => new Date().toLocaleTimeString());

  useEffect(() => {
    if (dataSource !== "ga4") return;
    let active = true;
    setGa4Loading(true);
    fetchGa4LiveReport(rangeDays)
      .then((res) => {
        if (active) setGa4Report(res);
      })
      .finally(() => {
        if (active) setGa4Loading(false);
      });
    return () => {
      active = false;
    };
  }, [dataSource, rangeDays]);

  useEffect(() => {
    if (!autoLive) return;
    const id = window.setInterval(() => {
      onRefresh();
      setLastUpdated(new Date().toLocaleTimeString());
    }, 15000);
    return () => window.clearInterval(id);
  }, [autoLive, onRefresh]);

  const handleManualRefresh = () => {
    onRefresh();
    setLastUpdated(new Date().toLocaleTimeString());
  };

  const data: AnalyticsSummaryPayload = analytics || {
    rangeDays,
    activeVisitorsNow: 0,
    activeVisitors30m: 0,
    activePages: [],
    todayVisits: 0,
    todayPageviews: 0,
    last7dVisits: 0,
    last7dPageviews: 0,
    rangeVisits: 0,
    rangePageviews: 0,
    rangeSessions: 0,
    rangeEngagedSessions: 0,
    rangeEngagementSec: 0,
    totalTrackedVisits: 0,
    totalTrackedPageviews: 0,
    totalSessions: 0,
    engagedSessions: 0,
    engagementRate: 0,
    bounceRate: 0,
    avgEngagementSec: 0,
    pagesPerSession: 0,
    newUsers: 0,
    returningUsers: 0,
    subscriberCount: 0,
    cumulativeArticleViews: 0,
    series: [],
    series14d: [],
    hourly24: [],
    topPages: [],
    byPage: {},
    byCategory: {},
    bySource: {},
    byChannel: {},
    byCampaign: {},
    byBrowser: {},
    byOs: {},
    byLanguage: {},
    byDevice: { desktop: 0, mobile: 0, tablet: 0 },
    topArticles: [],
    recentHits: [],
  };

  const series = data.series && data.series.length > 0 ? data.series : data.series14d;
  const hourly = data.hourly24 || [];

  const channelsEntries = useMemo(() => {
    const raw =
      data.byChannel && Object.keys(data.byChannel).length > 0
        ? data.byChannel
        : { Direct: data.bySource?.Direct || 0, "Organic Search": data.bySource?.["Google Search"] || 0, Referral: data.bySource?.Referral || 0 };
    return Object.entries(raw)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [data.byChannel, data.bySource]);
  const totalChannelHits = Math.max(1, channelsEntries.reduce((s, [, c]) => s + c, 0));

  const sourcesEntries = useMemo(
    () => Object.entries(data.bySource || {}).sort((a, b) => b[1] - a[1]),
    [data.bySource]
  );
  const maxSource = Math.max(1, ...sourcesEntries.map((s) => s[1]));

  const browserEntries = useMemo(
    () => Object.entries(data.byBrowser || {}).sort((a, b) => b[1] - a[1]),
    [data.byBrowser]
  );
  const osEntries = useMemo(
    () => Object.entries(data.byOs || {}).sort((a, b) => b[1] - a[1]),
    [data.byOs]
  );
  const campaignEntries = useMemo(
    () => Object.entries(data.byCampaign || {}).sort((a, b) => b[1] - a[1]),
    [data.byCampaign]
  );

  const totalDevices = Math.max(
    1,
    (data.byDevice?.desktop || 0) + (data.byDevice?.mobile || 0) + (data.byDevice?.tablet || 0)
  );
  const totalNewRet = Math.max(1, (data.newUsers || 0) + (data.returningUsers || 0));

  const filteredTopPages = useMemo(() => {
    const list = data.topPages || [];
    const q = pageSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.path.toLowerCase().includes(q) ||
        (p.title || "").toLowerCase().includes(q) ||
        (p.page || "").toLowerCase().includes(q)
    );
  }, [data.topPages, pageSearch]);
  const totalPageViewsForTable = Math.max(
    1,
    (data.topPages || []).reduce((s, p) => s + p.pageviews, 0)
  );

  const countriesList = useMemo(() => {
    if (Array.isArray(data.countries) && data.countries.length > 0) return data.countries;
    const raw = data.byCountry || {};
    const total = Math.max(1, Object.values(raw).reduce((s, v) => s + v, 0));
    return Object.entries(raw)
      .map(([name, pv]) => ({
        code: "UNK",
        name,
        pageviews: pv,
        visits: pv,
        sharePct: Math.round((pv / total) * 1000) / 10,
      }))
      .sort((a, b) => b.pageviews - a.pageviews);
  }, [data.countries, data.byCountry]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countriesList;
    return countriesList.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [countriesList, countrySearch]);
  const maxCountryViews = Math.max(1, ...countriesList.map((c) => c.pageviews));
  const citiesList = data.cities || [];

  const filteredAuditHits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return data.recentHits || [];
    return (data.recentHits || []).filter(
      (h) =>
        h.path.toLowerCase().includes(q) ||
        (h.source || "").toLowerCase().includes(q) ||
        (h.channel || "").toLowerCase().includes(q) ||
        (h.country || "").toLowerCase().includes(q) ||
        (h.city || "").toLowerCase().includes(q) ||
        (h.device || "").toLowerCase().includes(q) ||
        (h.browser || "").toLowerCase().includes(q)
    );
  }, [data.recentHits, auditSearch]);

  // SVG Area/Line Chart Geometry
  const chartValues = series.map((pt) => {
    if (metric === "visits") return pt.visits;
    if (metric === "sessions") return pt.sessions ?? pt.visits;
    if (metric === "engagement") return pt.engagementSec || 0;
    return pt.pageviews;
  });
  const chartW = 760;
  const chartH = 210;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const maxVal = Math.max(1, ...chartValues);
  const points = series.map((pt, i) => {
    const x =
      series.length <= 1
        ? padL + innerW / 2
        : padL + (i / (series.length - 1)) * innerW;
    const y = padT + innerH - (chartValues[i] / maxVal) * innerH;
    return { x, y, pt, val: chartValues[i] };
  });
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${points[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
      : "";

  const metricLabel: Record<MetricKey, string> = {
    pageviews: "Views",
    visits: "Active Users",
    sessions: "Sessions",
    engagement: "Engagement Time (sec)",
  };
  const metricColor: Record<MetricKey, string> = {
    pageviews: "#1A73E8",
    visits: "#1E8E3E",
    sessions: "#9334E6",
    engagement: "#E37400",
  };

  const maxHourlyPv = Math.max(1, ...hourly.map((h) => h.pageviews));

  const handleExportAuditCsv = () => {
    const rows = [
      "timestamp,path,page,channel,source,country,countryCode,city,device,browser,os,isNewUser,durationSec",
      ...(data.recentHits || []).map(
        (h) =>
          `"${h.timestamp}","${h.path.replace(/"/g, '""')}","${h.page}","${h.channel || ""}","${h.source}","${h.country || ""}","${h.countryCode || ""}","${(h.city || "").replace(/"/g, '""')}","${h.device}","${h.browser || ""}","${h.os || ""}","${h.isNewUser ? "new" : "returning"}","${h.durationSec || 0}"`
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `planet-of-films-traffic-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const rangeButtons = [
    { days: 1, label: "Today" },
    { days: 7, label: "7D" },
    { days: 14, label: "14D" },
    { days: 30, label: "30D" },
    { days: 90, label: "90D" },
  ];

  const tabs: Array<{ id: GaTab; label: string; Icon: any }> = [
    { id: "overview", label: "Reports Snapshot", Icon: BarChart3 },
    { id: "realtime", label: "Realtime", Icon: Activity },
    { id: "acquisition", label: "Acquisition", Icon: Globe },
    { id: "countries", label: "Countries", Icon: Globe },
    { id: "pages", label: "Pages & Screens", Icon: FileText },
    { id: "tech", label: "Tech", Icon: Laptop },
    { id: "audit", label: "Live Audit Log", Icon: Search },
  ];

  return (
    <div className="space-y-5 font-sans">
      {/* GA4 Top Bar */}
      <div className="bg-white border border-[#DADCE0] rounded-md px-5 py-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex w-2.5 h-2.5 rounded-full bg-[#1E8E3E]" />
            <h2 className="text-xl font-semibold text-[#202124] tracking-tight">
              Website Traffic &amp; Analytics Auditor
            </h2>
          </div>
          <p className="text-xs text-[#5F6368] mt-0.5">
            100% real tracked data · Admin visits automatically excluded · Engagement &amp; session metrics modeled after GA4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Source Toggle: Built-in Tracker vs Live Google Analytics 4 API */}
          <div className="inline-flex bg-[#F1F3F4] rounded-md p-0.5 border border-[#DADCE0]">
            <button
              type="button"
              onClick={() => setDataSource("tracker")}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm cursor-pointer transition-colors ${
                dataSource === "tracker"
                  ? "bg-white text-[#1A73E8] shadow-xs"
                  : "text-[#5F6368] hover:text-[#202124]"
              }`}
            >
              Site Tracker
            </button>
            <button
              type="button"
              onClick={() => setDataSource("ga4")}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm cursor-pointer transition-colors ${
                dataSource === "ga4"
                  ? "bg-white text-[#1E8E3E] shadow-xs"
                  : "text-[#5F6368] hover:text-[#202124]"
              }`}
            >
              Live GA4 API
            </button>
          </div>

          {/* Date Range Pills */}
          <div className="inline-flex bg-[#F1F3F4] rounded-md p-0.5 border border-[#DADCE0]">
            {rangeButtons.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => onChangeRange?.(r.days)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm cursor-pointer transition-colors ${
                  rangeDays === r.days
                    ? "bg-white text-[#1A73E8] shadow-xs"
                    : "text-[#5F6368] hover:text-[#202124]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportAuditCsv}
            disabled={(data.recentHits || []).length === 0}
            className="px-3 py-1.5 border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-[#202124] text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>

          <button
            type="button"
            onClick={() => setAutoLive((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
              autoLive
                ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                : "bg-white border-[#DADCE0] text-[#5F6368]"
            }`}
            title="Auto-refresh live visitor stats every 15 seconds"
          >
            <span className={`w-2 h-2 rounded-full ${autoLive ? "bg-emerald-500 animate-pulse" : "bg-gray-400"}`} />
            {autoLive ? "LIVE (15s)" : "Auto Off"}
          </button>

          <span className="text-[10px] font-mono text-[#5F6368] hidden sm:inline">
            Updated {lastUpdated}
          </span>

          <button
            type="button"
            onClick={handleManualRefresh}
            className="px-3.5 py-1.5 bg-[#1A73E8] hover:bg-[#1765CC] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* LIVE GOOGLE ANALYTICS 4 DATA API VIEW */}
      {dataSource === "ga4" && (
        <div className="space-y-4">
          {ga4Loading ? (
            <div className="bg-white border border-[#DADCE0] rounded-md p-10 text-center text-xs text-[#5F6368]">
              Loading live numbers from Google Analytics 4 Data API...
            </div>
          ) : !ga4Report?.connected ? (
            <div className="bg-amber-50 border border-amber-200 rounded-md p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-900 space-y-1">
                <p className="font-semibold text-sm">Connect Google Analytics 4 Data API</p>
                <p className="text-amber-800">
                  Add your Google Service Account JSON in <strong>Search Console → Connect Google API</strong> to display the exact same real-time users, sessions, views, channels, countries, and devices from GA4 Property <strong>473440212</strong>.
                </p>
              </div>
              {onOpenGoogleSetup && (
                <button
                  type="button"
                  onClick={onOpenGoogleSetup}
                  className="px-4 py-2 bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold rounded-md cursor-pointer"
                >
                  Open Google Setup
                </button>
              )}
            </div>
          ) : ga4Report?.error ? (
            <div className="bg-red-50 border border-red-200 rounded-md p-4 text-xs text-red-900">
              <strong>GA4 API Error:</strong> {ga4Report.error}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#1E8E3E] uppercase">Active Users (30m Live)</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {Number(ga4Report.activeVisitors30m || 0).toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#1A73E8] uppercase">Active Users ({rangeDays}D)</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {Number(ga4Report.totals?.activeUsers || 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#5F6368] mt-0.5">
                    New: {Number(ga4Report.totals?.newUsers || 0).toLocaleString()}
                  </div>
                </div>
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#7C3AED] uppercase">Sessions</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {Number(ga4Report.totals?.sessions || 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#5F6368] mt-0.5">
                    Engagement Rate: {ga4Report.totals?.engagementRate ?? 0}%
                  </div>
                </div>
                <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                  <div className="text-[11px] font-semibold text-[#E37400] uppercase">Views (Pageviews)</div>
                  <div className="text-2xl font-bold text-[#202124] mt-1">
                    {Number(ga4Report.totals?.pageviews || 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#5F6368] mt-0.5">
                    Avg Time: {formatDuration(ga4Report.totals?.avgDurationSec || 0)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#DADCE0] text-xs font-semibold text-[#202124]">
                    GA4 Top Pages
                  </div>
                  <div className="overflow-x-auto max-h-80 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8F9FA] text-[#5F6368]">
                        <tr>
                          <th className="text-left px-3 py-2">Page</th>
                          <th className="text-right px-2 py-2">Views</th>
                          <th className="text-right px-3 py-2">Users</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F4]">
                        {(ga4Report.topPages || []).map((p: any) => (
                          <tr key={p.path} className="hover:bg-[#F8F9FA]">
                            <td className="px-3 py-2 max-w-[260px] truncate" title={p.title || p.path}>
                              <div className="font-medium text-[#202124] truncate">{p.title || p.path}</div>
                              <div className="text-[10px] font-mono text-[#5F6368] truncate">{p.path}</div>
                            </td>
                            <td className="px-2 py-2 text-right font-mono">{p.pageviews.toLocaleString()}</td>
                            <td className="px-3 py-2 text-right font-mono">{p.visits.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#DADCE0] text-xs font-semibold text-[#202124]">
                    GA4 Countries &amp; Channels
                  </div>
                  <div className="p-4 space-y-4">
                    <div className="space-y-1.5 text-xs">
                      <div className="text-[11px] font-semibold text-[#5F6368] uppercase">Top Countries</div>
                      {(ga4Report.countries || []).slice(0, 8).map((c: any) => (
                        <div key={c.name} className="flex items-center justify-between gap-2">
                          <span className="truncate">{c.name}</span>
                          <span className="font-mono text-[#4B5563]">
                            <strong className="text-[#111827]">{c.visits.toLocaleString()}</strong> ({c.sharePct}%)
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-[#F1F3F4] pt-3 space-y-1.5 text-xs">
                      <div className="text-[11px] font-semibold text-[#5F6368] uppercase">Traffic Channels</div>
                      {Object.entries(ga4Report.byChannel || {}).map(([ch, val]: any) => (
                        <div key={ch} className="flex items-center justify-between gap-2">
                          <span>{ch}</span>
                          <strong className="font-mono text-[#111827]">{Number(val).toLocaleString()}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* GA4 Sub-Navigation Tabs */}
      {dataSource === "tracker" && (
      <>
      <div className="flex flex-wrap gap-1 border-b border-[#DADCE0]">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === id
                ? "border-[#1A73E8] text-[#1A73E8] bg-white"
                : "border-transparent text-[#5F6368] hover:text-[#202124]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* Real-Data Transparency Notice */}
      <div className="bg-[#E8F0FE] border border-[#AECBFA] text-[#174EA6] rounded-md px-3.5 py-2 text-[11px] flex items-center gap-2">
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>
          Showing <strong>only real visitor hits &amp; real subscribers</strong>. Fake/test emails have been removed. Browser, OS, Channel &amp; Engagement Time populate automatically as readers visit public pages.
        </span>
      </div>

      {/* ─── TAB: OVERVIEW (GA4 REPORTS SNAPSHOT) ─── */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* Interactive KPI Scorecards + Realtime Side Card */}
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
            <div className="xl:col-span-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                {
                  key: "pageviews" as MetricKey,
                  label: `Views (${rangeDays === 1 ? "Today" : `${rangeDays}d`})`,
                  value: (data.rangePageviews ?? data.todayPageviews).toLocaleString(),
                  sub: `${data.totalTrackedPageviews.toLocaleString()} total tracked`,
                  Icon: Eye,
                },
                {
                  key: "visits" as MetricKey,
                  label: `Active Users (${rangeDays === 1 ? "Today" : `${rangeDays}d`})`,
                  value: (data.rangeVisits ?? data.todayVisits).toLocaleString(),
                  sub: `${data.totalTrackedVisits.toLocaleString()} total daily visits`,
                  Icon: Users,
                },
                {
                  key: "sessions" as MetricKey,
                  label: "Sessions",
                  value: (data.rangeSessions ?? data.totalSessions ?? 0).toLocaleString(),
                  sub: `${data.pagesPerSession ?? 0} views / session`,
                  Icon: TrendingUp,
                },
                {
                  key: "engagement" as MetricKey,
                  label: "Avg. Engagement Time",
                  value: formatDuration(data.avgEngagementSec || 0),
                  sub: "Real active reading duration",
                  Icon: Clock,
                },
              ].map(({ key, label, value, sub, Icon }) => {
                const isSelected = metric === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMetric(key)}
                    className={`bg-white rounded-md p-4 text-left border transition-all cursor-pointer ${
                      isSelected
                        ? "border-[#1A73E8] ring-1 ring-[#1A73E8]/30 shadow-xs"
                        : "border-[#DADCE0] hover:border-[#8AB4F8]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#5F6368] mb-1">
                      <span>{label}</span>
                      <Icon className="w-3.5 h-3.5 text-[#5F6368]" />
                    </div>
                    <div className="text-2xl font-bold text-[#202124]">{value}</div>
                    <div className="text-[11px] text-[#5F6368] mt-1">{sub}</div>
                  </button>
                );
              })}

              <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                <div className="text-[11px] font-medium text-[#5F6368] mb-1">Engagement / Bounce Rate</div>
                <div className="text-2xl font-bold text-[#1E8E3E]">
                  {data.engagementRate ?? 0}%
                </div>
                <div className="text-[11px] text-[#5F6368] mt-1">
                  Bounce rate: <strong className="text-[#202124]">{data.bounceRate ?? 0}%</strong>
                </div>
              </div>

              <div className="bg-white border border-[#DADCE0] rounded-md p-4">
                <div className="text-[11px] font-medium text-[#5F6368] mb-1">Subscribers &amp; Catalog Reads</div>
                <div className="text-2xl font-bold text-[#202124]">
                  {(data.subscriberCount ?? 0).toLocaleString()} <span className="text-xs font-normal text-[#5F6368]">subs</span>
                </div>
                <div className="text-[11px] text-[#5F6368] mt-1">
                  {data.cumulativeArticleViews.toLocaleString()} article reads
                </div>
              </div>
            </div>

            {/* GA4 Live Realtime Card */}
            <div className="bg-white border border-[#DADCE0] border-l-4 border-l-[#1A73E8] rounded-md p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#5F6368]">
                  <span>Users in Last 30 Min</span>
                  <span className="w-2 h-2 rounded-full bg-[#1E8E3E] animate-pulse" />
                </div>
                <div className="text-4xl font-bold text-[#202124] mt-1">
                  {data.activeVisitors30m ?? data.activeVisitorsNow}
                </div>
                <div className="text-[11px] text-[#1E8E3E] font-medium mt-0.5">
                  {data.activeVisitorsNow} active in last 5 min
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E8EAED] space-y-1.5">
                <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-[#5F6368]">
                  <span>Active Page</span>
                  <span>Hits</span>
                </div>
                {(data.activePages || []).length === 0 ? (
                  <p className="text-[11px] text-[#80868B] py-2">No active pages in last 30m.</p>
                ) : (
                  (data.activePages || []).slice(0, 4).map((ap) => (
                    <div key={ap.path} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-[#202124] truncate">{ap.path}</span>
                      <span className="font-semibold text-[#1A73E8]">{ap.hits}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Interactive SVG Area/Line Chart */}
          <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#202124]">
                  {metricLabel[metric]} Over Time
                </h3>
                <p className="text-[11px] text-[#5F6368]">
                  Click any scorecard above to switch chart metric · Hover points for daily breakdown
                </p>
              </div>
              {hoverIdx !== null && points[hoverIdx] && (
                <div className="bg-[#202124] text-white text-[11px] px-3 py-1.5 rounded-md flex items-center gap-3">
                  <span className="font-mono text-[#AECBFA]">{points[hoverIdx].pt.date}</span>
                  <span><strong>{points[hoverIdx].pt.pageviews}</strong> views</span>
                  <span><strong>{points[hoverIdx].pt.visits}</strong> users</span>
                  <span><strong>{points[hoverIdx].pt.sessions ?? points[hoverIdx].pt.visits}</strong> sessions</span>
                </div>
              )}
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-56 min-w-[520px] select-none"
                onMouseLeave={() => setHoverIdx(null)}
              >
                <defs>
                  <linearGradient id="gaAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={metricColor[metric]} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={metricColor[metric]} stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + innerH - frac * innerH;
                  const lbl = Math.round(frac * maxVal);
                  return (
                    <g key={frac}>
                      <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#E8EAED" strokeWidth="1" />
                      <text x={padL - 8} y={y + 4} textAnchor="end" fill="#5F6368" fontSize="10">
                        {lbl}
                      </text>
                    </g>
                  );
                })}

                {areaPath && <path d={areaPath} fill="url(#gaAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke={metricColor[metric]}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}

                {/* Hover vertical line & dots */}
                {hoverIdx !== null && points[hoverIdx] && (
                  <line
                    x1={points[hoverIdx].x}
                    y1={padT}
                    x2={points[hoverIdx].x}
                    y2={padT + innerH}
                    stroke="#9AA0A6"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                )}

                {points.map((p, i) => {
                  const showLabel =
                    series.length <= 14 || i % Math.ceil(series.length / 10) === 0 || i === series.length - 1;
                  return (
                    <g key={p.pt.date} onMouseEnter={() => setHoverIdx(i)} className="cursor-pointer">
                      <rect
                        x={p.x - innerW / Math.max(2, series.length * 2)}
                        y={padT}
                        width={innerW / Math.max(1, series.length)}
                        height={innerH}
                        fill="transparent"
                      />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={hoverIdx === i ? 5 : 2.5}
                        fill={metricColor[metric]}
                        stroke="#FFFFFF"
                        strokeWidth={hoverIdx === i ? 2 : 1}
                      />
                      {showLabel && (
                        <text
                          x={p.x}
                          y={chartH - 10}
                          textAnchor="middle"
                          fill="#5F6368"
                          fontSize="10"
                        >
                          {p.pt.date.slice(5)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* 24-Hour Hourly Trend + New vs Returning */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white border border-[#DADCE0] rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#202124]">Hourly Traffic (Last 24 Hours UTC)</h3>
                <span className="text-[11px] text-[#5F6368]">Pageviews per hour</span>
              </div>
              <div className="flex items-end gap-1 h-28 pt-2 border-b border-[#E8EAED]">
                {hourly.map((h) => (
                  <div
                    key={h.hour}
                    title={`${h.label}: ${h.pageviews} views, ${h.visits} users`}
                    className="flex-1 flex flex-col items-center justify-end h-full group"
                  >
                    <div
                      className="w-full max-w-[16px] bg-[#8AB4F8] group-hover:bg-[#1A73E8] rounded-t-xs transition-colors"
                      style={{ height: `${Math.max(h.pageviews > 0 ? 10 : 3, Math.round((h.pageviews / maxHourlyPv) * 100))}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-[10px] text-[#5F6368] font-mono">
                <span>{hourly[0]?.label || "00:00"}</span>
                <span>{hourly[12]?.label || "12:00"}</span>
                <span>{hourly[23]?.label || "Now"}</span>
              </div>
            </div>

            <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#202124]">New vs Returning Users</h3>
              <div className="space-y-3 pt-1">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#202124]">New Users</span>
                    <span className="font-mono text-[#1A73E8] font-semibold">
                      {data.newUsers || 0} ({Math.round(((data.newUsers || 0) / totalNewRet) * 100)}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#F1F3F4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1A73E8]"
                      style={{ width: `${Math.round(((data.newUsers || 0) / totalNewRet) * 100)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#202124]">Returning Users</span>
                    <span className="font-mono text-[#1E8E3E] font-semibold">
                      {data.returningUsers || 0} ({Math.round(((data.returningUsers || 0) / totalNewRet) * 100)}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#F1F3F4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1E8E3E]"
                      style={{ width: `${Math.round(((data.returningUsers || 0) / totalNewRet) * 100)}%` }}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#5F6368] pt-1">
                  Tracked via anonymous local browser ID — resets if user clears browser storage.
                </p>
              </div>
            </div>
          </div>

          {/* Visual Donut Charts: Channel Split + Device Split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#202124]">Traffic Channels (Where Visitors Come From)</h3>
                <p className="text-[11px] text-[#5F6368]">Direct, Google Search, Social Media &amp; Referrals</p>
              </div>
              <SvgDonutChart
                centerValue={totalChannelHits.toLocaleString()}
                centerLabel="visits"
                items={channelsEntries.map(([ch, cnt]) => ({
                  label: ch,
                  value: cnt,
                  color: CHANNEL_COLORS[ch] || "#6B7280",
                }))}
              />
            </div>

            <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#202124]">Device Breakdown (Mobile vs Desktop)</h3>
                <p className="text-[11px] text-[#5F6368]">Share of visitors by screen type</p>
              </div>
              <SvgDonutChart
                centerValue={(
                  (data.byDevice?.desktop || 0) +
                  (data.byDevice?.mobile || 0) +
                  (data.byDevice?.tablet || 0)
                ).toLocaleString()}
                centerLabel="devices"
                items={[
                  { label: "Desktop", value: data.byDevice?.desktop || 0, color: "#2563EB" },
                  { label: "Mobile", value: data.byDevice?.mobile || 0, color: "#16A34A" },
                  { label: "Tablet", value: data.byDevice?.tablet || 0, color: "#EA580C" },
                ]}
              />
            </div>
          </div>

          {/* Top Performing Stories */}
          <div className="grid grid-cols-1 gap-4">
            <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden text-xs">
              <div className="px-5 py-3 bg-[#F8F9FA] border-b border-[#E8EAED] font-semibold text-sm text-[#202124]">
                Top Performing Stories (Catalog Views)
              </div>
              <div className="divide-y divide-[#F1F3F4] max-h-72 overflow-y-auto">
                {data.topArticles.map((art, i) => (
                  <div key={art.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-[#202124] truncate">
                        {i + 1}. {art.title}
                      </div>
                      <div className="text-[10px] font-mono text-[#5F6368]">
                        /{art.category}/{art.slug}
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-[#1A73E8] whitespace-nowrap">
                      {art.views.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Top Countries Card in Snapshot */}
          <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#202124] flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#1A73E8]" /> Users by Country
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab("countries")}
                className="text-[11px] font-semibold text-[#1A73E8] hover:underline cursor-pointer"
              >
                View full report →
              </button>
            </div>
            {countriesList.length === 0 ? (
              <p className="text-[#5F6368] py-3">
                Country data populates automatically on live visits (via Vercel / Cloudflare / Hostinger CDN geo headers).
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {countriesList.slice(0, 6).map((c) => (
                  <div key={c.name} className="border border-[#E8EAED] rounded-md p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#202124] truncate">
                        {countryFlag(c.code)} {c.name}
                      </span>
                      <span className="font-mono font-semibold text-[#1A73E8]">{c.sharePct}%</span>
                    </div>
                    <div className="h-1.5 bg-[#F1F3F4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1A73E8]"
                        style={{ width: `${Math.round((c.pageviews / maxCountryViews) * 100)}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[#5F6368] font-mono">
                      {c.pageviews} views · {c.visits} users
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── TAB: REALTIME ─── */}
      {activeTab === "realtime" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-[#DADCE0] border-t-4 border-t-[#1E8E3E] rounded-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#5F6368]">Realtime Active Users</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1E8E3E]">
                <span className="w-2 h-2 rounded-full bg-[#1E8E3E] animate-pulse" /> LIVE
              </span>
            </div>
            <div>
              <div className="text-5xl font-bold text-[#202124]">
                {data.activeVisitors30m ?? data.activeVisitorsNow}
              </div>
              <p className="text-xs text-[#5F6368] mt-1">Last 30 minutes · <strong>{data.activeVisitorsNow}</strong> in last 5 min</p>
            </div>
            <div className="border-t border-[#E8EAED] pt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5F6368]">Today&apos;s Views</span>
                <strong className="font-mono text-[#202124]">{data.todayPageviews}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6368]">Today&apos;s Users</span>
                <strong className="font-mono text-[#202124]">{data.todayVisits}</strong>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-[#DADCE0] rounded-md overflow-hidden">
            <div className="px-5 py-3 bg-[#F8F9FA] border-b border-[#E8EAED] font-semibold text-sm text-[#202124]">
              Active Pages &amp; Screens (Last 30 Minutes)
            </div>
            <div className="divide-y divide-[#F1F3F4]">
              {(data.activePages || []).length === 0 ? (
                <p className="p-8 text-center text-xs text-[#5F6368]">
                  Open any public website page to watch realtime hits appear here.
                </p>
              ) : (
                (data.activePages || []).map((ap) => (
                  <div key={ap.path} className="px-5 py-3 flex items-center justify-between text-xs">
                    <span className="font-mono text-[#202124]">{ap.path}</span>
                    <span className="px-2 py-0.5 bg-[#E8F0FE] text-[#1A73E8] font-mono font-semibold rounded-full">
                      {ap.hits} hits
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB: ACQUISITION ─── */}
      {activeTab === "acquisition" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-[#202124]">Traffic Sources &amp; Referrers</h3>
            {sourcesEntries.length === 0 ? (
              <p className="text-[#5F6368] py-6 text-center">No referrer data yet.</p>
            ) : (
              <div className="space-y-2.5">
                {sourcesEntries.map(([src, cnt]) => (
                  <div key={src} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium text-[#202124]">{src}</span>
                      <span className="font-mono text-[#5F6368]">{cnt}</span>
                    </div>
                    <div className="h-2 bg-[#F1F3F4] rounded-full overflow-hidden">
                      <div className="h-full bg-[#1A73E8]" style={{ width: `${Math.round((cnt / maxSource) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-[#202124]">Default Channel Group</h3>
              <div className="space-y-2">
                {channelsEntries.map(([ch, cnt]) => (
                  <div key={ch} className="flex items-center justify-between border-b border-[#F1F3F4] pb-1.5 last:border-0">
                    <span className="inline-flex items-center gap-2 font-medium text-[#202124]">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHANNEL_COLORS[ch] || "#5F6368" }} />
                      {ch}
                    </span>
                    <span className="font-mono text-[#5F6368]">
                      {cnt} ({Math.round((cnt / totalChannelHits) * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-[#202124]">UTM Campaigns</h3>
              {campaignEntries.length === 0 ? (
                <p className="text-[#5F6368] py-3">
                  Share links with <code className="bg-[#F1F3F4] px-1 rounded">?utm_source=...&amp;utm_campaign=...</code> to track campaigns here.
                </p>
              ) : (
                campaignEntries.map(([cmp, cnt]) => (
                  <div key={cmp} className="flex justify-between py-1 border-b border-[#F1F3F4] last:border-0">
                    <span className="font-medium text-[#202124]">{cmp}</span>
                    <span className="font-mono text-[#1A73E8] font-semibold">{cnt}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB: COUNTRIES & GEOGRAPHY ─── */}
      {activeTab === "countries" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div className="lg:col-span-2 bg-white border border-[#DADCE0] rounded-md overflow-hidden">
            <div className="px-5 py-3 bg-[#F8F9FA] border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#202124]">Traffic by Country</h3>
                <p className="text-[11px] text-[#5F6368]">
                  Detected directly from visitor IP geo headers (Vercel, Cloudflare, CloudFront, Nginx GeoIP). Zero dummy countries.
                </p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder="Search country..."
                  className="border border-[#DADCE0] rounded-md pl-8 pr-3 py-1 text-xs bg-white focus:border-[#1A73E8] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F8F9FA] border-b border-[#DADCE0] text-[#5F6368]">
                  <tr>
                    <th className="p-3">Country</th>
                    <th className="p-3 w-20">Code</th>
                    <th className="p-3 text-right w-24">Views</th>
                    <th className="p-3 text-right w-24">Users</th>
                    <th className="p-3 w-40">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F4]">
                  {filteredCountries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-[#5F6368]">
                        {countriesList.length === 0
                          ? "No country hits recorded yet. Real countries appear automatically once readers browse the live site."
                          : "No country matched your search."}
                      </td>
                    </tr>
                  ) : (
                    filteredCountries.map((c) => (
                      <tr key={c.name} className="hover:bg-[#F8F9FA]">
                        <td className="p-3 font-medium text-[#202124]">
                          <span className="mr-2 text-base align-middle">{countryFlag(c.code)}</span>
                          {c.name}
                        </td>
                        <td className="p-3 font-mono text-[#5F6368]">{c.code}</td>
                        <td className="p-3 text-right font-mono font-semibold text-[#1A73E8]">
                          {c.pageviews.toLocaleString()}
                        </td>
                        <td className="p-3 text-right font-mono text-[#202124]">
                          {c.visits.toLocaleString()}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-[#F1F3F4] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#1A73E8] rounded-full"
                                style={{ width: `${Math.round((c.pageviews / maxCountryViews) * 100)}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-[#5F6368] w-11 text-right">
                              {c.sharePct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden">
            <div className="px-5 py-3 bg-[#F8F9FA] border-b border-[#E8EAED] font-semibold text-sm text-[#202124]">
              Top Cities
            </div>
            <div className="divide-y divide-[#F1F3F4] max-h-96 overflow-y-auto">
              {citiesList.length === 0 ? (
                <div className="p-6 text-center text-[#5F6368] space-y-2">
                  <p>City breakdown populates automatically on live production hosting (Vercel / Cloudflare / Hostinger CDN).</p>
                  <p className="text-[10px] text-[#80868B]">Localhost requests appear as &ldquo;Unknown / Local&rdquo;.</p>
                </div>
              ) : (
                citiesList.map((ct) => (
                  <div key={ct.name} className="px-4 py-2.5 flex items-center justify-between">
                    <span className="font-medium text-[#202124] truncate">{ct.name}</span>
                    <span className="font-mono font-semibold text-[#1E8E3E]">{ct.hits}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB: PAGES & SCREENS ─── */}
      {activeTab === "pages" && (
        <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden text-xs">
          <div className="px-5 py-3 bg-[#F8F9FA] border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#202124]">Pages &amp; Screens</h3>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pageSearch}
                onChange={(e) => setPageSearch(e.target.value)}
                placeholder="Filter by path or title..."
                className="border border-[#DADCE0] rounded-md pl-8 pr-3 py-1 text-xs bg-white focus:border-[#1A73E8] focus:outline-none"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#F8F9FA] border-b border-[#DADCE0] text-[#5F6368]">
                <tr>
                  <th className="p-3">Page Path / Title</th>
                  <th className="p-3">Section</th>
                  <th className="p-3 text-right">Views</th>
                  <th className="p-3 text-right">Share</th>
                  <th className="p-3 text-right">Users</th>
                  <th className="p-3 text-right">Avg. Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F4]">
                {filteredTopPages.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#5F6368]">
                      Exact path metrics record automatically as readers browse public pages.
                    </td>
                  </tr>
                ) : (
                  filteredTopPages.map((pg) => (
                    <tr key={pg.path} className="hover:bg-[#F8F9FA]">
                      <td className="p-3 max-w-sm">
                        <div className="font-mono text-[#202124] truncate">{pg.path}</div>
                        <div className="text-[10px] text-[#5F6368] truncate">{pg.title}</div>
                      </td>
                      <td className="p-3 uppercase text-[10px] font-semibold text-[#5F6368]">{pg.page}</td>
                      <td className="p-3 text-right font-mono font-semibold text-[#1A73E8]">{pg.pageviews}</td>
                      <td className="p-3 text-right font-mono text-[#5F6368]">
                        {Math.round((pg.pageviews / totalPageViewsForTable) * 1000) / 10}%
                      </td>
                      <td className="p-3 text-right font-mono text-[#202124]">{pg.visits}</td>
                      <td className="p-3 text-right font-mono text-[#5F6368]">{formatDuration(pg.avgDurationSec)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── TAB: TECH OVERVIEW ─── */}
      {activeTab === "tech" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#202124]">Device Category</h3>
            {[
              { label: "Desktop", count: data.byDevice.desktop, Icon: Monitor, color: "#1A73E8" },
              { label: "Mobile", count: data.byDevice.mobile, Icon: Smartphone, color: "#1E8E3E" },
              { label: "Tablet", count: data.byDevice.tablet, Icon: Tablet, color: "#E37400" },
            ].map(({ label, count, Icon, color }) => {
              const pct = Math.round((count / totalDevices) * 100);
              return (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#202124]">
                      <Icon className="w-3.5 h-3.5 text-[#5F6368]" /> {label}
                    </span>
                    <span className="font-mono text-[#5F6368]">{count} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-[#F1F3F4] rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#202124]">Browser Breakdown</h3>
            {browserEntries.length === 0 ? (
              <p className="text-[#5F6368] py-4">Starts recording on new public visits.</p>
            ) : (
              browserEntries.map(([name, cnt]) => (
                <div key={name} className="flex justify-between py-1 border-b border-[#F1F3F4] last:border-0">
                  <span className="font-medium text-[#202124]">{name}</span>
                  <span className="font-mono text-[#1A73E8] font-semibold">{cnt}</span>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-[#DADCE0] rounded-md p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#202124]">Operating System</h3>
            {osEntries.length === 0 ? (
              <p className="text-[#5F6368] py-4">Starts recording on new public visits.</p>
            ) : (
              osEntries.map(([name, cnt]) => (
                <div key={name} className="flex justify-between py-1 border-b border-[#F1F3F4] last:border-0">
                  <span className="font-medium text-[#202124]">{name}</span>
                  <span className="font-mono text-[#1E8E3E] font-semibold">{cnt}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ─── TAB: LIVE AUDIT LOG ─── */}
      {activeTab === "audit" && (
        <div className="bg-white border border-[#DADCE0] rounded-md overflow-hidden text-xs">
          <div className="px-5 py-3 bg-[#F8F9FA] border-b border-[#E8EAED] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#202124]">Live Visitor Audit Log</h3>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search path, source, browser..."
                className="border border-[#DADCE0] rounded-md pl-8 pr-3 py-1 text-xs bg-white focus:border-[#1A73E8] focus:outline-none"
              />
            </div>
          </div>
          <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
            <table className="w-full text-left min-w-[780px]">
              <thead className="bg-[#F8F9FA] border-b border-[#DADCE0] text-[#5F6368] sticky top-0">
                <tr>
                  <th className="p-2.5">Date &amp; Time</th>
                  <th className="p-2.5">Page Path</th>
                  <th className="p-2.5">Location</th>
                  <th className="p-2.5">Channel / Source</th>
                  <th className="p-2.5">Tech</th>
                  <th className="p-2.5">User</th>
                  <th className="p-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F4]">
                {filteredAuditHits.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#5F6368]">No hits matched.</td>
                  </tr>
                ) : (
                  filteredAuditHits.map((hit, i) => (
                    <tr key={`${hit.timestamp}-${i}`} className="hover:bg-[#F8F9FA]">
                      <td className="p-2.5 whitespace-nowrap text-[#5F6368]">{formatDateTime(hit.timestamp)}</td>
                      <td className="p-2.5 font-mono text-[#202124] max-w-xs truncate">{hit.path}</td>
                      <td className="p-2.5 whitespace-nowrap text-[#202124]">
                        {hit.country ? (
                          <span>
                            {countryFlag(hit.countryCode)} {hit.city ? `${hit.city}, ` : ""}{hit.country}
                          </span>
                        ) : (
                          <span className="text-[#80868B]">—</span>
                        )}
                      </td>
                      <td className="p-2.5">
                        <span className="font-medium text-[#202124]">{hit.channel || "Direct"}</span>
                        <span className="text-[#5F6368] ml-1">({hit.source})</span>
                      </td>
                      <td className="p-2.5 text-[#5F6368]">
                        <span className="uppercase">{hit.device}</span>
                        {hit.browser ? ` · ${hit.browser}` : ""}
                        {hit.os ? ` / ${hit.os}` : ""}
                      </td>
                      <td className="p-2.5">
                        {hit.isNewUser === undefined ? (
                          <span className="text-[#80868B]">—</span>
                        ) : hit.isNewUser ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#E8F0FE] text-[#1A73E8] text-[10px] font-semibold">New</span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-[#E6F4EA] text-[#137333] text-[10px] font-semibold">Returning</span>
                        )}
                      </td>
                      <td className="p-2.5 text-right font-mono text-[#5F6368]">
                        {hit.durationSec ? formatDuration(hit.durationSec) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
