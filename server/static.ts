// server/static.ts
// High-performance static file server with streaming, MIME types, gzip/brotli compression,
// conditional ETag caching, and Range headers.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".jpe": "image/jpeg",
  ".jfif": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".tif": "image/tiff",
  ".tiff": "image/tiff",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".mp4": "video/mp4",
  ".m4v": "video/x-m4v",
  ".mov": "video/quicktime",
  ".qt": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
  ".wmv": "video/x-ms-wmv",
  ".flv": "video/x-flv",
  ".3gp": "video/3gpp",
  ".3g2": "video/3gpp2",
  ".ogv": "video/ogg",
  ".ogg": "video/ogg",
  ".mpeg": "video/mpeg",
  ".mpg": "video/mpeg",
  ".ts": "video/mp2t",
  ".mts": "video/mp2t",
};

const COMPRESSIBLE_EXTS = new Set([
  ".html", ".js", ".mjs", ".css", ".json", ".svg", ".xml", ".txt"
]);

const BLOCKED_EXTS = new Set([
  ".map", ".cjs", ".ts", ".tsx", ".env", ".sql", ".log", ".bak", ".sh", ".yml", ".yaml", ".md"
]);

const BLOCKED_BASENAMES = new Set([
  "server.cjs",
  "server.js",
  "database-db.new.json",
  "admin-users.json",
  "redirects.json",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.ts",
  "ecosystem.config.cjs",
]);

function isBlockedStaticPath(cleanPath: string): boolean {
  const normalized = cleanPath.replace(/\\/g, "/").toLowerCase();
  const base = path.basename(normalized);
  if (BLOCKED_BASENAMES.has(base)) return true;
  if (base.startsWith(".") && !normalized.startsWith("/.well-known/")) return true;
  if (normalized.includes("/.git") || normalized.includes("/.env")) return true;
  const ext = path.extname(base);
  if (BLOCKED_EXTS.has(ext)) return true;
  return false;
}

export async function serveStaticFile(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  baseDirs: string[],
  urlPathname: string
): Promise<boolean> {
  let decoded = urlPathname;
  try {
    decoded = decodeURIComponent(urlPathname);
  } catch {
    return false;
  }
  const cleanPath = path.normalize(decoded).replace(/^(\.\.[\/\\])+/, "");
  if (isBlockedStaticPath(cleanPath)) return false;

  for (const base of baseDirs) {
    let filePath = path.join(base, cleanPath);

    // If path starts with /uploads and base already points to uploads directory, strip prefix
    if (!fs.existsSync(filePath)) {
      const stripped = cleanPath.replace(/^[/\\]uploads/, "");
      const altPath = path.join(base, stripped);
      if (fs.existsSync(altPath)) {
        filePath = altPath;
      }
    }

    let stat: fs.Stats;
    try {
      if (!fs.existsSync(filePath)) continue;
      stat = fs.statSync(filePath);
      if (stat.isDirectory()) continue;
    } catch {
      continue;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const etag = `"${crypto.createHash("md5").update(`${stat.mtimeMs}-${stat.size}`).digest("hex")}"`;

    const isSw = cleanPath === "sw.js" || cleanPath.endsWith("/sw.js") || cleanPath.endsWith("\\sw.js");
    if (isSw) {
      res.setHeader("Service-Worker-Allowed", "/");
    }

    // 1. ETag check (304 Not Modified)
    if (req.headers["if-none-match"] === etag) {
      res.writeHead(304, {
        "ETag": etag,
        "Cache-Control": isSw
          ? "no-cache, no-store, must-revalidate"
          : cleanPath.includes("assets")
          ? "public, max-age=31536000, immutable"
          : "public, max-age=3600",
      });
      res.end();
      return true;
    }

    // 2. Cache headers
    const cacheControl = isSw
      ? "no-cache, no-store, must-revalidate"
      : cleanPath.includes("assets")
      ? "public, max-age=31536000, immutable"
      : "public, max-age=3600";

    const acceptEncoding = req.headers["accept-encoding"] || "";
    const isCompressible = COMPRESSIBLE_EXTS.has(ext) && stat.size > 1024;

    // 3. Range request handling (for media/large files)
    const range = req.headers.range;
    if (range && !isCompressible) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;

      if (start >= stat.size || end >= stat.size) {
        res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
        res.end();
        return true;
      }

      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Type": contentType,
        "ETag": etag,
        "Cache-Control": cacheControl,
      });

      fs.createReadStream(filePath, { start, end }).pipe(res);
      return true;
    }

    // 4. Compression (Brotli / Gzip)
    if (isCompressible && acceptEncoding.includes("br")) {
      res.writeHead(200, {
        "Content-Type": contentType,
        "Content-Encoding": "br",
        "Vary": "Accept-Encoding",
        "ETag": etag,
        "Cache-Control": cacheControl,
      });
      fs.createReadStream(filePath).pipe(zlib.createBrotliCompress()).pipe(res);
      return true;
    } else if (isCompressible && acceptEncoding.includes("gzip")) {
      res.writeHead(200, {
        "Content-Type": contentType,
        "Content-Encoding": "gzip",
        "Vary": "Accept-Encoding",
        "ETag": etag,
        "Cache-Control": cacheControl,
      });
      fs.createReadStream(filePath).pipe(zlib.createGzip()).pipe(res);
      return true;
    }

    // 5. Standard streaming response
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "ETag": etag,
      "Cache-Control": cacheControl,
      "Accept-Ranges": "bytes",
    });

    fs.createReadStream(filePath).pipe(res);
    return true;
  }

  return false;
}
