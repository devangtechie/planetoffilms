// test/phase3.test.ts
// Phase 3 verification suite: Frontend Integration, Subcategories, Calendar 6 Regions, Bulk Gap Editor

import assert from "node:assert";
import { createPlainServer } from "../server/http.js";
import { DatabaseService } from "../server/db.js";
import { ALL_WP_CATEGORY_OPTIONS, matchesWpCategoryFilter } from "../src/lib/wpCategories.js";

async function runTests() {
  console.log("=================================================");
  console.log("🧪 Running Phase 3 Test Suite (Frontend & UI Data Flow)");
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

  const { server } = await createPlainServer();
  const db = DatabaseService.getInstance();

  await new Promise<void>((resolve) => {
    server.listen(4569, "127.0.0.1", () => resolve());
  });

  try {
    // 1. Movie Calendar 6-Region Classification test
    await test("Movie Calendar API filters across all 6 regions", async () => {
      const regions = ["usa", "india", "south-india", "europe", "east-asia", "world"];

      for (const reg of regions) {
        const res = await fetch(`http://127.0.0.1:4569/api/calendar?region=${reg}`);
        assert.strictEqual(res.status, 200);
        const data = await res.json();
        assert(Array.isArray(data.items), `Expected items array for region: ${reg}`);
        for (const item of data.items) {
          assert.strictEqual(item.region, reg, `Item region ${item.region} must match requested: ${reg}`);
        }
      }
    });

    // 2. Multimedia endpoints: Web Stories and OTT Listings
    await test("Multimedia APIs return Web Stories and OTT Listings", async () => {
      const resStories = await fetch("http://127.0.0.1:4569/api/web-stories");
      assert.strictEqual(resStories.status, 200);
      const stories = await resStories.json();
      assert.strictEqual(stories.length, 59, "Expected 59 Google Web Stories");

      const resOtt = await fetch("http://127.0.0.1:4569/api/ott-listings");
      assert.strictEqual(resOtt.status, 200);
      const ott = await resOtt.json();
      assert(ott.length >= 5, "Expected at least 5 OTT Listings");
      assert(ott[0].platforms && ott[0].platforms.length > 0, "OTT listing must have platforms");
    });

    // 3. News Subcategories handling
    await test("News Subcategories API filtering and empty section resilience", async () => {
      // 3a. Hollywood news
      const resHwood = await fetch("http://127.0.0.1:4569/api/articles?category=news&search=hollywood");
      assert.strictEqual(resHwood.status, 200);
      const dataHwood = await resHwood.json();
      assert(dataHwood.items.length > 0, "Expected Hollywood news articles");

      // 3b. Empty / newly initialized section (e.g. Europe) returns 0 gracefully without error
      const resEurope = await fetch("http://127.0.0.1:4569/api/articles?category=news&subcategory=europe");
      assert.strictEqual(resEurope.status, 200);
      const dataEurope = await resEurope.json();
      assert(Array.isArray(dataEurope.items));
      assert.strictEqual(dataEurope.items.length, 0, "Empty section must return 0 items without throwing error");
    });

    // 4. Calendar Bulk Update API (Data Gap Tool)
    await test("Calendar Bulk Update sets missing region and date in atomic transaction", async () => {
      const allMovies = db.getAllCalendar();
      const testMovie = allMovies.find((m) => !m.region) || allMovies[0];

      const loginRes = await fetch("http://127.0.0.1:4569/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "admin", password: "admin@123" }),
      });
      const { csrfToken } = await loginRes.json();
      const sessionCookie = loginRes.headers.get("set-cookie")?.split(";")[0] || "";

      const bulkRes = await fetch("http://127.0.0.1:4569/api/admin/calendar/bulk-update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          updates: [
            { id: testMovie.id, region: "east-asia", releaseDate: "2026-11-20" },
          ],
        }),
      });

      assert.strictEqual(bulkRes.status, 200);
      const bulkResult = await bulkRes.json();
      assert.strictEqual(bulkResult.modifiedCount, 1);

      const updated = db.getMovieById(testMovie.id);
      assert.strictEqual(updated?.region, "east-asia");
      assert.strictEqual(updated?.releaseDate, "2026-11-20");
    });

    // 5. Author Profile Management
    await test("Author Profile Update modifies bio and avatar for editorial writers", async () => {
      const authors = db.getAuthors();
      const secondAuthor = authors[1];

      const loginRes = await fetch("http://127.0.0.1:4569/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "admin", password: "admin@123" }),
      });
      const { csrfToken } = await loginRes.json();
      const sessionCookie = loginRes.headers.get("set-cookie")?.split(";")[0] || "";

      const res = await fetch(`http://127.0.0.1:4569/api/admin/authors/${secondAuthor.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          bio: "Senior International Film Correspondent covering Asian cinema and trade.",
          avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150",
          role: "Senior International Editor",
        }),
      });

      assert.strictEqual(res.status, 200);
      const updated = await res.json();
      assert.strictEqual(updated.bio, "Senior International Film Correspondent covering Asian cinema and trade.");
      assert.strictEqual(updated.role, "Senior International Editor");
    });

    // 6. All 25 WordPress Categories & Filter Matching
    await test("All 25 WordPress categories map to post editor options & website filters", async () => {
      const requiredNames = [
        "POF Features",
        "In Depth",
        "Special Feature",
        "Top Feature",
        "POF Movie Analysis",
        "Festival and Awards",
        "Film Reviews",
        "Movie Analysis",
        "Special Mention",
        "This Friday",
        "What to Watch",
        "POF News",
        "Bollywood News",
        "Hollywood News",
        "Most Popular",
        "Regional Cinema News",
        "South Indian Cinema News",
        "Top News",
        "Trending",
        "World Cinema News",
        "POF Trade",
        "Box Office",
        "Top Trade News",
        "top5agathachristie",
        "Uncategorized",
      ];
      assert.strictEqual(ALL_WP_CATEGORY_OPTIONS.length, 25, "Expected exact 25 WP category options");
      for (const name of requiredNames) {
        assert(
          ALL_WP_CATEGORY_OPTIONS.some((opt) => opt.name === name),
          `Missing WP category option: ${name}`
        );
        const mockArt: any = {
          id: "test_cat",
          title: "Sample Film Story",
          summary: "Summary",
          category: "news",
          subcategory: name,
          wpCategories: [name],
          tags: [],
        };
        assert.strictEqual(matchesWpCategoryFilter(mockArt, name), true, `Filter match failed for ${name}`);
      }
    });

  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }

  console.log("\n=================================================");
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log("=================================================\n");

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
