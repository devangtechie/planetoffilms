// server/googleIntegrations.ts
// Native Google Analytics 4 Data API + Google Search Console API + Google Indexing API
// integration using Node's built-in crypto (RS256 JWT) and fetch — zero extra npm packages.

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { remoteDb } from "./remoteDb.js";
import { notifySearchEnginesAsync } from "./indexing.js";

const KV_CONFIG_KEY = "cms_google_integrations";
const KV_INDEX_LOG_KEY = "cms_indexing_logs";
const DEFAULT_GA4_PROPERTY_ID = "473440212";
const DEFAULT_GSC_SITE_URL = "https://planetoffilms.com/";

const LOCAL_CONFIG_PATH = path.resolve(process.cwd(), "data", "google-integrations.json");
const LOCAL_LOG_PATH = path.resolve(process.cwd(), "data", "indexing-logs.json");

export interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  project_id?: string;
  token_uri?: string;
}

export interface StoredGoogleConfig {
  ga4PropertyId: string;
  gscSiteUrl: string;
  serviceAccount?: ServiceAccountCredentials | null;
  updatedAt?: string;
  updatedBy?: string;
}

export interface IndexingLogEntry {
  id: string;
  url: string;
  action: "URL_UPDATED" | "URL_DELETED";
  googleStatus: string;
  googleOk: boolean;
  indexNowOk: boolean;
  requestedBy: string;
  timestamp: string;
  error?: string;
}

export interface SafeGoogleStatus {
  connected: boolean;
  source: "env" | "database" | "none";
  clientEmail: string;
  projectId: string;
  ga4PropertyId: string;
  gscSiteUrl: string;
  updatedAt: string;
  updatedBy: string;
  hasEnvJson: boolean;
}

let cachedConfig: StoredGoogleConfig | null = null;
let cachedLogs: IndexingLogEntry[] | null = null;
let tokenCache: { token: string; expiresAt: number; cacheKey: string } | null = null;

