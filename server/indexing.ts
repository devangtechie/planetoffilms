// server/indexing.ts
// Automatic search engine instant-indexing notifier (IndexNow protocol).
// Notifies Bing / Yandex / Seznam / Naver / IndexNow partners immediately whenever
// a new article or Web Story is published, while sitemap.xml & news-sitemap.xml
// update synchronously for Googlebot / Googlebot-News.

const INDEXNOW_KEY = process.env.INDEXNOW_KEY || "pof9f4c8b2e7a1d6c3e5f0b9a8d2c4e6";

export function getIndexNowKey(): string {
  return INDEXNOW_KEY;
}

export function notifySearchEnginesAsync(urls: string[], baseUrl = "https://planetoffilms.com"): void {
  const cleanBase = (process.env.BASE_URL || baseUrl).replace(/\/+$/, "");
  // Only notify in production for real public domains (never localhost)
  if (!cleanBase || cleanBase.includes("localhost") || cleanBase.includes("127.0.0.1")) {
    return;
  }

  const validUrls = Array.from(
    new Set(urls.map((u) => String(u || "").trim()).filter((u) => u.startsWith("http")))
  ).slice(0, 50);

  if (validUrls.length === 0) return;

  let host = "planetoffilms.com";
  try {
    host = new URL(cleanBase).host;
  } catch {}

  const payload = JSON.stringify({
    host,
    key: INDEXNOW_KEY,
    keyLocation: `${cleanBase}/${INDEXNOW_KEY}.txt`,
    urlList: validUrls,
  });

  // Fire-and-forget IndexNow submission (non-blocking)
  fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: payload,
  })
    .then((res) => {
      if (res.ok || res.status === 202) {
        console.log(`[Indexing] IndexNow notified (${res.status}) for ${validUrls.length} URL(s).`);
      }
    })
    .catch(() => {
      // Silent non-blocking failure
    });
}
