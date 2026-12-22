// test/phase2.test.ts
// Comprehensive Phase 2 verification suite (Auth, Security, Admin CMS CRUD, Media, Sanitization)

import assert from "node:assert";
import { hashPassword, verifyPassword, signSession, verifySession, checkLoginRateLimit, recordFailedLogin, resetLoginAttempts } from "../server/auth.js";
import { sanitizeHtml } from "../server/sanitize.js";
import { createPlainServer } from "../server/http.js";
import { DatabaseService } from "../server/db.js";

async function runTests() {
  console.log("=================================================");
  console.log("🧪 Running Phase 2 Test Suite (Auth & Admin API)");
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

  // 1. Password hashing via crypto.scrypt
  await test("crypto.scrypt password hashing and timing-safe verification", async () => {
    const plain = "PlanetFilmsSecurePassword#2026";
    const hash = await hashPassword(plain);

    assert(hash.includes(":"), "Hash format must be 'salt:key'");
    const [salt, key] = hash.split(":");
    assert.strictEqual(salt.length, 32, "Salt must be 16 bytes hex (32 chars)");
    assert.strictEqual(key.length, 128, "Key must be 64 bytes hex (128 chars)");

    const isMatch = await verifyPassword(plain, hash);
    assert.strictEqual(isMatch, true, "Valid password must verify true");

    const isFalse = await verifyPassword("WrongPassword123", hash);
    assert.strictEqual(isFalse, false, "Invalid password must verify false");
  });

  // 2. Cryptographic session signing and verification
  await test("HMAC session signing, expiration, and tampering defense", async () => {
    const session = {
      userId: "u123",
      email: "admin@planetoffilms.com",
      role: "superadmin",
      csrfToken: "csrf_token_abc_123",
      expiresAt: Date.now() + 60000,
    };

    const token = signSession(session);
    assert(token.includes("."), "Signed session must be payload.signature");

    const verified = verifySession(token);
    assert(verified, "Valid token must verify");
    assert.strictEqual(verified.email, session.email);
    assert.strictEqual(verified.csrfToken, session.csrfToken);

    // Tampered token test
    const tampered = token.slice(0, -3) + "xyz";
    assert.strictEqual(verifySession(tampered), null, "Tampered signature must be rejected");

    // Expired token test
    const expiredSession = { ...session, expiresAt: Date.now() - 1000 };
    const expiredToken = signSession(expiredSession);
    assert.strictEqual(verifySession(expiredToken), null, "Expired session must return null");
  });

  // 3. HTML Sanitization allow-list
  await test("HTML Sanitizer strips malicious tags, script injection, and on* handlers", async () => {
    const maliciousHtml = `
      <p>Clean paragraph with <strong>bold</strong> and <a href="https://example.com" target="_blank">link</a></p>
      <script>alert('xss');</script>
      <img src="https://img.com/p.jpg" onerror="alert(1)" onload="evil()" />
      <a href="javascript:stealCookies()">Click me</a>
      <iframe src="https://evil-site.com/hack"></iframe>
      <iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>
    `;

    const clean = sanitizeHtml(maliciousHtml);

    assert(!clean.includes("<script>"), "Must strip <script>");
    assert(!clean.includes("alert("), "Must strip script contents");
    assert(!clean.includes("onerror"), "Must strip onerror handler");
    assert(!clean.includes("onload"), "Must strip onload handler");
    assert(!clean.includes("javascript:"), "Must strip javascript: URI");
    assert(!clean.includes("evil-site.com"), "Must strip unauthorized iframe domain");
    assert(clean.includes("youtube.com"), "Must allow whitelisted YouTube iframe");
    assert(clean.includes("<p>"), "Must preserve safe <p>");
    assert(clean.includes("<strong>"), "Must preserve safe <strong>");
    assert(clean.includes('rel="noopener noreferrer"'), "Must inject safe rel on target='_blank'");

    // Preserve MS Word alignment, text color & 30% wrapped images while stripping CSS expression attacks
    const wordHtml = `<p style="text-align: center;"><span style="color: #C5A059;">Gold Title</span></p><img src="/uploads/sample.avif" alt="Cinema Poster" class="pof-img-left" data-align="left" data-width="30" style="float: left; width: 30%;" /><div style="background: expression(alert(1))">Bad</div>`;
    const wordClean = sanitizeHtml(wordHtml);
    assert(wordClean.includes("text-align: center"), "Must preserve paragraph alignment style");
    assert(wordClean.includes("color: #C5A059"), "Must preserve span text color");
    assert(wordClean.includes("float: left; width: 30%"), "Must preserve 30% image float style");
    assert(wordClean.includes('alt="Cinema Poster"'), "Must preserve alt text");
    assert(!wordClean.includes("expression("), "Must strip dangerous CSS expression()");
  });

  // 4. Login rate limiting
  await test("Login rate limiter blocks IP after 5 consecutive failed attempts", async () => {
    const testIp = "192.168.1.99";
    resetLoginAttempts(testIp);

    for (let i = 0; i < 5; i++) {
      const check = checkLoginRateLimit(testIp);
      assert.strictEqual(check.allowed, true);
      recordFailedLogin(testIp);
    }

    // 6th attempt should be blocked
    const blocked = checkLoginRateLimit(testIp);
    assert.strictEqual(blocked.allowed, false, "6th attempt must be blocked");
    assert(blocked.retryAfterSec && blocked.retryAfterSec > 0);

    resetLoginAttempts(testIp);
  });

  // 5. HTTP Admin Server Auth, CSRF, and full CRUD
  await test("HTTP Admin API: Auth Guard, CSRF, Article CRUD, and Calendar Bulk Edit", async () => {
    const { server } = await createPlainServer();
    const db = DatabaseService.getInstance();

    await new Promise<void>((resolve) => {
      server.listen(4568, "127.0.0.1", () => resolve());
    });

    try {
      // 5a. Unauthenticated access should be rejected with 401
      const unauthRes = await fetch("http://127.0.0.1:4568/api/admin/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Unauthorized Article" }),
      });
      assert.strictEqual(unauthRes.status, 401, "Unauthenticated POST to /api/admin/articles must return 401");

      // 5b. Login with short username + new password (username: admin / password: admin@123)
      const loginRes = await fetch("http://127.0.0.1:4568/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "admin", password: "admin@123" }),
      });
      assert.strictEqual(loginRes.status, 200, "Valid login must return 200");
      const loginData = await loginRes.json();
      assert(loginData.csrfToken, "Login must return CSRF token");

      const cookieHeader = loginRes.headers.get("set-cookie") || "";
      assert(cookieHeader.includes("pof_admin_session="), "Login must set session cookie");
      const sessionCookie = cookieHeader.split(";")[0];

      // 5c. Mutating request without CSRF token should return 403 Forbidden
      const noCsrfRes = await fetch("http://127.0.0.1:4568/api/admin/articles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
        },
        body: JSON.stringify({ title: "No CSRF Article" }),
      });
      assert.strictEqual(noCsrfRes.status, 403, "Mutating request without CSRF must return 403");

      // 5d. Authorized Article Creation with CSRF
      const createRes = await fetch("http://127.0.0.1:4568/api/admin/articles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          title: "Admin Test Article 2026",
          category: "trade",
          summary: "Summary for admin test",
          content: "<p>Admin content <script>evil()</script></p>",
        }),
      });
      assert.strictEqual(createRes.status, 201, "Article creation must return 201");
      const createdArt = await createRes.json();
      assert(createdArt.id, "Article must have an ID");
      assert(!createdArt.content.includes("<script>"), "Article HTML must be sanitized");

      // 5e. Article Update
      const updateRes = await fetch(`http://127.0.0.1:4568/api/admin/articles/${createdArt.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({ title: "Updated Admin Test Article" }),
      });
      assert.strictEqual(updateRes.status, 200);
      const updatedArt = await updateRes.json();
      assert.strictEqual(updatedArt.title, "Updated Admin Test Article");

      // 5f. Author Update (Avatar and Bio)
      const authors = db.getAuthors();
      const firstAuthor = authors[0];
      const authorUpdateRes = await fetch(`http://127.0.0.1:4568/api/admin/authors/${firstAuthor.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          bio: "Updated Chief Film Critic bio for Phase 2.",
          avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200",
        }),
      });
      assert.strictEqual(authorUpdateRes.status, 200);
      const updatedAuthor = await authorUpdateRes.json();
      assert.strictEqual(updatedAuthor.bio, "Updated Chief Film Critic bio for Phase 2.");

      // 5g. Movie Calendar Bulk Update
      const movies = db.getAllCalendar();
      const testMovie = movies[0];
      const bulkRes = await fetch("http://127.0.0.1:4568/api/admin/calendar/bulk-update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          updates: [
            { id: testMovie.id, region: "usa", genre: ["Sci-Fi", "Drama"] },
          ],
        }),
      });
      assert.strictEqual(bulkRes.status, 200);
      const bulkResult = await bulkRes.json();
      assert.strictEqual(bulkResult.modifiedCount, 1);
      const verifiedMovie = db.getMovieById(testMovie.id);
      assert.strictEqual(verifiedMovie?.region, "usa");

      // 5h. Article Delete
      const deleteRes = await fetch(`http://127.0.0.1:4568/api/admin/articles/${createdArt.id}`, {
        method: "DELETE",
        headers: {
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
      });
      assert.strictEqual(deleteRes.status, 200);

      // 5i. Verify Audit Log recorded the operations
      const logsRes = await fetch("http://127.0.0.1:4568/api/admin/audit-logs", {
        headers: { "Cookie": sessionCookie },
      });
      assert.strictEqual(logsRes.status, 200);
      const logs = await logsRes.json();
      assert(logs.some((l: any) => l.action === "admin_login"));
      assert(logs.some((l: any) => l.action === "create_article"));
      assert(logs.some((l: any) => l.action === "delete_article"));

      // 5j. Related Posts & Tag Autocomplete + 4-Role RBAC Enforcement
      const contribEmail = `contrib_${Date.now()}@planetoffilms.com`;
      const createUserRes = await fetch("http://127.0.0.1:4568/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          email: contribEmail,
          name: "Test Contributor",
          password: "ContribPass#2026",
          role: "contributor",
        }),
      });
      assert.strictEqual(createUserRes.status, 201, "Admin must be able to create contributor user");

      // Contributor login
      const contribLogin = await fetch("http://127.0.0.1:4568/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: contribEmail, password: "ContribPass#2026" }),
      });
      assert.strictEqual(contribLogin.status, 200);
      const contribData = await contribLogin.json();
      const contribCookie = (contribLogin.headers.get("set-cookie") || "").split(";")[0];

      // Contributor CANNOT create templates (Admin only -> 403)
      const forbiddenTpl = await fetch("http://127.0.0.1:4568/api/admin/templates", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": contribCookie,
          "X-CSRF-Token": contribData.csrfToken,
        },
        body: JSON.stringify({ name: "Hack Template", postType: "news" }),
      });
      assert.strictEqual(forbiddenTpl.status, 403, "Contributor must receive 403 on admin-only templates");

      // Contributor attempting to publish gets forced to pending_review and hidden from public /api/posts
      const contribPostRes = await fetch("http://127.0.0.1:4568/api/admin/articles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": contribCookie,
          "X-CSRF-Token": contribData.csrfToken,
        },
        body: JSON.stringify({
          title: `Salman Khan Exclusive Draft ${Date.now()}`,
          category: "news",
          tags: ["Salman Khan", "Bollywood"],
          status: "published",
          content: "<p>Draft body</p>",
        }),
      });
      assert.strictEqual(contribPostRes.status, 201);
      const contribPost = await contribPostRes.json();
      assert.strictEqual(contribPost.status, "pending_review", "Contributor publish attempt must become pending_review");

      // Public /api/posts must NOT include pending_review draft
      const publicPostsRes = await fetch("http://127.0.0.1:4568/api/posts?search=" + encodeURIComponent(contribPost.title));
      const publicPostsData = await publicPostsRes.json();
      assert.strictEqual(
        publicPostsData.items.some((p: any) => p.id === contribPost.id),
        false,
        "Public /api/posts must exclude pending_review drafts"
      );

      // Related Posts endpoint GET /api/posts/:slug/related
      const sampleArt = db.getAllArticles()[0];
      const relatedRes = await fetch(`http://127.0.0.1:4568/api/posts/${encodeURIComponent(sampleArt.slug)}/related?limit=6`);
      assert.strictEqual(relatedRes.status, 200);
      const relatedList = await relatedRes.json();
      assert(Array.isArray(relatedList) && relatedList.length > 0 && relatedList.length <= 6);
      assert.strictEqual(relatedList.some((r: any) => r.id === sampleArt.id), false, "Related posts must exclude self");

      // Tag Autocomplete endpoint GET /api/tags
      const tagsRes = await fetch("http://127.0.0.1:4568/api/tags?limit=10");
      assert.strictEqual(tagsRes.status, 200);
      const tagsJson = await tagsRes.json();
      assert(Array.isArray(tagsJson));

      // 5k. Verify seeded Editor, Author, and Contributor logins + Editor 1-click Approve workflow
      const seededAccounts = [
        { username: "editor", pass: "editor@123", expectedRole: "editor" },
        { username: "author", pass: "author@123", expectedRole: "author" },
        { username: "contributor", pass: "contributor@123", expectedRole: "contributor" },
      ];
      let editorCookie = "";
      let editorCsrf = "";

      for (const acc of seededAccounts) {
        const res = await fetch("http://127.0.0.1:4568/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: acc.username, password: acc.pass }),
        });
        assert.strictEqual(res.status, 200, `Seeded account ${acc.username} must login cleanly`);
        const body = await res.json();
        assert.strictEqual(body.user?.role, acc.expectedRole, `Role mismatch for ${acc.username}`);
        const c = (res.headers.get("set-cookie") || "").split(";")[0];

        if (acc.expectedRole === "editor") {
          editorCookie = c;
          editorCsrf = body.csrfToken;
        }
        if (acc.expectedRole === "contributor") {
          const ownPostsRes = await fetch("http://127.0.0.1:4568/api/admin/posts?limit=50", {
            headers: { "Cookie": c },
          });
          assert.strictEqual(ownPostsRes.status, 200);
          const ownPostsData = await ownPostsRes.json();
          assert(
            ownPostsData.total < 100,
            `Contributor must only see own posts, got total=${ownPostsData.total}`
          );
          const forbiddenAudit = await fetch("http://127.0.0.1:4568/api/admin/articles/seo-audit", {
            headers: { "Cookie": c },
          });
          assert.strictEqual(forbiddenAudit.status, 403, "Contributor must receive 403 on SEO audit");
        }
      }

      // Editor approves pending_review post submitted by contributor -> published
      const approveRes = await fetch(`http://127.0.0.1:4568/api/admin/posts/${contribPost.id}/approve`, {
        method: "POST",
        headers: {
          "Cookie": editorCookie,
          "X-CSRF-Token": editorCsrf,
        },
      });
      assert.strictEqual(approveRes.status, 200, "Editor must be able to approve pending_review posts");
      const approvedPost = await approveRes.json();
      assert.strictEqual(approvedPost.status, "published", "Approved post must become published");

      // 5l. Media upload supports any format (.avif) & shows immediately in gallery + static serve
      const tinyPngB64 = "data:image/avif;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
      const uploadRes = await fetch("http://127.0.0.1:4568/api/admin/media/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({ data: tinyPngB64, filename: "poster-test.avif" }),
      });
      assert.strictEqual(uploadRes.status, 201, "AVIF upload must succeed with 201");
      const uploaded = await uploadRes.json();
      assert(uploaded.url.endsWith(".avif"), "Uploaded file must keep .avif extension");

      const galleryRes = await fetch("http://127.0.0.1:4568/api/admin/media", {
        headers: { "Cookie": sessionCookie },
      });
      assert.strictEqual(galleryRes.status, 200);
      const galleryList = await galleryRes.json();
      assert(
        galleryList.some((m: any) => m.filename === uploaded.filename),
        "Uploaded file must immediately appear in media gallery"
      );

      const staticMediaRes = await fetch(`http://127.0.0.1:4568${uploaded.url}`);
      assert.strictEqual(staticMediaRes.status, 200, "Uploaded media must serve at /uploads/ URL");

      // Delete uploaded file via API and confirm removed from gallery & disk
      const delMediaRes = await fetch(`http://127.0.0.1:4568/api/admin/media/${encodeURIComponent(uploaded.filename)}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });
      assert.strictEqual(delMediaRes.status, 200, "Media delete must return 200");

      const galleryAfterDel = await (await fetch("http://127.0.0.1:4568/api/admin/media", {
        headers: { "Cookie": sessionCookie },
      })).json();
      assert.strictEqual(
        galleryAfterDel.some((m: any) => m.filename === uploaded.filename),
        false,
        "Deleted image must no longer appear in media gallery"
      );

      const staticAfterDelRes = await fetch(`http://127.0.0.1:4568${uploaded.url}`);
      assert.strictEqual(staticAfterDelRes.status, 404, "Deleted media URL must return 404");

      // 5m. Chunked media upload assembles multi-chunk files safely
      const rawB64 = tinyPngB64.split(",")[1];
      const mid = Math.ceil(rawB64.length / 2);
      const chunkUpId = `testchunk_${Date.now()}`;
      const ch1 = await fetch("http://127.0.0.1:4568/api/admin/media/upload-chunk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          uploadId: chunkUpId,
          chunkIndex: 0,
          totalChunks: 2,
          chunkData: rawB64.slice(0, mid),
          filename: "chunked-still.webp",
          mimeType: "image/webp",
        }),
      });
      assert.strictEqual(ch1.status, 200);
      const ch2 = await fetch("http://127.0.0.1:4568/api/admin/media/upload-chunk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          uploadId: chunkUpId,
          chunkIndex: 1,
          totalChunks: 2,
          chunkData: rawB64.slice(mid),
          filename: "chunked-still.webp",
          mimeType: "image/webp",
        }),
      });
      assert.strictEqual(ch2.status, 201, "Final chunk must assemble and return 201");
      const ch2Json = await ch2.json();
      assert(ch2Json.url.endsWith(".webp"));
      const delChunkRes = await fetch(`http://127.0.0.1:4568/api/admin/media/${encodeURIComponent(ch2Json.filename)}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });
      assert.strictEqual(delChunkRes.status, 200);

      // 5n. Ad Slots, Website Traffic Analytics & Social Share Audit
      const pvRes = await fetch("http://127.0.0.1:4568/api/analytics/pageview", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (iPhone)" },
        body: JSON.stringify({ path: "/news/test-hit", page: "news", category: "news", referrer: "https://www.google.com/" }),
      });
      assert.strictEqual(pvRes.status, 200);

      const analyticsRes = await fetch("http://127.0.0.1:4568/api/admin/analytics", {
        headers: { "Cookie": sessionCookie },
      });
      assert.strictEqual(analyticsRes.status, 200);
      const analyticsBody = await analyticsRes.json();
      assert(analyticsBody.todayPageviews >= 1 && analyticsBody.series14d.length === 14);
      assert(analyticsBody.byDevice.mobile >= 1);

      const publicAdsRes = await fetch("http://127.0.0.1:4568/api/ads");
      assert.strictEqual(publicAdsRes.status, 200);
      const adsJson = await publicAdsRes.json();
      assert(adsJson.leaderboardHtml && adsJson.sidebarHtml && adsJson.inFeedHtml);

      const shareRes = await fetch("http://127.0.0.1:4568/api/admin/social-share", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({ articleId: "test_1", title: "Sample Movie Story", platform: "WhatsApp", url: "https://planetoffilms.com/news/sample" }),
      });
      assert.strictEqual(shareRes.status, 200);

      // 5o. Public Viewer Comments + Admin Moderation
      const targetArt = db.getAllArticles().find((a) => (a.status || "published") === "published")!;
      const cmtPostRes = await fetch(`http://127.0.0.1:4568/api/articles/${encodeURIComponent(targetArt.slug)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Aarav Mehta",
          email: "aarav@example.com",
          content: "Great editorial breakdown on this release!",
        }),
      });
      assert.strictEqual(cmtPostRes.status, 201, "Viewer comment post must return 201");
      const cmtCreated = await cmtPostRes.json();
      assert(cmtCreated.comment?.id);
      assert.strictEqual(cmtCreated.comment?.email, undefined, "Public comment response must omit email");

      const cmtGetRes = await fetch(`http://127.0.0.1:4568/api/articles/${encodeURIComponent(targetArt.slug)}/comments`);
      assert.strictEqual(cmtGetRes.status, 200);
      const cmtGetJson = await cmtGetRes.json();
      assert(cmtGetJson.comments.some((c: any) => c.id === cmtCreated.comment.id));

      const cmtHideRes = await fetch(`http://127.0.0.1:4568/api/admin/comments/${encodeURIComponent(cmtCreated.comment.id)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({ status: "hidden" }),
      });
      assert.strictEqual(cmtHideRes.status, 200);

      const cmtDelRes = await fetch(`http://127.0.0.1:4568/api/admin/comments/${encodeURIComponent(cmtCreated.comment.id)}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });
      assert.strictEqual(cmtDelRes.status, 200);

      // 5p. Poll Edit + Poll Media Image + Festival/Award Edit
      const createPollRes = await fetch("http://127.0.0.1:4568/api/admin/polls", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          question: "Best Film Score 2026?",
          options: ["Option A", "Option B"],
          image: "/uploads/test-poll.png",
        }),
      });
      assert.strictEqual(createPollRes.status, 201, "Poll create with image must return 201");
      const createdPoll = await createPollRes.json();
      assert.strictEqual(createdPoll.image, "/uploads/test-poll.png");

      const editPollRes = await fetch(`http://127.0.0.1:4568/api/admin/polls/${createdPoll.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          question: "Updated Best Film Score 2026?",
          options: [
            { id: createdPoll.options[0].id, text: "Option A Updated" },
            { id: createdPoll.options[1].id, text: "Option B" },
            { text: "Option C" },
          ],
          image: "/uploads/updated-poll.png",
          status: "past",
        }),
      });
      assert.strictEqual(editPollRes.status, 200);
      const editedPoll = await editPollRes.json();
      assert.strictEqual(editedPoll.question, "Updated Best Film Score 2026?");
      assert.strictEqual(editedPoll.options.length, 3);
      assert.strictEqual(editedPoll.image, "/uploads/updated-poll.png");
      assert.strictEqual(editedPoll.status, "past");

      await fetch(`http://127.0.0.1:4568/api/admin/polls/${createdPoll.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });

      const festCreateRes = await fetch("http://127.0.0.1:4568/api/admin/festivals-awards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          name: "Test Film Fest",
          dates: "Oct 1 - Oct 5, 2026",
          location: "Mumbai, India",
          category: "Festival",
          topAward: "Golden Reel",
          status: "Upcoming",
          year: 2026,
        }),
      });
      assert.strictEqual(festCreateRes.status, 201);
      const createdFest = await festCreateRes.json();

      const festEditRes = await fetch("http://127.0.0.1:4568/api/admin/festivals-awards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          id: createdFest.id,
          name: "Test Film Fest Updated",
          dates: "Oct 2 - Oct 6, 2026",
          location: "Goa, India",
          category: "Awards",
          topAward: "Grand Prix",
          status: "Active",
          year: 2026,
        }),
      });
      assert.strictEqual(festEditRes.status, 201);
      const editedFest = await festEditRes.json();
      assert.strictEqual(editedFest.id, createdFest.id);
      assert.strictEqual(editedFest.name, "Test Film Fest Updated");
      assert.strictEqual(editedFest.status, "Active");

      await fetch(`http://127.0.0.1:4568/api/admin/festivals-awards/${createdFest.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });

      // 5q. Google Web Story Studio CRUD + AMP output + Full Home Page Config
      const wsCreateRes = await fetch("http://127.0.0.1:4568/api/admin/web-stories", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          title: "Cannes 2026 Visual Dispatch",
          status: "published",
          slides: [
            { id: "s1", imageUrl: "/movie_collage.png", kicker: "CANNES", heading: "Opening Night", text: "Palais des Festivals" },
            { id: "s2", imageUrl: "/movie_collage.png", kicker: "AWARDS", heading: "Palme Race", text: "Critics favorite", ctaLabel: "Read", ctaUrl: "/festivals-awards" },
          ],
        }),
      });
      assert.strictEqual(wsCreateRes.status, 201, "Web Story creation must return 201");
      const createdWs = await wsCreateRes.json();
      assert.strictEqual(createdWs.slides.length, 2);

      const wsEditRes = await fetch(`http://127.0.0.1:4568/api/admin/web-stories/${createdWs.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          title: "Cannes 2026 Visual Dispatch Updated",
          slides: [
            { id: "s1", imageUrl: "/movie_collage.png", kicker: "CANNES", heading: "Opening Night Updated" },
            { id: "s2", imageUrl: "/movie_collage.png", kicker: "AWARDS", heading: "Palme Race" },
            { id: "s3", imageUrl: "/movie_collage.png", kicker: "FINALE", heading: "Closing Ceremony" },
          ],
        }),
      });
      assert.strictEqual(wsEditRes.status, 200);
      const editedWs = await wsEditRes.json();
      assert.strictEqual(editedWs.slides.length, 3);

      const ampRes = await fetch(`http://127.0.0.1:4568/api/web-stories/${encodeURIComponent(editedWs.slug)}/amp`);
      assert.strictEqual(ampRes.status, 200);
      const ampHtml = await ampRes.text();
      assert(ampHtml.includes("<amp-story standalone"), "AMP endpoint must output valid amp-story markup");
      assert(ampHtml.includes("Closing Ceremony"), "AMP output must contain edited slides");

      await fetch(`http://127.0.0.1:4568/api/admin/web-stories/${createdWs.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });

      const pubSampleArts = await (await fetch("http://127.0.0.1:4568/api/articles?limit=2")).json();
      const samplePinId = pubSampleArts[0]?.id;
      const currentHomeCfg = await (await fetch("http://127.0.0.1:4568/api/home-config")).json();
      const homeUpdateRes = await fetch("http://127.0.0.1:4568/api/admin/home-config", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          ...currentHomeCfg,
          trending: {
            ...currentHomeCfg.trending,
            title: "Trending Spotlight Edited",
            pinnedArticleIds: samplePinId ? [samplePinId] : [],
          },
          reviews: {
            ...currentHomeCfg.reviews,
            pinnedArticleIds: samplePinId ? [samplePinId] : [],
          },
          customBanner: { ...currentHomeCfg.customBanner, enabled: true, title: "Special Festival Hub" },
        }),
      });
      assert.strictEqual(homeUpdateRes.status, 200);
      const updatedHomeCfg = await (await fetch("http://127.0.0.1:4568/api/home-config")).json();
      assert.strictEqual(updatedHomeCfg.trending.title, "Trending Spotlight Edited");
      assert.strictEqual(updatedHomeCfg.customBanner.enabled, true);
      for (const reg of ["usa", "india", "china", "korea", "uk"]) {
        assert(
          Array.isArray(updatedHomeCfg.boxOffice?.regionalLeaderboards?.[reg]) &&
            updatedHomeCfg.boxOffice.regionalLeaderboards[reg].length > 0,
          `Box Office region leaderboard '${reg}' must be present`
        );
      }
      if (samplePinId) {
        assert.strictEqual(updatedHomeCfg.trending.pinnedArticleIds?.[0], samplePinId);
        assert.strictEqual(updatedHomeCfg.reviews.pinnedArticleIds?.[0], samplePinId);
        assert(
          Array.isArray(updatedHomeCfg.resolvedPinnedArticles) &&
            updatedHomeCfg.resolvedPinnedArticles.some((a: any) => a.id === samplePinId),
          "Home config must resolve pinned article details across sections"
        );
      }

      // Restore original home config
      await fetch("http://127.0.0.1:4568/api/admin/home-config", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify(currentHomeCfg),
      });

      // Cleanup contributor draft and test user as admin
      await fetch(`http://127.0.0.1:4568/api/admin/articles/${contribPost.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });
      await fetch(`http://127.0.0.1:4568/api/admin/users/${encodeURIComponent(contribEmail)}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });

      // 5r: Hidden studio developer profile login, access & strict invisibility from client admin
      const studioLoginRes = await fetch("http://127.0.0.1:4568/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "studio", password: "studio@123" }),
      });
      assert.strictEqual(studioLoginRes.status, 200);
      const studioCookie = studioLoginRes.headers.get("set-cookie")?.split(";")[0] || "";
      const studioLoginData = await studioLoginRes.json();
      assert.strictEqual(studioLoginData.user?.isStudio, true);
      assert.strictEqual(studioLoginData.user?.role, "admin");

      const studioInfraRes = await fetch("http://127.0.0.1:4568/api/admin/infrastructure-status", {
        headers: { "Cookie": studioCookie },
      });
      assert.strictEqual(studioInfraRes.status, 200);

      const studioUsersRes = await fetch("http://127.0.0.1:4568/api/admin/users", {
        headers: { "Cookie": studioCookie },
      });
      assert.strictEqual(studioUsersRes.status, 200);
      const studioUsers = await studioUsersRes.json();
      assert.strictEqual(
        studioUsers.some((u: any) => u.email === "studio@planetoffilms.com"),
        true
      );

      // Regular client admin MUST NOT see studio in Users list and CANNOT delete/modify studio
      assert.strictEqual(loginData.user?.isStudio, undefined);
      const adminUsersRes = await fetch("http://127.0.0.1:4568/api/admin/users", {
        headers: { "Cookie": sessionCookie },
      });
      assert.strictEqual(adminUsersRes.status, 200);
      const adminUsers = await adminUsersRes.json();
      assert.strictEqual(
        adminUsers.some((u: any) => u.email === "studio@planetoffilms.com" || u.username === "studio"),
        false
      );

      const deleteStudioByAdmin = await fetch(
        `http://127.0.0.1:4568/api/admin/users/${encodeURIComponent("studio@planetoffilms.com")}`,
        {
          method: "DELETE",
          headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
        }
      );
      assert.strictEqual(deleteStudioByAdmin.status, 400);

      // 5s: Admin XML Sitemap Manager + auto-generation on new post create
      const sitemapGetRes = await fetch("http://127.0.0.1:4568/api/admin/sitemap", {
        headers: { "Cookie": sessionCookie },
      });
      assert.strictEqual(sitemapGetRes.status, 200);
      const sitemapGet = await sitemapGetRes.json();
      assert(sitemapGet.state && sitemapGet.endpoints.length >= 5, "Admin sitemap summary should list state & endpoints");

      const sitemapPostTitle = `Auto Sitemap Cinema Post ${Date.now()}`;
      const createPostForSitemap = await fetch("http://127.0.0.1:4568/api/admin/articles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          title: sitemapPostTitle,
          category: "news",
          status: "published",
          content: "<p>Testing automatic per-post XML sitemap generation.</p>",
        }),
      });
      assert.strictEqual(createPostForSitemap.status, 201);
      const createdSitemapPost = await createPostForSitemap.json();

      const singlePostXmlRes = await fetch(
        `http://127.0.0.1:4568/post-sitemap/${encodeURIComponent(createdSitemapPost.slug)}.xml`
      );
      assert.strictEqual(singlePostXmlRes.status, 200);
      const singlePostXml = await singlePostXmlRes.text();
      assert(singlePostXml.includes(createdSitemapPost.slug), "New post must have auto-generated individual XML sitemap");

      const previewRes = await fetch(
        `http://127.0.0.1:4568/api/admin/sitemap/preview?type=single&slug=${encodeURIComponent(createdSitemapPost.slug)}`,
        { headers: { "Cookie": sessionCookie } }
      );
      assert.strictEqual(previewRes.status, 200);

      const genRes = await fetch("http://127.0.0.1:4568/api/admin/sitemap/generate", {
        method: "POST",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });
      assert.strictEqual(genRes.status, 200);
      const genData = await genRes.json();
      assert(genData.state.totalUrls > 0, "Generated sitemap must report totalUrls");

      // Cleanup test post
      await fetch(`http://127.0.0.1:4568/api/admin/articles/${createdSitemapPost.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });

      // 5t: Author Create/Delete, Calendar Relative Poster, Festivals Public Sync, 9 Google Templates & Web Story Slide Layouts
      const createAuthRes = await fetch("http://127.0.0.1:4568/api/admin/authors", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          name: "Meera Nair",
          role: "Senior Film Critic",
          bio: "Covers festival circuits and world cinema.",
          avatar: "/uploads/meera.png",
        }),
      });
      assert.strictEqual(createAuthRes.status, 201, "POST /api/admin/authors must return 201");
      const createdAuthor = await createAuthRes.json();
      assert.strictEqual(createdAuthor.name, "Meera Nair");

      const delAuthRes = await fetch(`http://127.0.0.1:4568/api/admin/authors/${createdAuthor.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });
      assert.strictEqual(delAuthRes.status, 200, "DELETE /api/admin/authors/:id must return 200");

      const calCreateRes = await fetch("http://127.0.0.1:4568/api/admin/calendar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          title: "Test Theatrical Entry 2026",
          releaseDate: "2026-11-20",
          region: "india",
          genre: ["Drama"],
          director: "A. Director",
          posterUrl: "/uploads/test-poster.png",
        }),
      });
      assert.strictEqual(calCreateRes.status, 201, "Calendar entry with relative poster URL must succeed");
      const createdCal = await calCreateRes.json();
      await fetch(`http://127.0.0.1:4568/api/admin/calendar/${createdCal.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });

      const tplRes = await fetch("http://127.0.0.1:4568/api/admin/templates", {
        headers: { "Cookie": sessionCookie },
      });
      assert.strictEqual(tplRes.status, 200);
      const tplsJson = await tplRes.json();
      assert(Array.isArray(tplsJson) && tplsJson.length >= 9, `Expected >= 9 Google/editorial templates, got ${tplsJson.length}`);

      const ws2CreateRes = await fetch("http://127.0.0.1:4568/api/admin/web-stories", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          title: "Google Layout Web Story Test",
          status: "published",
          slides: [
            {
              id: "sl_1",
              imageUrl: "/movie_collage.png",
              kicker: "REVIEW",
              heading: "Center Spotlight Slide",
              layout: "center-spotlight",
              textAlign: "center",
              fontSize: "lg",
              animation: "zoom-in",
              overlayOpacity: 75,
            },
          ],
        }),
      });
      assert.strictEqual(ws2CreateRes.status, 201);
      const createdWs2 = await ws2CreateRes.json();
      assert.strictEqual(createdWs2.slides[0].layout, "center-spotlight");
      assert.strictEqual(createdWs2.slides[0].textAlign, "center");
      assert.strictEqual(createdWs2.slides[0].fontSize, "lg");

      const ampRes2 = await fetch(`http://127.0.0.1:4568/api/web-stories/${encodeURIComponent(createdWs2.slug)}/amp`);
      assert.strictEqual(ampRes2.status, 200);
      const ampHtml2 = await ampRes2.text();
      assert(ampHtml2.includes("align-content:center") && ampHtml2.includes("text-align:center"), "AMP Web Story must reflect slide layout alignment");

      await fetch(`http://127.0.0.1:4568/api/admin/web-stories/${createdWs2.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });

      // 5u: Full 320-word article body preservation (never truncated to ~50-word excerpt on save/fetch)
      const words320 = Array.from({ length: 320 }, (_, i) => `cinema${i + 1}`).join(" ");
      const longPostRes = await fetch("http://127.0.0.1:4568/api/admin/articles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cookie": sessionCookie,
          "X-CSRF-Token": loginData.csrfToken,
        },
        body: JSON.stringify({
          title: `320 Word Preservation Check ${Date.now()}`,
          category: "news",
          status: "published",
          content: `<h2>Headline Sub</h2><p>${words320} opening<50M test</p>`,
        }),
      });
      assert.strictEqual(longPostRes.status, 201);
      const savedLong = await longPostRes.json();
      const pubLong = await fetch(`http://127.0.0.1:4568/api/articles/${encodeURIComponent(savedLong.slug)}`).then((r) => r.json());
      const pubWords = String(pubLong.content || "").replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
      assert(pubWords >= 320, `Expected >= 320 words in published article body, got ${pubWords}`);
      await fetch(`http://127.0.0.1:4568/api/admin/articles/${savedLong.id}`, {
        method: "DELETE",
        headers: { "Cookie": sessionCookie, "X-CSRF-Token": loginData.csrfToken },
      });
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
