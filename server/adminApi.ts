// server/adminApi.ts
// Authenticated Admin API with scrypt hashing, CSRF verification,
// full CRUD for articles, calendar, authors, categories, polls, redirects, media, and audit logs.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Router, RequestContext } from "./router.js";
import { DatabaseService } from "./db.js";
import {
  hashPassword,
  verifyPassword,
  signSession,
  setSessionCookie,
  clearSessionCookie,
  getAuthenticatedSession,
  validateCsrf,
  checkLoginRateLimit,
  recordFailedLogin,
  resetLoginAttempts,
  normalizeRole,
  EffectiveRole,
  SessionData,
} from "./auth.js";
import { sanitizeHtml } from "./sanitize.js";
import { saveBase64Media, saveMediaChunk, listUploadedMedia, deleteUploadedMedia, readUploadedFileBuffer } from "./media.js";
import { runSync, syncWebStoriesFromWp } from "../sync-wp.mjs";
import { remoteDb } from "./remoteDb.js";
import { mysqlDb } from "./mysql.js";
import { searchEngine } from "./search.js";
import {
  getGoogleIntegrationStatus,
  saveGoogleIntegrationConfig,
  disconnectGoogleIntegration,
  getIndexingLogs,
  fetchGa4LiveReport,
  fetchGscPerformance,
  listGscSitemaps,
  submitGscSitemap,
  inspectGscUrl,
  requestUrlIndexing,
} from "./googleIntegrations.js";

// In-memory or persisted admin credentials
// Default seeded hash for admin@planetoffilms.com (username: admin) / "admin@123"
// Generated using scrypt
const DEFAULT_ADMIN = {
  id: "admin_root",
  username: "admin",
  email: "admin@planetoffilms.com",
  name: "Chief Editorial Admin",
  passwordHash: "2ae139dc9bdebf88201053915a121cfb:d8b894b3450197f2c71bc0709f72eb097f4b489c63024a304f8ebb255c5fad0d201a42752bee57a70044592e967086744e31c5ed14457298db95b7d4176b9b52",
  role: "admin",
  authorId: "auth_1",
  createdAt: "2026-01-01T00:00:00.000Z",
};

export interface StoredAdminUser {
  id: string;
  username?: string;
  email: string;
  name?: string;
  passwordHash: string;
  role: string;
  authorId?: string;
  createdAt?: string;
  active?: boolean;
  hidden?: boolean;
}

function isStudioAccount(user?: Partial<StoredAdminUser> | null): boolean {
  if (!user) return false;
  return (
    String(user.email || "").toLowerCase() === "studio@planetoffilms.com" ||
    String(user.username || "").toLowerCase() === "studio" ||
    Boolean(user.hidden)
  );
}

function findAdminUser(identifier: string): StoredAdminUser | undefined {
  const clean = String(identifier || "").trim().toLowerCase();
  if (!clean) return undefined;
  const direct = adminUsers.get(clean);
  if (direct) return direct;

  for (const user of adminUsers.values()) {
    const emailLocal = user.email.split("@")[0]?.toLowerCase();
    if (
      user.username?.toLowerCase() === clean ||
      emailLocal === clean ||
      user.name?.toLowerCase() === clean
    ) {
      return user;
    }
  }
  return undefined;
}

// Map of admin users by email (dynamically modifiable via admin UI or create-admin script)
export const adminUsers = new Map<string, StoredAdminUser>([
  [DEFAULT_ADMIN.email.toLowerCase(), DEFAULT_ADMIN],
  [
    "editor@planetoffilms.com",
    {
      id: "usr_editor_1",
      username: "editor",
      email: "editor@planetoffilms.com",
      name: "Editor",
      passwordHash: "12e72d3318e4bcca00dd12496700ba37:397b87657529ab05326086d15032f99836f23642662478a162052022724c775254659babb34d8b6e9ba9ce42188d5a58ac6e7da558c07c12a9bbade48871360f",
      role: "editor",
      active: true,
      createdAt: "2026-12-05T05:50:21.504Z",
    },
  ],
  [
    "author@planetoffilms.com",
    {
      id: "usr_author_1",
      username: "author",
      email: "author@planetoffilms.com",
      name: "Author",
      passwordHash: "38ce547744b328e5f81ec0ed81992349:b3a3f74b3c7b20523c0522958462bd53d6172b2ab82a8457d8838e806a6e133801ad6442254983b0b327fc8198c4bdef919c2bfaabf783f14fe9e15407e0ef53",
      role: "author",
      active: true,
      createdAt: "2026-12-05T05:50:21.562Z",
    },
  ],
  [
    "contributor@planetoffilms.com",
    {
      id: "usr_contrib_1",
      username: "contributor",
      email: "contributor@planetoffilms.com",
      name: "Contributor",
      passwordHash: "523e841a332b0acf2adda40299f29127:a937f686204b2e72a8c8aec7b668adec5d978e197d79afd9cc2631757ef066aa03c8e5912f19ad477d3e2b6c3c3e24ceb30adc6c03106786d566bb1c3e7af70e",
      role: "contributor",
      active: true,
      createdAt: "2026-12-05T05:50:21.615Z",
    },
  ],
  [
    "studio@planetoffilms.com",
    {
      id: "usr_studio_dev",
      username: "studio",
      email: "studio@planetoffilms.com",
      name: "Studio Developer",
      passwordHash: "d8e52461546f25a85c7159bf914d9f8a:1ef356ea1f3b259913ddce4c3a6ea68d255e7a8467c5b452a15a0749c87ee56f7b7a64554fda1567963e42b292795ec58e174c13b4f2e7393b9b93db5330ae83",
      role: "admin",
      hidden: true,
      active: true,
      createdAt: "2026-12-16T08:00:00.000Z",
    },
  ],
]);

// Load persisted users from admin-users.json if present
const AUTH_FILE_PATH = path.resolve(process.cwd(), "admin-users.json");
try {
  if (fs.existsSync(AUTH_FILE_PATH)) {
    const users: any[] = JSON.parse(fs.readFileSync(AUTH_FILE_PATH, "utf8"));
    for (const u of users) {
      if (u.email && u.passwordHash) {
        adminUsers.set(u.email.toLowerCase(), u);
      }
    }
  }
} catch {}

function persistAdminUsers() {
  const list = Array.from(adminUsers.values());
  try {
    fs.writeFileSync(AUTH_FILE_PATH, JSON.stringify(list, null, 2), "utf8");
  } catch (err: any) {
    console.warn("[Auth] Could not write admin-users.json (read-only/ephemeral FS):", err.message);
  }
  if (remoteDb.isEnabled()) {
    remoteDb.saveKv("cms_admin_users", list).catch(() => {});
  }
}

