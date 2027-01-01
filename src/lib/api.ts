// src/lib/api.ts
// Frontend API Client connecting React 19 UI to Plain Node.js Public & Admin APIs

import {
  Article,
  ArticleListItem,
  ArticleComment,
  Author,
  MovieCalendarEntry,
  Poll,
  RedirectRule,
  AuditLog,
  SystemStatus,
  WebStory,
  OttListing,
  Category,
  StaticPage,
  CalendarRegion,
  ArticleCategory,
  CmsUser,
  PostTemplate,
  MenuItem,
  HomepageSectionConfig,
  FestivalAwardEntry,
  PostStatus,
  PostType,
  AdSlotsConfig,
  HomePageConfig,
  SitemapPostEntry,
  SitemapState,
} from "../types";

const API_BASE = "/api";

// Helper to get stored CSRF token
function getCsrfToken(): string {
  return sessionStorage.getItem("pof_csrf_token") || "";
}

export function setCsrfToken(token: string) {
  if (token) {
    sessionStorage.setItem("pof_csrf_token", token);
  } else {
    sessionStorage.removeItem("pof_csrf_token");
  }
}

// ─── PUBLIC API CLIENT ──────────────────────────────────

export async function fetchArticles(params?: {
  page?: number;
  limit?: number;
  category?: ArticleCategory;
  subcategory?: string;
  authorId?: string;
  tag?: string;
  search?: string;
  isHero?: boolean;
  isTrending?: boolean;
  isEditorPick?: boolean;
  sort?: "newest" | "oldest" | "popular";
}): Promise<Article[]> {
  try {
    const sp = new URLSearchParams();
    if (params?.page) sp.set("page", String(params.page));
    if (params?.limit) sp.set("limit", String(params.limit || 50));
    if (params?.category) sp.set("category", params.category);
    if (params?.subcategory) sp.set("subcategory", params.subcategory);
    if (params?.authorId) sp.set("authorId", params.authorId);
    if (params?.tag) sp.set("tag", params.tag);
    if (params?.search) sp.set("search", params.search);
    if (params?.isHero !== undefined) sp.set("isHero", String(params.isHero));
    if (params?.isTrending !== undefined) sp.set("isTrending", String(params.isTrending));
    if (params?.isEditorPick !== undefined) sp.set("isEditorPick", String(params.isEditorPick));
    if (params?.sort) sp.set("sort", params.sort);

    const query = sp.toString();
    const res = await fetch(`${API_BASE}/articles${query ? `?${query}` : ""}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error("Failed to fetch articles");
    const data = await res.json();
    return Array.isArray(data) ? data : (data.items || []);
  } catch (err) {
    console.warn("fetchArticles error:", err);
    return [];
  }
}

export async function fetchArticlesPage(params?: {
  page?: number;
  limit?: number;
  category?: ArticleCategory;
  subcategory?: string;
  authorId?: string;
  search?: string;
  sort?: "newest" | "oldest" | "popular";
}): Promise<{ items: Article[]; total: number; page: number; limit: number; totalPages: number } | null> {
  try {
    const sp = new URLSearchParams();
    if (params?.page) sp.set("page", String(params.page));
    if (params?.limit) sp.set("limit", String(params.limit || 18));
    if (params?.category) sp.set("category", params.category);
    if (params?.subcategory) sp.set("subcategory", params.subcategory);
    if (params?.authorId) sp.set("authorId", params.authorId);
    if (params?.search) sp.set("search", params.search);
    if (params?.sort) sp.set("sort", params.sort);

    const query = sp.toString();
    const res = await fetch(`${API_BASE}/articles${query ? `?${query}` : ""}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data)) {
      return { items: data, total: data.length, page: 1, limit: data.length, totalPages: 1 };
    }
    return data;
  } catch (err) {
    console.warn("fetchArticlesPage error:", err);
    return null;
  }
}

