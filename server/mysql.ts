// server/mysql.ts
// MySQL / MariaDB Pool & Mirror Adapter (Hostinger Cloud Startup Compatible).
// Activates automatically when ANY of these env vars are configured:
//   - MYSQL_URL="mysql://user:pass@host:3306/dbname"
//   - DATABASE_URL="mysql://..." or "mariadb://..."
//   - DB_HOST + DB_NAME + DB_USER (+ DB_PASSWORD, optional DB_PORT)
//
// Uses safe `pof_` table prefixes so existing WordPress `wp_*` tables are NEVER touched.

import fs from "node:fs";
import path from "node:path";
import mysql, { Pool, RowDataPacket } from "mysql2/promise";
import { Article, MovieCalendarEntry } from "../src/types.js";

function safeJsonParse<T>(raw: any, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === "object") return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

function toMysqlDateTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 19).replace("T", " ");
}

function normalizeMysqlDate(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  let [, yr, mo, da] = m;
  let monthNum = Number(mo);
  let dayNum = Number(da);
  if (monthNum > 12 && dayNum <= 12) {
    [monthNum, dayNum] = [dayNum, monthNum];
    mo = String(monthNum).padStart(2, "0");
    da = String(dayNum).padStart(2, "0");
  }
  if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) return null;
  const dt = new Date(`${yr}-${mo}-${da}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return null;
  return `${yr}-${mo}-${da}`;
}

export function getMysqlUrlFromEnv(): string | null {
  if (process.env.MYSQL_URL?.trim()) return process.env.MYSQL_URL.trim();
  const dbUrl = process.env.DATABASE_URL?.trim() || "";
  if (dbUrl.startsWith("mysql://") || dbUrl.startsWith("mariadb://")) {
    return dbUrl.replace(/^mariadb:\/\//, "mysql://");
  }
  return null;
}

class MySqlAdapter {
  private pool: Pool | null = null;
  private initialized = false;
  public lastError = "";

  public isEnabled(): boolean {
    if (getMysqlUrlFromEnv()) return true;
    return Boolean(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER);
  }

  public getPool(): Pool | null {
    if (!this.isEnabled()) return null;
    if (!this.pool) {
      const mysqlUrl = getMysqlUrlFromEnv();
      const useSsl = String(process.env.DB_SSL || "").toLowerCase() === "true";
      const limit = Number(process.env.MYSQL_POOL_MAX || process.env.PG_POOL_MAX || 10);

      if (mysqlUrl) {
        const parsed = new URL(mysqlUrl);
        this.pool = mysql.createPool({
          host: parsed.hostname,
          port: Number(parsed.port || 3306),
          user: decodeURIComponent(parsed.username),
          password: decodeURIComponent(parsed.password),
          database: decodeURIComponent(parsed.pathname.replace(/^\//, "")),
          charset: "utf8mb4",
          waitForConnections: true,
          connectionLimit: limit,
          queueLimit: 0,
          enableKeepAlive: true,
          ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        });
      } else {
        this.pool = mysql.createPool({
          host: process.env.DB_HOST!,
          port: Number(process.env.DB_PORT || 3306),
          user: process.env.DB_USER!,
          password: process.env.DB_PASSWORD || "",
          database: process.env.DB_NAME!,
          charset: "utf8mb4",
          waitForConnections: true,
          connectionLimit: limit,
          queueLimit: 0,
          enableKeepAlive: true,
          ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        });
      }
    }
    return this.pool;
  }

  public async ensureSchema(): Promise<boolean> {
    const pool = this.getPool();
    if (!pool) return false;
    if (this.initialized) return true;

    try {
      const schemaPath = path.resolve(process.cwd(), "db", "schema.mysql.sql");
      const statements: string[] = [];

      if (fs.existsSync(schemaPath)) {
        const rawSql = fs.readFileSync(schemaPath, "utf8");
        const stripped = rawSql
          .split(/\r?\n/)
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n");
        for (const stmt of stripped.split(";")) {
          const clean = stmt.trim();
          if (clean) statements.push(clean);
        }
      } else {
        statements.push(
          `CREATE TABLE IF NOT EXISTS pof_posts (
            id VARCHAR(120) PRIMARY KEY,
            title TEXT NOT NULL,
            sub_headline TEXT NULL,
            slug VARCHAR(255) NOT NULL UNIQUE,
            summary LONGTEXT NULL,
            content LONGTEXT NOT NULL,
            author_id VARCHAR(120) NOT NULL DEFAULT 'auth_1',
            created_by VARCHAR(255) NULL,
            category VARCHAR(64) NOT NULL DEFAULT 'news',
            subcategory VARCHAR(160) NULL,
            wp_categories LONGTEXT NULL,
            post_type VARCHAR(32) NOT NULL DEFAULT 'news',
            template_id VARCHAR(120) NULL,
            status VARCHAR(32) NOT NULL DEFAULT 'published',
            scheduled_at DATETIME NULL,
            image TEXT NULL,
            image_alt TEXT NULL,
            og_image TEXT NULL,
            focal_point VARCHAR(16) NOT NULL DEFAULT 'center',
            is_hero TINYINT(1) NOT NULL DEFAULT 0,
            is_trending TINYINT(1) NOT NULL DEFAULT 0,
            is_editor_pick TINYINT(1) NOT NULL DEFAULT 0,
            publish_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            meta_title TEXT NULL,
            meta_description TEXT NULL,
            canonical_url TEXT NULL,
            views INT NOT NULL DEFAULT 0,
            wp_id INT NULL,
            old_path TEXT NULL,
            seo_from_wordpress TINYINT(1) NOT NULL DEFAULT 1
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS pof_post_sections (
            post_id VARCHAR(120) NOT NULL,
            section_key VARCHAR(64) NOT NULL,
            PRIMARY KEY (post_id, section_key)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS pof_tags (
            id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(160) NOT NULL,
            slug VARCHAR(160) NOT NULL UNIQUE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS pof_post_tags (
            post_id VARCHAR(120) NOT NULL,
            tag_id INT NOT NULL,
            PRIMARY KEY (post_id, tag_id)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS pof_calendar_entries (
            id VARCHAR(120) PRIMARY KEY,
            title TEXT NOT NULL,
            slug VARCHAR(255) NULL,
            release_date DATE NULL,
            region VARCHAR(64) NULL,
            genres LONGTEXT NULL,
            director VARCHAR(255) NULL,
            cast_list LONGTEXT NULL,
            description LONGTEXT NULL,
            poster_url TEXT NULL,
            is_archived TINYINT(1) NOT NULL DEFAULT 0,
            wp_id INT NULL,
            old_path TEXT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS pof_cms_kv (
            kv_key VARCHAR(191) PRIMARY KEY,
            kv_value LONGTEXT NOT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS pof_media_blobs (
            filename VARCHAR(191) PRIMARY KEY,
            mime_type VARCHAR(120) NOT NULL,
            data_base64 LONGTEXT NOT NULL,
            size_bytes INT NOT NULL DEFAULT 0,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
        );
      }

      for (const stmt of statements) {
        await pool.query(stmt);
      }

      this.initialized = true;
      this.lastError = "";
      console.log("[MySQL] Connected and pof_* schema verified.");
      return true;
    } catch (err: any) {
      this.lastError = `${err?.code ? `[${err.code}] ` : ""}${err?.message || "Connection failed"}`;
      console.warn("[MySQL] Schema verification skipped (fallback active):", this.lastError);
      return false;
    }
  }

  public async saveKv(key: string, value: any): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await this.ensureSchema();
      await pool.query(
        `INSERT INTO pof_cms_kv (kv_key, kv_value, updated_at)
         VALUES (?, ?, NOW())
         ON DUPLICATE KEY UPDATE kv_value = VALUES(kv_value), updated_at = NOW()`,
        [key, JSON.stringify(value)]
      );
    } catch (err: any) {
      console.warn(`[MySQL] saveKv(${key}) warning:`, err.message);
    }
  }

  public async getKv<T = any>(key: string): Promise<T | null> {
    const pool = this.getPool();
    if (!pool) return null;
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT kv_value FROM pof_cms_kv WHERE kv_key = ? LIMIT 1",
        [key]
      );
      if (!rows.length) return null;
      return safeJsonParse<T | null>(rows[0].kv_value, null);
    } catch (err: any) {
      console.warn(`[MySQL] getKv(${key}) warning:`, err.message);
      return null;
    }
  }

  private async hydratePostRows(pool: Pool, rows: RowDataPacket[]): Promise<Article[]> {
    if (!rows.length) return [];
    const postIds = rows.map((r) => String(r.id));
    const placeholders = postIds.map(() => "?").join(",");

    const [secRows] = await pool.query<RowDataPacket[]>(
      `SELECT post_id, section_key FROM pof_post_sections WHERE post_id IN (${placeholders})`,
      postIds
    );
    const secMap = new Map<string, string[]>();
    for (const r of secRows) {
      const list = secMap.get(r.post_id) || [];
      list.push(r.section_key);
      secMap.set(r.post_id, list);
    }

    const [tagRows] = await pool.query<RowDataPacket[]>(
      `SELECT pt.post_id, t.name
       FROM pof_post_tags pt
       JOIN pof_tags t ON t.id = pt.tag_id
       WHERE pt.post_id IN (${placeholders})`,
      postIds
    );
    const tagMap = new Map<string, string[]>();
    for (const r of tagRows) {
      const list = tagMap.get(r.post_id) || [];
      list.push(r.name);
      tagMap.set(r.post_id, list);
    }

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      subHeadline: r.sub_headline || "",
      slug: r.slug,
      summary: r.summary || "",
      content: r.content || "",
      authorId: r.author_id || "auth_1",
      createdBy: r.created_by || undefined,
      category: r.category || "news",
      subcategory: r.subcategory || undefined,
      wpCategories: safeJsonParse<string[] | undefined>(r.wp_categories, undefined),
      postType: r.post_type || "news",
      templateId: r.template_id || undefined,
      status: r.status || "published",
      scheduledAt: r.scheduled_at ? new Date(r.scheduled_at).toISOString() : null,
      tags: tagMap.get(r.id) || [],
      sections: (secMap.get(r.id) || []) as any,
      image: r.image || "",
      imageAlt: r.image_alt || "",
      ogImage: r.og_image || r.image || "",
      focalPoint: r.focal_point || "center",
      isHero: Boolean(r.is_hero),
      isTrending: Boolean(r.is_trending),
      isEditorPick: Boolean(r.is_editor_pick),
      publishDate: r.publish_date ? new Date(r.publish_date).toISOString() : new Date().toISOString(),
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined,
      metaTitle: r.meta_title || r.title,
      metaDescription: r.meta_description || "",
      canonicalUrl: r.canonical_url || `https://planetoffilms.com/${r.category || "news"}/${r.slug}`,
      views: Number(r.views || 0),
      wpId: r.wp_id || undefined,
      oldPath: r.old_path || undefined,
      seoFromWordPress: Boolean(r.seo_from_wordpress),
    }));
  }

  public async loadAllArticles(): Promise<Article[]> {
    const pool = this.getPool();
    if (!pool) return [];
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM pof_posts ORDER BY publish_date DESC LIMIT 3000"
      );
      return await this.hydratePostRows(pool, rows);
    } catch (err: any) {
      console.warn("[MySQL] loadAllArticles warning:", err.message);
      return [];
    }
  }

  public async loadRecentArticles(limit = 40): Promise<Article[]> {
    const pool = this.getPool();
    if (!pool) return [];
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM pof_posts ORDER BY updated_at DESC, publish_date DESC LIMIT ?",
        [limit]
      );
      return await this.hydratePostRows(pool, rows);
    } catch (err: any) {
      console.warn("[MySQL] loadRecentArticles warning:", err.message);
      return [];
    }
  }

  public async getArticleBySlug(slug: string): Promise<Article | null> {
    const pool = this.getPool();
    if (!pool || !slug) return null;
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM pof_posts WHERE LOWER(slug) = LOWER(?) LIMIT 1",
        [slug]
      );
      const items = await this.hydratePostRows(pool, rows);
      return items[0] || null;
    } catch (err: any) {
      console.warn("[MySQL] getArticleBySlug warning:", err.message);
      return null;
    }
  }

  public async getArticleById(id: string): Promise<Article | null> {
    const pool = this.getPool();
    if (!pool || !id) return null;
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT * FROM pof_posts WHERE id = ? LIMIT 1",
        [id]
      );
      const items = await this.hydratePostRows(pool, rows);
      return items[0] || null;
    } catch (err: any) {
      console.warn("[MySQL] getArticleById warning:", err.message);
      return null;
    }
  }

  public async upsertArticle(art: Article): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await this.ensureSchema();
      let resolvedSlug = String(art.slug || art.id).slice(0, 240);
      const [conflict] = await pool.query<RowDataPacket[]>(
        "SELECT id FROM pof_posts WHERE slug = ? AND id <> ? LIMIT 1",
        [resolvedSlug, art.id]
      );
      if (conflict.length > 0) {
        resolvedSlug = `${resolvedSlug.slice(0, 230)}-${String(art.id).slice(-5).toLowerCase()}`;
      }

      await pool.query(
        `INSERT INTO pof_posts (
          id, title, sub_headline, slug, summary, content, author_id, created_by,
          category, subcategory, wp_categories, post_type, template_id, status, scheduled_at,
          image, image_alt, og_image, focal_point, is_hero, is_trending, is_editor_pick,
          publish_date, updated_at, meta_title, meta_description, canonical_url,
          views, wp_id, old_path, seo_from_wordpress
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          sub_headline = VALUES(sub_headline),
          slug = VALUES(slug),
          summary = VALUES(summary),
          content = VALUES(content),
          author_id = VALUES(author_id),
          category = VALUES(category),
          subcategory = VALUES(subcategory),
          wp_categories = VALUES(wp_categories),
          post_type = VALUES(post_type),
          template_id = VALUES(template_id),
          status = VALUES(status),
          scheduled_at = VALUES(scheduled_at),
          image = VALUES(image),
          image_alt = VALUES(image_alt),
          og_image = VALUES(og_image),
          focal_point = VALUES(focal_point),
          is_hero = VALUES(is_hero),
          is_trending = VALUES(is_trending),
          is_editor_pick = VALUES(is_editor_pick),
          publish_date = VALUES(publish_date),
          updated_at = VALUES(updated_at),
          meta_title = VALUES(meta_title),
          meta_description = VALUES(meta_description),
          canonical_url = VALUES(canonical_url),
          views = VALUES(views)`,
        [
          art.id,
          art.title,
          art.subHeadline || "",
          resolvedSlug,
          art.summary || "",
          art.content || "",
          art.authorId || "auth_1",
          art.createdBy || null,
          art.category || "news",
          art.subcategory || null,
          JSON.stringify(art.wpCategories || []),
          art.postType || "news",
          art.templateId || null,
          art.status || "published",
          toMysqlDateTime(art.scheduledAt),
          art.image || "",
          art.imageAlt || "",
          art.ogImage || art.image || "",
          art.focalPoint || "center",
          art.isHero ? 1 : 0,
          art.isTrending ? 1 : 0,
          art.isEditorPick ? 1 : 0,
          toMysqlDateTime(art.publishDate) || toMysqlDateTime(new Date().toISOString()),
          toMysqlDateTime(art.updatedAt) || toMysqlDateTime(new Date().toISOString()),
          art.metaTitle || art.title,
          art.metaDescription || art.summary || "",
          art.canonicalUrl || "",
          Number(art.views || 0),
          art.wpId || null,
          art.oldPath || null,
          art.seoFromWordPress !== false ? 1 : 0,
        ]
      );

      // Sync sections
      await pool.query("DELETE FROM pof_post_sections WHERE post_id = ?", [art.id]);
      for (const sec of art.sections || []) {
        await pool.query(
          "INSERT IGNORE INTO pof_post_sections (post_id, section_key) VALUES (?, ?)",
          [art.id, sec]
        );
      }

      // Sync tags
      await pool.query("DELETE FROM pof_post_tags WHERE post_id = ?", [art.id]);
      for (const tagName of art.tags || []) {
        const cleanTag = tagName.trim();
        if (!cleanTag) continue;
        const tagSlug = cleanTag
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")
          .slice(0, 150);
        if (!tagSlug) continue;
        await pool.query(
          `INSERT INTO pof_tags (name, slug)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE name = VALUES(name)`,
          [cleanTag.slice(0, 150), tagSlug]
        );
        const [tagRows] = await pool.query<RowDataPacket[]>(
          "SELECT id FROM pof_tags WHERE slug = ? LIMIT 1",
          [tagSlug]
        );
        const tagId = tagRows[0]?.id;
        if (tagId) {
          await pool.query(
            "INSERT IGNORE INTO pof_post_tags (post_id, tag_id) VALUES (?, ?)",
            [art.id, tagId]
          );
        }
      }
    } catch (err: any) {
      console.warn("[MySQL] Mirror upsertArticle warning:", err.message);
    }
  }

  public async deleteArticle(id: string): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await this.ensureSchema();
      await pool.query("DELETE FROM pof_posts WHERE id = ?", [id]);
    } catch (err: any) {
      console.warn("[MySQL] Mirror deleteArticle warning:", err.message);
    }
  }

  public async upsertCalendarEntry(entry: MovieCalendarEntry): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await this.ensureSchema();
      const safeDate = normalizeMysqlDate(entry.releaseDate);
      await pool.query(
        `INSERT INTO pof_calendar_entries (
          id, title, slug, release_date, region, genres, director, cast_list, description, poster_url, is_archived, wp_id, old_path
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          slug = VALUES(slug),
          release_date = VALUES(release_date),
          region = VALUES(region),
          genres = VALUES(genres),
          director = VALUES(director),
          cast_list = VALUES(cast_list),
          description = VALUES(description),
          poster_url = VALUES(poster_url),
          is_archived = VALUES(is_archived)`,
        [
          entry.id,
          entry.title,
          entry.slug ? String(entry.slug).slice(0, 240) : null,
          safeDate,
          entry.region || null,
          JSON.stringify(entry.genre || []),
          entry.director || "Unknown",
          JSON.stringify(entry.cast || []),
          entry.description || "",
          entry.posterUrl || "",
          entry.isArchived ? 1 : 0,
          entry.wpId || null,
          entry.oldPath || null,
        ]
      );
    } catch (err: any) {
      console.warn("[MySQL] Mirror upsertCalendarEntry warning:", err.message);
    }
  }

  public async saveMediaBlob(
    filename: string,
    mimeType: string,
    buffer: Buffer
  ): Promise<void> {
    const pool = this.getPool();
    if (!pool || !filename || buffer.length > 8 * 1024 * 1024) return;
    try {
      await this.ensureSchema();
      await pool.query(
        `INSERT INTO pof_media_blobs (filename, mime_type, data_base64, size_bytes)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           mime_type = VALUES(mime_type),
           data_base64 = VALUES(data_base64),
           size_bytes = VALUES(size_bytes)`,
        [
          filename.slice(0, 190),
          mimeType || "image/png",
          buffer.toString("base64"),
          buffer.length,
        ]
      );
    } catch (err: any) {
      console.warn(`[MySQL] saveMediaBlob(${filename}) warning:`, err.message);
    }
  }

  public async getMediaBlob(
    filename: string
  ): Promise<{ mimeType: string; dataBase64: string; sizeBytes: number } | null> {
    const pool = this.getPool();
    if (!pool || !filename) return null;
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT mime_type, data_base64, size_bytes FROM pof_media_blobs WHERE filename = ? LIMIT 1",
        [filename.slice(0, 190)]
      );
      if (!rows.length) return null;
      return {
        mimeType: rows[0].mime_type,
        dataBase64: rows[0].data_base64,
        sizeBytes: Number(rows[0].size_bytes || 0),
      };
    } catch {
      return null;
    }
  }

  public async listMediaBlobs(): Promise<
    Array<{ filename: string; url: string; size: number; mtime: string }>
  > {
    const pool = this.getPool();
    if (!pool) return [];
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT filename, size_bytes, created_at FROM pof_media_blobs ORDER BY created_at DESC LIMIT 300"
      );
      return rows.map((r) => ({
        filename: r.filename,
        url: `/uploads/${r.filename}`,
        size: Number(r.size_bytes || 0),
        mtime: r.created_at
          ? new Date(r.created_at).toISOString()
          : new Date().toISOString(),
      }));
    } catch {
      return [];
    }
  }

  public async deleteMediaBlob(filename: string): Promise<void> {
    const pool = this.getPool();
    if (!pool || !filename) return;
    try {
      await this.ensureSchema();
      await pool.query("DELETE FROM pof_media_blobs WHERE filename = ?", [
        filename.slice(0, 190),
      ]);
    } catch {}
  }

  public async healthCheck(): Promise<{ connected: boolean; postCount?: number }> {
    const pool = this.getPool();
    if (!pool) return { connected: false };
    try {
      await this.ensureSchema();
      const [rows] = await pool.query<RowDataPacket[]>(
        "SELECT COUNT(*) AS cnt FROM pof_posts"
      );
      return { connected: true, postCount: Number(rows[0]?.cnt || 0) };
    } catch {
      return { connected: false };
    }
  }
}

export const mysqlDb = new MySqlAdapter();
