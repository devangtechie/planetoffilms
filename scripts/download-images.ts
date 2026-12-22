// scripts/download-images.ts
// Re-runnable image downloader and localizer for PlanetOfFilms.
// Downloads wp-content/uploads assets to uploads/ and optionally rewrites URLs in database-db.new.json.
// DOES NOT run automatically.

import fs from "node:fs";
import path from "node:path";
import { URL } from "node:url";

const ROOT_DIR = process.cwd();
const DATA_DIR = process.env.DATA_DIR || ROOT_DIR;
const DB_PATH = path.resolve(DATA_DIR, "database-db.new.json");
const UPLOADS_DIR = path.resolve(DATA_DIR, "uploads");
const REPORT_PATH = path.resolve(ROOT_DIR, "image-download-report.json");

interface ImageJob {
  originalUrl: string;
  localRelativePath: string; // e.g. "wp-content/uploads/2024/05/image.jpg"
  localDiskPath: string;     // full path on disk
  servedUrl: string;         // "/wp-content/uploads/2024/05/image.jpg"
}

interface DownloadReport {
  timestamp: string;
  dryRun: boolean;
  rewriteApplied: boolean;
  totalUniqueImages: number;
  alreadyExisting: number;
  downloadedSuccessfully: number;
  failedCount: number;
  failures: Array<{ url: string; error: string }>;
  savedBytesTotal: number;
}

function parseCliArgs() {
  const args = process.argv.slice(2);
  return {
    dryRun: args.includes("--dry-run"),
    rewrite: args.includes("--rewrite"),
    limit: (() => {
      const idx = args.indexOf("--limit");
      return idx !== -1 && args[idx + 1] ? parseInt(args[idx + 1], 10) : Infinity;
    })(),
    concurrency: (() => {
      const idx = args.indexOf("--concurrency");
      return idx !== -1 && args[idx + 1] ? parseInt(args[idx + 1], 10) : 5;
    })(),
  };
}

/**
 * Extracts and maps all PlanetOfFilms WordPress upload URLs from a text or string
 */
