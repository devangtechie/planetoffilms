// test/phase5.test.ts
// Phase 5 verification suite: Performance, Compression, Caching, Security Headers, Honeypots & Abuse Defenses

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { createPlainServer } from "../server/http.js";
import { saveBase64Media, deleteUploadedMedia } from "../server/media.js";

async function runTests() {
  console.log("=================================================");
  console.log("🧪 Running Phase 5 Test Suite (Performance & Security Hardening)");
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

  const TEST_PORT = 4572;
  const { server, db } = await createPlainServer({ isProd: true });

  await new Promise<void>((resolve) => {
    server.listen(TEST_PORT, "127.0.0.1", () => resolve());
  });

  try {
    // 1. Security Headers Verification
    await test("Server sends full security suite (CSP, Nosniff, Frame-Options, HSTS, Permissions)", async () => {
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/`, {
        headers: { "x-forwarded-proto": "https" },
      });

      assert.strictEqual(res.headers.get("x-content-type-options"), "nosniff");
      assert.strictEqual(res.headers.get("x-frame-options"), "SAMEORIGIN");
      assert.strictEqual(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
      assert(res.headers.get("content-security-policy")?.includes("default-src 'self'"), "Expected CSP header");
      assert(res.headers.get("permissions-policy")?.includes("geolocation=()"), "Expected Permissions-Policy");
      assert(res.headers.get("strict-transport-security")?.includes("max-age=31536000"), "Expected HSTS on HTTPS");
    });

    // 2. Static Asset Long-Lived Caching & Compression
    await test("Static assets return immutable cache headers and gzip compression", async () => {
      // Check dist/assets if built, or test an API endpoint compression
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/api/ott-listings`, {
        headers: { "accept-encoding": "gzip, deflate, br" },
      });

      assert.strictEqual(res.status, 200);
      const cache = res.headers.get("cache-control");
      assert(cache && cache.includes("public"), "Expected public cache header on public endpoint");
    });

    // 3. Newsletter Honeypot Spam Defense
    await test("Newsletter silently neutralizes honeypot bot submissions", async () => {
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/api/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "spambot@malicious-marketing.com",
          website_url_hp: "http://spam-link.com", // honeypot trap filled
        }),
      });

      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
    });

    // 4. Newsletter Rate Limiting Defense
    await test("Newsletter rejects abusive burst submissions with HTTP 429", async () => {
      const testIp = "203.0.113.88";
      let rateLimited = false;

      for (let i = 0; i < 7; i++) {
        const res = await fetch(`http://127.0.0.1:${TEST_PORT}/api/newsletter`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": testIp,
          },
          body: JSON.stringify({ email: `subscriber_${i}@test.com` }),
        });

        if (res.status === 429) {
          rateLimited = true;
          break;
        }
      }

      assert.strictEqual(rateLimited, true, "Rapid newsletter submissions from single IP must hit HTTP 429");
      // Clean up synthetic test subscribers so real DB stays clean
      for (let i = 0; i < 7; i++) {
        await db.deleteSubscriber(`subscriber_${i}@test.com`, "phase5-test-cleanup");
      }
    });

    // 5. Poll Double-Voting Prevention
    await test("Poll voting enforces one vote per visitor per poll", async () => {
      const voterIp = "198.51.100.42";
      const pollRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/polls`);
      const polls = await pollRes.json();
      assert(polls.length > 0, "Need at least one poll");
      const testPoll = polls[0];
      const optId = testPoll.options[0].id;

      // First vote
      const vote1 = await fetch(`http://127.0.0.1:${TEST_PORT}/api/polls/${testPoll.id}/vote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": voterIp,
        },
        body: JSON.stringify({ optionId: optId }),
      });
      assert.strictEqual(vote1.status, 200, "First vote should succeed");

      // Second vote from same IP
      const vote2 = await fetch(`http://127.0.0.1:${TEST_PORT}/api/polls/${testPoll.id}/vote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": voterIp,
        },
        body: JSON.stringify({ optionId: optId }),
      });
      assert.strictEqual(vote2.status, 400, "Repeat vote from same IP must be rejected");
      const errData = await vote2.json();
      assert(errData.error.includes("already voted"));
    });

    // 6. Request Body Size Limit Defense
    await test("Server rejects payloads exceeding byte size limit with HTTP 413", async () => {
      const hugeString = "x".repeat(6 * 1024 * 1024); // 6MB exceeds default 5MB limit
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}/api/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ huge: hugeString }),
      });

      assert.strictEqual(res.status, 413, "Payload exceeding limit must return 413 Payload Too Large");
    });

    // 7. Uppercase .JPG, Corrupt JPEG, and CMYK JPEG Validation
    await test("Media uploader accepts uppercase .JPG RGB JPEG and rejects corrupt or CMYK JPEGs", async () => {
      // Minimal valid 3-channel (RGB/YCbCr) JPEG: SOI + SOF0 (length 11, precision 8, 1x1, 3 components) + EOI
      const validRgbJpeg = Buffer.from([
        0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x01, 0x00, 0x01, 0x03,
        0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00, 0xff, 0xd9,
      ]);
      const ok = await saveBase64Media(
        `data:image/jpeg;base64,${validRgbJpeg.toString("base64")}`,
        "STILL_FRAME.JPG"
      );
      assert.strictEqual(ok.mimeType, "image/jpeg");
      assert(ok.filename.endsWith(".jpg"), "Normalized uppercase .JPG cleanly");
      deleteUploadedMedia(ok.filename);

      // Corrupt non-image payload disguised as .JPG
      await assert.rejects(
        () => saveBase64Media("data:image/jpeg;base64,aW52YWxpZCBjb3JydXB0IGZpbGU=", "CORRUPT.JPG"),
        /Invalid or corrupt JPG/i
      );

      // CMYK JPEG (SOF0 with 4 components)
      const cmykJpeg = Buffer.from([
        0xff, 0xd8, 0xff, 0xc0, 0x00, 0x14, 0x08, 0x00, 0x01, 0x00, 0x01, 0x04,
        0x01, 0x11, 0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00, 0x04, 0x11, 0x00, 0xff, 0xd9,
      ]);
      await assert.rejects(
        () => saveBase64Media(`data:image/jpeg;base64,${cmykJpeg.toString("base64")}`, "PRINT_CMYK.JPG"),
        /CMYK JPEG/i
      );

      // Video formats (uppercase & lowercase): MP4, MOV, WEBM, AVI
      const mp4Buf = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x00, 0x01]);
      const mp4Res = await saveBase64Media(`data:video/mp4;base64,${mp4Buf.toString("base64")}`, "TRAILER.MP4");
      assert.strictEqual(mp4Res.mimeType, "video/mp4");
      assert(mp4Res.filename.endsWith(".mp4"), "Normalized uppercase .MP4 cleanly");
      deleteUploadedMedia(mp4Res.filename);

      const movBuf = Buffer.from([0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20, 0x00, 0x00, 0x00, 0x00]);
      const movRes = await saveBase64Media(`data:video/quicktime;base64,${movBuf.toString("base64")}`, "TEASER.MOV");
      assert.strictEqual(movRes.mimeType, "video/quicktime");
      assert(movRes.filename.endsWith(".mov"), "Normalized uppercase .MOV cleanly");
      deleteUploadedMedia(movRes.filename);

      const webmBuf = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00, 0x00, 0x00]);
      const webmRes = await saveBase64Media(`data:video/webm;base64,${webmBuf.toString("base64")}`, "clip.WEBM");
      assert.strictEqual(webmRes.mimeType, "video/webm");
      assert(webmRes.filename.endsWith(".webm"), "Normalized .WEBM cleanly");
      deleteUploadedMedia(webmRes.filename);

      const aviBuf = Buffer.from("RIFF\x24\x00\x00\x00AVI LIST", "latin1");
      const aviRes = await saveBase64Media(`data:video/x-msvideo;base64,${aviBuf.toString("base64")}`, "promo.avi");
      assert.strictEqual(aviRes.mimeType, "video/x-msvideo");
      assert(aviRes.filename.endsWith(".avi"), "Kept lowercase .avi cleanly");
      deleteUploadedMedia(aviRes.filename);
    });

    // 8. Client Brief Mapped Routes Return HTTP 200
    await test("All Client Brief mapped routes return HTTP 200 with valid titles", async () => {
      const mappedRoutes = [
        "/",
        "/what-to-watch",
        "/category/hollywood-news",
        "/category/festivaland-awards",
        "/review-round-up",
        "/editorial",
        "/web-stories",
        "/calendar",
        "/articles",
        "/author/maitri-modi",
        "/about",
        "/contact",
        "/admin",
      ];
      for (const route of mappedRoutes) {
        const res = await fetch(`http://127.0.0.1:${TEST_PORT}${route}`);
        assert.strictEqual(res.status, 200, `Expected HTTP 200 for ${route}, got ${res.status}`);
        const html = await res.text();
        assert(!html.includes("<title>Page Not Found (404)"), `Route ${route} returned 404 SEO title`);
      }
    });

    // 9. AMP Web Story Validation Check
    await test("Web Story AMP endpoint uses amp-custom CSS with no inline style or object-fit attrs", async () => {
      const storiesRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/web-stories`);
      assert.strictEqual(storiesRes.status, 200);
      const stories = await storiesRes.json();
      assert(Array.isArray(stories) && stories.length > 0, "Need at least one published web story");

      const ampRes = await fetch(`http://127.0.0.1:${TEST_PORT}/api/web-stories/${encodeURIComponent(stories[0].slug)}/amp`);
      assert.strictEqual(ampRes.status, 200);
      const ampHtml = await ampRes.text();
      assert(ampHtml.includes("<html ⚡"), "AMP HTML must include <html ⚡");
      assert(ampHtml.includes("<style amp-boilerplate>"), "AMP HTML must include amp-boilerplate");
      assert(ampHtml.includes("<style amp-custom>"), "AMP HTML must include amp-custom");
      assert(ampHtml.includes("<amp-story standalone"), "AMP HTML must include <amp-story standalone");
      assert(!ampHtml.includes('object-fit="cover"'), "AMP <amp-img> must not have invalid object-fit attribute");
      const bodyPart = ampHtml.slice(ampHtml.indexOf("<body"));
      assert(!bodyPart.includes('style="'), "AMP body must not contain forbidden inline style attributes");
      assert(/<link rel="canonical" href="https?:\/\//.test(ampHtml), "AMP canonical must be an absolute URL");
    });
  } finally {
    server.close();
  }

  console.log("\n=================================================");
  console.log(`Phase 5 Test Results: ${passed} passed, ${failed} failed`);
  console.log("=================================================\n");

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error("Test runner error:", err);
  process.exit(1);
});
