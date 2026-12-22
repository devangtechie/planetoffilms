// server/auth.ts
// Secure Admin Authentication using crypto.scrypt, HMAC session signatures,
// sliding-window rate limiting, and CSRF protection.

import crypto from "node:crypto";
import http from "node:http";
import { RequestContext } from "./router.js";

const SESSION_SECRET = process.env.SESSION_SECRET || "planetoffilms-super-secure-production-secret-2026-key";
const SESSION_COOKIE_NAME = "pof_admin_session";
const SESSION_MAX_AGE_SEC = 24 * 3600; // 24 hours

// Sliding window login rate limiter: IP -> timestamps of failed attempts
const loginAttempts = new Map<string, number[]>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export type EffectiveRole = "admin" | "editor" | "author" | "contributor";

export function normalizeRole(role: string | undefined): EffectiveRole {
  const r = (role || "").toLowerCase().trim();
  if (r === "superadmin" || r === "admin") return "admin";
  if (r === "editor") return "editor";
  if (r === "author") return "author";
  return "contributor";
}

export interface AdminUser {
  id: string;
  email: string;
  name?: string;
  passwordHash: string; // "salt:hash"
  role: "admin" | "editor" | "author" | "contributor" | "superadmin";
  authorId?: string;
  active?: boolean;
  createdAt: string;
}

export interface SessionData {
  userId: string;
  email: string;
  name?: string;
  role: string;
  authorId?: string;
  isStudio?: boolean;
  csrfToken: string;
  expiresAt: number;
}

/**
 * Hash a password using Node's crypto.scrypt with a unique 16-byte random salt.
 */
export async function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

/**
 * Verify a plain password against stored "salt:hash" using crypto.timingSafeEqual.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = storedHash.split(":");
    if (parts.length !== 2) return resolve(false);

    const [salt, key] = parts;
    const keyBuffer = Buffer.from(key, "hex");

    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) return resolve(false);
      try {
        const isMatch = crypto.timingSafeEqual(keyBuffer, derivedKey);
        resolve(isMatch);
      } catch {
        resolve(false);
      }
    });
  });
}

/**
 * Create a cryptographically signed session token: base64(payload).signature
 */
export function signSession(session: SessionData): string {
  const payloadStr = JSON.stringify(session);
  const payloadB64 = Buffer.from(payloadStr).toString("base64url");
  const signature = crypto.createHmac("sha256", SESSION_SECRET).update(payloadB64).digest("base64url");
  return `${payloadB64}.${signature}`;
}

/**
 * Verify and parse a signed session token.
 */
export function verifySession(token: string): SessionData | null {
  if (!token || !token.includes(".")) return null;
  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  const expectedSignature = crypto.createHmac("sha256", SESSION_SECRET).update(payloadB64).digest("base64url");
  try {
    const isSigValid = crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
    if (!isSigValid) return null;

    const payloadStr = Buffer.from(payloadB64, "base64url").toString("utf8");
    const session: SessionData = JSON.parse(payloadStr);

    if (Date.now() > session.expiresAt) return null; // Expired
    return session;
  } catch {
    return null;
  }
}

/**
 * Parse cookies from IncomingMessage.
 */
export function parseCookies(req: http.IncomingMessage): Record<string, string> {
  const list: Record<string, string> = {};
  const rc = req.headers.cookie;
  if (!rc) return list;

  rc.split(";").forEach((cookie) => {
    const parts = cookie.split("=");
    const key = parts[0]?.trim();
    if (key) {
      list[key] = decodeURIComponent(parts.slice(1).join("=").trim());
    }
  });

  return list;
}

/**
 * Rate limit check for login attempts by IP.
 */
export function checkLoginRateLimit(ip: string): { allowed: boolean; remainingAttempts: number; retryAfterSec?: number } {
  const now = Date.now();
  const attempts = (loginAttempts.get(ip) || []).filter((time) => now - time < LOCKOUT_WINDOW_MS);
  loginAttempts.set(ip, attempts);

  if (attempts.length >= MAX_ATTEMPTS) {
    const oldest = attempts[0];
    const retryAfterSec = Math.ceil((LOCKOUT_WINDOW_MS - (now - oldest)) / 1000);
    return { allowed: false, remainingAttempts: 0, retryAfterSec };
  }

  return { allowed: true, remainingAttempts: MAX_ATTEMPTS - attempts.length };
}

export function recordFailedLogin(ip: string) {
  const attempts = loginAttempts.get(ip) || [];
  attempts.push(Date.now());
  loginAttempts.set(ip, attempts);
}

export function resetLoginAttempts(ip: string) {
  loginAttempts.delete(ip);
}

function isHttpsRequest(req?: http.IncomingMessage): boolean {
  if (!req) return Boolean(process.env.VERCEL);
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return proto === "https" || Boolean((req.socket as any)?.encrypted) || Boolean(process.env.VERCEL);
}

/**
 * Cookie setter helper for HttpOnly session cookie.
 */
export function setSessionCookie(
  res: http.ServerResponse,
  token: string,
  maxAge = SESSION_MAX_AGE_SEC,
  req?: http.IncomingMessage
) {
  const isSecure = isHttpsRequest(req);
  const cookieVal = `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isSecure ? "; Secure" : ""}`;
  res.setHeader("Set-Cookie", cookieVal);
}

export function clearSessionCookie(res: http.ServerResponse, req?: http.IncomingMessage) {
  const isSecure = isHttpsRequest(req);
  res.setHeader("Set-Cookie", `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isSecure ? "; Secure" : ""}`);
}

/**
 * Middleware: Verify admin session and CSRF on mutating requests.
 */
export function getAuthenticatedSession(ctx: RequestContext): SessionData | null {
  const cookies = parseCookies(ctx.req);
  const token = cookies[SESSION_COOKIE_NAME] || (ctx.req.headers.authorization?.startsWith("Bearer ") ? ctx.req.headers.authorization.slice(7) : null);
  if (!token) return null;

  return verifySession(token);
}

export function validateCsrf(ctx: RequestContext, session: SessionData): boolean {
  // Safe methods (GET, HEAD, OPTIONS) do not require CSRF
  if (["GET", "HEAD", "OPTIONS"].includes(ctx.req.method || "")) return true;

  const headerToken = (ctx.req.headers["x-csrf-token"] as string) || ctx.body?.csrfToken;
  return Boolean(headerToken && headerToken === session.csrfToken);
}