function ensureDataDir() {
  const dir = path.dirname(LOCAL_CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function normalizeGscSiteUrl(input: string): string {
  const raw = String(input || "").trim();
  if (!raw) return DEFAULT_GSC_SITE_URL;
  if (raw.startsWith("sc-domain:")) return raw;
  try {
    const u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    return u.href.endsWith("/") ? u.href : `${u.href}/`;
  } catch {
    return raw;
  }
}

function parseServiceAccountJson(raw: any): ServiceAccountCredentials | null {
  if (!raw) return null;
  let obj: any = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (
    typeof obj !== "object" ||
    !obj ||
    typeof obj.client_email !== "string" ||
    typeof obj.private_key !== "string" ||
    !obj.client_email.includes("@") ||
    !obj.private_key.includes("PRIVATE KEY")
  ) {
    return null;
  }
  return {
    client_email: obj.client_email.trim(),
    private_key: obj.private_key.replace(/\\n/g, "\n"),
    project_id: typeof obj.project_id === "string" ? obj.project_id.trim() : "",
    token_uri:
      typeof obj.token_uri === "string" && obj.token_uri.startsWith("https://")
        ? obj.token_uri
        : "https://oauth2.googleapis.com/token",
  };
}

function getEnvServiceAccount(): ServiceAccountCredentials | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "";
  if (!raw.trim()) return null;
  const direct = parseServiceAccountJson(raw);
  if (direct) return direct;
  // Also allow base64-encoded JSON in env var
  try {
    const decoded = Buffer.from(raw.trim(), "base64").toString("utf8");
    return parseServiceAccountJson(decoded);
  } catch {
    return null;
  }
}

async function loadStoredConfig(): Promise<StoredGoogleConfig> {
  if (cachedConfig) return cachedConfig;

  let loaded: StoredGoogleConfig | null = null;
  if (remoteDb.isEnabled()) {
    try {
      const fromDb = await remoteDb.getKv<StoredGoogleConfig>(KV_CONFIG_KEY);
      if (fromDb && typeof fromDb === "object") {
        loaded = fromDb;
      }
    } catch {
      // fall through to local file
    }
  }

  if (!loaded && fs.existsSync(LOCAL_CONFIG_PATH)) {
    try {
      const txt = fs.readFileSync(LOCAL_CONFIG_PATH, "utf8");
      const parsed = JSON.parse(txt);
      if (parsed && typeof parsed === "object") loaded = parsed;
    } catch {}
  }

  cachedConfig = {
    ga4PropertyId: String(
      loaded?.ga4PropertyId || process.env.GA4_PROPERTY_ID || DEFAULT_GA4_PROPERTY_ID
    )
      .replace(/^properties\//i, "")
      .trim(),
    gscSiteUrl: normalizeGscSiteUrl(
      loaded?.gscSiteUrl || process.env.GSC_SITE_URL || DEFAULT_GSC_SITE_URL
    ),
    serviceAccount: parseServiceAccountJson(loaded?.serviceAccount) || null,
    updatedAt: loaded?.updatedAt || "",
    updatedBy: loaded?.updatedBy || "",
  };
  return cachedConfig;
}

async function getEffectiveCredentials(): Promise<{
  creds: ServiceAccountCredentials | null;
  source: "env" | "database" | "none";
  config: StoredGoogleConfig;
}> {
  const config = await loadStoredConfig();
  const envCreds = getEnvServiceAccount();
  if (envCreds) {
    return { creds: envCreds, source: "env", config };
  }
  if (config.serviceAccount) {
    return { creds: config.serviceAccount, source: "database", config };
  }
  return { creds: null, source: "none", config };
}

export async function getGoogleIntegrationStatus(): Promise<SafeGoogleStatus> {
  const { creds, source, config } = await getEffectiveCredentials();
  return {
    connected: Boolean(creds),
    source,
    clientEmail: creds?.client_email || "",
    projectId: creds?.project_id || "",
    ga4PropertyId: config.ga4PropertyId || DEFAULT_GA4_PROPERTY_ID,
    gscSiteUrl: config.gscSiteUrl || DEFAULT_GSC_SITE_URL,
    updatedAt: config.updatedAt || "",
    updatedBy: config.updatedBy || "",
    hasEnvJson: Boolean(getEnvServiceAccount()),
  };
}

export async function saveGoogleIntegrationConfig(
  input: {
    ga4PropertyId?: string;
    gscSiteUrl?: string;
    serviceAccountJson?: string;
  },
  updatedBy: string
): Promise<{ ok: boolean; status?: SafeGoogleStatus; error?: string }> {
  const current = await loadStoredConfig();
  let nextSa = current.serviceAccount || null;

  if (typeof input.serviceAccountJson === "string" && input.serviceAccountJson.trim()) {
    const parsed = parseServiceAccountJson(input.serviceAccountJson);
    if (!parsed) {
      return {
        ok: false,
        error:
          "Invalid Service Account JSON. Must include valid client_email and private_key fields.",
      };
    }
    nextSa = parsed;
  }

  const nextPropertyId = String(input.ga4PropertyId ?? current.ga4PropertyId)
    .replace(/^properties\//i, "")
    .trim();
  if (!/^\d{5,15}$/.test(nextPropertyId)) {
    return {
      ok: false,
      error: "GA4 Property ID must be numeric (e.g. 473440212).",
    };
  }

  const nextConfig: StoredGoogleConfig = {
    ga4PropertyId: nextPropertyId,
    gscSiteUrl: normalizeGscSiteUrl(input.gscSiteUrl ?? current.gscSiteUrl),
    serviceAccount: nextSa,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };

  cachedConfig = nextConfig;
  tokenCache = null;

  if (remoteDb.isEnabled()) {
    await remoteDb.saveKv(KV_CONFIG_KEY, nextConfig);
  }
  try {
    ensureDataDir();
    fs.writeFileSync(LOCAL_CONFIG_PATH, JSON.stringify(nextConfig, null, 2), "utf8");
  } catch {}

  const status = await getGoogleIntegrationStatus();
  return { ok: true, status };
}

export async function disconnectGoogleIntegration(updatedBy: string): Promise<SafeGoogleStatus> {
  const current = await loadStoredConfig();
  const nextConfig: StoredGoogleConfig = {
    ga4PropertyId: current.ga4PropertyId || DEFAULT_GA4_PROPERTY_ID,
    gscSiteUrl: current.gscSiteUrl || DEFAULT_GSC_SITE_URL,
    serviceAccount: null,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  cachedConfig = nextConfig;
  tokenCache = null;

  if (remoteDb.isEnabled()) {
    await remoteDb.saveKv(KV_CONFIG_KEY, nextConfig);
  }
  try {
    ensureDataDir();
    fs.writeFileSync(LOCAL_CONFIG_PATH, JSON.stringify(nextConfig, null, 2), "utf8");
  } catch {}

  return getGoogleIntegrationStatus();
}

export async function getIndexingLogs(): Promise<IndexingLogEntry[]> {
  if (cachedLogs) return cachedLogs;
  if (remoteDb.isEnabled()) {
    try {
      const fromDb = await remoteDb.getKv<IndexingLogEntry[]>(KV_INDEX_LOG_KEY);
      if (Array.isArray(fromDb)) {
        cachedLogs = fromDb;
        return cachedLogs;
      }
    } catch {}
  }
  if (fs.existsSync(LOCAL_LOG_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_LOG_PATH, "utf8"));
      if (Array.isArray(parsed)) {
        cachedLogs = parsed;
        return cachedLogs;
      }
    } catch {}
  }
  cachedLogs = [];
  return cachedLogs;
}

async function appendIndexingLogs(entries: IndexingLogEntry[]): Promise<void> {
  const existing = await getIndexingLogs();
  cachedLogs = [...entries, ...existing].slice(0, 120);
  if (remoteDb.isEnabled()) {
    try {
      await remoteDb.saveKv(KV_INDEX_LOG_KEY, cachedLogs);
    } catch {}
  }
  try {
    ensureDataDir();
    fs.writeFileSync(LOCAL_LOG_PATH, JSON.stringify(cachedLogs, null, 2), "utf8");
  } catch {}
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getAccessToken(
  creds: ServiceAccountCredentials,
  scopes: string[]
): Promise<string> {
  const scopeStr = [...scopes].sort().join(" ");
  const cacheKey = `${creds.client_email}:${scopeStr}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (tokenCache && tokenCache.cacheKey === cacheKey && tokenCache.expiresAt > nowSec + 60) {
    return tokenCache.token;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      scope: scopeStr,
      aud: creds.token_uri || "https://oauth2.googleapis.com/token",
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.private_key));
  const assertion = `${unsigned}.${signature}`;

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });

  const res = await fetch(creds.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || `Google OAuth failed (${res.status})`);
  }

  tokenCache = {
    token: json.access_token,
    expiresAt: nowSec + Number(json.expires_in || 3600),
    cacheKey,
  };
  return json.access_token;
}

function formatGaDate(yyyymmdd: string): string {
  if (!/^\d{8}$/.test(yyyymmdd)) return yyyymmdd;
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

// ─── GOOGLE ANALYTICS 4 DATA API ────────────────────────────────────────────

export async function fetchGa4LiveReport(daysInput = 14): Promise<any> {
  const { creds, config } = await getEffectiveCredentials();
  if (!creds) {
    return { connected: false, error: "Google Service Account not connected yet." };
  }

  const days = Math.min(90, Math.max(1, Math.round(Number(daysInput) || 14)));
  const startDate = days === 1 ? "today" : `${days - 1}daysAgo`;
  const propertyId = config.ga4PropertyId || DEFAULT_GA4_PROPERTY_ID;

  try {
    const token = await getAccessToken(creds, [
      "https://www.googleapis.com/auth/analytics.readonly",
    ]);
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
    const base = `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}`;

    const runReport = async (body: any) => {
      const r = await fetch(`${base}:runReport`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      const json: any = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(json?.error?.message || `GA4 API error (${r.status})`);
      }
      return json;
    };

    const runRealtime = async () => {
      const r = await fetch(`${base}:runRealtimeReport`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          dimensions: [{ name: "unifiedScreenName" }],
          metrics: [{ name: "activeUsers" }],
          limit: 10,
        }),
      });
      if (!r.ok) return { rows: [] };
      return r.json().catch(() => ({ rows: [] }));
    };

    const [
      totalsRes,
      seriesRes,
      pagesRes,
      channelsRes,
      countriesRes,
      devicesRes,
      realtimeRes,
    ] = await Promise.all([
      runReport({
        dateRanges: [{ startDate, endDate: "today" }],
        metrics: [
          { name: "activeUsers" },
          { name: "newUsers" },
          { name: "sessions" },
          { name: "screenPageViews" },
          { name: "engagedSessions" },
          { name: "engagementRate" },
          { name: "bounceRate" },
          { name: "averageSessionDuration" },
        ],
      }),
      runReport({
        dateRanges: [{ startDate, endDate: "today" }],
        dimensions: [{ name: "date" }],
        metrics: [
          { name: "activeUsers" },
          { name: "sessions" },
          { name: "screenPageViews" },
          { name: "engagedSessions" },
        ],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),
      runReport({
        dateRanges: [{ startDate, endDate: "today" }],
        dimensions: [{ name: "pagePath" }, { name: "pageTitle" }],
        metrics: [
          { name: "screenPageViews" },
          { name: "activeUsers" },
          { name: "averageSessionDuration" },
        ],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 40,
      }),
      runReport({
        dateRanges: [{ startDate, endDate: "today" }],
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 12,
      }),
      runReport({
        dateRanges: [{ startDate, endDate: "today" }],
        dimensions: [{ name: "country" }],
        metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 25,
      }),
      runReport({
        dateRanges: [{ startDate, endDate: "today" }],
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "activeUsers" }, { name: "sessions" }],
      }),
      runRealtime(),
    ]);

    const tRow = totalsRes?.rows?.[0]?.metricValues || [];
    const num = (idx: number) => Number(tRow[idx]?.value || 0);

    const activeUsers = num(0);
    const newUsers = num(1);
    const sessions = num(2);
    const pageviews = num(3);
    const engagedSessions = num(4);
    const engagementRate = Math.round(num(5) * 1000) / 10;
    const bounceRate = Math.round(num(6) * 1000) / 10;
    const avgDurationSec = Math.round(num(7));

    const realtimeRows = realtimeRes?.rows || [];
    const activeVisitors30m = realtimeRows.reduce(
      (s: number, r: any) => s + Number(r?.metricValues?.[0]?.value || 0),
      0
    );
    const activePages = realtimeRows.map((r: any) => ({
      path: r?.dimensionValues?.[0]?.value || "/",
      hits: Number(r?.metricValues?.[0]?.value || 0),
    }));

    const series = (seriesRes?.rows || []).map((r: any) => ({
      date: formatGaDate(r?.dimensionValues?.[0]?.value || ""),
      visits: Number(r?.metricValues?.[0]?.value || 0),
      sessions: Number(r?.metricValues?.[1]?.value || 0),
      pageviews: Number(r?.metricValues?.[2]?.value || 0),
      engagedSessions: Number(r?.metricValues?.[3]?.value || 0),
    }));

    const topPages = (pagesRes?.rows || []).map((r: any) => ({
      path: r?.dimensionValues?.[0]?.value || "/",
      title: r?.dimensionValues?.[1]?.value || "",
      pageviews: Number(r?.metricValues?.[0]?.value || 0),
      visits: Number(r?.metricValues?.[1]?.value || 0),
      avgDurationSec: Math.round(Number(r?.metricValues?.[2]?.value || 0)),
    }));

    const byChannel: Record<string, number> = {};
    for (const r of channelsRes?.rows || []) {
      const ch = r?.dimensionValues?.[0]?.value || "Unassigned";
      byChannel[ch] = Number(r?.metricValues?.[0]?.value || 0);
    }

    const totalCountryUsers = Math.max(
      1,
      (countriesRes?.rows || []).reduce(
        (s: number, r: any) => s + Number(r?.metricValues?.[0]?.value || 0),
        0
      )
    );
    const countries = (countriesRes?.rows || []).map((r: any) => {
      const visits = Number(r?.metricValues?.[0]?.value || 0);
      return {
        name: r?.dimensionValues?.[0]?.value || "(not set)",
        visits,
        pageviews: Number(r?.metricValues?.[1]?.value || 0),
        sharePct: Math.round((visits / totalCountryUsers) * 1000) / 10,
      };
    });

    const byDevice = { desktop: 0, mobile: 0, tablet: 0 };
    for (const r of devicesRes?.rows || []) {
      const d = String(r?.dimensionValues?.[0]?.value || "").toLowerCase();
      const val = Number(r?.metricValues?.[0]?.value || 0);
      if (d === "mobile") byDevice.mobile += val;
      else if (d === "tablet") byDevice.tablet += val;
      else byDevice.desktop += val;
    }

    return {
      connected: true,
      propertyId,
      rangeDays: days,
      fetchedAt: new Date().toISOString(),
      activeVisitors30m,
      activePages,
      totals: {
        activeUsers,
        newUsers,
        returningUsers: Math.max(0, activeUsers - newUsers),
        sessions,
        pageviews,
        engagedSessions,
        engagementRate,
        bounceRate,
        avgDurationSec,
        pagesPerSession: sessions > 0 ? Math.round((pageviews / sessions) * 100) / 100 : 0,
      },
      series,
      topPages,
      byChannel,
      countries,
      byDevice,
    };
  } catch (err: any) {
    return {
      connected: true,
      propertyId,
      error: err?.message || "Failed to load GA4 Data API report.",
    };
  }
}

// ─── GOOGLE SEARCH CONSOLE API ──────────────────────────────────────────────

export async function fetchGscPerformance(daysInput = 28): Promise<any> {
  const { creds, config } = await getEffectiveCredentials();
  if (!creds) {
    return { connected: false, error: "Google Service Account not connected yet." };
  }

  const days = Math.min(90, Math.max(7, Math.round(Number(daysInput) || 28)));
  const siteUrl = normalizeGscSiteUrl(config.gscSiteUrl || DEFAULT_GSC_SITE_URL);
  const encodedSite = encodeURIComponent(siteUrl);
  const endDate = new Date().toISOString().slice(0, 10);
  const startDateObj = new Date(Date.now() - (days - 1) * 86400000);
  const startDate = startDateObj.toISOString().slice(0, 10);

  try {
    const token = await getAccessToken(creds, [
      "https://www.googleapis.com/auth/webmasters.readonly",
    ]);
    const endpoint = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`;
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };

    const queryGsc = async (body: any) => {
      const r = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({ startDate, endDate, ...body }),
      });
      const json: any = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(json?.error?.message || `GSC API error (${r.status})`);
      }
      return json;
    };

    const [dailyRes, queryRes, pageRes] = await Promise.all([
      queryGsc({ dimensions: ["date"], rowLimit: 100 }),
      queryGsc({ dimensions: ["query"], rowLimit: 40 }),
      queryGsc({ dimensions: ["page"], rowLimit: 40 }),
    ]);

    const series = (dailyRes?.rows || []).map((r: any) => ({
      date: r.keys?.[0] || "",
      clicks: Number(r.clicks || 0),
      impressions: Number(r.impressions || 0),
      ctr: Math.round(Number(r.ctr || 0) * 1000) / 10,
      position: Math.round(Number(r.position || 0) * 10) / 10,
    }));

    const totalClicks = series.reduce((s: number, d: any) => s + d.clicks, 0);
    const totalImpressions = series.reduce((s: number, d: any) => s + d.impressions, 0);
    const avgCtr =
      totalImpressions > 0 ? Math.round((totalClicks / totalImpressions) * 1000) / 10 : 0;
    const avgPosition =
      series.length > 0
        ? Math.round((series.reduce((s: number, d: any) => s + d.position, 0) / series.length) * 10) /
          10
        : 0;

    return {
      connected: true,
      siteUrl,
      startDate,
      endDate,
      rangeDays: days,
      fetchedAt: new Date().toISOString(),
      totals: {
        clicks: totalClicks,
        impressions: totalImpressions,
        ctr: avgCtr,
        position: avgPosition,
      },
      series,
      topQueries: (queryRes?.rows || []).map((r: any) => ({
        query: r.keys?.[0] || "",
        clicks: Number(r.clicks || 0),
        impressions: Number(r.impressions || 0),
        ctr: Math.round(Number(r.ctr || 0) * 1000) / 10,
        position: Math.round(Number(r.position || 0) * 10) / 10,
      })),
      topPages: (pageRes?.rows || []).map((r: any) => ({
        page: r.keys?.[0] || "",
        clicks: Number(r.clicks || 0),
        impressions: Number(r.impressions || 0),
        ctr: Math.round(Number(r.ctr || 0) * 1000) / 10,
        position: Math.round(Number(r.position || 0) * 10) / 10,
      })),
    };
  } catch (err: any) {
    return {
      connected: true,
      siteUrl,
      error: err?.message || "Failed to load Google Search Console performance.",
    };
  }
}

