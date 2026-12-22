// test/phase1.test.ts
// Comprehensive Phase 1 verification suite

import assert from "node:assert";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { DatabaseService } from "../server/db.js";
import { createPlainServer } from "../server/http.js";

async function runTests() {
  console.log("=================================================");
  console.log("🧪 Running Phase 1 Test Suite (Plain Node.js + DB)");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`❌ [FAIL] ${name}:`, err.message);
      failed++;
    }
  }

  const db = DatabaseService.getInstance();

  // Test 1: In-memory data layer initialization & indexing
  await test("Database loaded with expected collections & counts", async () => {
    const articles = db.getAllArticles();
    const calendar = db.getAllCalendar();
    const authors = db.getAuthors();
    const categories = db.getCategories();
    const redirects = db.getRedirects();

    assert(articles.length >= 1798, `Expected >= 1798 articles, got ${articles.length}`);
    assert(calendar.length >= 346, `Expected >= 346 calendar entries, got ${calendar.length}`);
    assert(authors.length === 10, `Expected 10 authors, got ${authors.length}`);
    assert(categories.length === 25, `Expected 25 categories, got ${categories.length}`);
    assert(redirects.length >= 2223, `Expected >= 2223 redirects, got ${redirects.length}`);
  });

  // Test 2: In-memory indexed lookups
  await test("Indexed lookups by slug and oldPath", async () => {
    const firstArt = db.getAllArticles()[0];
    assert(firstArt, "No articles found");

    const foundBySlug = db.getArticleBySlug(firstArt.slug);
    assert(foundBySlug, `Could not find article by slug: ${firstArt.slug}`);
    assert.strictEqual(foundBySlug.id, firstArt.id);

    if (firstArt.oldPath) {
      const redirect = db.getRedirectBySource(firstArt.oldPath);
      assert(redirect, `Redirect rule missing for oldPath: ${firstArt.oldPath}`);
      assert.strictEqual(redirect.code, 301);
    }
  });

  // Test 3: List endpoints strip heavy content
  await test("getArticles pagination excludes heavy HTML content", async () => {
    const result = db.getArticles({ page: 1, limit: 10 });
    assert.strictEqual(result.items.length, 10);
    assert.strictEqual(result.page, 1);
    assert(result.total >= 1798);

    for (const item of result.items) {
      assert.strictEqual((item as any).content, undefined, "Article list item must NOT include content HTML");
      assert(item.title, "Article must have title");
      assert(item.slug, "Article must have slug");
      assert(item.category, "Article must have category");
    }
  });

  // Test 4: Detail endpoint returns full content
  await test("getArticleBySlug returns full HTML content", async () => {
    const firstArt = db.getAllArticles()[0];
    const full = db.getArticleBySlug(firstArt.slug);
    assert(full, "Article not found");
    assert(typeof full.content === "string", "Article detail must return full HTML content");
  });

  // Test 5: Concurrent atomic writes
  await test("Concurrent atomic writes execute safely without corruption", async () => {
    const initialCount = db.getAllArticles().length;
    const promises = [];

    for (let i = 0; i < 5; i++) {
      promises.push(
        db.saveArticle({
          title: `Test Concurrent Article ${i} - ${Date.now()}`,
          category: "news",
          summary: "Concurrent test summary",
        })
      );
    }

    const created = await Promise.all(promises);
    assert.strictEqual(created.length, 5);
    assert.strictEqual(db.getAllArticles().length, initialCount + 5);

    // Clean up created test articles
    for (const art of created) {
      await db.deleteArticle(art.id);
    }
    assert.strictEqual(db.getAllArticles().length, initialCount);
  });

  // Test 6: Rolling backup creation
  await test("Rolling backup creation and verification", async () => {
    const backupPath = db.createBackup("test");
    assert(backupPath, "Backup path was not returned");
    assert(fs.existsSync(backupPath), "Backup file does not exist on disk");
    const parsed = JSON.parse(fs.readFileSync(backupPath, "utf8"));
    assert(parsed.articles && parsed.articles.length >= 1798);

    // Clean up test backup
    fs.unlinkSync(backupPath);
  });

  // Test 7: HTTP Server startup & API endpoints
  await test("HTTP Server handles Public API endpoints and 301 redirects", async () => {
    const { server } = await createPlainServer();

    await new Promise<void>((resolve) => {
      server.listen(4567, "127.0.0.1", () => resolve());
    });

    try {
      // 7a. GET /api/articles
      const resArticles = await fetch("http://127.0.0.1:4567/api/articles?limit=5");
      assert.strictEqual(resArticles.status, 200);
      const jsonArticles = await resArticles.json();
      assert.strictEqual(jsonArticles.items.length, 5);
      assert.strictEqual(jsonArticles.items[0].content, undefined);

      // 7b. GET /api/calendar
      const resCal = await fetch("http://127.0.0.1:4567/api/calendar?limit=5");
      assert.strictEqual(resCal.status, 200);
      const jsonCal = await resCal.json();
      assert.strictEqual(jsonCal.items.length, 5);

      // 7c. GET /robots.txt
      const resRobots = await fetch("http://127.0.0.1:4567/robots.txt");
      assert.strictEqual(resRobots.status, 200);
      const textRobots = await resRobots.text();
      assert(textRobots.includes("Sitemap: https://planetoffilms.com/sitemap.xml"));

      // 7d. GET /sitemap.xml
      const resSitemap = await fetch("http://127.0.0.1:4567/sitemap.xml");
      assert.strictEqual(resSitemap.status, 200);
      const textSitemap = await resSitemap.text();
      assert(textSitemap.includes("<urlset"));

      // 7e. Legacy WordPress 301 redirect
      const firstRedirect = db.getRedirects()[0];
      if (firstRedirect) {
        const resRedirect = await fetch(`http://127.0.0.1:4567${firstRedirect.sourcePath}`, {
          redirect: "manual",
        });
        assert.strictEqual(resRedirect.status, 301);
        assert.strictEqual(resRedirect.headers.get("location"), firstRedirect.targetPath);
      }

      // 7f. POST /api/translate validation & batch translation contract
      const trEn = await fetch("http://127.0.0.1:4567/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLang: "en", texts: ["Hello Cinema"] }),
      });
      assert.strictEqual(trEn.status, 200);
      const trEnData = await trEn.json();
      assert.deepStrictEqual(trEnData.translations, ["Hello Cinema"]);

      const trBad = await fetch("http://127.0.0.1:4567/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLang: "xx", texts: ["Hello"] }),
      });
      assert.strictEqual(trBad.status, 400);

      const trHi = await fetch("http://127.0.0.1:4567/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLang: "hi", texts: ["Latest Film News"] }),
      });
      assert.strictEqual(trHi.status, 200);
      const trHiData = await trHi.json();
      assert(Array.isArray(trHiData.translations) && trHiData.translations.length === 1);
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  console.log("\n=================================================");
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log("=================================================\n");

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