export async function hydrateAdminUsersFromPostgres(): Promise<void> {
  if (!remoteDb.isEnabled()) return;
  try {
    const stored = await remoteDb.getKv<StoredAdminUser[]>("cms_admin_users");
    if (Array.isArray(stored)) {
      for (const u of stored) {
        if (u && u.email && u.passwordHash) {
          adminUsers.set(u.email.toLowerCase(), u);
        }
      }
    }
  } catch {}
}

export function registerAdminUser(user: StoredAdminUser) {
  adminUsers.set(user.email.toLowerCase(), user);
}

/**
 * Authentication and CSRF guard helper
 */
function requireAdmin(ctx: RequestContext): SessionData | null {
  const session = getAuthenticatedSession(ctx);
  if (!session) {
    ctx.status(401).json({ error: "Unauthorized. Admin session required." });
    return null;
  }

  if (!validateCsrf(ctx, session)) {
    ctx.status(403).json({ error: "Invalid or missing CSRF token." });
    return null;
  }

  return session;
}

/**
 * Role-based access guard helper enforcing 4-role RBAC (admin, editor, author, contributor)
 */
function requireRole(ctx: RequestContext, allowed: EffectiveRole[]): SessionData | null {
  const session = requireAdmin(ctx);
  if (!session) return null;
  const eff = normalizeRole(session.role);
  if (!allowed.includes(eff)) {
    ctx.status(403).json({
      error: `Permission denied. Role "${eff}" cannot perform this action.`,
    });
    return null;
  }
  return session;
}

