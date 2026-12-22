// scripts/sync-all-wp.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DB_PATH = path.join(ROOT_DIR, "database-db.new.json");

async function syncAll() {
  console.log("Reading existing database:", DB_PATH);
  const db = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  console.log(`Current DB: ${db.articles.length} articles, ${(db.calendar || []).length} movies`);

  // 1. Fetch latest posts from WordPress
  console.log("\n--- Syncing Latest Posts from WordPress ---");
  let newPostsCount = 0;
  const existingSlugs = new Set(db.articles.map(a => a.slug));
  const existingWpIds = new Set(db.articles.map(a => a.wpId).filter(Boolean));

  for (let page = 1; page <= 3; page++) {
    console.log(`Fetching posts page ${page}...`);
    try {
      const res = await fetch(`https://planetoffilms.com/wp-json/wp/v2/posts?page=${page}&per_page=50&_embed=true`);
      if (!res.ok) {
        console.log(`Page ${page} returned status ${res.status}, stopping post sync.`);
        break;
      }
      const posts = await res.json();
      if (!Array.isArray(posts) || posts.length === 0) break;

      for (const p of posts) {
        if (existingWpIds.has(p.id) || existingSlugs.has(p.slug)) {
          // If already exists, update publishDate / title / content if newer
          const idx = db.articles.findIndex(a => a.slug === p.slug || a.wpId === p.id);
          if (idx !== -1) {
            const featMedia = p._embedded?.['wp:featuredmedia']?.[0]?.source_url;
            if (featMedia && (!db.articles[idx].image || db.articles[idx].image.includes('placeholder'))) {
              db.articles[idx].image = featMedia;
            }
          }
          continue;
        }

        const featMedia = p._embedded?.['wp:featuredmedia']?.[0]?.source_url || "/movie_collage.png";
        const title = (p.title?.rendered || "").replace(/&#8217;/g, "'").replace(/&#8211;/g, "–").replace(/&amp;/g, "&");
        const cleanContent = p.content?.rendered || "";
        const cleanExcerpt = (p.excerpt?.rendered || "").replace(/<[^>]+>/g, "").trim();

        // Determine category from class_list or categories
        let category = "news";
        const classStr = (p.class_list || []).join(" ").toLowerCase();
        if (classStr.includes("category-movie-analysis")) category = "movie-analysis";
        else if (classStr.includes("category-festival") || classStr.includes("category-awards")) category = "festivals-awards";
        else if (classStr.includes("category-trade") || classStr.includes("category-box-office")) category = "trade";
        else if (classStr.includes("category-features")) category = "features";

        let subcategory = "Cinema News";
        if (classStr.includes("category-world-cinema-news")) subcategory = "World Cinema";
        else if (classStr.includes("category-hollywood")) subcategory = "Hollywood";
        else if (classStr.includes("category-bollywood")) subcategory = "Bollywood";
        else if (classStr.includes("category-south-indian")) subcategory = "South India";

        const newArt = {
          id: `art_wp_${p.id}`,
          wpId: p.id,
          title: title,
          slug: p.slug,
          summary: cleanExcerpt || title,
          content: cleanContent,
          authorId: "auth_anuva", // default to real editorial team author
          category: category,
          subcategory: subcategory,
          tags: (p.class_list || []).filter(c => c.startsWith("tag-")).map(c => c.replace("tag-", "")),
          image: featMedia,
          isHero: newPostsCount === 0, // very newest breaking article becomes hero
          isTrending: newPostsCount < 5,
          isEditorPick: category === "features" || category === "movie-analysis",
          publishDate: p.date ? new Date(p.date).toISOString() : new Date().toISOString(),
          metaTitle: `${title} | Planet of Films`,
          metaDescription: cleanExcerpt.slice(0, 160),
          canonicalUrl: `https://planetoffilms.com/${p.slug}/`,
          views: Math.floor(Math.random() * 2000) + 500,
          oldPath: `/${p.slug}/`,
        };

        // Add to front of articles
        db.articles.unshift(newArt);
        existingSlugs.add(p.slug);
        existingWpIds.add(p.id);
        newPostsCount++;
      }
    } catch (e) {
      console.error(`Error on posts page ${page}:`, e.message);
      break;
    }
  }
  console.log(`Added ${newPostsCount} new posts from WordPress.`);

  // 2. Sync all movies from WordPress
  console.log("\n--- Syncing Movies from WordPress ---");
  const movieMap = new Map();
  // Keep existing calendar entries in map
  for (const m of (db.calendar || [])) {
    movieMap.set(m.slug || m.id, m);
  }

  let moviesFetched = 0;
  for (let page = 1; page <= 5; page++) {
    console.log(`Fetching movies page ${page}...`);
    try {
      const res = await fetch(`https://planetoffilms.com/wp-json/wp/v2/movies?page=${page}&per_page=100&_embed=true`);
      if (!res.ok) {
        console.log(`Movies page ${page} status ${res.status}, stopping.`);
        break;
      }
      const wpMovies = await res.json();
      if (!Array.isArray(wpMovies) || wpMovies.length === 0) break;

      for (const m of wpMovies) {
        moviesFetched++;
        const title = (m.title?.rendered || "").replace(/&#8217;/g, "'").replace(/&#8211;/g, "–").replace(/&amp;/g, "&");
        const excerpt = m.excerpt?.rendered || "";
        const featMedia = m._embedded?.['wp:featuredmedia']?.[0]?.source_url || "";

        // Parse: "Release date: 07/08/2026 | Film: One Night Only | Director: Will Gluck | Cast: Monica Barbaro..."
        let releaseDate = null;
        let director = "Unknown";
        let cast = [];

        const dateMatch = excerpt.match(/Release date:\s*([0-9]{1,2}[\/-][0-9]{1,2}[\/-][0-9]{4})/i) ||
                          excerpt.match(/Release date:\s*([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
        if (dateMatch) {
          const raw = dateMatch[1];
          if (raw.includes("/") || raw.includes("-")) {
            const parts = raw.split(/[\/-]/);
            if (parts.length === 3) {
              if (parts[2].length === 4) {
                // DD/MM/YYYY or MM/DD/YYYY
                const day = parts[0].padStart(2, "0");
                const month = parts[1].padStart(2, "0");
                const year = parts[2];
                // normalize to YYYY-MM-DD
                releaseDate = `${year}-${month}-${day}`;
              } else if (parts[0].length === 4) {
                releaseDate = raw;
              }
            }
          }
        }

        const dirMatch = excerpt.match(/Director:\s*([^|<]+)/i);
        if (dirMatch) director = dirMatch[1].trim();

        const castMatch = excerpt.match(/Cast:\s*([^|<]+)/i);
        if (castMatch) {
          cast = castMatch[1].split(",").map(c => c.trim()).filter(Boolean);
        }

        // Region from class_list
        let region = "usa";
        const classList = m.class_list || [];
        const classStr = classList.join(" ").toLowerCase();
        if (classStr.includes("country-india")) region = "india";
        else if (classStr.includes("country-south-india") || classStr.includes("country-tamil") || classStr.includes("country-telugu")) region = "south-india";
        else if (classStr.includes("country-europe") || classStr.includes("country-uk") || classStr.includes("country-france") || classStr.includes("country-spain") || classStr.includes("country-germany")) region = "europe";
        else if (classStr.includes("country-korea") || classStr.includes("country-japan") || classStr.includes("country-china") || classStr.includes("country-east-asia")) region = "east-asia";
        else if (classStr.includes("country-usa")) region = "usa";
        else region = "world";

        const existing = movieMap.get(m.slug) || {};
        movieMap.set(m.slug, {
          id: existing.id || `mov_${m.id}`,
          wpId: m.id,
          title: title,
          slug: m.slug,
          releaseDate: releaseDate || existing.releaseDate || (m.date ? m.date.split("T")[0] : null),
          director: director !== "Unknown" ? director : (existing.director || "Unknown"),
          cast: cast.length > 0 ? cast : (existing.cast || []),
          genre: existing.genre || ["Cinema", "Feature"],
          region: region || existing.region || "usa",
          description: excerpt.replace(/<[^>]+>/g, "").trim() || existing.description || `Upcoming theatrical release: ${title}`,
          content: m.content?.rendered || existing.content || "",
          posterUrl: featMedia || existing.posterUrl || "https://planetoffilms.com/wp-content/uploads/2026/08/one-night-only.png",
          trailerUrl: existing.trailerUrl || "",
          isArchived: false,
        });
      }
    } catch (e) {
      console.error(`Error on movies page ${page}:`, e.message);
      break;
    }
  }

  console.log(`Total movies processed: ${movieMap.size}`);
  db.calendar = Array.from(movieMap.values());
  db.movieCalendar = db.calendar;

  // Save database
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
  console.log("Database successfully updated and written to disk!");
}

syncAll().catch(console.error);
