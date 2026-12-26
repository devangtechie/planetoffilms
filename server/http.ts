// server/http.ts
// Plain Node.js HTTP Server for PlanetOfFilms (NO Express, Minimal Dependencies)

import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import { URL } from "node:url";

import { DatabaseService } from "./db.js";
import { Router } from "./router.js";
import { registerPublicApiRoutes } from "./publicApi.js";
import { registerAdminApiRoutes, hydrateAdminUsersFromPostgres } from "./adminApi.js";
import { serveStaticFile } from "./static.js";
import { resolveSeoForRoute, injectSeoTags } from "./seo.js";
import { remoteDb } from "./remoteDb.js";
import { runSync } from "../sync-wp.mjs";

const PORT = parseInt(process.env.PORT || "3000", 10);
const HOST = process.env.HOST || "0.0.0.0";
const IS_PROD = process.env.NODE_ENV === "production";
const ROOT_DIR = process.cwd();
const DIST_DIR = path.resolve(ROOT_DIR, "dist");
const PUBLIC_DIR = path.resolve(ROOT_DIR, "public");
const UPLOADS_DIR = path.resolve(ROOT_DIR, "uploads");
const TMP_UPLOADS_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR, "uploads")
  : (process.env.VERCEL ? "/tmp/uploads" : UPLOADS_DIR);

export async function createPlainServer(options?: { isProd?: boolean }) {
  const isProd = options?.isProd ?? (process.env.NODE_ENV === "production");
  const db = DatabaseService.getInstance();
  await Promise.all([db.initPostgresSync(), hydrateAdminUsersFromPostgres()]);
  const router = new Router();

  // 1. Register Public and Admin API routes
  registerPublicApiRoutes(router, db);
  registerAdminApiRoutes(router, db);

  // 2. Setup Dev Mode (Vite middleware) if in development
  let viteDevServer: any = null;
  if (!isProd && !process.env.VERCEL) {
    try {
      const { createServer: createViteServer } = await import("vite");
      viteDevServer = await createViteServer({
        server: { middlewareMode: true },
        appType: "custom",
      });
      console.log("[Server] Vite dev middleware loaded in development mode (appType: custom).");
    } catch (err: any) {
      console.warn("[Server] Vite middleware not loaded, continuing in standalone mode:", err.message);
    }
  }

  // 3. Create core Node.js HTTP server
  const server = http.createServer(async (req, res) => {
    const host = req.headers.host || `localhost:${PORT}`;
    const fullUrl = new URL(req.url || "/", `http://${host}`);
    const pathname = fullUrl.pathname;

    // Security & Modern Web Headers
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline' https:; worker-src 'self'; manifest-src 'self'; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: https:; font-src 'self' https: data:; connect-src 'self' https:; frame-src 'self' https:; media-src 'self' https:;"
    );
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    res.setHeader("X-XSS-Protection", "0");

    // Prevent Google Search Console / crawlers from indexing private admin & API endpoints
    if (
      pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      pathname === "/editorial-vault" ||
      pathname.startsWith("/editorial-vault/") ||
      pathname.startsWith("/api/admin/")
    ) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    }

    // HSTS header when accessed over HTTPS / SSL reverse proxy
    if (req.headers["x-forwarded-proto"] === "https" || (req.socket as any).encrypted) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    }

    // ─── A. SEO 301 REDIRECTS (Highest Priority) ───────
    // Canonicalize legacy /movie-analysis hub URL to /review-round-up
    const normalizedPathNoSlash = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    if (normalizedPathNoSlash.toLowerCase() === "/movie-analysis") {
      res.writeHead(301, {
        Location: `/review-round-up${fullUrl.search}`,
        "Cache-Control": "public, max-age=31536000",
      });
      res.end();
      return;
    }

    // Before any API, static asset, or SPA fallback, check WordPress legacy paths
    const redirectRule = db.getRedirectBySource(pathname);
    if (redirectRule) {
      res.writeHead(redirectRule.code || 301, {
        Location: redirectRule.targetPath,
        "Cache-Control": "public, max-age=31536000",
      });
      res.end();
      return;
    }

    // Also check with trailing slash normalized
    if (pathname.endsWith("/") && pathname.length > 1) {
      const withoutSlash = pathname.slice(0, -1);
      const rule = db.getRedirectBySource(withoutSlash);
      if (rule) {
        res.writeHead(rule.code || 301, {
          Location: rule.targetPath,
          "Cache-Control": "public, max-age=31536000",
        });
        res.end();
        return;
      }
    }

    // ─── B. CORS Preflight ──────────────────────────────
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-CSRF-Token",
      });
      res.end();
      return;
    }

    // ─── C. API & XML SITEMAP ROUTER ────────────────────
    if (
      pathname.startsWith("/api/") ||
      pathname === "/sitemap.xml" ||
      pathname === "/sitemap_index.xml" ||
      pathname === "/sitemap-index.xml" ||
      pathname === "/post-sitemap.xml" ||
      pathname === "/news-sitemap.xml" ||
      pathname === "/web-stories-sitemap.xml" ||
      pathname.startsWith("/post-sitemap/") ||
      pathname === "/robots.txt" ||
      pathname === "/.well-known/security.txt"
    ) {
      const handled = await router.handle(req, res);
      if (handled) return;

      // Unmatched API endpoint -> 404 JSON
      res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Endpoint not found", path: pathname }));
      return;
    }

    // ─── D. STATIC ASSETS ───────────────────────────────
    if (pathname.startsWith("/uploads/") && db.isMediaDeleted(path.basename(pathname))) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    // Redirect legacy /wp-content/uploads/* assets to persistent media subdomain
    // if not present on local disk (prevents Hostinger GitHub redeploy wipes).
    if (pathname.startsWith("/wp-content/uploads/")) {
      const mediaBase = (process.env.MEDIA_BASE_URL || "https://media.planetoffilms.com").replace(/\/$/, "");
      let localExists = false;
      try {
        const rel = decodeURIComponent(pathname.slice(1));
        localExists = fs.existsSync(path.join(UPLOADS_DIR, rel));
      } catch {
        localExists = false;
      }
      if (!localExists && mediaBase) {
        res.writeHead(301, {
          Location: `${mediaBase}${pathname}${fullUrl.search}`,
          "Cache-Control": "public, max-age=31536000, immutable",
        });
        res.end();
        return;
      }
    }

    const staticDirs = Array.from(new Set([DIST_DIR, PUBLIC_DIR, TMP_UPLOADS_DIR, UPLOADS_DIR]));
    const isStaticServed = await serveStaticFile(req, res, staticDirs, pathname);
    if (isStaticServed) return;

    if (pathname.startsWith("/uploads/") && remoteDb.isEnabled()) {
      const filename = path.basename(pathname);
      if (!db.isMediaDeleted(filename)) {
        const blob = await remoteDb.getMediaBlob(filename);
        if (blob) {
          const buf = Buffer.from(blob.dataBase64, "base64");
          res.writeHead(200, {
            "Content-Type": blob.mimeType,
            "Content-Length": buf.length,
            "Cache-Control": "public, max-age=31536000, immutable",
          });
          res.end(buf);
          return;
        }
      }
    }

    // ─── E. DEVELOPMENT VITE HANDLER ────────────────────
    if (viteDevServer) {
      viteDevServer.middlewares(req, res, async () => {
        try {
          const indexHtmlPath = path.join(ROOT_DIR, "index.html");
          if (fs.existsSync(indexHtmlPath)) {
            let rawHtml = fs.readFileSync(indexHtmlPath, "utf8");
            rawHtml = await viteDevServer.transformIndexHtml(req.url || "/", rawHtml);
            const seo = resolveSeoForRoute(pathname, db);
            const injectedHtml = injectSeoTags(rawHtml, seo, db.getPluginsConfig());
            const statusCode = seo.is404 ? 404 : 200;

            res.writeHead(statusCode, {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-cache",
            });
            res.end(injectedHtml);
            return;
          }
        } catch (e: any) {
          viteDevServer.ssrFixStacktrace(e);
          res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
          res.end(e.stack || e.message);
          return;
        }

        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
      });
      return;
    }

    // ─── F. FULLY FORMED HTML INJECTION WITH SEO & 404 (Production & Prerender) ───
    const indexHtmlPath = fs.existsSync(path.join(DIST_DIR, "index.html"))
      ? path.join(DIST_DIR, "index.html")
      : path.join(ROOT_DIR, "index.html");

    if (fs.existsSync(indexHtmlPath)) {
      const rawHtml = fs.readFileSync(indexHtmlPath, "utf8");
      const seo = resolveSeoForRoute(pathname, db);
      const injectedHtml = injectSeoTags(rawHtml, seo, db.getPluginsConfig());
      const statusCode = seo.is404 ? 404 : 200;

      res.writeHead(statusCode, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": seo.is404 || pathname.startsWith("/admin") || pathname.startsWith("/editorial-vault")
          ? "no-store, no-cache, must-revalidate"
          : "public, max-age=60",
      });
      res.end(injectedHtml);
      return;
    }

    // Ultimate fallback if no index.html exists yet
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("PlanetOfFilms server is running. Please build the frontend (`npm run build`).");
  });

  return { server, db, router };
}