export async function listGscSitemaps(): Promise<any> {
  const { creds, config } = await getEffectiveCredentials();
  if (!creds) {
    return { connected: false, sitemaps: [], error: "Google Service Account not connected yet." };
  }
  const siteUrl = normalizeGscSiteUrl(config.gscSiteUrl || DEFAULT_GSC_SITE_URL);
  const encodedSite = encodeURIComponent(siteUrl);

  try {
    const token = await getAccessToken(creds, [
      "https://www.googleapis.com/auth/webmasters",
    ]);
    const r = await fetch(
      `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodedSite}/sitemaps`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const json: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(json?.error?.message || `GSC Sitemaps API error (${r.status})`);
    }
    return {
      connected: true,
      siteUrl,
      sitemaps: Array.isArray(json.sitemap) ? json.sitemap : [],
    };
  } catch (err: any) {
    return {
      connected: true,
      siteUrl,
      sitemaps: [],
      error: err?.message || "Failed to load sitemaps from Google Search Console.",
    };
  }
}

export async function submitGscSitemap(feedpath: string): Promise<any> {
  const { creds, config } = await getEffectiveCredentials();
  if (!creds) {
    return { ok: false, error: "Google Service Account not connected yet." };
  }
  const cleanUrl = String(feedpath || "").trim();
  if (!cleanUrl.startsWith("http")) {
    return { ok: false, error: "Sitemap URL must start with https://" };
  }

  const siteUrl = normalizeGscSiteUrl(config.gscSiteUrl || DEFAULT_GSC_SITE_URL);
  const encodedSite = encodeURIComponent(siteUrl);
  const encodedFeed = encodeURIComponent(cleanUrl);

  try {
    const token = await getAccessToken(creds, [
      "https://www.googleapis.com/auth/webmasters",
    ]);
    const r = await fetch(
      `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodedSite}/sitemaps/${encodedFeed}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!r.ok) {
      const json: any = await r.json().catch(() => ({}));
      throw new Error(json?.error?.message || `GSC submit error (${r.status})`);
    }
    return { ok: true, siteUrl, submittedUrl: cleanUrl };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to submit sitemap to Google Search Console." };
  }
}

export async function inspectGscUrl(inspectionUrl: string): Promise<any> {
  const { creds, config } = await getEffectiveCredentials();
  if (!creds) {
    return { ok: false, error: "Google Service Account not connected yet." };
  }
  const cleanUrl = String(inspectionUrl || "").trim();
  if (!cleanUrl.startsWith("http")) {
    return { ok: false, error: "URL must start with https://" };
  }
  const siteUrl = normalizeGscSiteUrl(config.gscSiteUrl || DEFAULT_GSC_SITE_URL);

  try {
    const token = await getAccessToken(creds, [
      "https://www.googleapis.com/auth/webmasters.readonly",
    ]);
    const r = await fetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inspectionUrl: cleanUrl,
        siteUrl,
        languageCode: "en-US",
      }),
    });
    const json: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(json?.error?.message || `URL Inspection API error (${r.status})`);
    }
    const idx = json?.inspectionResult?.indexStatusResult || {};
    return {
      ok: true,
      url: cleanUrl,
      siteUrl,
      verdict: idx.verdict || "UNKNOWN",
      coverageState: idx.coverageState || "Unknown",
      indexingState: idx.indexingState || "",
      robotsTxtState: idx.robotsTxtState || "",
      lastCrawlTime: idx.lastCrawlTime || "",
      pageFetchState: idx.pageFetchState || "",
      googleCanonical: idx.googleCanonical || "",
      userCanonical: idx.userCanonical || "",
      crawledAs: idx.crawledAs || "",
      inspectionResultLink: json?.inspectionResult?.inspectionResultLink || "",
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed to inspect URL in Google Search Console." };
  }
}

export async function requestUrlIndexing(
  urls: string[],
  action: "URL_UPDATED" | "URL_DELETED",
  requestedBy: string
): Promise<{ ok: boolean; results: IndexingLogEntry[]; logs: IndexingLogEntry[] }> {
  const cleanUrls = Array.from(
    new Set(urls.map((u) => String(u || "").trim()).filter((u) => u.startsWith("http")))
  ).slice(0, 25);

  if (cleanUrls.length === 0) {
    return { ok: false, results: [], logs: await getIndexingLogs() };
  }

  // Always fire IndexNow for Bing / Yandex / Seznam / Naver
  notifySearchEnginesAsync(cleanUrls);

  const { creds } = await getEffectiveCredentials();
  let googleToken = "";
  let tokenErr = "";
  if (creds) {
    try {
      googleToken = await getAccessToken(creds, [
        "https://www.googleapis.com/auth/indexing",
      ]);
    } catch (err: any) {
      tokenErr = err?.message || "Google OAuth error";
    }
  }

  const results: IndexingLogEntry[] = [];
  for (const url of cleanUrls) {
    const entry: IndexingLogEntry = {
      id: `idx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      url,
      action,
      googleStatus: creds ? "Pending" : "Not Connected (IndexNow Sent)",
      googleOk: false,
      indexNowOk: true,
      requestedBy,
      timestamp: new Date().toISOString(),
    };

    if (googleToken) {
      try {
        const r = await fetch(
          "https://indexing.googleapis.com/v3/urlNotifications:publish",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${googleToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ url, type: action }),
          }
        );
        const json: any = await r.json().catch(() => ({}));
        if (r.ok) {
          entry.googleOk = true;
          entry.googleStatus = `Submitted (${r.status})`;
        } else {
          entry.googleStatus = `Error (${r.status})`;
          entry.error = json?.error?.message || "Google Indexing API rejected request";
        }
      } catch (err: any) {
        entry.googleStatus = "Network Error";
        entry.error = err?.message || "Request failed";
      }
    } else if (tokenErr) {
      entry.googleStatus = "Auth Error";
      entry.error = tokenErr;
    }
    results.push(entry);
  }

  await appendIndexingLogs(results);
  return { ok: true, results, logs: await getIndexingLogs() };
}
