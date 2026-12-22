// scripts/migrate-to-mysql.ts
// Idempotent importer migrating database-db.new.json & admin-users.json
// into Hostinger MySQL / MariaDB using safe `pof_` table prefixes.
// Existing WordPress `wp_*` tables in the same database are NEVER modified.
//
// Usage:
//   MYSQL_URL="mysql://user:pass@host:3306/dbname" npm run db:migrate:mysql
// OR using .env variables:
//   DB_HOST=... DB_PORT=3306 DB_NAME=... DB_USER=... DB_PASSWORD=... npm run db:migrate:mysql

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { mysqlDb } from "../server/mysql.js";
import { adminUsers } from "../server/adminApi.js";

async function runMigration() {
  if (!mysqlDb.isEnabled()) {
    console.error("ERROR: MySQL connection variables are required.");
    console.error(
      'Set either MYSQL_URL="mysql://user:pass@host:3306/dbname" OR DB_HOST + DB_NAME + DB_USER + DB_PASSWORD in .env'
    );
    process.exit(1);
  }

  const dbPath = path.resolve(
    process.cwd(),
    process.env.DB_FILE || "database-db.new.json"
  );
  if (!fs.existsSync(dbPath)) {
    console.error(`ERROR: Database file not found at ${dbPath}`);
    process.exit(1);
  }

  console.log("==================================================");
  console.log("Planet of Films - MySQL / MariaDB Data Migration");
  console.log("Table prefix: pof_* (WordPress wp_* untouched)");
  console.log("==================================================");

  const schemaOk = await mysqlDb.ensureSchema();
  if (!schemaOk) {
    console.error("ERROR: Failed to connect or initialize MySQL schema.");
    process.exit(1);
  }

  const pool = mysqlDb.getPool()!;
  const raw = JSON.parse(
    fs.readFileSync(dbPath, "utf8").replace(/^\uFEFF/, "")
  );

  // 1. Migrate Admin / CMS Users (both relational table and cms_admin_users KV)
  const users = Array.from(adminUsers.values());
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
  console.log(`[Migrate] Migrated ${users.length} CMS user accounts.`);

  // 2. Migrate Articles / Posts (+ sections & tags)
  const articles = raw.articles || [];
  let artCount = 0;
  for (const art of articles) {
    await mysqlDb.upsertArticle(art);
    artCount++;
    if (artCount % 200 === 0) {
      console.log(`  ...migrated ${artCount}/${articles.length} posts`);
    }
  }
  console.log(`[Migrate] Migrated ${artCount} posts (+ sections & tags).`);

  // 3. Migrate Movie Calendar
  const calendar = raw.calendar || [];
  let calCount = 0;
  for (const mov of calendar) {
    await mysqlDb.upsertCalendarEntry(mov);
    calCount++;
    if (calCount % 100 === 0) {
      console.log(`  ...migrated ${calCount}/${calendar.length} movies`);
    }
  }
  console.log(`[Migrate] Migrated ${calCount} movie calendar entries.`);

  // 4. Migrate full dynamic CMS state (exact parity with Postgres hydration)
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
    auditLogs: raw.auditLogs || [],
  });

  if (raw.analytics) {
    await mysqlDb.saveKv("cms_analytics_state", raw.analytics);
  }
  if (Array.isArray(raw.redirects) && raw.redirects.length > 0) {
    await mysqlDb.saveKv("cms_custom_redirects", raw.redirects);
  }
  await mysqlDb.saveKv("deleted_article_ids", []);

  console.log(
    `[Migrate] Migrated dynamic CMS state (OTT: ${(raw.ottListings || []).length}, Stories: ${(raw.webStories || []).length}, Authors: ${(raw.authors || []).length}, Redirects: ${(raw.redirects || []).length}, Subscribers: ${(raw.subscribers || []).length}).`
  );

  console.log("==================================================");
  console.log("MySQL Migration Completed Successfully!");
  console.log("==================================================");
  await pool.end();
}

runMigration().catch((err) => {
  console.error("MySQL Migration error:", err);
  process.exit(1);
});