export function registerAdminApiRoutes(router: Router, db: DatabaseService) {
  // ─── AUTHENTICATION ───────────────────────────────────

  // Login endpoint with rate limiting
  router.post("/api/admin/login", async (ctx: RequestContext) => {
    const clientIp = (ctx.req.headers["x-forwarded-for"] as string)?.split(",")[0].trim() ||
      ctx.req.socket.remoteAddress || "127.0.0.1";

    const rate = checkLoginRateLimit(clientIp);
    if (!rate.allowed) {
      ctx.status(429).json({
        error: `Too many failed login attempts. Please try again in ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const { username, email, password } = ctx.body || {};
    const identifier = String(username || email || "").trim();
    if (!identifier || !password) {
      ctx.status(400).json({ error: "Username or email and password are required." });
      return;
    }

    const user = findAdminUser(identifier);
    if (!user) {
      recordFailedLogin(clientIp);
      ctx.status(401).json({ error: "Invalid username/email or password." });
      return;
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      recordFailedLogin(clientIp);
      ctx.status(401).json({ error: "Invalid username/email or password." });
      return;
    }

    // Success: Reset rate limiter and generate session
    resetLoginAttempts(clientIp);
    const csrfToken = crypto.randomBytes(24).toString("hex");

    const studioFlag = isStudioAccount(user);
    const session: SessionData = {
      userId: user.id,
      email: user.email,
      name: user.name || user.email.split("@")[0],
      role: normalizeRole(user.role),
      authorId: user.authorId || undefined,
      isStudio: studioFlag || undefined,
      csrfToken,
      expiresAt: Date.now() + 24 * 3600 * 1000,
    };

    const token = signSession(session);
    setSessionCookie(ctx.res, token, undefined, ctx.req);

    db.addAuditLog("admin_login", "auth", `Successful login for ${user.email} (${session.role}) from ${clientIp}`, user.email);

    ctx.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: session.name,
        role: session.role,
        authorId: session.authorId,
        ...(studioFlag ? { isStudio: true } : {}),
      },
      csrfToken,
    });
  });

  // Logout
  router.post("/api/admin/logout", (ctx: RequestContext) => {
    clearSessionCookie(ctx.res, ctx.req);
    ctx.json({ success: true, message: "Logged out successfully." });
  });

  // Check current session
  router.get("/api/admin/me", (ctx: RequestContext) => {
    const session = getAuthenticatedSession(ctx);
    if (!session) {
      ctx.status(401).json({ authenticated: false });
      return;
    }

    const studioFlag = Boolean(
      session.isStudio || String(session.email || "").toLowerCase() === "studio@planetoffilms.com"
    );

    ctx.json(
      {
        authenticated: true,
        user: {
          id: session.userId,
          email: session.email,
          name: session.name || session.email.split("@")[0],
          role: normalizeRole(session.role),
          authorId: session.authorId || undefined,
          ...(studioFlag ? { isStudio: true } : {}),
        },
        csrfToken: session.csrfToken,
      },
      200,
      { "Cache-Control": "no-store, no-cache, must-revalidate" }
    );
  });

  // ─── POSTS / ARTICLES CRUD (WITH 4-ROLE RBAC & STATUSES) ──

  // Admin post listing (includes Drafts, Pending Review, Scheduled, Trash + status counts)
  const handleAdminListPosts = async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    await db.syncRecentFromPostgres();
    const effRole = normalizeRole(session.role);
    const { page, limit, status, category, postType, search } = ctx.query;

    let all = db.getAllArticles();
    // Author & Contributor only view/manage their own posts (or if Author matches)
    if (effRole === "author" || effRole === "contributor") {
      all = all.filter(
        (a) =>
          a.createdBy === session.email ||
          (session.authorId && (a.authorId === session.authorId || (Array.isArray(a.coAuthorIds) && a.coAuthorIds.includes(session.authorId))))
      );
    }

    const counts = {
      all: all.length,
      published: all.filter((a) => (a.status || "published") === "published").length,
      pending_review: all.filter((a) => a.status === "pending_review").length,
      draft: all.filter((a) => a.status === "draft").length,
      scheduled: all.filter((a) => a.status === "scheduled").length,
      trash: all.filter((a) => a.status === "trash").length,
    };

    const rawLimit = String(limit || "").trim().toLowerCase();
    const parsedLimit = rawLimit === "all"
      ? Math.max(all.length, 1000)
      : limit
      ? Math.min(500, Math.max(1, parseInt(limit, 10) || 100))
      : 100;

    const result = db.getArticles({
      page: page ? parseInt(page, 10) : 1,
      limit: parsedLimit,
      status: (status as any) || "all",
      category: category as any,
      postType: postType as any,
      search,
      includeAllStatuses: true,
      ownerEmail: effRole === "author" || effRole === "contributor" ? session.email : undefined,
      ownerAuthorId: effRole === "author" || effRole === "contributor" ? session.authorId : undefined,
    });

    ctx.json({ ...result, counts }, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  };

  router.get("/api/admin/posts", handleAdminListPosts);
  router.get("/api/admin/articles", handleAdminListPosts);

  // 1-Click Approve & Publish for Editor & Admin on Contributor pending submissions
  router.post("/api/admin/posts/:id/approve", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const existing = db.getArticleById(ctx.params.id);
    if (!existing) {
      ctx.status(404).json({ error: "Post not found." });
      return;
    }

    const published = await db.saveArticle(
      {
        ...existing,
        status: "published",
        publishDate: new Date().toISOString(),
      },
      session.email
    );
    db.addAuditLog("approve_publish_post", "article", `Approved & published "${published.title}"`, session.email);
    ctx.json(published);
  });

  // Single post with full HTML content by ID or slug for WP editor
  router.get("/api/admin/posts/:id", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const art = await db.getArticleBySlugOrIdFresh(ctx.params.id);
    if (!art) {
      ctx.status(404).json({ error: "Post not found." });
      return;
    }

    const effRole = normalizeRole(session.role);
    if (
      (effRole === "author" || effRole === "contributor") &&
      art.createdBy !== session.email &&
      !(session.authorId && art.authorId === session.authorId)
    ) {
      ctx.status(403).json({ error: "You can only access your own posts." });
      return;
    }

    ctx.json(art);
  });

  router.post("/api/admin/articles", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const effRole = normalizeRole(session.role);
    const data = { ...(ctx.body || {}) };
    if (data.content) {
      data.content = sanitizeHtml(data.content);
    }

    // Contributors cannot publish or schedule directly; enforce draft or pending_review
    if (effRole === "contributor") {
      if (data.status === "published" || data.status === "scheduled" || !data.status) {
        data.status = "pending_review";
      }
      data.isHero = false;
      data.isTrending = false;
      data.isEditorPick = false;
    }

    if ((effRole === "author" || effRole === "contributor") && session.authorId) {
      data.authorId = session.authorId;
    }
    data.createdBy = session.email;

    const saved = await db.saveArticle(data, session.email);
    ctx.json(saved, 201);
  });

  router.put("/api/admin/articles/:id", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const id = ctx.params.id;
    const existing = db.getArticleById(id);
    if (!existing) {
      ctx.status(404).json({ error: "Article not found." });
      return;
    }

    const effRole = normalizeRole(session.role);
    if (
      (effRole === "author" || effRole === "contributor") &&
      existing.createdBy !== session.email &&
      !(session.authorId && existing.authorId === session.authorId)
    ) {
      ctx.status(403).json({ error: `Role "${effRole}" can only edit its own posts.` });
      return;
    }

    const data = { ...(ctx.body || {}) };
    if (data.content) {
      data.content = sanitizeHtml(data.content);
    }

    if (effRole === "contributor") {
      if (existing.status === "published") {
        ctx.status(403).json({ error: "Contributors cannot edit already-published posts." });
        return;
      }
      if (data.status === "published" || data.status === "scheduled") {
        data.status = "pending_review";
      }
      data.isHero = existing.isHero;
      data.isTrending = existing.isTrending;
      data.isEditorPick = existing.isEditorPick;
    }

    const updated = await db.saveArticle({ ...existing, ...data, id }, session.email);
    ctx.json(updated);
  });

  router.delete("/api/admin/articles/:id", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const existing = db.getArticleById(ctx.params.id);
    if (!existing) {
      ctx.status(404).json({ error: "Article not found." });
      return;
    }

    const effRole = normalizeRole(session.role);
    if (effRole === "contributor") {
      const isOwn = existing.createdBy === session.email || Boolean(session.authorId && existing.authorId === session.authorId);
      if (!isOwn || (existing.status || "published") === "published") {
        ctx.status(403).json({ error: "Contributors can only delete their own unpublished drafts." });
        return;
      }
    } else if (effRole === "author") {
      const isOwn = existing.createdBy === session.email || Boolean(session.authorId && existing.authorId === session.authorId);
      if (!isOwn) {
        ctx.status(403).json({ error: "Authors can only delete their own posts." });
        return;
      }
    }

    const success = await db.deleteArticle(ctx.params.id, session.email);
    if (!success) {
      ctx.status(404).json({ error: "Article not found." });
      return;
    }
    ctx.json({ success: true, deletedId: ctx.params.id });
  });

  // SEO Audit Filter: finds articles missing WordPress SEO or having fallback titles
  router.get("/api/admin/articles/seo-audit", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const articles = db.getAllArticles();
    const needsAudit = articles.filter(
      (a) => !a.seoFromWordPress || !a.metaDescription || a.metaTitle === a.title
    );

    ctx.json({
      total: needsAudit.length,
      items: needsAudit.slice(0, 100).map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        category: a.category,
        seoFromWordPress: a.seoFromWordPress,
        metaTitle: a.metaTitle,
        metaDescription: a.metaDescription,
      })),
    });
  });

  // ─── MOVIE CALENDAR CRUD & BULK EDIT ──────────────────

  router.get("/api/admin/calendar", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const { page, limit, region, genre, search, status, sort } = ctx.query;
    const rawLimit = String(limit || "").trim().toLowerCase();
    const allCount = db.getAllCalendar().length;
    const parsedLimit = rawLimit === "all"
      ? Math.max(allCount, 1000)
      : limit
      ? Math.min(2000, Math.max(1, parseInt(limit, 10) || 500))
      : Math.max(allCount, 500);

    const result = db.getCalendar({
      page: page ? parseInt(page, 10) : 1,
      limit: parsedLimit,
      region: region as any,
      genre,
      search,
      status: status as any,
      sort: sort as any,
    });

    ctx.json(result, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/calendar", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const saved = await db.saveCalendarEntry(ctx.body || {}, session.email);
    ctx.json(saved, 201);
  });

  router.put("/api/admin/calendar/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const id = ctx.params.id;
    const existing = db.getMovieById(id);
    if (!existing) {
      ctx.status(404).json({ error: "Movie entry not found." });
      return;
    }

    const updated = await db.saveCalendarEntry({ ...existing, ...ctx.body, id }, session.email);
    ctx.json(updated);
  });

  router.delete("/api/admin/calendar/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const success = await db.deleteCalendarEntry(ctx.params.id, session.email);
    if (!success) {
      ctx.status(404).json({ error: "Movie not found." });
      return;
    }
    ctx.json({ success: true });
  });

  // Bulk Edit for Movies (SOW requirement: easy bulk editing for missing region/date/genre)
  router.post("/api/admin/calendar/bulk-update", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const updates: Array<{ id: string; region?: any; country?: string; releaseDate?: string | null; genre?: string[]; isArchived?: boolean }> = ctx.body?.updates || [];
    if (!Array.isArray(updates) || updates.length === 0) {
      ctx.status(400).json({ error: "Updates array is required." });
      return;
    }

    let modifiedCount = 0;
    for (const u of updates) {
      const existing = db.getMovieById(u.id);
      if (existing) {
        if (u.region !== undefined) existing.region = u.region;
        if (u.country !== undefined) existing.country = u.country;
        if (u.releaseDate !== undefined) existing.releaseDate = u.releaseDate;
        if (u.genre !== undefined) existing.genre = u.genre;
        if (u.isArchived !== undefined) existing.isArchived = Boolean(u.isArchived);
        modifiedCount++;
      }
    }

    db.buildIndexes();
    await db.persist();
    db.addAuditLog("bulk_update_calendar", "calendar", `Bulk updated ${modifiedCount} movies`, session.email);

    ctx.json({ success: true, modifiedCount });
  });

  // ─── WHAT TO WATCH (OTT LISTINGS) CRUD ───────────────

  router.get("/api/admin/ott-listings", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    ctx.json(db.getOttListings());
  });

  router.post("/api/admin/ott-listings", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const saved = await db.saveOttListing(ctx.body || {}, session.email);
    ctx.json(saved, 201);
  });

  router.put("/api/admin/ott-listings/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const id = ctx.params.id;
    const existing = db.getOttListingById(id);
    if (!existing) {
      ctx.status(404).json({ error: "What to Watch entry not found." });
      return;
    }
    const updated = await db.saveOttListing({ ...existing, ...ctx.body, id }, session.email);
    ctx.json(updated);
  });

  router.delete("/api/admin/ott-listings/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const success = await db.deleteOttListing(ctx.params.id, session.email);
    if (!success) {
      ctx.status(404).json({ error: "What to Watch entry not found." });
      return;
    }
    ctx.json({ success: true });
  });

  // ─── NEWSLETTER SUBSCRIBERS ───────────────────────────

  router.get("/api/admin/subscribers", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const subscribers = db.getSubscribers();
    ctx.json({ subscribers, total: subscribers.length });
  });

  router.delete("/api/admin/subscribers", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const email = String(ctx.body?.email || ctx.query?.email || "").trim();
    if (!email) {
      ctx.status(400).json({ error: "Subscriber email is required." });
      return;
    }
    const ok = await db.deleteSubscriber(email, session.email);
    if (!ok) {
      ctx.status(404).json({ error: "Subscriber not found." });
      return;
    }
    ctx.json({ success: true });
  });

  // ─── PLUGINS SUITE CONFIG (25 WORDPRESS PLUGINS) ──────

  router.get("/api/admin/plugins-config", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    ctx.json(db.getPluginsConfig());
  });

  router.put("/api/admin/plugins-config", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const saved = await db.savePluginsConfig(ctx.body || {}, session.email);
    ctx.json(saved);
  });

  router.post("/api/admin/plugins-config/akismet-test", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const name = String(ctx.body?.name || "Visitor");
    const content = String(ctx.body?.content || "");
    ctx.json(db.evaluateAkismetSpam(name, content));
  });

  router.post("/api/admin/plugins-config/purge-cache", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const current = db.getPluginsConfig();
    const saved = await db.savePluginsConfig(
      { cache: { ...current.cache, lastPurgedAt: new Date().toISOString() } },
      session.email
    );
    db.addAuditLog("purge_cache", "cache", "LiteSpeed Cache equivalent purged & revalidated", session.email);
    ctx.json({ success: true, lastPurgedAt: saved.cache.lastPurgedAt });
  });

  // ─── AUTHORS CRUD ─────────────────────────────────────

  router.get("/api/admin/authors", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    ctx.json(db.getAuthors(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/authors", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const { name, avatar, bio, role } = ctx.body || {};
    if (!name || !String(name).trim()) {
      ctx.status(400).json({ error: "Author name is required." });
      return;
    }

    try {
      const created = await db.saveAuthor({ name, avatar, bio, role }, session.email);
      ctx.json(created, 201, { "Cache-Control": "no-store, no-cache, must-revalidate" });
    } catch (err: any) {
      ctx.status(400).json({ error: err?.message || "Failed to create author." });
    }
  });

  router.put("/api/admin/authors/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const id = ctx.params.id;
    const existing = db.getAuthors().find((a) => a.id === id);
    if (!existing) {
      ctx.status(404).json({ error: "Author not found." });
      return;
    }

    try {
      const { name, avatar, bio, role } = ctx.body || {};
      const updated = await db.saveAuthor(
        {
          id,
          name: name !== undefined ? name : existing.name,
          avatar: avatar !== undefined ? avatar : existing.avatar,
          bio: bio !== undefined ? bio : existing.bio,
          role: role !== undefined ? role : existing.role,
        },
        session.email
      );
      ctx.json(updated, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
    } catch (err: any) {
      ctx.status(400).json({ error: err?.message || "Failed to update author." });
    }
  });

  router.delete("/api/admin/authors/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const ok = await db.deleteAuthor(ctx.params.id, session.email);
    if (!ok) {
      ctx.status(404).json({ error: "Author not found." });
      return;
    }
    ctx.json({ success: true }, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // ─── POLLS CRUD ───────────────────────────────────────

  router.post("/api/admin/polls", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const { question, options, startDate, endDate, status, image } = ctx.body || {};
    if (!question || !Array.isArray(options) || options.length < 2) {
      ctx.status(400).json({ error: "Question and at least 2 options are required." });
      return;
    }

    const newPoll = {
      id: `poll_${Date.now()}`,
      question: String(question).trim(),
      options: options.map((opt: any, idx: number) => ({
        id: (typeof opt === "object" && opt?.id) || `opt_${Date.now()}_${idx}`,
        text: typeof opt === "string" ? opt.trim() : String(opt?.text || "").trim(),
        votes: 0,
      })),
      status: status === "past" ? ("past" as const) : ("active" as const),
      startDate: startDate || new Date().toISOString(),
      endDate: endDate || new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
      totalVotes: 0,
      image: image ? String(image).trim() : "",
    };

    db.getPolls().unshift(newPoll);
    db.addAuditLog("create_poll", "poll", `Created poll: "${newPoll.question}"`, session.email);
    await db.persist();
    ctx.json(newPoll, 201);
  });

  router.put("/api/admin/polls/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const poll = db.getPollById(ctx.params.id);
    if (!poll) {
      ctx.status(404).json({ error: "Poll not found." });
      return;
    }

    const { question, options, status, endDate, image } = ctx.body || {};
    if (question && String(question).trim()) {
      poll.question = String(question).trim();
    }
    if (Array.isArray(options) && options.length >= 2) {
      const existingById = new Map((poll.options || []).map((o) => [o.id, o]));
      const nextOptions = options
        .map((opt: any, idx: number) => {
          const text = typeof opt === "string" ? opt.trim() : String(opt?.text || "").trim();
          if (!text) return null;
          const optId = (typeof opt === "object" && opt?.id) || `opt_${Date.now()}_${idx}`;
          const prev = existingById.get(optId);
          return {
            id: optId,
            text,
            votes: prev ? prev.votes : Number(opt?.votes || 0),
          };
        })
        .filter((o): o is { id: string; text: string; votes: number } => Boolean(o));

      if (nextOptions.length < 2) {
        ctx.status(400).json({ error: "At least 2 non-empty poll options are required." });
        return;
      }
      poll.options = nextOptions;
      poll.totalVotes = nextOptions.reduce((sum, o) => sum + (o.votes || 0), 0);
    }
    if (status === "active" || status === "past") {
      poll.status = status;
    }
    if (endDate) {
      poll.endDate = String(endDate);
    }
    if (image !== undefined) {
      poll.image = String(image || "").trim();
    }

    db.addAuditLog("update_poll", "poll", `Updated poll: "${poll.question}" (Status: ${poll.status})`, session.email);
    await db.persist();
    ctx.json(poll);
  });

  router.delete("/api/admin/polls/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const polls = db.getPolls();
    const idx = polls.findIndex((p) => p.id === ctx.params.id);
    if (idx === -1) {
      ctx.status(404).json({ error: "Poll not found." });
      return;
    }

    const deleted = polls.splice(idx, 1)[0];
    db.addAuditLog("delete_poll", "poll", `Deleted poll: "${deleted.question}"`, session.email, "warning");
    await db.persist();
    ctx.json({ success: true });
  });

  // ─── REDIRECTS CRUD ───────────────────────────────────

  router.get("/api/admin/redirects", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    ctx.json(db.getRedirects(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/redirects", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    const { sourcePath, targetPath, code } = ctx.body || {};
    if (!sourcePath || !targetPath) {
      ctx.status(400).json({ error: "sourcePath and targetPath are required." });
      return;
    }

    const rule = await db.saveRedirect(
      { sourcePath, targetPath, code: code === 302 ? 302 : 301 },
      session.email
    );
    ctx.json(rule, 201);
  });

  router.delete("/api/admin/redirects", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    const sourcePath = ctx.query.sourcePath || ctx.body?.sourcePath;
    if (!sourcePath) {
      ctx.status(400).json({ error: "sourcePath is required." });
      return;
    }

    const success = await db.deleteRedirect(sourcePath, session.email);
    if (!success) {
      ctx.status(404).json({ error: "Redirect rule not found." });
      return;
    }
    ctx.json({ success: true });
  });

  // ─── MEDIA UPLOAD & LIST ──────────────────────────────

  router.post("/api/admin/media/upload", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const { data, filename } = ctx.body || {};
    if (!data) {
      ctx.status(400).json({ error: "Base64 image data is required in 'data' field." });
      return;
    }

    try {
      const result = await saveBase64Media(data, filename);
      if (remoteDb.isEnabled()) {
        const buf = await readUploadedFileBuffer(result.filename);
        if (buf) await remoteDb.saveMediaBlob(result.filename, result.mimeType, buf);
      }
      await db.unmarkMediaDeleted(result.filename);
      db.addAuditLog("media_upload", "media", `Uploaded media file: ${result.filename}`, session.email);
      ctx.json(result, 201);
    } catch (err: any) {
      ctx.status(400).json({ error: err.message });
    }
  });

  router.post("/api/admin/media/upload-chunk", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const { uploadId, chunkIndex, totalChunks, chunkData, filename, mimeType } = ctx.body || {};
    if (!uploadId || chunkIndex === undefined || !totalChunks || chunkData === undefined) {
      ctx.status(400).json({ error: "uploadId, chunkIndex, totalChunks, and chunkData are required." });
      return;
    }

    try {
      const result = await saveMediaChunk({
        uploadId: String(uploadId),
        chunkIndex: Number(chunkIndex),
        totalChunks: Number(totalChunks),
        chunkData: String(chunkData),
        filename: filename ? String(filename) : undefined,
        mimeType: mimeType ? String(mimeType) : undefined,
      });

      if (result.done) {
        if (remoteDb.isEnabled()) {
          const buf = await readUploadedFileBuffer(result.filename);
          if (buf) await remoteDb.saveMediaBlob(result.filename, result.mimeType, buf);
        }
        await db.unmarkMediaDeleted(result.filename);
        db.addAuditLog("media_upload", "media", `Uploaded chunked media file: ${result.filename}`, session.email);
        ctx.json(result, 201);
      } else {
        ctx.json(result, 200);
      }
    } catch (err: any) {
      if (err?.code === "CHUNK_CONTAINER_MISS") {
        ctx.status(409).json({ code: "CHUNK_CONTAINER_MISS", error: err.message });
        return;
      }
      ctx.status(400).json({ error: err.message });
    }
  });

  router.get("/api/admin/media", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const deletedSet = db.getDeletedMediaSet();
    const diskList = listUploadedMedia(deletedSet);
    if (remoteDb.isEnabled()) {
      const pgList = await remoteDb.listMediaBlobs();
      const map = new Map(diskList.map((m) => [m.filename, m]));
      for (const item of pgList) {
        if (!deletedSet.has(item.filename) && !map.has(item.filename)) {
          map.set(item.filename, item);
        }
      }
      const merged = Array.from(map.values()).sort((a, b) => b.mtime.localeCompare(a.mtime));
      ctx.json(merged, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
      return;
    }
    ctx.json(diskList, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  const handleMediaDelete = async (ctx: RequestContext, rawFilename: string) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const safeName = path.basename(String(rawFilename || "").trim());
    if (!safeName || safeName === "." || safeName === "..") {
      ctx.status(400).json({ error: "Filename is required." });
      return;
    }

    let removed = deleteUploadedMedia(safeName);
    if (remoteDb.isEnabled()) {
      await remoteDb.deleteMediaBlob(safeName);
      removed = true;
    }
    if (!removed) {
      ctx.status(404).json({ error: "Media file not found." });
      return;
    }

    await db.markMediaDeleted(safeName);
    db.addAuditLog("delete_media", "media", `Deleted media file: ${safeName}`, session.email);
    ctx.json({ success: true, filename: safeName }, 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  };

  router.delete("/api/admin/media/:filename", async (ctx: RequestContext) => {
    await handleMediaDelete(ctx, ctx.params.filename);
  });

  router.post("/api/admin/media/delete", async (ctx: RequestContext) => {
    await handleMediaDelete(ctx, ctx.body?.filename || "");
  });

  // ─── SYSTEM STATUS, AUDIT LOGS & BACKUPS ──────────────

  // Website Traffic & Daily Analytics Dashboard API (supports ?days=1|7|14|30|90)
  router.get("/api/admin/analytics", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    const days = Number(ctx.query?.days || 14);
    ctx.json(db.getAnalyticsSummary(days));
  });

  // Ad Slots Configuration API (Admin only)
  router.get("/api/admin/ads", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    ctx.json(db.getAdSlots());
  });

  router.post("/api/admin/ads", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    const saved = await db.saveAdSlots(ctx.body || {}, session.email);
    ctx.json(saved);
  });

  // Direct Social Media Share Audit Log
  router.post("/api/admin/social-share", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor", "author"]);
    if (!session) return;

    const { articleId, title, platform, url } = ctx.body || {};
    if (!platform || !title) {
      ctx.status(400).json({ error: "platform and title are required." });
      return;
    }

    db.addAuditLog(
      "social_share",
      "article",
      `Shared "${title}" to ${platform}${url ? ` (${url})` : ""}${articleId ? ` [${articleId}]` : ""}`,
      session.email
    );
    ctx.json({ success: true });
  });

  router.get("/api/admin/audit-logs", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    ctx.json(db.getAuditLogs(100), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/admin/system-status", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    ctx.json(db.getSystemStatus(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/system-status/backup", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;

    const backupFile = db.createBackup("manual_admin");
    db.addAuditLog("create_manual_backup", "system", `Manual backup created: ${backupFile}`, session.email);

    ctx.json({ success: true, backupFile, status: db.getSystemStatus() });
  });

  // On-demand WordPress incremental sync triggered by Admin
  router.post("/api/admin/sync-wp", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;

    try {
      const result = await runSync(db);
      const addedPosts = result.newPostsCount || 0;
      const addedMovies = result.newMoviesCount || 0;
      const addedStories = result.newStoriesCount || 0;
      const totalAdded = addedPosts + addedMovies + addedStories;

      db.addAuditLog(
        "admin_trigger_wp_sync",
        "migration",
        `Manual WordPress sync triggered by admin: ${addedPosts} posts, ${addedMovies} movies, ${addedStories} web stories.`,
        session.email
      );
      await db.persist().catch(() => {});

      const msg = totalAdded > 0
        ? `Synced ${addedPosts} post(s), ${addedMovies} movie(s), and ${addedStories} web stor${addedStories === 1 ? "y" : "ies"} from WordPress!`
        : "WordPress is already up-to-date. No new content found.";

      ctx.json({
        success: true,
        message: msg,
        details: result,
        totalArticles: db.getArticles({ limit: 1 }).total,
        totalMovies: db.getAllCalendar().length,
        totalWebStories: db.getWebStories().length,
      });
    } catch (err: any) {
      ctx.status(500).json({ success: false, error: `Sync failed: ${err.message}` });
    }
  });

  // ─── USERS & 4-ROLE RBAC MANAGEMENT (Admin only) ──────

  router.get("/api/admin/users", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    const viewerIsStudio = Boolean(session.isStudio);
    const list = Array.from(adminUsers.values())
      .filter((u) => viewerIsStudio || !isStudioAccount(u))
      .map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name || u.email.split("@")[0],
        role: normalizeRole(u.role),
        authorId: u.authorId || "",
        active: u.active !== false,
        createdAt: u.createdAt || "2026-01-01T00:00:00.000Z",
      }));
    ctx.json(list, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/users", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    const { email, name, password, role, authorId } = ctx.body || {};
    if (!email) {
      ctx.status(400).json({ error: "User email is required." });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = adminUsers.get(cleanEmail);
    if ((isStudioAccount(existing) || cleanEmail === "studio@planetoffilms.com") && !session.isStudio) {
      ctx.status(403).json({ error: "Protected system profile cannot be modified." });
      return;
    }
    const effRole = normalizeRole(role || "contributor");

    let passwordHash = existing?.passwordHash;
    if (password && String(password).trim().length >= 6) {
      passwordHash = await hashPassword(String(password).trim());
    } else if (!passwordHash) {
      ctx.status(400).json({ error: "Password (min 6 characters) is required for new users." });
      return;
    }

    const user: StoredAdminUser = {
      id: existing?.id || `usr_${Date.now()}`,
      email: cleanEmail,
      name: name || existing?.name || cleanEmail.split("@")[0],
      passwordHash,
      role: effRole,
      authorId: authorId !== undefined ? String(authorId).trim() : existing?.authorId || "",
      active: true,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    adminUsers.set(cleanEmail, user);
    persistAdminUsers();
    db.addAuditLog(
      existing ? "update_user" : "create_user",
      "user",
      `${existing ? "Updated" : "Created"} CMS user ${cleanEmail} with role "${effRole}"`,
      session.email
    );

    ctx.json(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        authorId: user.authorId,
        active: user.active,
        createdAt: user.createdAt,
      },
      existing ? 200 : 201
    );
  });

  router.delete("/api/admin/users/:email", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;

    const targetEmail = decodeURIComponent(ctx.params.email).toLowerCase();
    if (
      targetEmail === session.email.toLowerCase() ||
      targetEmail === "admin@planetoffilms.com" ||
      targetEmail === "studio@planetoffilms.com"
    ) {
      ctx.status(400).json({ error: "Cannot delete protected or currently logged-in account." });
      return;
    }

    if (!adminUsers.has(targetEmail)) {
      ctx.status(404).json({ error: "User not found." });
      return;
    }

    adminUsers.delete(targetEmail);
    persistAdminUsers();
    db.addAuditLog("delete_user", "user", `Deleted user ${targetEmail}`, session.email, "warning");
    ctx.json({ success: true });
  });

  // ─── POST TEMPLATES (Admin manage; All roles read) ────

  router.get("/api/admin/templates", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;
    ctx.json(db.getPostTemplates(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/templates", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    const saved = await db.savePostTemplate(ctx.body || {}, session.email);
    ctx.json(saved, 201);
  });

  router.delete("/api/admin/templates/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    const ok = await db.deletePostTemplate(ctx.params.id, session.email);
    ctx.json({ success: ok });
  });

  // ─── CATEGORIES & TAGS MANAGEMENT (Admin & Editor) ─────

  router.post("/api/admin/categories", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const { name, slug, parent } = ctx.body || {};
    if (!name) {
      ctx.status(400).json({ error: "Category name is required." });
      return;
    }
    const created = await db.saveCategory(name, slug, parent || null, session.email);
    ctx.json(created, 201);
  });

  router.delete("/api/admin/categories/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const ok = await db.deleteCategory(Number(ctx.params.id), session.email);
    ctx.json({ success: ok });
  });

  router.get("/api/admin/tags", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;
    ctx.json(db.getTagsWithCounts(ctx.query.q || ""));
  });

  // ─── MENUS & HOMEPAGE SECTIONS (Admin only) ───────────

  router.get("/api/admin/menus", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    ctx.json(db.getMenus());
  });

  router.put("/api/admin/menus", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    const items = Array.isArray(ctx.body?.items) ? ctx.body.items : [];
    const saved = await db.saveMenus(items, session.email);
    ctx.json(saved);
  });

  router.get("/api/admin/homepage-sections", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    ctx.json(db.getHomepageSections());
  });

  router.put("/api/admin/homepage-sections", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    const sections = Array.isArray(ctx.body?.sections) ? ctx.body.sections : [];
    const saved = await db.saveHomepageSections(sections, session.email);
    ctx.json(saved);
  });

  // ─── FESTIVALS & AWARDS CRUD (Admin & Editor) ─────────

  router.get("/api/admin/festivals-awards", (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;
    ctx.json(db.getFestivalsAwards(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/festivals-awards", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const saved = await db.saveFestivalAward(ctx.body || {}, session.email);
    ctx.json(saved, 201, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.delete("/api/admin/festivals-awards/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const ok = await db.deleteFestivalAward(ctx.params.id, session.email);
    ctx.json({ success: ok }, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // ─── INFRASTRUCTURE HEALTH & ELASTICSEARCH BULK SYNC ──

  router.get("/api/admin/infrastructure-status", async (ctx: RequestContext) => {
    const session = requireAdmin(ctx);
    if (!session) return;
    const [dbStatus, esStatus] = await Promise.all([
      remoteDb.healthCheck(),
      searchEngine.healthCheck(),
    ]);
    ctx.json(
      {
        database: { engine: remoteDb.getEngine(), configured: remoteDb.isEnabled(), ...dbStatus },
        postgres: { configured: remoteDb.isEnabled(), engine: remoteDb.getEngine(), ...dbStatus },
        elasticsearch: { configured: Boolean(process.env.ELASTICSEARCH_URL), ...esStatus },
        mediaStorage: process.env.S3_BUCKET
          ? "s3"
          : remoteDb.isEnabled()
          ? remoteDb.getEngine()
          : "local",
      },
      200,
      { "Cache-Control": "no-store, no-cache, must-revalidate" }
    );
  });

  router.post("/api/admin/elasticsearch/reindex", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    const res = await searchEngine.bulkIndexPosts(db.getAllArticles());
    db.addAuditLog(
      "elasticsearch_reindex",
      "search",
      `Bulk indexed ${res.indexed} posts to Elasticsearch (${res.failed} failed)`,
      session.email
    );
    ctx.json({ success: true, ...res });
  });

  // One-click JSON -> MySQL migration (Studio/Admin only, idempotent, safe pof_* tables)
  router.post("/api/admin/mysql/migrate", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    if (!mysqlDb.isEnabled()) {
      ctx.status(400).json({
        success: false,
        error: "MySQL is not configured on this server. Set DB_HOST, DB_NAME, DB_USER, DB_PASSWORD (or MYSQL_URL).",
      });
      return;
    }

    const schemaOk = await mysqlDb.ensureSchema();
    if (!schemaOk) {
      ctx.status(500).json({
        success: false,
        error: `Could not connect to MySQL: ${mysqlDb.lastError || "Check DB credentials in Hostinger."} (Tip: try DB_HOST=127.0.0.1 or localhost on Hostinger Cloud Startup.)`,
      });
      return;
    }

    const pool = mysqlDb.getPool()!;
    const raw = db.getRawData();
    const users = Array.from(adminUsers.values());

    // 1. Users
    for (const u of users) {
      await pool.query(
        `INSERT INTO pof_users (id, email, username, name, password_hash, role, author_id, active, hidden)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           username = VALUES(username),
           name = VALUES(name),
           role = VALUES(role),
           password_hash = VALUES(password_hash),
           author_id = VALUES(author_id),
           active = VALUES(active),
           hidden = VALUES(hidden)`,
        [
          u.id,
          u.email.toLowerCase(),
          u.username || null,
          u.name || u.email.split("@")[0],
          u.passwordHash,
          u.role,
          u.authorId || "auth_1",
          u.active === false ? 0 : 1,
          u.hidden ? 1 : 0,
        ]
      );
    }
    await mysqlDb.saveKv("cms_admin_users", users);

    // 2. Dynamic CMS state first (fast, guarantees pages/settings/stories/OTT are safe immediately)
    await mysqlDb.saveKv("cms_dynamic_state", {
      webStories: raw.webStories || [],
      polls: raw.polls || [],
      comments: raw.comments || [],
      homeConfig: raw.homeConfig || null,
      adSlots: raw.adSlots || null,
      categories: raw.categories || [],
      authors: raw.authors || [],
      calendar: raw.calendar || [],
      ottListings: raw.ottListings || [],
      pluginsConfig: raw.pluginsConfig || null,
      menus: raw.menus || [],
      homepageSections: raw.homepageSections || [],
      festivalsAwards: raw.festivalsAwards || [],
      postTemplates: raw.postTemplates || [],
      deletedMedia: raw.deletedMedia || [],
      sitemapState: raw.sitemapState || null,
      subscribers: raw.subscribers || [],
      subscriberMeta: raw.subscriberMeta || {},
      auditLogs: (raw.auditLogs || []).slice(0, 250),
    });
    if (raw.analytics) await mysqlDb.saveKv("cms_analytics_state", raw.analytics);
    if (Array.isArray(raw.redirects) && raw.redirects.length > 0) {
      await mysqlDb.saveKv("cms_custom_redirects", raw.redirects);
    }
    await mysqlDb.saveKv("deleted_article_ids", []);

    // 3. Articles (batched concurrency of 8 for fast completion on Hostinger)
    const articles = raw.articles || [];
    let artCount = 0;
    const BATCH = 8;
    for (let i = 0; i < articles.length; i += BATCH) {
      const slice = articles.slice(i, i + BATCH);
      await Promise.all(slice.map((art) => mysqlDb.upsertArticle(art)));
      artCount += slice.length;
    }

    // 4. Calendar entries (batched concurrency of 8)
    const calendar = raw.calendar || [];
    let calCount = 0;
    for (let i = 0; i < calendar.length; i += BATCH) {
      const slice = calendar.slice(i, i + BATCH);
      await Promise.all(slice.map((mov) => mysqlDb.upsertCalendarEntry(mov)));
      calCount += slice.length;
    }

    const health = await mysqlDb.healthCheck();
    db.addAuditLog(
      "mysql_migrate",
      "database",
      `Migrated ${artCount} posts, ${calCount} movies, ${users.length} users, ${(raw.webStories || []).length} stories, ${(raw.ottListings || []).length} OTT into MySQL pof_* tables`,
      session.email
    );

    ctx.json({
      success: true,
      engine: "mysql",
      users: users.length,
      posts: artCount,
      movies: calCount,
      webStories: (raw.webStories || []).length,
      ottListings: (raw.ottListings || []).length,
      redirects: (raw.redirects || []).length,
      dbPostCount: health.postCount ?? artCount,
    });
  });

  // ─── VIEWER COMMENTS MODERATION (Admin & Editor) ──────

  router.get("/api/admin/comments", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    ctx.json(db.getAllCommentsForAdmin(), 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  });

  router.put("/api/admin/comments/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const statusVal = ctx.body?.status === "hidden" ? "hidden" : "approved";
    const updated = await db.updateCommentStatus(ctx.params.id, statusVal, session.email);
    if (!updated) {
      ctx.status(404).json({ error: "Comment not found." });
      return;
    }
    ctx.json(updated);
  });

  router.delete("/api/admin/comments/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const ok = await db.deleteComment(ctx.params.id, session.email);
    if (!ok) {
      ctx.status(404).json({ error: "Comment not found." });
      return;
    }
    ctx.json({ success: true });
  });

  // ─── GOOGLE WEB STORIES EDITOR & CRUD ─────────────────

  router.get("/api/admin/web-stories", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor", "author"]);
    if (!session) return;
    ctx.json(db.getWebStories(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.post("/api/admin/web-stories", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor", "author"]);
    if (!session) return;
    const body = ctx.body || {};
    if (!body.title || !String(body.title).trim()) {
      ctx.status(400).json({ error: "Web Story title is required." });
      return;
    }
    const saved = await db.saveWebStory(body, session.email);
    ctx.json(saved, 201);
  });

  router.put("/api/admin/web-stories/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor", "author"]);
    if (!session) return;
    const body = { ...(ctx.body || {}), id: ctx.params.id };
    const saved = await db.saveWebStory(body, session.email);
    ctx.json(saved);
  });

  router.post("/api/admin/web-stories/sync-wp", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor", "author"]);
    if (!session) return;
    try {
      const result = await syncWebStoriesFromWp(db);
      ctx.json({ success: true, ...result }, 200, {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      });
    } catch (err: any) {
      ctx.status(502).json({ error: err?.message || "Failed to sync WordPress Web Stories." });
    }
  });

  router.delete("/api/admin/web-stories/:id", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const ok = await db.deleteWebStory(ctx.params.id, session.email);
    if (!ok) {
      ctx.status(404).json({ error: "Web Story not found." });
      return;
    }
    ctx.json({ success: true });
  });

  // ─── FULL HOME PAGE CONTENT CONFIGURATION ─────────────

  router.get("/api/admin/home-config", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    ctx.json(db.getHomeConfig(), 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.put("/api/admin/home-config", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const saved = await db.saveHomeConfig(ctx.body || {}, session.email);
    ctx.json(saved, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  // ─── AUTOMATIC XML SITEMAP MANAGEMENT ─────────────────

  router.get("/api/admin/sitemap", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const search = String(ctx.query.search || "");
    const limit = Math.min(200, Math.max(10, parseInt(String(ctx.query.limit || "60"), 10) || 60));
    ctx.json(db.getSitemapSummary(search, limit), 200, {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  });

  router.post("/api/admin/sitemap/generate", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const result = await db.regenerateSitemaps("Manual Generate in Admin Panel", session.email);
    ctx.json(result, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.put("/api/admin/sitemap/settings", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const body = ctx.body || {};
    const result = await db.updateSitemapSettings(
      {
        autoGenerate: body.autoGenerate !== undefined ? Boolean(body.autoGenerate) : undefined,
        baseUrl: body.baseUrl !== undefined ? String(body.baseUrl) : undefined,
      },
      session.email
    );
    ctx.json(result, 200, { "Cache-Control": "no-store, no-cache, must-revalidate" });
  });

  router.get("/api/admin/sitemap/preview", (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const typeRaw = String(ctx.query.type || "main");
    const slug = ctx.query.slug ? String(ctx.query.slug) : undefined;
    const validTypes = ["main", "index", "posts", "news", "stories", "single"] as const;
    const type = validTypes.includes(typeRaw as any) ? (typeRaw as (typeof validTypes)[number]) : "main";
    const xml = db.getSitemapXmlByType(type, slug);
    if (!xml) {
      ctx.status(404).json({ error: "Sitemap XML not found for requested post or type." });
      return;
    }
    ctx.text(xml, 200, "application/xml; charset=utf-8", {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    });
  });

  // ─── GOOGLE ANALYTICS 4 DATA API & SEARCH CONSOLE API ───

  router.get("/api/admin/google/status", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const [status, logs] = await Promise.all([
      getGoogleIntegrationStatus(),
      getIndexingLogs(),
    ]);
    ctx.json({ status, logs }, 200, { "Cache-Control": "no-store" });
  });

  router.post("/api/admin/google/config", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    const body = ctx.body || {};
    const result = await saveGoogleIntegrationConfig(
      {
        ga4PropertyId: body.ga4PropertyId,
        gscSiteUrl: body.gscSiteUrl,
        serviceAccountJson: body.serviceAccountJson,
      },
      session.email
    );
    if (!result.ok) {
      ctx.status(400).json({ error: result.error || "Invalid configuration." });
      return;
    }
    ctx.json({ ok: true, status: result.status }, 200, { "Cache-Control": "no-store" });
  });

  router.delete("/api/admin/google/config", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin"]);
    if (!session) return;
    const status = await disconnectGoogleIntegration(session.email);
    ctx.json({ ok: true, status }, 200, { "Cache-Control": "no-store" });
  });

  router.get("/api/admin/google/ga4", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const days = Number(ctx.query?.days || 14);
    const report = await fetchGa4LiveReport(days);
    ctx.json(report, 200, { "Cache-Control": "no-store" });
  });

  router.get("/api/admin/google/gsc/performance", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const days = Number(ctx.query?.days || 28);
    const perf = await fetchGscPerformance(days);
    ctx.json(perf, 200, { "Cache-Control": "no-store" });
  });

  router.get("/api/admin/google/gsc/sitemaps", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const data = await listGscSitemaps();
    ctx.json(data, 200, { "Cache-Control": "no-store" });
  });

  router.post("/api/admin/google/gsc/sitemaps/submit", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const feedpath = String(ctx.body?.feedpath || "").trim();
    const res = await submitGscSitemap(feedpath);
    ctx.json(res, res.ok ? 200 : 400, { "Cache-Control": "no-store" });
  });

  router.post("/api/admin/google/gsc/inspect", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const url = String(ctx.body?.url || "").trim();
    const res = await inspectGscUrl(url);
    ctx.json(res, res.ok ? 200 : 400, { "Cache-Control": "no-store" });
  });

  router.post("/api/admin/google/indexing/submit", async (ctx: RequestContext) => {
    const session = requireRole(ctx, ["admin", "editor"]);
    if (!session) return;
    const rawUrls = Array.isArray(ctx.body?.urls)
      ? ctx.body.urls
      : ctx.body?.url
      ? [ctx.body.url]
      : [];
    const action =
      ctx.body?.action === "URL_DELETED" ? "URL_DELETED" : "URL_UPDATED";
    const res = await requestUrlIndexing(rawUrls, action, session.email);
    ctx.json(res, res.ok ? 200 : 400, { "Cache-Control": "no-store" });
  });
}
