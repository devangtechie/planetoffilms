// scripts/migration-check.ts
// Automated Migration Crawler & 301 Redirect Auditor.
// Crawls all WordPress oldPath URLs and 301 redirects against the server,
// verifying that every legacy URL resolves to HTTP 200 or 301 -> 200 (Zero Traffic Loss).

import fs from "node:fs";
import path from "node:path";
import { URL } from "node:url";

const ROOT_DIR = process.cwd();
const DATA_DIR = process.env.DATA_DIR || ROOT_DIR;
const DB_PATH = path.resolve(DATA_DIR, "database-db.new.json");
const REPORT_PATH = path.resolve(ROOT_DIR, "migration-audit-report.json");

interface MigrationCheckResult {
  sourcePath: string;
  initialStatus: number;
  redirectLocation: string | null;
  finalStatus: number;
  ok: boolean;
  error?: string;
}

interface MigrationAuditReport {
  timestamp: string;
  targetHost: string;
  totalUrlsChecked: number;
  passedCount: number;
  failedCount: number;
  redirectCount: number;
  direct200Count: number;
  failures: MigrationCheckResult[];
}

export async function runMigrationCheck(options: {
  host?: string;
  concurrency?: number;
  limit?: number;
  paths?: string[];
} = {}) {
  const args = process.argv.slice(2);
  const targetHost = (
    options.host ||
    (() => {
      const idx = args.indexOf("--host");
      return idx !== -1 ? args[idx + 1] : "http://127.0.0.1:3000";
    })()
  ).replace(/\/+$/, "");

  const concurrency =
    options.concurrency ||
    (() => {
      const idx = args.indexOf("--concurrency");
      return idx !== -1 ? parseInt(args[idx + 1], 10) : 10;
    })();

  const limit =
    options.limit ||
    (() => {
      const idx = args.indexOf("--limit");
      return idx !== -1 ? parseInt(args[idx + 1], 10) : Infinity;
    })();

  console.log("=================================================");
  console.log("🕵️ PlanetOfFilms 301 Redirect & Migration Crawler");
  console.log("=================================================");
  console.log(`Target Host: ${targetHost}`);
  console.log(`Concurrency: ${concurrency}`);
  console.log(`Limit:       ${limit === Infinity ? "None (All)" : limit}\n`);

  let oldPaths: string[] = [];

  if (options.paths && options.paths.length > 0) {
    oldPaths = options.paths;
  } else {
    if (!fs.existsSync(DB_PATH)) {
      throw new Error(`Database file not found at: ${DB_PATH}`);
    }
    const dbData = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
    const pathSet = new Set<string>();

    for (const art of dbData.articles || []) {
      if (art.oldPath) pathSet.add(art.oldPath);
    }
    for (const m of dbData.calendar || []) {
      if (m.oldPath) pathSet.add(m.oldPath);
    }
    for (const r of dbData.redirects || []) {
      if (r.sourcePath) pathSet.add(r.sourcePath);
    }

    oldPaths = Array.from(pathSet);
  }

  const selectedPaths = oldPaths.slice(0, limit);
  console.log(`Auditing ${selectedPaths.length} migration routes against ${targetHost}...\n`);

  const report: MigrationAuditReport = {
    timestamp: new Date().toISOString(),
    targetHost,
    totalUrlsChecked: selectedPaths.length,
    passedCount: 0,
    failedCount: 0,
    redirectCount: 0,
    direct200Count: 0,
    failures: [],
  };

  const queue = [...selectedPaths];
  let completed = 0;

  async function checkRoute(sourcePath: string): Promise<MigrationCheckResult> {
    const formattedPath = sourcePath.startsWith("/") ? sourcePath : `/${sourcePath}`;
    const testUrl = `${targetHost}${formattedPath}`;

    try {
      // 1. Initial request with manual redirect handling
      const res = await fetch(testUrl, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });

      const initialStatus = res.status;
      let redirectLocation = res.headers.get("location");
      let finalStatus = initialStatus;

      if ([301, 302, 307, 308].includes(initialStatus) && redirectLocation) {
        // Resolve redirect URL
        let resolvedRedirectUrl = redirectLocation;
        if (redirectLocation.startsWith("/")) {
          resolvedRedirectUrl = `${targetHost}${redirectLocation}`;
        }

        const secondRes = await fetch(resolvedRedirectUrl, {
          method: "GET",
          signal: AbortSignal.timeout(10000),
        });
        finalStatus = secondRes.status;
      }

      const ok = finalStatus === 200;
      return {
        sourcePath,
        initialStatus,
        redirectLocation,
        finalStatus,
        ok,
      };
    } catch (err: any) {
      return {
        sourcePath,
        initialStatus: 0,
        redirectLocation: null,
        finalStatus: 0,
        ok: false,
        error: err.message,
      };
    }
  }

  async function worker() {
    while (queue.length > 0) {
      const p = queue.shift();
      if (!p) break;

      const result = await checkRoute(p);
      completed++;

      if (result.ok) {
        report.passedCount++;
        if (result.redirectLocation) {
          report.redirectCount++;
        } else {
          report.direct200Count++;
        }
      } else {
        report.failedCount++;
        report.failures.push(result);
        console.warn(`❌ FAIL [${result.initialStatus} -> ${result.finalStatus}]: ${p} -> ${result.error || result.redirectLocation || "Target not 200"}`);
      }

      if (completed % 100 === 0 || completed === selectedPaths.length) {
        console.log(`[${completed}/${selectedPaths.length}] Verified (${report.passedCount} passed, ${report.failedCount} failed)`);
      }
    }
  }

  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");

  console.log(`\n=================================================`);
  console.log(`📊 Migration Audit Complete: ${REPORT_PATH}`);
  console.log(`   Total URLs Audited:   ${report.totalUrlsChecked}`);
  console.log(`   Passed (200 / 301->200): ${report.passedCount}`);
  console.log(`   Failed (404/500/timeout): ${report.failedCount}`);
  console.log(`   Success Rate:         ${((report.passedCount / (report.totalUrlsChecked || 1)) * 100).toFixed(2)}%`);
  console.log(`=================================================\n`);

  return report;
}

if (process.argv[1] && process.argv[1].endsWith("migration-check.ts")) {
  runMigrationCheck().catch((err) => {
    console.error("Migration audit failed:", err);
    process.exit(1);
  });
}