export async function fetchWebStoryDetail(slugOrId: string): Promise<WebStory | null> {
  try {
    const res = await fetch(`${API_BASE}/web-stories/${encodeURIComponent(slugOrId)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchArticleDetail(slugOrId: string): Promise<Article | null> {
  try {
    const res = await fetch(`${API_BASE}/articles/${encodeURIComponent(slugOrId)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn("fetchArticleDetail error:", err);
    return null;
  }
}

export async function fetchRelatedArticles(slug: string, limit = 4): Promise<ArticleListItem[]> {
  try {
    const res = await fetch(`${API_BASE}/articles/${encodeURIComponent(slug)}/related?limit=${limit}`);
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchAuthors(): Promise<Author[]> {
  try {
    const res = await fetch(`${API_BASE}/authors`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch");
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_BASE}/categories`, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchCalendar(params?: {
  page?: number;
  limit?: number;
  region?: CalendarRegion;
  genre?: string;
  search?: string;
  status?: "upcoming" | "released" | "all";
  sort?: "releaseDateAsc" | "releaseDateDesc";
}): Promise<MovieCalendarEntry[]> {
  try {
    const sp = new URLSearchParams();
    if (params?.page) sp.set("page", String(params.page));
    if (params?.limit) sp.set("limit", String(params.limit || 100));
    if (params?.region) sp.set("region", params.region);
    if (params?.genre) sp.set("genre", params.genre);
    if (params?.search) sp.set("search", params.search);
    if (params?.status) sp.set("status", params.status);
    if (params?.sort) sp.set("sort", params.sort);

    const query = sp.toString();
    const res = await fetch(`${API_BASE}/calendar${query ? `?${query}` : ""}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch");
    const data = await res.json();
    return Array.isArray(data) ? data : (data.items || []);
  } catch {
    return [];
  }
}

export async function fetchMovieDetail(slugOrId: string): Promise<MovieCalendarEntry | null> {
  try {
    const res = await fetch(`${API_BASE}/calendar/${encodeURIComponent(slugOrId)}`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchWebStories(): Promise<WebStory[]> {
  try {
    const res = await fetch(`${API_BASE}/web-stories`, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchOttListings(): Promise<OttListing[]> {
  try {
    const res = await fetch(`${API_BASE}/ott-listings`);
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchAdminOttListings(): Promise<OttListing[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/ott-listings`, { credentials: "include" });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function createOttListing(payload: Partial<OttListing>): Promise<OttListing> {
  const res = await fetch(`${API_BASE}/admin/ott-listings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": getCsrfToken(),
    },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Failed to create What to Watch entry (${res.status})`);
  return data;
}

export async function updateOttListing(id: string, payload: Partial<OttListing>): Promise<OttListing> {
  const res = await fetch(`${API_BASE}/admin/ott-listings/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": getCsrfToken(),
    },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Failed to update What to Watch entry (${res.status})`);
  return data;
}

export async function deleteOttListing(id: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/admin/ott-listings/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: {
      "X-CSRF-Token": getCsrfToken(),
    },
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `Failed to delete What to Watch entry (${res.status})`);
  }
  return true;
}

export async function fetchAdminPluginsConfig(): Promise<import("../types").SitePluginsConfig | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/plugins-config`, { credentials: "include" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveAdminPluginsConfig(
  payload: Partial<import("../types").SitePluginsConfig>
): Promise<import("../types").SitePluginsConfig> {
  const res = await fetch(`${API_BASE}/admin/plugins-config`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": getCsrfToken(),
    },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Failed to save plugin settings (${res.status})`);
  return data;
}

export async function testAkismetSpam(
  name: string,
  content: string
): Promise<{ isSpam: boolean; score: number; reasons: string[] }> {
  const res = await fetch(`${API_BASE}/admin/plugins-config/akismet-test`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": getCsrfToken(),
    },
    credentials: "include",
    body: JSON.stringify({ name, content }),
  });
  if (!res.ok) throw new Error("Spam test failed");
  return await res.json();
}

export async function purgeSiteCache(): Promise<{ success: boolean; lastPurgedAt: string }> {
  const res = await fetch(`${API_BASE}/admin/plugins-config/purge-cache`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": getCsrfToken(),
    },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Cache purge failed");
  return data;
}

export async function fetchPage(slug: string): Promise<StaticPage | null> {
  try {
    const res = await fetch(`${API_BASE}/pages/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchPolls(): Promise<Poll[]> {
  try {
    const res = await fetch(`${API_BASE}/polls`);
    if (!res.ok) throw new Error("Failed to fetch");
    return await res.json();
  } catch (err) {
    return [];
  }
}

export async function castVote(pollId: string, optionId: string): Promise<Poll | null> {
  try {
    const res = await fetch(`${API_BASE}/polls/${pollId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optionId }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to vote");
    }
    return await res.json();
  } catch (err: any) {
    alert(err.message || "Failed to cast vote");
    return null;
  }
}

export async function subscribeNewsletter(email: string): Promise<{ success: boolean; message: string }> {
  try {
    const page = typeof window !== "undefined" ? window.location.pathname : "/";
    const res = await fetch(`${API_BASE}/newsletter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        source: page === "/" ? "Homepage Newsletter" : "Article / Footer Newsletter",
        page,
      }),
    });
    return await res.json();
  } catch (err) {
    return { success: false, message: "Connection error. Please try again." };
  }
}

export async function fetchAdminSubscribers(): Promise<Array<{ email: string; subscribedAt?: string }>> {
  try {
    const res = await fetch(`${API_BASE}/admin/subscribers`, { credentials: "include" });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.subscribers) ? data.subscribers : [];
  } catch {
    return [];
  }
}

export async function deleteAdminSubscriber(email: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/admin/subscribers?email=${encodeURIComponent(email)}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ email }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function submitContact(data: { name: string; email: string; mobile?: string; message: string }): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch(`${API_BASE}/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return await res.json();
  } catch (err) {
    return { success: false, message: "Connection error. Please try again." };
  }
}

// ─── AUTHENTICATED ADMIN API CLIENT ─────────────────────

export async function checkAdminAuth(): Promise<{ authenticated: boolean; user?: any; csrfToken?: string }> {
  try {
    const res = await fetch(`${API_BASE}/admin/me`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return { authenticated: false };
    const data = await res.json();
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    return data;
  } catch {
    return { authenticated: false };
  }
}

export async function adminLogin(usernameOrEmail: string, password: string): Promise<{ success: boolean; error?: string; user?: any }> {
  try {
    const res = await fetch(`${API_BASE}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      cache: "no-store",
      body: JSON.stringify({ username: usernameOrEmail, email: usernameOrEmail, password }),
    });
    const text = await res.text();
    let data: any = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: text || `HTTP ${res.status}` };
    }
    if (!res.ok) return { success: false, error: data.error || "Login failed" };
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    return { success: true, user: data.user };
  } catch (err: any) {
    return { success: false, error: err.message || "Network error during login" };
  }
}

export async function adminLogout(): Promise<boolean> {
  try {
    await fetch(`${API_BASE}/admin/logout`, { method: "POST", credentials: "include" });
    setCsrfToken("");
    return true;
  } catch {
    return false;
  }
}

async function sendAdminMutation(
  url: string,
  method: "POST" | "PUT" | "DELETE",
  bodyObj?: unknown
): Promise<Response> {
  let token = getCsrfToken();
  if (!token) {
    const auth = await checkAdminAuth();
    token = auth.csrfToken || getCsrfToken();
  }

  const doFetch = (csrf: string) =>
    fetch(url, {
      method,
      headers: {
        ...(bodyObj !== undefined ? { "Content-Type": "application/json" } : {}),
        "X-CSRF-Token": csrf,
      },
      credentials: "include",
      cache: "no-store",
      ...(bodyObj !== undefined ? { body: JSON.stringify(bodyObj) } : {}),
    });

  let res = await doFetch(token);
  if (res.status === 403) {
    const auth = await checkAdminAuth();
    if (auth.csrfToken && auth.csrfToken !== token) {
      res = await doFetch(auth.csrfToken);
    }
  }
  return res;
}

async function parseMutationJsonOrThrow(res: Response, fallbackMsg: string): Promise<any> {
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    if (res.status === 413) {
      throw new Error("Post payload exceeds 4.5 MB limit. Use Upload Image / Media Library instead of large inline images.");
    }
    throw new Error(data?.error || data?.message || (text && text.length < 180 ? text : "") || `${fallbackMsg} (HTTP ${res.status})`);
  }
  return data;
}

export async function createArticle(articleData: Partial<Article>): Promise<Article | null> {
  const res = await sendAdminMutation(`${API_BASE}/admin/articles`, "POST", articleData);
  return await parseMutationJsonOrThrow(res, "Failed to create post");
}

export async function updateArticle(id: string, articleData: Partial<Article>): Promise<Article | null> {
  const res = await sendAdminMutation(`${API_BASE}/admin/articles/${encodeURIComponent(id)}`, "PUT", articleData);
  return await parseMutationJsonOrThrow(res, "Failed to update post");
}

export async function approvePost(id: string): Promise<Article | null> {
  try {
    const res = await sendAdminMutation(`${API_BASE}/admin/posts/${encodeURIComponent(id)}/approve`, "POST");
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function deleteArticle(id: string): Promise<boolean> {
  try {
    const res = await sendAdminMutation(`${API_BASE}/admin/articles/${encodeURIComponent(id)}`, "DELETE");
    return res.ok;
  } catch {
    return false;
  }
}

export async function createCalendarEntry(entryData: Partial<MovieCalendarEntry>): Promise<MovieCalendarEntry> {
  const res = await sendAdminMutation(`${API_BASE}/admin/calendar`, "POST", entryData);
  return await parseMutationJsonOrThrow(res, "Failed to create movie calendar entry");
}

export async function updateCalendarEntry(id: string, entryData: Partial<MovieCalendarEntry>): Promise<MovieCalendarEntry> {
  const res = await sendAdminMutation(`${API_BASE}/admin/calendar/${encodeURIComponent(id)}`, "PUT", entryData);
  return await parseMutationJsonOrThrow(res, "Failed to update movie calendar entry");
}

export async function deleteCalendarEntry(id: string): Promise<boolean> {
  const res = await sendAdminMutation(`${API_BASE}/admin/calendar/${encodeURIComponent(id)}`, "DELETE");
  await parseMutationJsonOrThrow(res, "Failed to delete movie calendar entry");
  return true;
}

export async function bulkUpdateCalendar(updates: Array<{ id: string; region?: any; releaseDate?: string; genre?: string[] }>): Promise<boolean> {
  const res = await sendAdminMutation(`${API_BASE}/admin/calendar/bulk-update`, "POST", { updates });
  await parseMutationJsonOrThrow(res, "Failed to bulk update movie calendar");
  return true;
}

export async function createAuthor(authorData: Partial<Author>): Promise<Author> {
  const res = await sendAdminMutation(`${API_BASE}/admin/authors`, "POST", authorData);
  return await parseMutationJsonOrThrow(res, "Failed to create author");
}

export async function updateAuthor(id: string, authorData: Partial<Author>): Promise<Author> {
  const res = await sendAdminMutation(`${API_BASE}/admin/authors/${encodeURIComponent(id)}`, "PUT", authorData);
  return await parseMutationJsonOrThrow(res, "Failed to update author");
}

export async function deleteAuthor(id: string): Promise<boolean> {
  const res = await sendAdminMutation(`${API_BASE}/admin/authors/${encodeURIComponent(id)}`, "DELETE");
  await parseMutationJsonOrThrow(res, "Failed to delete author");
  return true;
}

export async function createPoll(pollData: Partial<Poll>): Promise<Poll | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/polls`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(pollData),
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function updatePoll(pollId: string, pollData: Partial<Poll>): Promise<Poll | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/polls/${encodeURIComponent(pollId)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(pollData),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function updatePollStatus(pollId: string, status: "active" | "past"): Promise<Poll | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/polls/${pollId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function deletePoll(pollId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/admin/polls/${pollId}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    return res.ok;
  } catch (err) {
    return false;
  }
}

export async function fetchRedirects(): Promise<RedirectRule[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/redirects`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createRedirect(rule: Partial<RedirectRule>): Promise<RedirectRule | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/redirects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(rule),
    });
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function deleteRedirect(sourcePath: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/admin/redirects`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ sourcePath }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/audit-logs`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchSystemStatus(): Promise<SystemStatus | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/system-status`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function triggerBackup(): Promise<SystemStatus | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/system-status/backup`, {
      method: "POST",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    const data = await res.json();
    return data.status || null;
  } catch (err) {
    return null;
  }
}

export async function triggerWpSync(): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch(`${API_BASE}/admin/sync-wp`, {
      method: "POST",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, message: data.error || `HTTP ${res.status} error` };
    }
    return { success: true, message: data.message || "WordPress sync completed successfully." };
  } catch (err: any) {
    return { success: false, message: err.message };
  }
}

async function optimizeDataUrlForServerlessLimit(dataUrl: string, maxChars = 2_400_000): Promise<string | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width || 1600;
        let h = img.naturalHeight || img.height || 900;
        const maxDim = 2200;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);

        for (const q of [0.92, 0.85, 0.78, 0.68]) {
          const out = canvas.toDataURL("image/webp", q);
          if (out.length <= maxChars) return resolve(out);
        }
        const fallback = canvas.toDataURL("image/jpeg", 0.75);
        resolve(fallback.length <= maxChars ? fallback : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function singleUploadRequest(
  base64Data: string,
  filename: string
): Promise<{ status: number; data: any }> {
  const res = await fetch(`${API_BASE}/admin/media/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": getCsrfToken(),
    },
    credentials: "include",
    body: JSON.stringify({ data: base64Data, filename }),
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

export async function uploadMedia(
  base64Data: string,
  filename: string
): Promise<{ url: string; filename: string; size?: number; mimeType?: string; error?: string } | null> {
  try {
    // 1. Small/medium images (<= 2.2MB JSON) upload directly in 1 fast request
    if (base64Data.length <= 2_200_000) {
      const { status, data } = await singleUploadRequest(base64Data, filename);
      if (status >= 200 && status < 300 && data?.url) return data;
      return { url: "", filename: "", error: data?.error || data?.message || `HTTP ${status}` };
    }

    // 2. Large images use safe 1.4MB chunked upload (stays well below Vercel's 4.5MB gateway cap)
    const match = base64Data.match(/^data:([^;,]+)(?:;[^,]*)?;base64,/i);
    const mimeType = match ? match[1] : "application/octet-stream";
    const rawB64 = match ? base64Data.slice(match[0].length) : base64Data;
    const CHUNK_CHARS = 1_400_000;
    const totalChunks = Math.ceil(rawB64.length / CHUNK_CHARS);
    const uploadId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    let chunkFallbackNeeded = false;
    for (let i = 0; i < totalChunks; i++) {
      const chunkData = rawB64.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS);
      const res = await fetch(`${API_BASE}/admin/media/upload-chunk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": getCsrfToken(),
        },
        credentials: "include",
        body: JSON.stringify({
          uploadId,
          chunkIndex: i,
          totalChunks,
          chunkData,
          filename,
          mimeType,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 409 && data?.code === "CHUNK_CONTAINER_MISS") {
        chunkFallbackNeeded = true;
        break;
      }
      if (!res.ok) {
        return { url: "", filename: "", error: data?.error || data?.message || `HTTP ${res.status}` };
      }
      if (data?.done && data?.url) {
        return data;
      }
    }

    // 3. Stateless multi-container fallback if serverless rotated containers mid-chunk
    if (chunkFallbackNeeded) {
      const fitted = await optimizeDataUrlForServerlessLimit(base64Data, 2_400_000);
      if (fitted) {
        const cleanName = filename.replace(/\.[^.]+$/, "") + ".webp";
        const { status, data } = await singleUploadRequest(fitted, cleanName);
        if (status >= 200 && status < 300 && data?.url) return data;
      }
      return { url: "", filename: "", error: "Serverless container rotated mid-upload. Please retry." };
    }

    return { url: "", filename: "", error: "Upload incomplete." };
  } catch (err: any) {
    // Final retry if serverless gateway dropped a large single connection ("Failed to fetch")
    if (base64Data.length > 2_200_000) {
      const fitted = await optimizeDataUrlForServerlessLimit(base64Data, 2_400_000);
      if (fitted) {
        try {
          const cleanName = filename.replace(/\.[^.]+$/, "") + ".webp";
          const { status, data } = await singleUploadRequest(fitted, cleanName);
          if (status >= 200 && status < 300 && data?.url) return data;
        } catch {}
      }
    }
    return { url: "", filename: "", error: err?.message || "Network error during upload" };
  }
}

