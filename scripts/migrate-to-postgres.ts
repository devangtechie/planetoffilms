// scripts/migrate-to-postgres.ts
// One-time / idempotent importer migrating database-db.new.json and admin-users.json
// into PostgreSQL using db/schema.sql.
// Usage: DATABASE_URL="postgres://..." npm run db:migrate

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { postgres } from "../server/postgres.js";
import { adminUsers } from "../server/adminApi.js";

async function runMigration() {
  if (!process.env.DATABASE_URL) {
    console.error("ERROR: DATABASE_URL environment variable is required.");
    console.error('Example: DATABASE_URL="postgres://pof_admin:pof_strong_password_change_me@localhost:5432/planetoffilms" npm run db:migrate');
    process.exit(1);
  }

  const dbPath = path.resolve(process.cwd(), process.env.DB_FILE || "database-db.new.json");
  if (!fs.existsSync(dbPath)) {
    console.error(`ERROR: Database file not found at ${dbPath}`);
    process.exit(1);
  }

  console.log("==================================================");
  console.log("Planet of Films - PostgreSQL Data Migration");
  console.log("==================================================");

  const schemaOk = await postgres.ensureSchema();
  if (!schemaOk) {
    console.error("ERROR: Failed to initialize PostgreSQL schema.");
    process.exit(1);
  }

  const pool = postgres.getPool()!;
  const raw = JSON.parse(fs.readFileSync(dbPath, "utf8").replace(/^\uFEFF/, ""));

  // 1. Migrate Admin / CMS Users
  const users = Array.from(adminUsers.values());
  for (const u of users) {
    await pool.query(
      `INSERT INTO users (id, email, name, password_hash, role, author_id, active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (email) DO UPDATE SET
         name = EXCLUDED.name,
         role = EXCLUDED.role,
         password_hash = EXCLUDED.password_hash`,
      [u.id, u.email.toLowerCase(), u.name || u.email.split("@")[0], u.passwordHash, u.role, u.authorId || "auth_1"]
    );
  }
  console.log(`[Migrate] Migrated ${users.length} CMS user accounts.`);

  // 2. Migrate Categories
  const categories = raw.categories || [];
  for (const c of categories) {
    await pool.query(
      `INSERT INTO categories (name, slug, parent_id)
       VALUES ($1, $2, NULL)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name`,
      [c.name, c.slug]
    );
  }
  console.log(`[Migrate] Migrated ${categories.length} categories.`);

  // 3. Migrate Articles / Posts (including tags & sections)
  const articles = raw.articles || [];
  let artCount = 0;
  for (const art of articles) {
    await postgres.upsertArticle(art);
    artCount++;
    if (artCount % 200 === 0) {
      console.log(`  ...migrated ${artCount}/${articles.length} posts`);
    }
  }
  console.log(`[Migrate] Migrated ${artCount} posts (+ tags & section mappings).`);

  // 4. Migrate Movie Calendar
  const calendar = raw.calendar || [];
  for (const mov of calendar) {
    await postgres.upsertCalendarEntry(mov);
  }
  console.log(`[Migrate] Migrated ${calendar.length} movie calendar entries.`);

  // 5. Migrate Polls
  const polls = raw.polls || [];
  for (const p of polls) {
    await pool.query(
      `INSERT INTO polls (id, question, options, status, start_date, end_date, total_votes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         question = EXCLUDED.question,
         options = EXCLUDED.options,
         status = EXCLUDED.status,
         total_votes = EXCLUDED.total_votes`,
      [p.id, p.question, JSON.stringify(p.options || []), p.status || "active", p.startDate, p.endDate, p.totalVotes || 0]
    );
  }
  console.log(`[Migrate] Migrated ${polls.length} polls.`);

  // 6. Migrate Redirects
  const redirects = raw.redirects || [];
  for (const r of redirects) {
    if (!r.sourcePath || !r.targetPath) continue;
    await pool.query(
      `INSERT INTO redirects (source_path, target_path, code)
       VALUES ($1, $2, $3)
       ON CONFLICT (source_path) DO UPDATE SET target_path = EXCLUDED.target_path, code = EXCLUDED.code`,
      [r.sourcePath, r.targetPath, r.code || 301]
    );
  }
  console.log(`[Migrate] Migrated ${redirects.length} 301 redirects.`);

  // 7. Migrate Post Templates, Menus, Homepage Sections, Festivals
  for (const tpl of raw.postTemplates || []) {
    await pool.query(
      `INSERT INTO post_templates (id, name, post_type, description, default_category, default_subcategory, default_sections, placeholder_html, default_tags)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, placeholder_html = EXCLUDED.placeholder_html`,
      [
        tpl.id, tpl.name, tpl.postType, tpl.description || "", tpl.defaultCategory,
        tpl.defaultSubcategory || null, JSON.stringify(tpl.defaultSections || []),
        tpl.placeholderHtml || "", JSON.stringify(tpl.defaultTags || []),
      ]
    );
  }

  for (const m of raw.menus || []) {
    await pool.query(
      `INSERT INTO menus (id, label, target, location, sort_order, visible)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label, target = EXCLUDED.target, visible = EXCLUDED.visible`,
      [m.id, m.label, m.target, m.location, m.order || 0, m.visible !== false]
    );
  }

  for (const s of raw.homepageSections || []) {
    await pool.query(
      `INSERT INTO homepage_sections (id, section_key, title, subtitle, enabled, sort_order, max_items, source_category)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (section_key) DO UPDATE SET title = EXCLUDED.title, enabled = EXCLUDED.enabled, max_items = EXCLUDED.max_items`,
      [s.id, s.key, s.title, s.subtitle || "", s.enabled !== false, s.order || 0, s.maxItems || 6, s.sourceCategory || null]
    );
  }

  for (const f of raw.festivalsAwards || []) {
    await pool.query(
      `INSERT INTO festivals_awards (id, name, dates, location, category, top_award, status, event_year)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status`,
      [f.id, f.name, f.dates, f.location, f.category, f.topAward || "", f.status || "Upcoming", f.year || 2026]
    );
  }

  console.log("==================================================");
  console.log("PostgreSQL Migration Completed Successfully!");
  console.log("==================================================");
  await pool.end();
}

runMigration().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
