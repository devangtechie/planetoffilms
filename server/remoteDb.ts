// server/remoteDb.ts
// Unified remote SQL database selector.
// Automatically uses MySQL/MariaDB when MYSQL_URL, DB_HOST+DB_NAME+DB_USER, or
// DATABASE_URL=mysql://... is set; otherwise uses PostgreSQL when DATABASE_URL
// or POSTGRES_URL is set. Falls back gracefully to local JSON when neither is set.

import { mysqlDb } from "./mysql.js";
import { postgres } from "./postgres.js";
import { Article, MovieCalendarEntry } from "../src/types.js";

export type RemoteDbEngine = "mysql" | "postgresql" | "none";

export interface RemoteDbAdapter {
  isEnabled(): boolean;
  ensureSchema(): Promise<boolean>;
  saveKv(key: string, value: any): Promise<void>;
  getKv<T = any>(key: string): Promise<T | null>;
  loadAllArticles(): Promise<Article[]>;
  loadRecentArticles(limit?: number): Promise<Article[]>;
  getArticleBySlug(slug: string): Promise<Article | null>;
  getArticleById(id: string): Promise<Article | null>;
  upsertArticle(art: Article): Promise<void>;
  deleteArticle(id: string): Promise<void>;
  upsertCalendarEntry(entry: MovieCalendarEntry): Promise<void>;
  saveMediaBlob(filename: string, mimeType: string, buffer: Buffer): Promise<void>;
  getMediaBlob(
    filename: string
  ): Promise<{ mimeType: string; dataBase64: string; sizeBytes: number } | null>;
  listMediaBlobs(): Promise<
    Array<{ filename: string; url: string; size: number; mtime: string }>
  >;
  deleteMediaBlob(filename: string): Promise<void>;
  healthCheck(): Promise<{ connected: boolean; postCount?: number }>;
}

export function getActiveEngine(): RemoteDbEngine {
  if (mysqlDb.isEnabled()) return "mysql";
  if (postgres.isEnabled()) return "postgresql";
  return "none";
}

function active(): RemoteDbAdapter {
  return mysqlDb.isEnabled() ? mysqlDb : postgres;
}

export const remoteDb: RemoteDbAdapter & { getEngine: () => RemoteDbEngine } = {
  getEngine: getActiveEngine,
  isEnabled: () => mysqlDb.isEnabled() || postgres.isEnabled(),
  ensureSchema: () => active().ensureSchema(),
  saveKv: (key, value) => active().saveKv(key, value),
  getKv: (key) => active().getKv(key),
  loadAllArticles: () => active().loadAllArticles(),
  loadRecentArticles: (limit) => active().loadRecentArticles(limit),
  getArticleBySlug: (slug) => active().getArticleBySlug(slug),
  getArticleById: (id) => active().getArticleById(id),
  upsertArticle: (art) => active().upsertArticle(art),
  deleteArticle: (id) => active().deleteArticle(id),
  upsertCalendarEntry: (entry) => active().upsertCalendarEntry(entry),
  saveMediaBlob: (filename, mimeType, buffer) =>
    active().saveMediaBlob(filename, mimeType, buffer),
  getMediaBlob: (filename) => active().getMediaBlob(filename),
  listMediaBlobs: () => active().listMediaBlobs(),
  deleteMediaBlob: (filename) => active().deleteMediaBlob(filename),
  healthCheck: () => active().healthCheck(),
};
