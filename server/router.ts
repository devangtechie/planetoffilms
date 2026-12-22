// server/router.ts
// Plain Node.js HTTP request router, parameter matcher, and response utilities.

import http from "node:http";
import crypto from "node:crypto";
import { URL } from "node:url";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "OPTIONS" | "HEAD";

export interface RequestContext {
  req: http.IncomingMessage;
  res: http.ServerResponse;
  url: URL;
  pathname: string;
  params: Record<string, string>;
  query: Record<string, string>;
  body: any;
  json: (data: any, status?: number, extraHeaders?: Record<string, string>) => void;
  text: (data: string, status?: number, contentType?: string, extraHeaders?: Record<string, string>) => void;
  redirect: (targetUrl: string, status?: 301 | 302 | 307 | 308) => void;
  status: (code: number) => { json: (data: any) => void; text: (data: string) => void };
}

export type RouteHandler = (ctx: RequestContext) => Promise<void> | void;

interface RouteDefinition {
  method: HttpMethod;
  pattern: RegExp;
  paramNames: string[];
  handler: RouteHandler;
}

export class PayloadTooLargeError extends Error {
  constructor(message = "Payload Too Large") {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

export class Router {
  private routes: RouteDefinition[] = [];

  public add(method: HttpMethod, pathPattern: string, handler: RouteHandler) {
    const paramNames: string[] = [];
    // Convert "/api/articles/:slug" -> regex with capture groups
    const regexPath = pathPattern
      .replace(/:([a-zA-Z0-9_]+)/g, (_, paramName) => {
        paramNames.push(paramName);
        return "([^\\/]+)";
      })
      .replace(/\*/g, "(.*)");

    const pattern = new RegExp(`^${regexPath}$`);
    this.routes.push({ method, pattern, paramNames, handler });
  }

  public get(path: string, handler: RouteHandler) { this.add("GET", path, handler); }
  public post(path: string, handler: RouteHandler) { this.add("POST", path, handler); }
  public put(path: string, handler: RouteHandler) { this.add("PUT", path, handler); }
  public delete(path: string, handler: RouteHandler) { this.add("DELETE", path, handler); }

  public async handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
    const host = req.headers.host || "localhost";
    const fullUrl = new URL(req.url || "/", `http://${host}`);
    const pathname = fullUrl.pathname;
    const method = (req.method || "GET").toUpperCase() as HttpMethod;

    // Fast query dictionary
    const query: Record<string, string> = {};
    fullUrl.searchParams.forEach((v, k) => {
      query[k] = v;
    });

    // Response helper wrappers
    const sendJson = (data: any, status = 200, extraHeaders: Record<string, string> = {}) => {
      const payload = JSON.stringify(data);
      const etag = `"${crypto.createHash("md5").update(payload).digest("hex")}"`;

      // Check If-None-Match for 304 caching
      if (req.headers["if-none-match"] === etag && method === "GET") {
        res.writeHead(304, {
          "ETag": etag,
          "Cache-Control": extraHeaders["Cache-Control"] || "public, max-age=60",
          ...extraHeaders,
        });
        res.end();
        return;
      }

      const defaultCacheControl = pathname.startsWith("/api/admin")
        ? "no-store, no-cache, must-revalidate"
        : "public, max-age=30";

      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(payload),
        "ETag": etag,
        "Cache-Control": extraHeaders["Cache-Control"] || defaultCacheControl,
        ...extraHeaders,
      });
      res.end(payload);
    };

    const sendText = (data: string, status = 200, contentType = "text/plain; charset=utf-8", extraHeaders: Record<string, string> = {}) => {
      res.writeHead(status, {
        "Content-Type": contentType,
        "Content-Length": Buffer.byteLength(data),
        ...extraHeaders,
      });
      res.end(data);
    };

    const sendRedirect = (target: string, status: 301 | 302 | 307 | 308 = 301) => {
      res.writeHead(status, {
        Location: target,
        "Cache-Control": status === 301 ? "public, max-age=31536000" : "no-cache",
      });
      res.end();
    };

    const statusHelper = (code: number) => ({
      json: (data: any) => sendJson(data, code),
      text: (data: string) => sendText(data, code),
    });

    for (const route of this.routes) {
      if (route.method !== method) continue;

      const match = pathname.match(route.pattern);
      if (match) {
        const params: Record<string, string> = {};
        for (let i = 0; i < route.paramNames.length; i++) {
          params[route.paramNames[i]] = decodeURIComponent(match[i + 1] || "");
        }

        let body: any = null;
        if (["POST", "PUT", "PATCH"].includes(method)) {
          try {
            const limit = pathname.includes("/media")
              ? 200 * 1024 * 1024
              : pathname.includes("/admin/articles") || pathname.includes("/admin/posts")
              ? 50 * 1024 * 1024
              : 5 * 1024 * 1024;
            body = await parseJsonBody(req, limit);
          } catch (err: any) {
            if (err instanceof PayloadTooLargeError) {
              res.writeHead(413, { "Content-Type": "application/json; charset=utf-8" });
              res.end(JSON.stringify({ error: "Payload Too Large", message: err.message }));
              return true;
            }
            body = null;
          }
        }

        const ctx: RequestContext = {
          req,
          res,
          url: fullUrl,
          pathname,
          params,
          query,
          body,
          json: sendJson,
          text: sendText,
          redirect: sendRedirect,
          status: statusHelper,
        };

        try {
          await route.handler(ctx);
          return true;
        } catch (err: any) {
          console.error(`[Router] Error handling ${method} ${pathname}:`, err);
          if (!res.headersSent) {
            sendJson({ error: "Internal Server Error", message: err.message }, 500);
          }
          return true;
        }
      }
    }

    return false; // Route not matched
  }
}

/**
 * Parses JSON body from a plain Node.js incoming request stream with size limits.
 */
export async function parseJsonBody(req: http.IncomingMessage, maxBytes = 5 * 1024 * 1024): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let byteCount = 0;
    let exceeded = false;

    req.on("data", (chunk: Buffer | string) => {
      if (exceeded) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      byteCount += buf.length;
      if (byteCount > maxBytes) {
        exceeded = true;
        req.on("data", () => {}); // Drain remaining stream
        reject(new PayloadTooLargeError(`Payload exceeds limit of ${(maxBytes / (1024 * 1024)).toFixed(1)} MB.`));
        return;
      }
      chunks.push(buf);
    });

    req.on("end", () => {
      if (exceeded) return;
      if (byteCount === 0) {
        resolve(null);
        return;
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) {
        resolve(null);
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        resolve(parsed);
      } catch (err) {
        resolve(null);
      }
    });

    req.on("error", (err) => {
      if (!exceeded) reject(err);
    });
  });
}
