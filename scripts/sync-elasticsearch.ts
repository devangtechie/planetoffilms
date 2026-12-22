// scripts/sync-elasticsearch.ts
// Bulk imports all published posts from database-db.new.json into Elasticsearch.
// Usage: ELASTICSEARCH_URL="http://localhost:9200" npm run es:index

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { searchEngine } from "../server/search.js";

async function runBulkIndex() {
  if (!process.env.ELASTICSEARCH_URL) {
    console.error("ERROR: ELASTICSEARCH_URL environment variable is required.");
    console.error('Example: ELASTICSEARCH_URL="http://localhost:9200" npm run es:index');
    process.exit(1);
  }

  const dbPath = path.resolve(process.cwd(), process.env.DB_FILE || "database-db.new.json");
  if (!fs.existsSync(dbPath)) {
    console.error(`ERROR: Database file not found at ${dbPath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(dbPath, "utf8").replace(/^\uFEFF/, ""));
  const articles = raw.articles || [];

  console.log("==================================================");
  console.log("Planet of Films - Elasticsearch Bulk Indexer");
  console.log(`Target: ${process.env.ELASTICSEARCH_URL}`);
  console.log(`Total posts in DB: ${articles.length}`);
  console.log("==================================================");

  const res = await searchEngine.bulkIndexPosts(articles);
  console.log(`[Elasticsearch] Bulk indexing complete: ${res.indexed} indexed, ${res.failed} failed.`);
  if (res.failed > 0 && res.indexed === 0) {
    process.exit(1);
  }
}

runBulkIndex().catch((err) => {
  console.error("Elasticsearch bulk index failed:", err);
  process.exit(1);
});
