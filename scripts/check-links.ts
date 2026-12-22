// scripts/check-links.ts
// Audits internal links across all 1,854 article contents.
// Detects old WordPress URL formats and broken links.
// With --fix, updates valid old links to new canonical permalinks.

import fs from "node:fs";
import path from "node:path";
import { URL } from "node:url";

const ROOT_DIR = process.cwd();
const DATA_DIR = process.env.DATA_DIR || ROOT_DIR;
const DB_PATH = path.resolve(DATA_DIR, "database-db.new.json");
const REPORT_PATH = path.resolve(ROOT_DIR, "broken-links-report.json");

interface LinkOccurrence {
  articleId: string;
  articleSlug: string;
  articleTitle: string;
  originalHref: string;
  resolvedTarget: string | null;
  status: "valid" | "fixable" | "broken";
  reason?: string;
}

interface CheckLinksReport {
  timestamp: string;
  totalArticlesScanned: number;
  totalInternalLinksFound: number;
  validLinksCount: number;
  fixableLinksCount: number;
  brokenLinksCount: number;
  fixedInDb: boolean;
  brokenLinks: LinkOccurrence[];
}

export function auditAndFixLinks(options: { fix?: boolean } = {}) {
  const shouldFix = options.fix || process.argv.includes("--fix");

  console.log("=================================================");
  console.log("🔗 PlanetOfFilms Internal Links & Permalinks Audit");
  console.log("=================================================");
  console.log(`Database: ${DB_PATH}`);
  console.log(`Fix Mode: ${shouldFix ? "ENABLED (Will rewrite valid old links)" : "DISABLED (Audit only)"}\n`);

  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Database file not found at: ${DB_PATH}`);
  }

  const dbData = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));

  // Build lookup indexes
  const articlesBySlug = new Map<string, any>();
  const articlesByOldPath = new Map<string, any>();
  const moviesBySlug = new Map<string, any>();
  const moviesByOldPath = new Map<string, any>();
  const pagesBySlug = new Map<string, any>();
  const redirectsBySource = new Map<string, string>();

  for (const art of dbData.articles || []) {
    if (art.slug) articlesBySlug.set(art.slug.toLowerCase(), art);
    if (art.oldPath) articlesByOldPath.set(art.oldPath.toLowerCase().replace(/\/+$/, ""), art);
  }

  for (const m of dbData.calendar || []) {
    if (m.slug) moviesBySlug.set(m.slug.toLowerCase(), m);
    if (m.oldPath) moviesByOldPath.set(m.oldPath.toLowerCase().replace(/\/+$/, ""), m);
  }

  for (const p of dbData.pages || []) {
    if (p.slug) pagesBySlug.set(p.slug.toLowerCase(), p);
  }

  for (const r of dbData.redirects || []) {
    if (r.sourcePath) redirectsBySource.set(r.sourcePath.toLowerCase().replace(/\/+$/, ""), r.targetPath);
  }

  const KNOWN_HUBS = new Set([
    "/",
    "/news",
    "/trade",
    "/features",
    "/movie-analysis",
    "/festivals-awards",
    "/movie-calendar",
    "/polls",
    "/what-to-watch",
    "/web-stories",
    "/contact",
    "/about",
    "/editorial-policy",
    "/privacy-policy",
    "/terms-of-service",
    "/disclaimer",
    "/dmca",
  ]);

  const HREF_REGEX = /href=(["'])(.*?)\1/gi;
  const linkOccurrences: LinkOccurrence[] = [];

  let totalLinks = 0;
  let fixableCount = 0;
  let brokenCount = 0;
  let validCount = 0;

  for (const art of dbData.articles || []) {
    if (!art.content) continue;

    let match: RegExpExecArray | null;
    const regex = new RegExp(HREF_REGEX.source, "gi");

    while ((match = regex.exec(art.content)) !== null) {
      const rawHref = match[2].trim();
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        continue;
      }

      // Check if internal
      let pathname = "";
      if (rawHref.startsWith("/") && !rawHref.startsWith("//")) {
        pathname = rawHref.split("?")[0].split("#")[0];
      } else if (rawHref.includes("planetoffilms.com")) {
        try {
          const u = new URL(rawHref);
          pathname = u.pathname;
        } catch {
          continue;
        }
      } else {
        // External link e.g. twitter, youtube, etc.
        continue;
      }

      totalLinks++;
      const normPath = pathname.toLowerCase().replace(/\/+$/, "") || "/";

      // 1. Check if it's already a valid hub or page
      if (KNOWN_HUBS.has(normPath)) {
        validCount++;
        continue;
      }

      // 2. Check if it directly matches a current article
      const segments = normPath.slice(1).split("/");
      if (segments.length === 2 && articlesBySlug.has(segments[1])) {
        validCount++;
        continue;
      }

      // 3. Check if it matches movie calendar
      if (segments.length === 2 && segments[0] === "movie-calendar" && moviesBySlug.has(segments[1])) {
        validCount++;
        continue;
      }

      // 4. Check if it matches oldPath of article
      if (articlesByOldPath.has(normPath)) {
        const targetArt = articlesByOldPath.get(normPath);
        const newUrl = `/${targetArt.category}/${targetArt.slug}`;
        fixableCount++;
        linkOccurrences.push({
          articleId: art.id,
          articleSlug: art.slug,
          articleTitle: art.title,
          originalHref: rawHref,
          resolvedTarget: newUrl,
          status: "fixable",
        });
        continue;
      }

      // 5. Check if it matches oldPath of movie
      if (moviesByOldPath.has(normPath)) {
        const targetMovie = moviesByOldPath.get(normPath);
        const newUrl = `/movie-calendar/${targetMovie.slug}`;
        fixableCount++;
        linkOccurrences.push({
          articleId: art.id,
          articleSlug: art.slug,
          articleTitle: art.title,
          originalHref: rawHref,
          resolvedTarget: newUrl,
          status: "fixable",
        });
        continue;
      }

      // 6. Check if it matches a registered 301 redirect
      if (redirectsBySource.has(normPath)) {
        const target = redirectsBySource.get(normPath)!;
        fixableCount++;
        linkOccurrences.push({
          articleId: art.id,
          articleSlug: art.slug,
          articleTitle: art.title,
          originalHref: rawHref,
          resolvedTarget: target,
          status: "fixable",
        });
        continue;
      }

      // 7. Check if slug matches an article directly (e.g. /article-slug)
      const lastSlug = segments[segments.length - 1];
      if (lastSlug && articlesBySlug.has(lastSlug)) {
        const targetArt = articlesBySlug.get(lastSlug);
        const newUrl = `/${targetArt.category}/${targetArt.slug}`;
        fixableCount++;
        linkOccurrences.push({
          articleId: art.id,
          articleSlug: art.slug,
          articleTitle: art.title,
          originalHref: rawHref,
          resolvedTarget: newUrl,
          status: "fixable",
        });
        continue;
      }

      // 8. Otherwise, target not found -> broken internal link
      brokenCount++;
      linkOccurrences.push({
        articleId: art.id,
        articleSlug: art.slug,
        articleTitle: art.title,
        originalHref: rawHref,
        resolvedTarget: null,
        status: "broken",
        reason: "Destination path does not exist in articles, movies, pages, or redirects.",
      });
    }
  }

  // Rewrite in DB if --fix requested
  let fixApplied = false;
  if (shouldFix && fixableCount > 0) {
    console.log(`\nRewriting ${fixableCount} fixable internal links across articles...`);

    // Map each originalHref to resolvedTarget
    const replacementMap = new Map<string, string>();
    for (const occ of linkOccurrences) {
      if (occ.status === "fixable" && occ.resolvedTarget) {
        replacementMap.set(occ.originalHref, occ.resolvedTarget);
      }
    }

    let modifiedArticles = 0;
    for (const art of dbData.articles || []) {
      if (!art.content) continue;
      let content = art.content;
      let changed = false;

      for (const [oldHref, newTarget] of replacementMap.entries()) {
        if (content.includes(`href="${oldHref}"`)) {
          content = content.replaceAll(`href="${oldHref}"`, `href="${newTarget}"`);
          changed = true;
        }
        if (content.includes(`href='${oldHref}'`)) {
          content = content.replaceAll(`href='${oldHref}'`, `href='${newTarget}'`);
          changed = true;
        }
      }

      if (changed) {
        art.content = content;
        modifiedArticles++;
      }
    }

    const tmpPath = `${DB_PATH}.tmp.${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(dbData, null, 2), "utf8");
    fs.renameSync(tmpPath, DB_PATH);
    fixApplied = true;
    console.log(`✅ Successfully updated links across ${modifiedArticles} articles!`);
  }

  const report: CheckLinksReport = {
    timestamp: new Date().toISOString(),
    totalArticlesScanned: (dbData.articles || []).length,
    totalInternalLinksFound: totalLinks,
    validLinksCount: validCount,
    fixableLinksCount: fixableCount,
    brokenLinksCount: brokenCount,
    fixedInDb: fixApplied,
    brokenLinks: linkOccurrences.filter((l) => l.status === "broken"),
  };

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");

  console.log(`\n=================================================`);
  console.log(`📊 Link Audit Report: ${REPORT_PATH}`);
  console.log(`   Articles Scanned:       ${report.totalArticlesScanned}`);
  console.log(`   Total Internal Links:   ${report.totalInternalLinksFound}`);
  console.log(`   Valid / Already Modern: ${report.validLinksCount}`);
  console.log(`   Fixable WordPress URLs: ${report.fixableLinksCount}`);
  console.log(`   Broken Links (404s):    ${report.brokenLinksCount}`);
  console.log(`   Fix Applied to DB:      ${report.fixedInDb ? "YES" : "NO"}`);
  console.log(`=================================================\n`);

  return report;
}

if (process.argv[1] && process.argv[1].endsWith("check-links.ts")) {
  try {
    auditAndFixLinks();
  } catch (err: any) {
    console.error("Link check error:", err.message);
    process.exit(1);
  }
}
