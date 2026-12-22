// server/postgres.ts
// Optional PostgreSQL Pool & Mirror Adapter.
// Activates automatically when DATABASE_URL is configured (Docker / Production RDS / Neon / Supabase).
// Ensures all relational tables exist and mirrors CRUD writes safely into PostgreSQL.

import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { Article, MovieCalendarEntry } from "../src/types.js";

class PostgresAdapter {
  private pool: Pool | null = null;
  private initialized = false;

  public isEnabled(): boolean {
    const dbUrl = (process.env.DATABASE_URL || "").trim().toLowerCase();
    if (dbUrl.startsWith("mysql://") || dbUrl.startsWith("mariadb://")) return false;
    return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  }

  public getPool(): Pool | null {
    if (!this.isEnabled()) return null;
    const connStr = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!connStr) return null;
    if (!this.pool) {
      const isLocal = connStr.includes("localhost") || connStr.includes("127.0.0.1");
      this.pool = new Pool({
        connectionString: connStr,
        ssl: isLocal ? undefined : { rejectUnauthorized: false },
        max: Number(process.env.PG_POOL_MAX || (process.env.VERCEL ? 5 : 20)),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });
      this.pool.on("error", (err) => {
        console.warn("[Postgres] Pool idle client warning:", err.message);
      });
    }
    return this.pool;
  }

  public async ensureSchema(): Promise<boolean> {
    const pool = this.getPool();
    if (!pool) return false;
    if (this.initialized) return true;

    try {
      const schemaPath = path.resolve(process.cwd(), "db", "schema.sql");
      if (fs.existsSync(schemaPath)) {
        const sql = fs.readFileSync(schemaPath, "utf8");
        await pool.query(sql);
      }
      await pool.query(`
        CREATE TABLE IF NOT EXISTS posts (
          id VARCHAR(120) PRIMARY KEY,
          title TEXT NOT NULL,
          sub_headline TEXT DEFAULT '',
          slug VARCHAR(320) UNIQUE NOT NULL,
          summary TEXT DEFAULT '',
          content TEXT NOT NULL DEFAULT '',
          author_id VARCHAR(120) NOT NULL DEFAULT 'auth_1',
          created_by VARCHAR(255),
          category VARCHAR(64) NOT NULL DEFAULT 'news',
          subcategory VARCHAR(160),
          wp_categories JSONB DEFAULT '[]'::jsonb,
          post_type VARCHAR(32) NOT NULL DEFAULT 'news',
          template_id VARCHAR(120),
          status VARCHAR(32) NOT NULL DEFAULT 'published',
          scheduled_at TIMESTAMPTZ,
          image TEXT DEFAULT '',
          og_image TEXT DEFAULT '',
          focal_point VARCHAR(16) DEFAULT 'center',
          is_hero BOOLEAN NOT NULL DEFAULT FALSE,
          is_trending BOOLEAN NOT NULL DEFAULT FALSE,
          is_editor_pick BOOLEAN NOT NULL DEFAULT FALSE,
          publish_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          meta_title TEXT DEFAULT '',
          meta_description TEXT DEFAULT '',
          canonical_url TEXT DEFAULT '',
          views INTEGER NOT NULL DEFAULT 0,
          wp_id INTEGER,
          old_path TEXT,
          seo_from_wordpress BOOLEAN NOT NULL DEFAULT TRUE
        );
        CREATE TABLE IF NOT EXISTS post_sections (
          post_id VARCHAR(120) NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
          section_key VARCHAR(64) NOT NULL,
          PRIMARY KEY (post_id, section_key)
        );
        CREATE TABLE IF NOT EXISTS tags (
          id SERIAL PRIMARY KEY,
          name VARCHAR(160) NOT NULL,
          slug VARCHAR(160) UNIQUE NOT NULL
        );
        CREATE TABLE IF NOT EXISTS post_tags (
          post_id VARCHAR(120) NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
          tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
          PRIMARY KEY (post_id, tag_id)
        );
        CREATE TABLE IF NOT EXISTS cms_kv (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS media_blobs (
          filename TEXT PRIMARY KEY,
          mime_type TEXT NOT NULL,
          data_base64 TEXT NOT NULL,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        ALTER TABLE posts ADD COLUMN IF NOT EXISTS wp_categories JSONB DEFAULT '[]'::jsonb;
        ALTER TABLE posts ADD COLUMN IF NOT EXISTS image_alt TEXT DEFAULT '';
      `);
      this.initialized = true;
      console.log("[Postgres] Connected and schema verified.");
      return true;
    } catch (err: any) {
      console.warn("[Postgres] Schema verification skipped (fallback active):", err.message);
      return false;
    }
  }

  public async saveKv(key: string, value: any): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await this.ensureSchema();
      await pool.query(
        `INSERT INTO cms_kv (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [key, JSON.stringify(value)]
      );
    } catch (err: any) {
      console.warn(`[Postgres] saveKv(${key}) warning:`, err.message);
    }
  }

  public async getKv<T = any>(key: string): Promise<T | null> {
    const pool = this.getPool();
    if (!pool) return null;
    try {
      await this.ensureSchema();
      const res = await pool.query("SELECT value FROM cms_kv WHERE key = $1", [key]);
      return res.rows[0]?.value ?? null;
    } catch (err: any) {
      console.warn(`[Postgres] getKv(${key}) warning:`, err.message);
      return null;
    }
  }

  private async hydratePostRows(pool: Pool, rows: any[]): Promise<Article[]> {
    if (!rows.length) return [];
    const postIds = rows.map((r: any) => r.id);
    const secRes = await pool.query(
      "SELECT post_id, section_key FROM post_sections WHERE post_id = ANY($1)",
      [postIds]
    );
    const secMap = new Map<string, string[]>();
    for (const r of secRes.rows) {
      const list = secMap.get(r.post_id) || [];
      list.push(r.section_key);
      secMap.set(r.post_id, list);
    }

    const tagRes = await pool.query(
      "SELECT pt.post_id, t.name FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = ANY($1)",
      [postIds]
    );
    const tagMap = new Map<string, string[]>();
    for (const r of tagRes.rows) {
      const list = tagMap.get(r.post_id) || [];
      list.push(r.name);
      tagMap.set(r.post_id, list);
    }

    return rows.map((r: any) => ({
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
      wpCategories: Array.isArray(r.wp_categories) ? r.wp_categories : undefined,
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
      seoFromWordPress: r.seo_from_wordpress !== false,
    }));
  }

  public async loadAllArticles(): Promise<Article[]> {
    const pool = this.getPool();
    if (!pool) return [];
    try {
      await this.ensureSchema();
      const res = await pool.query("SELECT * FROM posts ORDER BY publish_date DESC LIMIT 3000");
      return await this.hydratePostRows(pool, res.rows);
    } catch (err: any) {
      console.warn("[Postgres] loadAllArticles warning:", err.message);
      return [];
    }
  }

  public async loadRecentArticles(limit = 40): Promise<Article[]> {
    const pool = this.getPool();
    if (!pool) return [];
    try {
      await this.ensureSchema();
      const res = await pool.query(
        "SELECT * FROM posts ORDER BY updated_at DESC NULLS LAST, publish_date DESC LIMIT $1",
        [limit]
      );
      return await this.hydratePostRows(pool, res.rows);
    } catch (err: any) {
      console.warn("[Postgres] loadRecentArticles warning:", err.message);
      return [];
    }
  }

  public async getArticleBySlug(slug: string): Promise<Article | null> {
    const pool = this.getPool();
    if (!pool || !slug) return null;
    try {
      await this.ensureSchema();
      const res = await pool.query("SELECT * FROM posts WHERE LOWER(slug) = LOWER($1) LIMIT 1", [slug]);
      const items = await this.hydratePostRows(pool, res.rows);
      return items[0] || null;
    } catch (err: any) {
      console.warn("[Postgres] getArticleBySlug warning:", err.message);
      return null;
    }
  }

  public async getArticleById(id: string): Promise<Article | null> {
    const pool = this.getPool();
    if (!pool || !id) return null;
    try {
      await this.ensureSchema();
      const res = await pool.query("SELECT * FROM posts WHERE id = $1 LIMIT 1", [id]);
      const items = await this.hydratePostRows(pool, res.rows);
      return items[0] || null;
    } catch (err: any) {
      console.warn("[Postgres] getArticleById warning:", err.message);
      return null;
    }
  }

  public async upsertArticle(art: Article): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await this.ensureSchema();
      let resolvedSlug = art.slug;
      const slugConflict = await pool.query(
        "SELECT id FROM posts WHERE slug = $1 AND id <> $2 LIMIT 1",
        [resolvedSlug, art.id]
      );
      if (slugConflict.rows.length > 0) {
        resolvedSlug = `${resolvedSlug}-${String(art.id).slice(-5).toLowerCase()}`;
      }
      await pool.query(
        `INSERT INTO posts (
          id, title, sub_headline, slug, summary, content, author_id, created_by,
          category, subcategory, wp_categories, post_type, template_id, status, scheduled_at,
          image, image_alt, og_image, focal_point, is_hero, is_trending, is_editor_pick,
          publish_date, updated_at, meta_title, meta_description, canonical_url,
          views, wp_id, old_path, seo_from_wordpress
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10, $11::jsonb, $12, $13, $14, $15,
          $16, $17, $18, $19, $20, $21, $22,
          $23, $24, $25, $26, $27,
          $28, $29, $30, $31
        )
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          sub_headline = EXCLUDED.sub_headline,
          slug = EXCLUDED.slug,
          summary = EXCLUDED.summary,
          content = EXCLUDED.content,
          author_id = EXCLUDED.author_id,
          category = EXCLUDED.category,
          subcategory = EXCLUDED.subcategory,
          wp_categories = EXCLUDED.wp_categories,
          post_type = EXCLUDED.post_type,
          template_id = EXCLUDED.template_id,
          status = EXCLUDED.status,
          scheduled_at = EXCLUDED.scheduled_at,
          image = EXCLUDED.image,
          image_alt = EXCLUDED.image_alt,
          og_image = EXCLUDED.og_image,
          focal_point = EXCLUDED.focal_point,
          is_hero = EXCLUDED.is_hero,
          is_trending = EXCLUDED.is_trending,
          is_editor_pick = EXCLUDED.is_editor_pick,
          publish_date = EXCLUDED.publish_date,
          updated_at = EXCLUDED.updated_at,
          meta_title = EXCLUDED.meta_title,
          meta_description = EXCLUDED.meta_description,
          canonical_url = EXCLUDED.canonical_url,
          views = EXCLUDED.views`,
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
          art.scheduledAt || null,
          art.image || "",
          art.imageAlt || "",
          art.ogImage || art.image || "",
          art.focalPoint || "center",
          Boolean(art.isHero),
          Boolean(art.isTrending),
          Boolean(art.isEditorPick),
          art.publishDate || new Date().toISOString(),
          art.updatedAt || new Date().toISOString(),
          art.metaTitle || art.title,
          art.metaDescription || art.summary || "",
          art.canonicalUrl || "",
          art.views || 0,
          art.wpId || null,
          art.oldPath || null,
          art.seoFromWordPress !== false,
        ]
      );

      // Sync post_sections
      await pool.query("DELETE FROM post_sections WHERE post_id = $1", [art.id]);
      for (const sec of art.sections || []) {
        await pool.query(
          "INSERT INTO post_sections (post_id, section_key) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [art.id, sec]
        );
      }

      // Sync tags & post_tags
      await pool.query("DELETE FROM post_tags WHERE post_id = $1", [art.id]);
      for (const tagName of art.tags || []) {
        const cleanTag = tagName.trim();
        if (!cleanTag) continue;
        const tagSlug = cleanTag.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
        if (!tagSlug) continue;
        const tagRes = await pool.query(
          "INSERT INTO tags (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id",
          [cleanTag, tagSlug]
        );
        const tagId = tagRes.rows[0]?.id;
        if (tagId) {
          await pool.query(
            "INSERT INTO post_tags (post_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [art.id, tagId]
          );
        }
      }
    } catch (err: any) {
      console.warn("[Postgres] Mirror upsertArticle warning:", err.message);
    }
  }

  public async deleteArticle(id: string): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await pool.query("DELETE FROM posts WHERE id = $1", [id]);
    } catch (err: any) {
      console.warn("[Postgres] Mirror deleteArticle warning:", err.message);
    }
  }

  private normalizePgDate(raw: string | null | undefined): string | null {
    if (!raw || typeof raw !== "string") return null;
    const trimmed = raw.trim();
    const m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    let [, yr, mo, da] = m;
    let monthNum = Number(mo);
    let dayNum = Number(da);
    if (monthNum > 12 && dayNum <= 12) {
      // Fix legacy YYYY-DD-MM swapped dates (e.g. 2023-24-03 -> 2023-03-24)
      [monthNum, dayNum] = [dayNum, monthNum];
      mo = String(monthNum).padStart(2, "0");
      da = String(dayNum).padStart(2, "0");
    }
    if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) return null;
    const dt = new Date(`${yr}-${mo}-${da}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) return null;
    return `${yr}-${mo}-${da}`;
  }

  public async upsertCalendarEntry(entry: MovieCalendarEntry): Promise<void> {
    const pool = this.getPool();
    if (!pool) return;
    try {
      await this.ensureSchema();
      const safeDate = this.normalizePgDate(entry.releaseDate);
      await pool.query(
        `INSERT INTO calendar_entries (
          id, title, slug, release_date, region, genres, director, cast_list, description, poster_url, is_archived, wp_id, old_path
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          slug = EXCLUDED.slug,
          release_date = EXCLUDED.release_date,
          region = EXCLUDED.region,
          genres = EXCLUDED.genres,
          director = EXCLUDED.director,
          cast_list = EXCLUDED.cast_list,
          description = EXCLUDED.description,
          poster_url = EXCLUDED.poster_url,
          is_archived = EXCLUDED.is_archived`,
        [
          entry.id,
          entry.title,
          entry.slug,
          safeDate,
          entry.region || null,
          JSON.stringify(entry.genre || []),
          entry.director || "Unknown",
          JSON.stringify(entry.cast || []),
          entry.description || "",
          entry.posterUrl || "",
          Boolean(entry.isArchived),
          entry.wpId || null,
          entry.oldPath || null,
        ]
      );
    } catch (err: any) {
      console.warn("[Postgres] Mirror upsertCalendarEntry warning:", err.message);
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
        `INSERT INTO media_blobs (filename, mime_type, data_base64, size_bytes)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (filename) DO UPDATE SET
           mime_type = EXCLUDED.mime_type,
           data_base64 = EXCLUDED.data_base64,
           size_bytes = EXCLUDED.size_bytes`,
        [filename, mimeType || "image/png", buffer.toString("base64"), buffer.length]
      );
    } catch (err: any) {
      console.warn(`[Postgres] saveMediaBlob(${filename}) warning:`, err.message);
    }
  }

  public async getMediaBlob(
    filename: string
  ): Promise<{ mimeType: string; dataBase64: string; sizeBytes: number } | null> {
    const pool = this.getPool();
    if (!pool || !filename) return null;
    try {
      await this.ensureSchema();
      const res = await pool.query(
        "SELECT mime_type, data_base64, size_bytes FROM media_blobs WHERE filename = $1",
        [filename]
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        mimeType: row.mime_type,
        dataBase64: row.data_base64,
        sizeBytes: Number(row.size_bytes || 0),
      };
    } catch {
      return null;
    }
  }

  public async listMediaBlobs(): Promise<Array<{ filename: string; url: string; size: number; mtime: string }>> {
    const pool = this.getPool();
    if (!pool) return [];
    try {
      await this.ensureSchema();
      const res = await pool.query(
        "SELECT filename, size_bytes, created_at FROM media_blobs ORDER BY created_at DESC LIMIT 300"
      );
      return res.rows.map((r: any) => ({
        filename: r.filename,
        url: `/uploads/${r.filename}`,
        size: Number(r.size_bytes || 0),
        mtime: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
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
      await pool.query("DELETE FROM media_blobs WHERE filename = $1", [filename]);
    } catch {}
  }

  public async healthCheck(): Promise<{ connected: boolean; postCount?: number }> {
    const pool = this.getPool();
    if (!pool) return { connected: false };
    try {
      await this.ensureSchema();
      const res = await pool.query("SELECT COUNT(*)::int AS cnt FROM posts");
      return { connected: true, postCount: res.rows[0]?.cnt || 0 };
    } catch {
      return { connected: false };
    }
  }
}

export const postgres = new PostgresAdapter();
