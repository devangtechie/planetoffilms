// test/phase4.test.ts
// Phase 4 verification suite: Lightweight SEO Injection, JSON-LD, 301 Engine, Real 404, Migration & Scripts

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { createPlainServer } from "../server/http.js";
import { DatabaseService } from "../server/db.js";
import { extractAllImageUrls } from "../scripts/download-images.js";
import { auditAndFixLinks } from "../scripts/check-links.js";
import { runMigrationCheck } from "../scripts/migration-check.js";

async function runTests() {
  console.log("=================================================");
  console.log("🧪 Running Phase 4 Test Suite (SEO, HTML Injection, 301s, Migration)");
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

  // Ensure production mode for SEO injection test
  process.env.NODE_ENV = "production";

  const { server } = await createPlainServer({ isProd: true });
  const db = DatabaseService.getInstance();

  const TEST_PORT = 4571;
  await new Promise<void>((resolve) => {
    server.listen(TEST_PORT, "127.0.0.1", () => resolve());
  });

  try {
    // 1. Home Page SEO & JSON-LD
    await test("Home page returns HTTP 200 with server-injected SEO, WebSite & Organization JSON-LD", async () => {
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/`);
      assert.strictEqual(res.status, 200);
      assert(res.headers.get("content-type")?.includes("text/html"));

      const html = await res.text();
      assert(html.includes("<title>Planet of Films"), "Expected site title in HTML");
      assert(html.includes('<meta name="description"'), "Expected meta description");
      assert(html.includes('<meta property="og:site_name" content="Planet of Films"'), "Expected og:site_name");
      assert(html.includes('"@type":"WebSite"') || html.includes('"@type": "WebSite"'), "Expected WebSite JSON-LD");
      assert(html.includes('"@type":"Organization"') || html.includes('"@type": "Organization"'), "Expected Organization JSON-LD");
      assert(html.includes("window.__INITIAL_DATA__"), "Expected initial data embed");
    });

    // 2. Article Detail Page SEO & NewsArticle JSON-LD
    await test("Article route returns HTTP 200 with NewsArticle and BreadcrumbList JSON-LD", async () => {
      const articles = db.getArticles({ limit: 1 }).items;
      assert(articles.length > 0, "Need at least one article to test");
      const sample = articles[0];

      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/${sample.category}/${sample.slug}`);
      assert.strictEqual(res.status, 200);

      const html = await res.text();
      assert(html.includes(sample.title.slice(0, 20)), "Expected article title in head title");
      assert(html.includes('"@type":"NewsArticle"') || html.includes('"@type": "NewsArticle"'), "Expected NewsArticle JSON-LD");
      assert(html.includes('"@type":"BreadcrumbList"') || html.includes('"@type": "BreadcrumbList"'), "Expected BreadcrumbList JSON-LD");
      assert(html.includes('<meta property="og:type" content="article"'), "Expected og:type article");
    });

    // 3. Movie Calendar Detail SEO & Movie JSON-LD
    await test("Movie Calendar route returns HTTP 200 with Movie JSON-LD schema", async () => {
      const movies = db.getCalendar({ limit: 1 }).items;
      assert(movies.length > 0, "Need at least one movie to test");
      const sample = movies[0];

      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/movie-calendar/${sample.slug}`);
      assert.strictEqual(res.status, 200);

      const html = await res.text();
      assert(html.includes(sample.title.slice(0, 20)), "Expected movie title in head title");
      assert(html.includes('"@type":"Movie"') || html.includes('"@type": "Movie"'), "Expected Movie JSON-LD");
    });

    // 4. Real HTTP 404 for unknown paths
    await test("Non-existent route returns real HTTP 404 with injected 404 HTML", async () => {
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/non-existent-super-random-slug-99999`);
      assert.strictEqual(res.status, 404, "Server must return real 404 status code");

      const html = await res.text();
      assert(html.includes("Page Not Found (404)"), "Expected 404 title in HTML");
    });

    // 5. 301 Redirect Engine for legacy WordPress paths
    await test("Legacy WordPress paths trigger HTTP 301 with Cache-Control headers", async () => {
      const redirects = db.getRedirects();
      assert(redirects.length > 0, "Expected existing redirects");
      const sample = redirects[0];

      const res = await fetch(`http://127.0.0.1:${TEST_PORT}${sample.sourcePath}`, {
        redirect: "manual",
      });
      assert.strictEqual(res.status, 301, "Expected 301 status");
      assert.strictEqual(res.headers.get("location"), sample.targetPath, "Expected target location");
      assert(res.headers.get("cache-control")?.includes("max-age=31536000"), "Expected long-term 301 caching");
    });

    // 6. Image Downloader Extraction Unit Test
    await test("extractAllImageUrls correctly parses WordPress uploads", async () => {
      const mockDb = {
        articles: [
          {
            image: "https://planetoffilms.com/wp-content/uploads/2024/05/hero.jpg",
            content: '<p>Hello <img src="https://planetoffilms.com/wp-content/uploads/2024/05/inline.png" /></p>',
          },
        ],
        calendar: [
          { posterUrl: "https://planetoffilms.com/wp-content/uploads/2024/06/poster.jpg" },
        ],
        webStories: [],
        authors: [],
        pages: [],
      };

      const jobs = extractAllImageUrls(mockDb);
      assert.strictEqual(jobs.size, 3, "Expected 3 unique extracted images");
      assert(jobs.has("https://planetoffilms.com/wp-content/uploads/2024/05/hero.jpg"));
      assert(jobs.has("https://planetoffilms.com/wp-content/uploads/2024/05/inline.png"));
      assert(jobs.has("https://planetoffilms.com/wp-content/uploads/2024/06/poster.jpg"));
    });

    // 7. Internal Link Audit Unit Test
    await test("auditAndFixLinks generates report and detects WordPress link structures", async () => {
      const report = auditAndFixLinks({ fix: false });
      assert(report.totalArticlesScanned > 0, "Expected scanned articles");
      assert(typeof report.totalInternalLinksFound === "number");
      assert(typeof report.brokenLinksCount === "number");
    });

    // 8. Migration Audit Crawler Verification
    await test("Migration Audit Crawler tests sample routes and returns valid report", async () => {
      // Test 5 sample legacy redirect paths against our test server
      const sampleRedirects = db.getRedirects().slice(0, 5).map((r) => r.sourcePath);
      const report = await runMigrationCheck({
        host: `http://127.0.0.1:${TEST_PORT}`,
        paths: sampleRedirects,
        concurrency: 2,
      });

      assert.strictEqual(report.totalUrlsChecked, 5);
      assert(report.passedCount > 0, "Sample migration routes should pass");
    });

    // 9. Auto-SEO Generation & Dynamic Sitemap Update Verification
    await test("Auto-SEO generates metadata from content and Auto-Sitemap excludes drafts & includes published", async () => {
      const draftArt = await db.saveArticle({
        title: `Hidden Draft Movie ${Date.now()}`,
        category: "news",
        status: "draft",
        content: "<p>This is an internal draft about Christopher Nolan.</p>",
      });
      const pubArt = await db.saveArticle({
        title: `Salman Khan Upcoming Thriller Announced`,
        subHeadline: `Action blockbuster set for Diwali theatrical release`,
        category: "news",
        subcategory: "Bollywood",
        status: "published",
        content: "<p>Salman Khan and director Sajid Nadiadwala reunite for a high-octane theatrical thriller in Mumbai. Shooting begins next month with an ensemble Bollywood cast.</p>",
      });

      try {
        assert(pubArt.metaDescription.includes("Salman Khan") || pubArt.metaDescription.includes("Action blockbuster"), "Expected auto metaDescription from topic/content");
        assert(pubArt.tags.length > 0, "Expected auto-extracted tags from content");

        const sitemapRes = await fetch(`http://127.0.0.1:${TEST_PORT}/sitemap.xml`);
        assert.strictEqual(sitemapRes.status, 200);
        const sitemapXml = await sitemapRes.text();
        assert(sitemapXml.includes(pubArt.slug), "Published post must appear in /sitemap.xml automatically");
        assert(!sitemapXml.includes(draftArt.slug), "Draft post must NOT appear in /sitemap.xml");

        const newsSitemapRes = await fetch(`http://127.0.0.1:${TEST_PORT}/news-sitemap.xml`);
        assert.strictEqual(newsSitemapRes.status, 200);
        const newsXml = await newsSitemapRes.text();
        assert(newsXml.includes(pubArt.slug), "Published post must appear in /news-sitemap.xml automatically");

        // Verify /sitemap_index.xml, /post-sitemap.xml, and automatic individual /post-sitemap/:slug.xml
        const indexRes = await fetch(`http://127.0.0.1:${TEST_PORT}/sitemap_index.xml`);
        assert.strictEqual(indexRes.status, 200);
        const indexXml = await indexRes.text();
        assert(indexXml.includes("<sitemapindex"), "Sitemap index XML must contain <sitemapindex>");
        assert(indexXml.includes("post-sitemap.xml"), "Sitemap index must reference post-sitemap.xml");

        const postsXmlRes = await fetch(`http://127.0.0.1:${TEST_PORT}/post-sitemap.xml`);
        assert.strictEqual(postsXmlRes.status, 200);
        const postsXml = await postsXmlRes.text();
        assert(postsXml.includes(pubArt.slug), "Published post must appear in /post-sitemap.xml");
        assert(!postsXml.includes(draftArt.slug), "Draft post must NOT appear in /post-sitemap.xml");

        const singleRes = await fetch(`http://127.0.0.1:${TEST_PORT}/post-sitemap/${encodeURIComponent(pubArt.slug)}.xml`);
        assert.strictEqual(singleRes.status, 200);
        const singleXml = await singleRes.text();
        assert(singleXml.includes("<urlset") && singleXml.includes(pubArt.slug), "Individual post sitemap must contain <urlset> and post slug");

        const draftSingleRes = await fetch(`http://127.0.0.1:${TEST_PORT}/post-sitemap/${encodeURIComponent(draftArt.slug)}.xml`);
        assert.strictEqual(draftSingleRes.status, 404);

        const summary = db.getSitemapSummary();
        assert.strictEqual(summary.state.lastPostSlug, pubArt.slug, "Sitemap state should track newest published post slug automatically");
        const regen = await db.regenerateSitemaps("Test Manual Generate", "admin@planetoffilms.com");
        assert(regen.state.totalUrls > 0, "Manual regenerate should return positive totalUrls");
      } finally {
        await db.deleteArticle(draftArt.id);
        await db.deleteArticle(pubArt.id);
      }
    });
  } finally {
    server.close();
  }

  console.log("\n=================================================");
  console.log(`Phase 4 Test Results: ${passed} passed, ${failed} failed`);
  console.log("=================================================\n");

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test runner error:", err);
  process.exit(1);
});