export async function deleteMediaItem(filename: string): Promise<boolean> {
  const tryDelete = async (token: string) =>
    fetch(`${API_BASE}/admin/media/${encodeURIComponent(filename)}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": token },
      credentials: "include",
      cache: "no-store",
    });

  try {
    let token = getCsrfToken();
    if (!token) {
      const auth = await checkAdminAuth();
      token = auth.csrfToken || getCsrfToken();
    }

    let res = await tryDelete(token);
    if (res.status === 403) {
      const auth = await checkAdminAuth();
      if (auth.csrfToken) {
        token = auth.csrfToken;
        res = await tryDelete(token);
      }
    }

    if (res.status === 405 || res.status === 404) {
      const fallbackRes = await fetch(`${API_BASE}/admin/media/delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ filename }),
      });
      if (fallbackRes.ok) return true;
    }

    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchSeoAudit(): Promise<{ total: number; items: any[] }> {
  try {
    const res = await fetch(`${API_BASE}/admin/articles/seo-audit`, { credentials: "include" });
    if (!res.ok) return { total: 0, items: [] };
    return await res.json();
  } catch {
    return { total: 0, items: [] };
  }
}

// ─── WORDPRESS CMS ADMIN & PUBLIC EXTENDED APIs ────────

export async function fetchRelatedPosts(slug: string, limit = 6): Promise<Article[]> {
  try {
    const res = await fetch(`${API_BASE}/posts/${encodeURIComponent(slug)}/related?limit=${limit}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchTags(query = "", limit = 50): Promise<Array<{ tag: string; count: number }>> {
  try {
    const sp = new URLSearchParams();
    if (query) sp.set("q", query);
    sp.set("limit", String(limit));
    const res = await fetch(`${API_BASE}/tags?${sp.toString()}`);
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchAdminPosts(params?: {
  page?: number;
  limit?: number;
  status?: PostStatus | "all";
  category?: string;
  postType?: PostType;
  search?: string;
}): Promise<{
  items: Article[];
  total: number;
  counts?: Record<string, number>;
}> {
  try {
    const sp = new URLSearchParams();
    if (params?.page) sp.set("page", String(params.page));
    if (params?.limit) sp.set("limit", String(params.limit));
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    if (params?.postType) sp.set("postType", params.postType);
    if (params?.search) sp.set("search", params.search);

    const res = await fetch(`${API_BASE}/admin/posts?${sp.toString()}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return { items: [], total: 0 };
    return await res.json();
  } catch {
    return { items: [], total: 0 };
  }
}

export async function fetchAdminPostById(id: string): Promise<Article | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/posts/${encodeURIComponent(id)}`, { credentials: "include" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchUsers(): Promise<CmsUser[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/users`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function saveUser(userData: Partial<CmsUser> & { password?: string }): Promise<{ ok: boolean; user?: CmsUser; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/admin/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(userData),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Failed to save user" };
    return { ok: true, user: data };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function deleteUser(email: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/admin/users/${encodeURIComponent(email)}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchPostTemplates(): Promise<PostTemplate[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/templates`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function savePostTemplate(tpl: Partial<PostTemplate>): Promise<PostTemplate> {
  const res = await sendAdminMutation(`${API_BASE}/admin/templates`, "POST", tpl);
  return await parseMutationJsonOrThrow(res, "Failed to save post template");
}

export async function deletePostTemplate(id: string): Promise<boolean> {
  const res = await sendAdminMutation(`${API_BASE}/admin/templates/${encodeURIComponent(id)}`, "DELETE");
  await parseMutationJsonOrThrow(res, "Failed to delete post template");
  return true;
}

export async function saveCategory(name: string, slug?: string, parent: number | null = null): Promise<Category> {
  const res = await sendAdminMutation(`${API_BASE}/admin/categories`, "POST", { name, slug, parent });
  return await parseMutationJsonOrThrow(res, "Failed to save category");
}

export async function deleteCategory(id: number): Promise<boolean> {
  const res = await sendAdminMutation(`${API_BASE}/admin/categories/${id}`, "DELETE");
  await parseMutationJsonOrThrow(res, "Failed to delete category");
  return true;
}

export async function fetchMenusAdmin(): Promise<MenuItem[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/menus`, { credentials: "include" });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function saveMenus(items: MenuItem[]): Promise<MenuItem[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/menus`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ items }),
    });
    if (!res.ok) return items;
    return await res.json();
  } catch {
    return items;
  }
}

export async function fetchHomepageSectionsAdmin(): Promise<HomepageSectionConfig[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/homepage-sections`, { credentials: "include" });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function saveHomepageSections(sections: HomepageSectionConfig[]): Promise<HomepageSectionConfig[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/homepage-sections`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ sections }),
    });
    if (!res.ok) return sections;
    return await res.json();
  } catch {
    return sections;
  }
}

export async function fetchFestivalsAwards(): Promise<FestivalAwardEntry[]> {
  try {
    const res = await fetch(`${API_BASE}/festivals-awards`, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function saveFestivalAward(entry: Partial<FestivalAwardEntry>): Promise<FestivalAwardEntry> {
  const res = await sendAdminMutation(`${API_BASE}/admin/festivals-awards`, "POST", entry);
  return await parseMutationJsonOrThrow(res, "Failed to save festival/award entry");
}

export async function deleteFestivalAward(id: string): Promise<boolean> {
  const res = await sendAdminMutation(`${API_BASE}/admin/festivals-awards/${encodeURIComponent(id)}`, "DELETE");
  await parseMutationJsonOrThrow(res, "Failed to delete festival/award entry");
  return true;
}

export async function fetchMediaLibrary(): Promise<Array<{ filename: string; url: string; size: number; mtime: string }>> {
  try {
    const res = await fetch(`${API_BASE}/admin/media`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchInfrastructureStatus(): Promise<{
  database?: { engine: string; configured: boolean; connected: boolean; postCount?: number };
  postgres: { configured: boolean; connected: boolean; engine?: string; postCount?: number };
  elasticsearch: { configured: boolean; connected: boolean; index: string; docs?: number };
  mediaStorage: string;
} | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/infrastructure-status`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function triggerMysqlMigration(): Promise<{
  success: boolean;
  error?: string;
  posts?: number;
  movies?: number;
  users?: number;
  webStories?: number;
  ottListings?: number;
  dbPostCount?: number;
}> {
  try {
    const res = await fetch(`${API_BASE}/admin/mysql/migrate`, {
      method: "POST",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message || "Migration request failed." };
  }
}

export async function triggerElasticsearchReindex(): Promise<{ success: boolean; indexed?: number; failed?: number }> {
  try {
    const res = await fetch(`${API_BASE}/admin/elasticsearch/reindex`, {
      method: "POST",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    return await res.json();
  } catch {
    return { success: false };
  }
}

export async function fetchAdSlots(): Promise<AdSlotsConfig | null> {
  try {
    const res = await fetch(`${API_BASE}/ads`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveAdSlots(config: Partial<AdSlotsConfig>): Promise<AdSlotsConfig | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/ads`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(config),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function getOrCreateVisitorId(): string {
  try {
    const key = "pof_vid";
    let vid = window.localStorage.getItem(key);
    if (!vid) {
      vid = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, vid);
    }
    return vid;
  } catch {
    return "";
  }
}

function getOrCreateSessionId(): string {
  try {
    const key = "pof_sid";
    const tsKey = "pof_sid_ts";
    const now = Date.now();
    const last = Number(window.sessionStorage.getItem(tsKey) || "0");
    let sid = window.sessionStorage.getItem(key);
    if (!sid || !last || now - last > 30 * 60 * 1000) {
      sid = `s_${now.toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
      window.sessionStorage.setItem(key, sid);
    }
    window.sessionStorage.setItem(tsKey, String(now));
    return sid;
  } catch {
    return "";
  }
}

export function trackPageView(payload: {
  path: string;
  page: string;
  title?: string;
  category?: string;
  slug?: string;
}): void {
  try {
    if (typeof window === "undefined") return;
    if (payload.page === "admin" || payload.path.startsWith("/admin") || payload.path.startsWith("/editorial-vault")) {
      return;
    }
    const qs = new URLSearchParams(window.location.search || "");
    fetch(`${API_BASE}/analytics/pageview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        title: payload.title || document.title,
        referrer: typeof document !== "undefined" ? document.referrer : "",
        visitorId: getOrCreateVisitorId(),
        sessionId: getOrCreateSessionId(),
        utmSource: qs.get("utm_source") || undefined,
        utmMedium: qs.get("utm_medium") || undefined,
        utmCampaign: qs.get("utm_campaign") || undefined,
        language: typeof navigator !== "undefined" ? navigator.language : undefined,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export function trackEngagement(pagePath: string, durationSec: number): void {
  try {
    if (typeof window === "undefined") return;
    if (pagePath.startsWith("/admin") || pagePath.startsWith("/editorial-vault")) return;
    const secs = Math.round(durationSec);
    if (secs < 1) return;
    const body = JSON.stringify({
      path: pagePath,
      durationSec: Math.min(1800, secs),
      visitorId: getOrCreateVisitorId(),
      sessionId: getOrCreateSessionId(),
    });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon(`${API_BASE}/analytics/engagement`, blob);
      return;
    }
    fetch(`${API_BASE}/analytics/engagement`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export async function fetchAdminAnalytics(days = 14): Promise<any | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/analytics?days=${encodeURIComponent(String(days))}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function logSocialShare(payload: {
  articleId?: string;
  title: string;
  platform: string;
  url?: string;
}): Promise<void> {
  try {
    await fetch(`${API_BASE}/admin/social-share`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });
  } catch {}
}

// ─── DIRECT LIVE WORDPRESS AUTO-FETCH (DAILY SYNC) ───────
export async function fetchLiveWordPressPosts(limit = 20): Promise<Article[]> {
  try {
    const res = await fetch(`https://planetoffilms.com/wp-json/wp/v2/posts?per_page=${limit}&_embed=true`);
    if (!res.ok) return [];
    const posts = await res.json();
    if (!Array.isArray(posts)) return [];

    return posts.map((p: any, idx: number) => {
      const featMedia = p._embedded?.["wp:featuredmedia"]?.[0]?.source_url || "/movie_collage.png";
      const title = (p.title?.rendered || "")
        .replace(/&#8217;/g, "'")
        .replace(/&#8211;/g, "–")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#038;/g, "&")
        .replace(/&#8216;/g, "‘")
        .replace(/&#8220;/g, "“")
        .replace(/&#8221;/g, "”");
      const cleanContent = p.content?.rendered || "";
      const cleanExcerpt = (p.excerpt?.rendered || "").replace(/<[^>]+>/g, "").trim();

      const classStr = (p.class_list || []).join(" ").toLowerCase();
      let category: ArticleCategory = "news";
      if (classStr.includes("category-movie-analysis")) category = "movie-analysis";
      else if (classStr.includes("category-festival") || classStr.includes("category-awards")) category = "festivals-awards";
      else if (classStr.includes("category-trade") || classStr.includes("category-box-office")) category = "trade";
      else if (classStr.includes("category-features")) category = "features";

      let subcategory = "Cinema News";
      if (classStr.includes("category-world-cinema-news")) subcategory = "World Cinema";
      else if (classStr.includes("category-hollywood")) subcategory = "Hollywood";
      else if (classStr.includes("category-bollywood")) subcategory = "Bollywood";
      else if (classStr.includes("category-south-indian")) subcategory = "South India";

      return {
        id: `art_wp_${p.id}`,
        wpId: p.id,
        title,
        slug: p.slug,
        summary: cleanExcerpt || title,
        content: cleanContent,
        authorId: "auth_anuva",
        category,
        subcategory,
        tags: (p.class_list || []).filter((c: string) => c.startsWith("tag-")).map((c: string) => c.replace("tag-", "")),
        image: featMedia,
        isHero: idx === 0,
        isTrending: idx < 6,
        isEditorPick: category === "features" || category === "movie-analysis",
        publishDate: p.date ? new Date(p.date).toISOString() : new Date().toISOString(),
        metaTitle: `${title} | Planet of Films`,
        metaDescription: cleanExcerpt.slice(0, 160),
        canonicalUrl: `https://planetoffilms.com/${p.slug}/`,
        views: 1200,
        oldPath: `/${p.slug}/`,
      } as Article;
    });
  } catch (err) {
    console.warn("Direct live WordPress auto-fetch fallback:", err);
    return [];
  }
}

export async function fetchLiveWordPressMovies(limit = 50): Promise<MovieCalendarEntry[]> {
  try {
    const res = await fetch(`https://planetoffilms.com/wp-json/wp/v2/movies?per_page=${limit}&_embed=true`);
    if (!res.ok) return [];
    const movies = await res.json();
    if (!Array.isArray(movies)) return [];

    return movies.map((m: any) => {
      const rawHtml = (m.excerpt?.rendered || "") + " " + (m.content?.rendered || "");
      const cleanText = rawHtml.replace(/<[^>]+>/g, " ");

      // Extract release date
      let releaseDate: string | null = null;
      const dMatch = cleanText.match(/(?:Release\s*Date|Release)\s*[:–-]\s*(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/i)
        || cleanText.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (dMatch) {
        const d = String(dMatch[1]).padStart(2, "0");
        const mo = String(dMatch[2]).padStart(2, "0");
        const y = dMatch[3];
        releaseDate = `${y}-${mo}-${d}`;
      }

      // Extract director
      let director = "Unknown";
      const dirMatch = cleanText.match(/Direct(?:or|er)\s*[:–-]\s*([^|\n\r]+)/i);
      if (dirMatch) director = dirMatch[1].trim();

      // Extract cast
      const cast: string[] = [];
      const castMatch = cleanText.match(/Cast\s*[:–-]\s*([^|\n\r]+)/i);
      if (castMatch) {
        castMatch[1].split(/,|&/).forEach(c => {
          const nm = c.trim();
          if (nm && !cast.includes(nm)) cast.push(nm);
        });
      }

      const poster = m._embedded?.["wp:featuredmedia"]?.[0]?.source_url
        || m.featured_media_url
        || "/movie_collage.png";

      const title = (m.title?.rendered || "Untitled Film")
        .replace(/&#8217;/g, "'")
        .replace(/&#8211;/g, "–")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"');

      return {
        id: `cal_wp_${m.id}`,
        title,
        slug: m.slug,
        releaseDate: releaseDate || "2026-08-01",
        region: "world",
        genre: ["Drama"],
        director,
        cast,
        description: (m.content?.rendered || m.excerpt?.rendered || "").replace(/<[^>]+>/g, " ").trim(),
        posterUrl: poster,
        relatedArticles: [],
        isArchived: false,
      } as MovieCalendarEntry;
    });
  } catch (err) {
    console.warn("Direct live WordPress movie fetch fallback:", err);
    return [];
  }
}

// ─── VIEWER COMMENTS PUBLIC & ADMIN APIs ────────────────

export async function fetchArticleComments(slugOrId: string): Promise<ArticleComment[]> {
  try {
    const res = await fetch(`${API_BASE}/articles/${encodeURIComponent(slugOrId)}/comments`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.comments) ? data.comments : [];
  } catch {
    return [];
  }
}

export async function postArticleComment(
  slugOrId: string,
  payload: { name: string; email?: string; content: string; parentId?: string; rating?: number; website?: string }
): Promise<{ success: boolean; comment?: ArticleComment; heldForModeration?: boolean; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/articles/${encodeURIComponent(slugOrId)}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data?.error || "Failed to post comment." };
    }
    return { success: true, comment: data?.comment, heldForModeration: Boolean(data?.heldForModeration) };
  } catch (err: any) {
    return { success: false, error: err?.message || "Connection error while posting comment." };
  }
}

export async function fetchAdminComments(): Promise<ArticleComment[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/comments`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function updateAdminCommentStatus(
  id: string,
  status: "approved" | "hidden"
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/admin/comments/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteAdminComment(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/admin/comments/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ─── GOOGLE WEB STORIES ADMIN & PUBLIC VIEWER APIs ──────

export async function fetchAdminWebStories(): Promise<WebStory[]> {
  try {
    const res = await fetch(`${API_BASE}/admin/web-stories`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function saveWebStory(story: Partial<WebStory>): Promise<WebStory> {
  const isUpdate = Boolean(story.id);
  const url = isUpdate
    ? `${API_BASE}/admin/web-stories/${encodeURIComponent(story.id!)}`
    : `${API_BASE}/admin/web-stories`;
  const res = await sendAdminMutation(url, isUpdate ? "PUT" : "POST", story);
  return await parseMutationJsonOrThrow(res, "Failed to save Web Story");
}

export async function deleteWebStory(id: string): Promise<boolean> {
  const res = await sendAdminMutation(`${API_BASE}/admin/web-stories/${encodeURIComponent(id)}`, "DELETE");
  await parseMutationJsonOrThrow(res, "Failed to delete Web Story");
  return true;
}

export async function syncWpWebStories(): Promise<{ success: boolean; imported: number; updated: number }> {
  const res = await sendAdminMutation(`${API_BASE}/admin/web-stories/sync-wp`, "POST", {});
  return await parseMutationJsonOrThrow(res, "Failed to sync WordPress Web Stories");
}

// ─── FULL HOME PAGE CONTENT CONFIG APIs ─────────────────

export async function fetchHomeConfig(): Promise<HomePageConfig | null> {
  try {
    const res = await fetch(`${API_BASE}/home-config`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchAdminHomeConfig(): Promise<HomePageConfig | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/home-config`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveHomeConfig(config: Partial<HomePageConfig>): Promise<HomePageConfig> {
  const res = await sendAdminMutation(`${API_BASE}/admin/home-config`, "PUT", config);
  return await parseMutationJsonOrThrow(res, "Failed to save Home Page layout");
}

export interface AdminSitemapResponse {
  state: SitemapState;
  endpoints: Array<{ id: string; name: string; path: string; description: string }>;
  posts: SitemapPostEntry[];
  writtenDirsCount?: number;
}

export async function fetchAdminSitemap(search = "", limit = 60): Promise<AdminSitemapResponse | null> {
  try {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    qs.set("limit", String(limit));
    const res = await fetch(`${API_BASE}/admin/sitemap?${qs.toString()}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateAdminSitemap(): Promise<AdminSitemapResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/sitemap/generate`, {
      method: "POST",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function updateAdminSitemapSettings(settings: {
  autoGenerate?: boolean;
  baseUrl?: string;
}): Promise<AdminSitemapResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/sitemap/settings`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(settings),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchAdminSitemapPreview(
  type: "main" | "index" | "posts" | "news" | "stories" | "single",
  slug?: string
): Promise<string | null> {
  try {
    const qs = new URLSearchParams({ type });
    if (slug) qs.set("slug", slug);
    const res = await fetch(`${API_BASE}/admin/sitemap/preview?${qs.toString()}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

// ─── Google Analytics 4 Data API & Search Console API Helpers ───────────────

export interface GoogleIntegrationStatus {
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

export async function fetchGoogleIntegrationStatus(): Promise<{
  status: GoogleIntegrationStatus;
  logs: IndexingLogEntry[];
} | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/status`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveGoogleIntegrationConfig(payload: {
  ga4PropertyId: string;
  gscSiteUrl: string;
  serviceAccountJson?: string;
}): Promise<{ ok: boolean; status?: GoogleIntegrationStatus; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/config`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: json.error || "Failed to save config." };
    return json;
  } catch {
    return { ok: false, error: "Network error while saving configuration." };
  }
}

export async function disconnectGoogleIntegration(): Promise<{
  ok: boolean;
  status?: GoogleIntegrationStatus;
} | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/config`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": getCsrfToken() },
      credentials: "include",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchGa4LiveReport(days = 14): Promise<any | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/ga4?days=${days}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchGscPerformance(days = 28): Promise<any | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/gsc/performance?days=${days}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchGscSitemaps(): Promise<any | null> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/gsc/sitemaps`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function submitGscSitemap(feedpath: string): Promise<any> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/gsc/sitemaps/submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ feedpath }),
    });
    return await res.json().catch(() => ({ ok: false, error: "Request failed" }));
  } catch {
    return { ok: false, error: "Network error" };
  }
}

export async function inspectGscUrl(url: string): Promise<any> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/gsc/inspect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ url }),
    });
    return await res.json().catch(() => ({ ok: false, error: "Request failed" }));
  } catch {
    return { ok: false, error: "Network error" };
  }
}

export async function submitUrlsForIndexing(
  urls: string[],
  action: "URL_UPDATED" | "URL_DELETED" = "URL_UPDATED"
): Promise<{ ok: boolean; results?: IndexingLogEntry[]; logs?: IndexingLogEntry[]; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/admin/google/indexing/submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": getCsrfToken(),
      },
      credentials: "include",
      body: JSON.stringify({ urls, action }),
    });
    return await res.json().catch(() => ({ ok: false, error: "Request failed" }));
  } catch {
    return { ok: false, error: "Network error" };
  }
}