export async function startServer() {
  const { server } = await createPlainServer();

  server.listen(PORT, HOST, () => {
    console.log(`\n========================================================`);
    console.log(`🚀 PlanetOfFilms Plain Node.js Server Active!`);
    console.log(`   URL:  http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
    console.log(`   ENV:  ${process.env.NODE_ENV || "development"}`);
    console.log(`   PID:  ${process.pid}`);
    console.log(`========================================================\n`);
  });

  // 10-Minute automated background sync from WordPress (Standalone / Local / VPS / PM2)
  const SYNC_INTERVAL_MS = 10 * 60 * 1000;
  let syncTimer: NodeJS.Timeout | null = null;

  if (!process.env.DISABLE_AUTO_SYNC && !process.env.VERCEL) {
    // Initial sync check 5 seconds after server startup
    setTimeout(async () => {
      try {
        console.log("[Auto-Sync] Performing initial startup check against WordPress...");
        const db = DatabaseService.getInstance();
        await runSync(db);
      } catch (err: any) {
        console.warn("[Auto-Sync] Startup sync warning:", err.message);
      }
    }, 5000);

    // Standing 10-minute automated sync timer
    syncTimer = setInterval(async () => {
      try {
        console.log(`[Auto-Sync] Running scheduled 10-minute WordPress sync at ${new Date().toISOString()}...`);
        const db = DatabaseService.getInstance();
        await runSync(db);
      } catch (err: any) {
        console.error("[Auto-Sync] Scheduled sync error:", err.message);
      }
    }, SYNC_INTERVAL_MS);

    if (syncTimer.unref) {
      syncTimer.unref();
    }
  }

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    if (syncTimer) clearInterval(syncTimer);
    const db = DatabaseService.getInstance();
    try {
      await db.persist();
      console.log("[Server] Database persisted safely.");
    } catch (err: any) {
      console.error("[Server] Error during final persist:", err.message);
    }
    server.close(() => {
      console.log("[Server] Closed all active connections.");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  return server;
}
