// scripts/prerender.mjs
// Prerenders semantic HTML and headlines directly into dist/index.html at build time
// Ensures view-source / curl shows full headlines and articles even before hydration!

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_INDEX = path.join(ROOT_DIR, "dist", "index.html");

if (!fs.existsSync(DIST_INDEX)) {
  console.log("[Prerender] dist/index.html not found, skipping.");
  process.exit(0);
}

// Load database
const dbPath = path.join(ROOT_DIR, "database-db.new.json");
const db = JSON.parse(fs.readFileSync(dbPath, "utf8"));

const heroArt = db.articles.find((a) => a.isHero) || db.articles[0];
const latest = db.articles.slice(0, 12);
const calendar = (db.calendar || db.movieCalendar || []).filter((m) => !m.isArchived).slice(0, 8);
const ott = (db.ottListings || []).slice(0, 6);

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

let ssrBody = `
<div id="ssr-container" style="max-width: 1400px; margin: 0 auto; padding: 2rem 1.5rem; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <header style="margin-bottom: 2.5rem; border-bottom: 1px solid #DDD; padding-bottom: 1rem;">
    <h1 style="font-size: 2.75rem; margin: 0; font-family: Georgia, serif; color: #0E0E0E;">Planet of Films</h1>
    <p style="color: #666; margin-top: 0.5rem; font-size: 1.05rem;">Global Cinema, Box Office Trade &amp; International Film Festival Intelligence</p>
  </header>
  <main>
    <article style="margin-bottom: 3rem; border-bottom: 2px solid #C5A059; padding-bottom: 2rem;">
      <span style="text-transform: uppercase; letter-spacing: 0.15em; color: #C5A059; font-weight: bold; font-size: 0.85rem;">Top Story · ${escapeHtml(heroArt.category)}</span>
      <h2 style="font-size: 2.75rem; line-height: 1.15; margin: 0.75rem 0 1rem; color: #0E0E0E; font-family: Georgia, serif;">
        <a href="/${escapeHtml(heroArt.category)}/${escapeHtml(heroArt.slug)}" style="color: inherit; text-decoration: none;">${escapeHtml(heroArt.title)}</a>
      </h2>
      <p style="font-size: 1.2rem; line-height: 1.6; color: #444; max-width: 850px;">${escapeHtml(heroArt.summary)}</p>
    </article>

    <section style="margin-bottom: 3rem;">
      <h3 style="font-size: 1.75rem; border-bottom: 1px solid #DDD; padding-bottom: 0.5rem; margin-bottom: 1.5rem; font-family: Georgia, serif;">The Latest Film News &amp; Critical Intelligence</h3>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.5rem;">
        ${latest.map((a) => `
          <article style="border: 1px solid #E5E5E5; padding: 1.25rem; background: #FFF;">
            <span style="font-size: 0.75rem; text-transform: uppercase; color: #C5A059; font-weight: bold; letter-spacing: 0.05em;">${escapeHtml(a.category)}</span>
            <h4 style="font-size: 1.25rem; margin: 0.5rem 0; line-height: 1.3;">
              <a href="/${escapeHtml(a.category)}/${escapeHtml(a.slug)}" style="color: #0E0E0E; text-decoration: none;">${escapeHtml(a.title)}</a>
            </h4>
            <p style="font-size: 0.875rem; color: #666; line-height: 1.5;">${escapeHtml(a.summary)}</p>
          </article>
        `).join("")}
      </div>
    </section>

    <section style="margin-bottom: 3rem;">
      <h3 style="font-size: 1.75rem; border-bottom: 1px solid #DDD; padding-bottom: 0.5rem; margin-bottom: 1.5rem; font-family: Georgia, serif;">Box Office &amp; Theatrical Pulse</h3>
      <p style="color: #666; font-size: 0.95rem;">Top 5 Weekend Gross Estimates, Global Cumulative Theatrical Intelligence &amp; Studio Distribution Analysis.</p>
    </section>

    <section style="margin-bottom: 3rem;">
      <h3 style="font-size: 1.75rem; border-bottom: 1px solid #DDD; padding-bottom: 0.5rem; margin-bottom: 1.5rem; font-family: Georgia, serif;">Festivals &amp; Awards Circuit</h3>
      <p style="color: #666; font-size: 0.95rem;">Live dispatches and gold statuette predictions from Cannes, Venice, Sundance, Berlinale, and the 99th Academy Awards.</p>
    </section>

    <section style="margin-bottom: 3rem;">
      <h3 style="font-size: 1.75rem; border-bottom: 1px solid #DDD; padding-bottom: 0.5rem; margin-bottom: 1.5rem; font-family: Georgia, serif;">Upcoming 2026/2027 Theatrical Movie Calendar</h3>
      <ul style="list-style: none; padding: 0;">
        ${calendar.map((m) => `
          <li style="margin-bottom: 0.75rem; padding: 0.75rem; border: 1px solid #EEE;">
            <strong style="color: #0E0E0E;">${escapeHtml(m.title)}</strong> — Release Date: <span style="color: #C5A059;">${escapeHtml(m.releaseDate || "TBD")}</span> (${escapeHtml(m.region || "World")})
          </li>
        `).join("")}
      </ul>
    </section>
  </main>
</div>
`;

let html = fs.readFileSync(DIST_INDEX, "utf8");

// Set rich title & description if not present
html = html.replace(/<title>.*?<\/title>/i, `<title>Planet of Films | Global Cinema, Box Office Trade & Film Festival Intelligence</title>`);
if (!html.includes('name="description"')) {
  html = html.replace('<head>', `<head>\n  <meta name="description" content="Daily film journalism, box office metrics, festival coverage from Cannes, Venice, and Busan, and in-depth critical analysis." />`);
}

// Inject SSR semantic HTML inside <noscript> so crawlers & SEO index every headline,
// while regular browser visitors get a smooth, dark, instant render with zero unstyled flash (FOUC).
if (html.includes('<div id="root"></div>')) {
  html = html.replace('<div id="root"></div>', `<div id="root"></div>\n  <noscript id="seo-noscript">\n${ssrBody}\n  </noscript>`);
}

// Ensure initial data has both latest articles and genuine movie analysis essays
const recentArts = (db.articles || []).slice(0, 80);
const analysisEssays = (db.articles || []).filter((a) => a.category === "movie-analysis" && !a.title.toLowerCase().includes("review")).slice(0, 10);
const initialArtSet = new Set(recentArts.map(a => a.id));
const combinedInitialArts = [...recentArts];
for (const a of analysisEssays) {
  if (!initialArtSet.has(a.id)) {
    initialArtSet.add(a.id);
    combinedInitialArts.push(a);
  }
}

// Inject instant client hydration initial data to eliminate loading spinner and lag
const clientInitialData = {
  articles: combinedInitialArts.map(({ content, ...rest }) => rest),
  authors: db.authors || [],
  calendar: db.calendar || db.movieCalendar || [],
  polls: db.polls || [],
  webStories: (db.webStories || []).slice(0, 15),
  ottListings: (db.ottListings || []).slice(0, 15),
};

const initialDataScript = `<script id="__POF_INITIAL_DATA__">window.__INITIAL_DATA__ = ${JSON.stringify(clientInitialData).replace(/</g, "\\u003c")};</script>`;

if (!html.includes('id="__POF_INITIAL_DATA__"')) {
  html = html.replace('</head>', `  ${initialDataScript}\n</head>`);
}

fs.writeFileSync(DIST_INDEX, html, "utf8");
console.log("[Prerender] Successfully injected semantic HTML and instant initial data into dist/index.html!");