const WP_URL_REGEX = /https?:\/\/(?:www\.)?planetoffilms\.com\/(wp-content\/uploads\/[^\s"'<>)]+)/gi;

function collectUrlsFromText(text: string, collected: Set<string>) {
  if (!text) return;
  let match: RegExpExecArray | null;
  const regex = new RegExp(WP_URL_REGEX.source, "gi");
  while ((match = regex.exec(text)) !== null) {
    collected.add(match[0]);
  }
}

export function extractAllImageUrls(dbData: any): Map<string, ImageJob> {
  const rawUrls = new Set<string>();

  // 1. Articles
  for (const art of dbData.articles || []) {
    if (art.image && art.image.includes("wp-content/uploads")) {
      rawUrls.add(art.image);
    }
    collectUrlsFromText(art.content, rawUrls);
  }

  // 2. Calendar entries
  for (const m of dbData.calendar || []) {
    if (m.posterUrl && m.posterUrl.includes("wp-content/uploads")) {
      rawUrls.add(m.posterUrl);
    }
  }

  // 3. Web Stories
  for (const s of dbData.webStories || []) {
    if (s.posterUrl && s.posterUrl.includes("wp-content/uploads")) {
      rawUrls.add(s.posterUrl);
    }
  }

  // 4. Authors
  for (const a of dbData.authors || []) {
    if (a.avatar && a.avatar.includes("wp-content/uploads")) {
      rawUrls.add(a.avatar);
    }
  }

  // 5. Static Pages
  for (const p of dbData.pages || []) {
    collectUrlsFromText(p.contentHtml, rawUrls);
  }

  const jobs = new Map<string, ImageJob>();
  for (const raw of rawUrls) {
    try {
      const parsed = new URL(raw);
      // clean query params or hash
      const cleanPathname = decodeURIComponent(parsed.pathname).replace(/^\/+/, "");
      // cleanPathname is "wp-content/uploads/2024/05/foo.jpg"
      const localDiskPath = path.resolve(UPLOADS_DIR, cleanPathname);
      jobs.set(raw, {
        originalUrl: raw,
        localRelativePath: cleanPathname,
        localDiskPath,
        servedUrl: `/${cleanPathname}`,
      });
    } catch {
      // invalid URL, ignore
    }
  }

  return jobs;
}

async function downloadSingleFile(url: string, destPath: string): Promise<number> {
  const dir = path.dirname(destPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const res = await fetch(url, {
    headers: {
      "User-Agent": "PlanetOfFilms-ImageMigration/1.0",
    },
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  await fs.promises.writeFile(destPath, buffer);
  return buffer.length;
}

export async function runImageDownload(options?: {
  dryRun?: boolean;
  rewrite?: boolean;
  limit?: number;
  concurrency?: number;
}) {
  const opts = { ...parseCliArgs(), ...options };

  console.log("=================================================");
  console.log("🖼️ PlanetOfFilms Image Downloader & Localizer");
  console.log("=================================================");
  console.log(`Database:     ${DB_PATH}`);
  console.log(`Uploads Dir:  ${UPLOADS_DIR}`);
  console.log(`Dry Run:      ${opts.dryRun ? "YES (no files will be written)" : "NO"}`);
  console.log(`Rewrite URLs: ${opts.rewrite ? "YES (database will be updated)" : "NO"}`);
  console.log(`Limit:        ${opts.limit === Infinity ? "None (All)" : opts.limit}`);
  console.log(`Concurrency:  ${opts.concurrency}\n`);

  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Database file not found at: ${DB_PATH}`);
  }

  const dbRaw = fs.readFileSync(DB_PATH, "utf8");
  const dbData = JSON.parse(dbRaw);

  const jobMap = extractAllImageUrls(dbData);
  const allJobs = Array.from(jobMap.values()).slice(0, opts.limit);
  console.log(`Found ${jobMap.size} unique WordPress image URLs in database.`);
  console.log(`Processing batch of ${allJobs.length} images...\n`);

  const report: DownloadReport = {
    timestamp: new Date().toISOString(),
    dryRun: opts.dryRun,
    rewriteApplied: false,
    totalUniqueImages: allJobs.length,
    alreadyExisting: 0,
    downloadedSuccessfully: 0,
    failedCount: 0,
    failures: [],
    savedBytesTotal: 0,
  };

  // Execution pool
  let completed = 0;
  const queue = [...allJobs];

  async function worker() {
    while (queue.length > 0) {
      const job = queue.shift();
      if (!job) break;

      completed++;
      const prefix = `[${completed}/${allJobs.length}]`;

      // Check if already downloaded
      if (fs.existsSync(job.localDiskPath)) {
        report.alreadyExisting++;
        continue;
      }

      if (opts.dryRun) {
        continue;
      }

      try {
        const bytes = await downloadSingleFile(job.originalUrl, job.localDiskPath);
        report.downloadedSuccessfully++;
        report.savedBytesTotal += bytes;
        if (completed % 25 === 0 || completed === allJobs.length) {
          console.log(`${prefix} Downloaded: ${job.localRelativePath} (${(bytes / 1024).toFixed(1)} KB)`);
        }
      } catch (err: any) {
        report.failedCount++;
        report.failures.push({ url: job.originalUrl, error: err.message });
        console.warn(`${prefix} ⚠️ FAILED: ${job.originalUrl} -> ${err.message}`);
      }
    }
  }

  if (!opts.dryRun) {
    const workers = Array.from({ length: opts.concurrency }, () => worker());
    await Promise.all(workers);
  }

  // Rewrite URLs if requested
  if (opts.rewrite && !opts.dryRun) {
    console.log("\nRewriting image URLs in database to local relative paths...");
    let rewritesCount = 0;

    for (const art of dbData.articles || []) {
      if (art.image && jobMap.has(art.image)) {
        art.image = jobMap.get(art.image)!.servedUrl;
        rewritesCount++;
      }
      if (art.content) {
        art.content = art.content.replace(WP_URL_REGEX, (match: string) => {
          rewritesCount++;
          return `/${match.replace(/^https?:\/\/(?:www\.)?planetoffilms\.com\//, "")}`;
        });
      }
    }

    for (const m of dbData.calendar || []) {
      if (m.posterUrl && jobMap.has(m.posterUrl)) {
        m.posterUrl = jobMap.get(m.posterUrl)!.servedUrl;
        rewritesCount++;
      }
    }

    for (const s of dbData.webStories || []) {
      if (s.posterUrl && jobMap.has(s.posterUrl)) {
        s.posterUrl = jobMap.get(s.posterUrl)!.servedUrl;
        rewritesCount++;
      }
    }

    for (const a of dbData.authors || []) {
      if (a.avatar && jobMap.has(a.avatar)) {
        a.avatar = jobMap.get(a.avatar)!.servedUrl;
        rewritesCount++;
      }
    }

    for (const p of dbData.pages || []) {
      if (p.contentHtml) {
        p.contentHtml = p.contentHtml.replace(WP_URL_REGEX, (match: string) => {
          rewritesCount++;
          return `/${match.replace(/^https?:\/\/(?:www\.)?planetoffilms\.com\//, "")}`;
        });
      }
    }

    // Atomic write
    const tmpPath = `${DB_PATH}.tmp.${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(dbData, null, 2), "utf8");
    fs.renameSync(tmpPath, DB_PATH);
    report.rewriteApplied = true;
    console.log(`✅ Rewrote ${rewritesCount} image references in database.`);
  }

  // Write report
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
  console.log(`\n=================================================`);
  console.log(`📊 Image Migration Report: ${REPORT_PATH}`);
  console.log(`   Total URLs found:      ${report.totalUniqueImages}`);
  console.log(`   Already local:         ${report.alreadyExisting}`);
  console.log(`   Newly downloaded:      ${report.downloadedSuccessfully}`);
  console.log(`   Failed:                ${report.failedCount}`);
  console.log(`   Total data downloaded: ${(report.savedBytesTotal / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`=================================================\n`);

  return report;
}

// Allow direct CLI execution
if (process.argv[1] && process.argv[1].endsWith("download-images.ts")) {
  runImageDownload().catch((err) => {
    console.error("Image download script fatal error:", err);
    process.exit(1);
  });
}
