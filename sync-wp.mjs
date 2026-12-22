// sync-wp.mjs
// Automated Daily / Incremental Sync from WordPress
// Run once: node sync-wp.mjs
// Run continuously (daily daemon): node sync-wp.mjs --daemon

import fs from "fs";

const BASE = "https://planetoffilms.com/wp-json";

const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”"
};
const LATIN1 = "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(" ");
LATIN1.forEach((name, i) => { NAMED[name] = String.fromCharCode(160 + i); });
NAMED.nbsp = " ";

const decode = (s = "") =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z0-9]+);/gi, (m, n) => NAMED[n] ?? NAMED[n.toLowerCase()] ?? m);

const text = (html = "") => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const rendered = (o) => (o && typeof o === "object" ? o.rendered ?? "" : o ?? "");
const poster = (it) =>
  it.story_poster?.url ||
  it._embedded?.["wp:featuredmedia"]?.[0]?.source_url ||
  it.featured_media_url ||
  it.yoast_head_json?.og_image?.[0]?.url ||
  null;

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

function extractColorFromHtml(html = "", fallback = "#FFFFFF") {
  const m = String(html).match(/color:\s*(#[0-9a-fA-F]{3,8}|rgb\([^)]+\))/i);
  if (!m) return fallback;
  const val = m[1].trim();
  if (/^#[0-9a-f]{3}$/i.test(val)) {
    return "#" + val.slice(1).split("").map((c) => c + c).join("");
  }
  return val;
}

function parseWpStorySlides(rawStory) {
  const pages = rawStory?.story_data?.pages;
  if (!Array.isArray(pages) || pages.length === 0) return [];
  const defaultDur = Number(rawStory?.story_data?.defaultPageDuration) || 7;
  return pages.map((pg, idx) => {
    const els = Array.isArray(pg?.elements) ? pg.elements : [];
    const imgEl = els.find(
      (e) => (e?.type === "image" || e?.type === "gif") && (e?.resource?.src || e?.url)
    );
    const vidEl = !imgEl ? els.find((e) => e?.type === "video" && e?.resource?.poster) : null;
    const imageUrl = imgEl?.resource?.src || imgEl?.url || vidEl?.resource?.poster || "";

    const isFramedTop = Boolean(
      imgEl && (Number(imgEl.height) > 0 && Number(imgEl.height) <= 520) && (Number(imgEl.width) <= 380 || Number(imgEl.x) > 10)
    );

    const textEls = els
      .filter((e) => e?.type === "text" && typeof e?.content === "string" && text(e.content))
      .map((e) => ({
        raw: text(e.content),
        fontSize: Number(e?.fontSize) || 18,
        y: Number(e?.y) || 0,
        color: extractColorFromHtml(e.content, "#FFFFFF"),
        align: e?.textAlign || "left",
        font: e?.font?.family || "Roboto",
        linkUrl: e?.link?.url || "",
      }));

    let kicker = idx === 0 ? "Web Story" : `Slide ${idx + 1}`;
    let heading = "";
    let body = "";
    let headingColor = "#FFFFFF";
    let bodyColor = "#FFFFFF";
    let align = "left";
    let fontFamily = "Roboto";
    let ctaLabel = "";
    let ctaUrl = "";

    if (textEls.length === 1) {
      heading = textEls[0].raw;
      headingColor = textEls[0].color;
      align = textEls[0].align;
      fontFamily = textEls[0].font;
      if (textEls[0].linkUrl) {
        ctaUrl = textEls[0].linkUrl;
        ctaLabel = "Read Full Story";
      }
    } else if (textEls.length >= 2) {
      const sortedBySize = [...textEls].sort((a, b) => b.fontSize - a.fontSize || a.y - b.y);
      const headEl = sortedBySize[0];
      heading = headEl.raw;
      headingColor = headEl.color;
      fontFamily = headEl.font || "Roboto";
      const others = textEls.filter((t) => t !== headEl);
      body = others.map((o) => o.raw).join(" ");
      bodyColor = others[0]?.color || "#FFFFFF";
      align = others[0]?.align || headEl.align || "left";
      const linked = textEls.find((t) => t.linkUrl);
      if (linked) {
        ctaUrl = linked.linkUrl;
        ctaLabel = "Read More";
      }
    }

    const bgHex = pg?.backgroundColor?.color
      ? rgbToHex(pg.backgroundColor.color.r, pg.backgroundColor.color.g, pg.backgroundColor.color.b)
      : "#0E0E0E";

    const anims = Array.isArray(pg?.animations) ? pg.animations : [];
    const animType = anims[0]?.type || "";
    const animation = animType.includes("zoom")
      ? "zoom-in"
      : animType.includes("pulse")
        ? "pulse"
        : animType.includes("fade")
          ? "fade-in"
          : "fade-in";

    return {
      id: pg?.id || `wp_slide_${idx + 1}`,
      imageUrl,
      kicker: idx === 0 ? "Feature Story" : `Slide ${idx + 1}`,
      heading: heading || text(rendered(rawStory.title)) || `Slide ${idx + 1}`,
      text: body,
      ctaLabel,
      ctaUrl,
      bgColor: bgHex,
      textColor: headingColor,
      bodyColor,
      fontFamily,
      mediaFrame: isFramedTop ? "framed-top" : "full-bleed",
      durationSec: Math.min(20, Math.max(3, Number(pg?.pageDuration) || defaultDur)),
      layout: "bottom-card",
      textAlign: ["left", "center", "right", "justify"].includes(align) ? align : "left",
      fontSize: isFramedTop ? "md" : idx === 0 ? "lg" : "md",
      animation,
      overlayOpacity: isFramedTop ? 0 : 78,
    };
  });
}

export async function syncWebStoriesFromWp(dbService) {
  let page = 1;
  let imported = 0;
  let updated = 0;
  while (page <= 5) {
    const res = await fetch(`${BASE}/web-stories/v1/web-story?per_page=20&page=${page}&_embed=1`, {
      headers: {
        "User-Agent": "Mozilla/5.0 PlanetOfFilms/2.0",
        Accept: "application/json",
      },
    });
    if (!res.ok) break;
    const list = await res.json();
    if (!Array.isArray(list) || list.length === 0) break;
    for (const s of list) {
      const existing = dbService.getWebStoryBySlugOrId?.(s.slug || String(s.id));
      const slides = parseWpStorySlides(s);
      const storyObj = {
        id: existing?.id || `story_wp_${s.id}`,
        wpId: s.id,
        title: text(rendered(s.title)) || "Untitled Web Story",
        slug: s.slug,
        posterUrl: poster(s) || slides.find((sl) => sl.imageUrl)?.imageUrl || null,
        link: s.link || `/web-stories/${s.slug}`,
        oldPath: oldPath(s),
        publishedAt: s.date_gmt ? s.date_gmt + "Z" : s.date,
        publisherName: "Planet of Films",
        status: s.status === "draft" ? "draft" : "published",
        slides: slides.length > 0 ? slides : existing?.slides || [],
      };
      if (existing) {
        if (storyObj.slides.length > 0 && (!existing.slides?.length || !existing.slides[0]?.mediaFrame)) {
          await dbService.saveWebStory(storyObj, "wp_story_sync");
          updated++;
        }
      } else {
        await dbService.saveWebStory(storyObj, "wp_story_sync");
        imported++;
      }
    }
    if (list.length < 20) break;
    page++;
  }
  return { imported, updated };
}

const terms = (it) => (it._embedded?.["wp:term"] || []).flat().filter(Boolean);
const termsOf = (it, taxonomy) =>
  terms(it).filter((t) => t.taxonomy === taxonomy).map((t) => ({ id: t.id, name: decode(t.name), slug: t.slug }));

const oldPath = (it) => {
  try { return new URL(it.link).pathname; } catch { return null; }
};

const seo = (it) =>
  it.yoast_head_json
    ? { title: it.yoast_head_json.title || null, description: it.yoast_head_json.description || null }
    : null;

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, june: 6, jun: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

const isoDate = (y, mo, d) => {
  const dt = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
  if (dt.getUTCFullYear() !== Number(y) || dt.getUTCMonth() !== Number(mo) - 1 || dt.getUTCDate() !== Number(d)) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

function parseLooseDate(s) {
  if (!s) return null;
  for (const m of s.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)) {
    const r = isoDate(m[3], m[2], m[1]) || isoDate(m[3], m[1], m[2]);
    if (r) return r;
  }
  for (const m of s.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)) {
    const r = isoDate(m[1], m[2], m[3]);
    if (r) return r;
  }
  for (const m of s.matchAll(/(?<![A-Za-z])([A-Za-z]{3,9})\.?\s*(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(\d{4})/g)) {
    const mo = MONTHS[m[1].toLowerCase()];
    const r = mo && isoDate(m[3], mo, m[2]);
    if (r) return r;
  }
  for (const m of s.matchAll(/(?<!\d)(\d{1,2})(?:st|nd|rd|th)?\s*([A-Za-z]{3,9})\.?\s*,?\s*(\d{4})/g)) {
    const mo = MONTHS[m[2].toLowerCase()];
    const r = mo && isoDate(m[3], mo, m[1]);
    if (r) return r;
  }
  return null;
}

function parseMovieExcerpt(html) {
  let t = text(html);
  t = t.replace(/^\s*elease\s+date/i, "Release date");
  t = t.replace(/^\s*Film\s+(?![:–—-])/i, "Film: ");
  t = t.replace(/(^|\|\s*|,\s*)(Release\s*date|Film|Directer|Director|Cast)\s*[–—-]\s*/gi, "$1$2: ");
  t = t.replace(/\s*,\s*(Release\s*date|Film|Directer|Director|Cast):/gi, " | $1:");
  t = t.replace(/\s*,\s*Film\s+(?![:–—-])/gi, " | Film: ");
  const f = {};
  for (const part of t.split(/\s*\|\s*/)) {
    const i = part.indexOf(":");
    if (i === -1) continue;
    const key = part.slice(0, i).trim().toLowerCase().replace(/\s+/g, " ");
    f[key] = part.slice(i + 1).trim();
  }
  if (!f["director"] && f["directer"]) { f["director"] = f["directer"]; delete f["directer"]; }
  if (f["film"]) f["film"] = f["film"].replace(/^["'‘’“”]+|["'‘’“”]+$/g, "").trim();
  return f;
}

function mapCategory(cats) {
  const slugs = (cats || []).map((c) => (c.slug || "").toLowerCase());
  if (slugs.some((s) => s.includes("movie-analysis") || s.includes("round-up"))) return "movie-analysis";
  if (slugs.some((s) => s.includes("trade") || s.includes("box-office"))) return "trade";
  if (slugs.some((s) => s.includes("festival") || s.includes("award"))) return "festivals-awards";
  if (
    slugs.some(
      (s) =>
        s.includes("depth") ||
        s.includes("review") ||
        s.includes("analysis") ||
        s.includes("feature") ||
        s.includes("watch")
    )
  )
    return "features";
  return "news";
}

function mapSections(cat, cats) {
  const sections = ["home"];
  if (cat === "features") sections.push("features");
  else if (cat === "trade") sections.push("trade");
  else if (cat === "festivals-awards") sections.push("festivals-awards");
  else if (cat === "movie-analysis") sections.push("movie-analysis");
  else {
    const names = (cats || []).map((c) => (c.slug || c.name || "").toLowerCase()).join(" ");
    if (names.includes("bollywood") || names.includes("hindi")) sections.push("news-bollywood");
    else if (names.includes("hollywood")) sections.push("news-hollywood");
    else if (names.includes("china") || names.includes("korea") || names.includes("japan")) sections.push("news-ckj");
    else if (names.includes("europe") || names.includes("uk") || names.includes("france")) sections.push("news-europe");
    else sections.push("news-world");
  }
  return sections;
}

function mapRegion(m) {
  const str = (
    (m.releaseRegion || "") +
    " " +
    (m.countries || []).map((c) => c.name).join(" ")
  ).toLowerCase();
  if (str.includes("south india")) return "south-india";
  if (str.includes("india")) return "india";
  if (str.includes("usa") || str.includes("limited")) return "usa";
  if (
    str.includes("spain") ||
    str.includes("france") ||
    str.includes("uk") ||
    str.includes("europe")
  )
    return "europe";
  if (str.includes("korea") || str.includes("japan") || str.includes("east asia"))
    return "east-asia";
  return "world";
}

// Fetch incremental items from an endpoint until a full streak of existing items is encountered
async function fetchIncremental(endpoint, existingWpIds, existingSlugs = new Set(), maxPages = 25) {
  const newItems = [];
  let page = 1;
  let consecutiveExisting = 0;

  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 PlanetOfFilms/2.0",
    "Accept": "application/json",
  };

  while (page <= maxPages && consecutiveExisting < 20) {
    const sep = endpoint.includes("?") ? "&" : "?";
    const url = `${BASE}/${endpoint}${sep}per_page=20&page=${page}&_embed=1`;
    let res = null;
    let retries = 2;

    while (retries >= 0) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        res = await fetch(url, { headers, signal: controller.signal });
        clearTimeout(timeoutId);
        if (res && res.ok) break;
        retries--;
      } catch (err) {
        retries--;
        if (retries < 0) {
          console.warn(`[Sync] Warning fetching ${endpoint} page ${page}:`, err.message);
          break;
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
    }

    if (!res || !res.ok) break;

    try {
      const items = await res.json();
      if (!Array.isArray(items) || items.length === 0) break;

      for (const item of items) {
        const slugLower = (item.slug || "").toLowerCase();
        if (existingWpIds.has(item.id) || (slugLower && existingSlugs.has(slugLower))) {
          consecutiveExisting++;
          if (consecutiveExisting >= 20) break;
          continue;
        }
        consecutiveExisting = 0;
        newItems.push(item);
      }

      if (items.length < 20) break;
      page++;
    } catch (err) {
      console.warn(`[Sync] JSON parse error for ${endpoint} page ${page}:`, err.message);
      break;
    }
  }

  return newItems;
}

function safeWriteFile(filePath, data) {
  try {
    fs.writeFileSync(filePath, data, "utf8");
    return true;
  } catch (err) {
    console.warn(`[Sync] Could not write to ${filePath} (${err.message}). Continuing in-memory.`);
    return false;
  }
}

let activeSyncPromise = null;

export async function runSync(dbService = null) {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }
  activeSyncPromise = executeSync(dbService).finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

async function executeSync(dbService = null) {
  const startTime = Date.now();
  console.log(`\n======================================================`);
  console.log(`[Sync] Starting WordPress sync at ${new Date().toISOString()}`);
  console.log(`[Sync] Target: ${BASE}`);
  console.log(`======================================================`);

  let clean = { posts: [], movies: [], webStories: [] };
  if (fs.existsSync("clean-data.json")) {
    try {
      clean = JSON.parse(fs.readFileSync("clean-data.json", "utf8").replace(/^\uFEFF/, ""));
    } catch {}
  }

  // Gather all known IDs & slugs across clean-data, active DatabaseService, and database files
  const existingPostIds = new Set((clean.posts || []).map((p) => p.wpId).filter(Boolean));
  const existingPostSlugs = new Set((clean.posts || []).map((p) => (p.slug || "").toLowerCase()).filter(Boolean));
  const existingMovieIds = new Set((clean.movies || []).map((m) => m.wpId).filter(Boolean));
  const existingMovieSlugs = new Set((clean.movies || []).map((m) => (m.slug || "").toLowerCase()).filter(Boolean));
  const existingStoryIds = new Set((clean.webStories || []).map((s) => s.wpId).filter(Boolean));
  const existingStorySlugs = new Set((clean.webStories || []).map((s) => (s.slug || "").toLowerCase()).filter(Boolean));

  const collectFromData = (d) => {
    for (const a of d.articles || []) {
      if (a.wpId) existingPostIds.add(Number(a.wpId));
      if (a.id && a.id.startsWith("art_wp_")) {
        const idNum = parseInt(a.id.replace("art_wp_", ""), 10);
        if (!isNaN(idNum)) existingPostIds.add(idNum);
      }
      if (a.slug) existingPostSlugs.add(a.slug.toLowerCase());
    }
    for (const m of d.calendar || []) {
      if (m.wpId) existingMovieIds.add(Number(m.wpId));
      if (m.id && m.id.startsWith("cal_wp_")) {
        const idNum = parseInt(m.id.replace("cal_wp_", ""), 10);
        if (!isNaN(idNum)) existingMovieIds.add(idNum);
      }
      if (m.slug) existingMovieSlugs.add(m.slug.toLowerCase());
    }
    for (const s of d.webStories || []) {
      if (s.wpId) existingStoryIds.add(Number(s.wpId));
      if (s.slug) existingStorySlugs.add(s.slug.toLowerCase());
    }
  };

  if (dbService) {
    collectFromData({
      articles: dbService.getAllArticles?.() || [],
      calendar: dbService.getAllCalendar?.() || [],
      webStories: dbService.getWebStories?.() || [],
    });
  } else {
    for (const f of ["database-db.new.json", "database-db.json"]) {
      if (fs.existsSync(f)) {
        try {
          const d = JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));
          collectFromData(d);
        } catch {}
      }
    }
  }

  // 1. Fetch new posts
  console.log(`[Sync] Checking for newly published posts (known: ${existingPostIds.size})...`);
  const rawNewPosts = await fetchIncremental("wp/v2/posts", existingPostIds, existingPostSlugs, 25);
  console.log(`[Sync] Found ${rawNewPosts.length} new posts on WordPress.`);

  // 2. Fetch new movies
  console.log(`[Sync] Checking for newly added movies (known: ${existingMovieIds.size})...`);
  const rawNewMovies = await fetchIncremental("wp/v2/movies", existingMovieIds, existingMovieSlugs, 10);
  console.log(`[Sync] Found ${rawNewMovies.length} new movies on WordPress.`);

  // 3. Fetch new web stories
  console.log(`[Sync] Checking for newly added web stories (known: ${existingStoryIds.size})...`);
  const rawNewStories = await fetchIncremental("web-stories/v1/web-story", existingStoryIds, existingStorySlugs, 5);
  console.log(`[Sync] Found ${rawNewStories.length} new web stories on WordPress.`);

  // Transform new posts
  const newCleanPosts = rawNewPosts.map((p) => {
    const content = rendered(p.content);
    const img = poster(p);
    return {
      wpId: p.id,
      slug: p.slug,
      title: text(rendered(p.title)),
      excerpt: text(rendered(p.excerpt)),
      contentHtml: content,
      featuredImage: img,
      categories: termsOf(p, "category"),
      tags: termsOf(p, "post_tag"),
      author: p._embedded?.author?.[0]?.name || null,
      status: p.status,
      publishedAt: p.date_gmt ? p.date_gmt + "Z" : p.date,
      modifiedAt: p.modified_gmt ? p.modified_gmt + "Z" : p.modified,
      oldPath: oldPath(p),
      seo: seo(p),
    };
  });

  // Transform new movies
  const newCleanMovies = rawNewMovies.map((m) => {
    const f = parseMovieExcerpt(rendered(m.excerpt));
    const exText = text(rendered(m.excerpt));
    const rd = f["release date"] || f["release"] || f["releasedate"] || null;
    let releaseDate = rd ? parseLooseDate(rd) : null;
    let releaseRegion = rd ? (rd.match(/\(([^)]+)\)/) || [])[1] || null : null;

    if (!releaseDate && exText) {
      const di = exText.search(/date/i);
      releaseDate = (di >= 0 ? parseLooseDate(exText.slice(di)) : null) || parseLooseDate(exText);
    }

    const known = new Set(["release date", "film", "director", "cast"]);
    const extra = Object.fromEntries(Object.entries(f).filter(([k]) => !known.has(k)));
    const img = poster(m);

    return {
      wpId: m.id,
      slug: m.slug,
      title: text(rendered(m.title)),
      filmTitle: f["film"] || null,
      director: f["director"] || null,
      cast: f["cast"] ? f["cast"].split(",").map((s) => s.trim()).filter(Boolean) : [],
      releaseDate,
      releaseRegion,
      releaseDateRaw: rd,
      excerptRaw: exText || null,
      extra,
      descriptionHtml: rendered(m.content) || null,
      poster: img,
      countries: termsOf(m, "country"),
      status: m.status,
      publishedAt: m.date_gmt ? m.date_gmt + "Z" : m.date,
      modifiedAt: m.modified_gmt ? m.modified_gmt + "Z" : m.modified,
      oldPath: oldPath(m),
      seo: seo(m),
    };
  });

  // Transform new web stories (including Google story_data pages/slides)
  const newCleanStories = rawNewStories.map((s) => ({
    wpId: s.id,
    slug: s.slug,
    title: text(rendered(s.title)),
    poster: poster(s),
    link: s.link,
    publishedAt: s.date_gmt ? s.date_gmt + "Z" : s.date,
    oldPath: oldPath(s),
    slides: parseWpStorySlides(s),
  }));

  if (newCleanPosts.length > 0 || newCleanMovies.length > 0 || newCleanStories.length > 0) {
    // Prepend to clean-data.json
    clean.posts = [...newCleanPosts, ...(clean.posts || [])];
    clean.movies = [...newCleanMovies, ...(clean.movies || [])];
    clean.webStories = [...newCleanStories, ...(clean.webStories || [])];
    safeWriteFile("clean-data.json", JSON.stringify(clean, null, 2));

    // Update image-urls.txt
    if (fs.existsSync("image-urls.txt")) {
      try {
        const existingUrls = new Set(fs.readFileSync("image-urls.txt", "utf8").split("\n").filter(Boolean));
        [...newCleanPosts, ...newCleanMovies, ...newCleanStories].forEach((it) => {
          const url = it.featuredImage || it.poster;
          if (url) existingUrls.add(url);
        });
        safeWriteFile("image-urls.txt", [...existingUrls].join("\n"));
      } catch {}
    }

    // Update redirects.json
    if (fs.existsSync("redirects.json")) {
      try {
        const redirects = JSON.parse(fs.readFileSync("redirects.json", "utf8").replace(/^\uFEFF/, ""));
        const existingSources = new Set(redirects.map((r) => r.source));
        [...newCleanPosts, ...newCleanMovies, ...newCleanStories].forEach((it) => {
          if (it.oldPath && !existingSources.has(it.oldPath)) {
            redirects.push({ source: it.oldPath, wpId: it.wpId, slug: it.slug });
          }
        });
        safeWriteFile("redirects.json", JSON.stringify(redirects, null, 2));
      } catch {}
    }
  }

  // Convert to database schemas
  const newDbArticles = newCleanPosts.map((p) => {
    const cat = mapCategory(p.categories);
    const subcat = p.categories?.[0]?.name || "Cinema";
    const featImg = p.featuredImage || "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800";
    return {
      id: "art_wp_" + p.wpId,
      wpId: p.wpId,
      title: p.title || "Untitled",
      subHeadline: "",
      slug: p.slug,
      content: p.contentHtml || "",
      summary: p.excerpt || p.title || "",
      authorId: "auth_1",
      category: cat,
      subcategory: subcat,
      sections: mapSections(cat, p.categories),
      postType: "news",
      status: "published",
      tags: (p.tags || []).map((t) => t.name),
      image: featImg,
      ogImage: featImg,
      isHero: false,
      isTrending: true,
      isEditorPick: false,
      publishDate: p.publishedAt || new Date().toISOString(),
      metaTitle: p.seo?.title || p.title,
      metaDescription: p.seo?.description || p.excerpt || p.title,
      canonicalUrl: `https://planetoffilms.com/${cat}/${p.slug}`,
      oldPath: p.oldPath || `/${p.slug}/`,
      seoFromWordPress: true,
      views: 0,
    };
  });

  const newDbCalendar = newCleanMovies.map((m) => {
    const reg = mapRegion(m);
    return {
      id: "cal_wp_" + m.wpId,
      wpId: m.wpId,
      title: m.title || "Untitled Film",
      slug: m.slug,
      releaseDate: m.releaseDate || "2026-08-01",
      region: reg,
      genre: [],
      director: m.director || "Unknown",
      cast: m.cast || [],
      description: m.descriptionHtml
        ? m.descriptionHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        : m.cast && m.cast.length
        ? "Starring: " + m.cast.join(", ")
        : "",
      posterUrl: m.poster || "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=600&fit=crop",
      oldPath: m.oldPath || null,
      relatedArticles: [],
      isArchived: false,
    };
  });

  const newDbStories = newCleanStories.map((s) => ({
    id: "story_wp_" + s.wpId,
    wpId: s.wpId,
    title: s.title,
    slug: s.slug,
    posterUrl: s.poster || (s.slides?.[0]?.imageUrl || null),
    link: s.link,
    oldPath: s.oldPath || null,
    publishedAt: s.publishedAt,
    publisherName: "Planet of Films",
    status: "published",
    slides: Array.isArray(s.slides) ? s.slides : [],
  }));

  if (dbService) {
    // Server / Admin mode: ingest into live DatabaseService (auto-indexes + mirrors Postgres & ES) and atomic-persist
    let changed = false;
    if (newDbArticles.length > 0 && dbService.ingestArticles(newDbArticles) > 0) changed = true;
    if (newDbCalendar.length > 0 && dbService.ingestMovies(newDbCalendar) > 0) changed = true;
    if (newDbStories.length > 0 && dbService.ingestWebStories?.(newDbStories) > 0) changed = true;
    if (changed && dbService.persist) {
      await dbService.persist().catch((err) => console.warn("[Sync] dbService.persist warning:", err.message));
    }
  } else {
    // CLI mode: Update database files on disk directly
    for (const dbFile of ["database-db.new.json", "database-db.json"]) {
      if (!fs.existsSync(dbFile)) continue;
      try {
        const db = JSON.parse(fs.readFileSync(dbFile, "utf8").replace(/^\uFEFF/, ""));
        const existingIds = new Set((db.articles || []).map((a) => a.id));
        const articlesToAdd = newDbArticles.filter((a) => !existingIds.has(a.id));

        const existingCalIds = new Set((db.calendar || []).map((m) => m.id));
        const moviesToAdd = newDbCalendar.filter((m) => !existingCalIds.has(m.id));

        const existingStorySlugs = new Set((db.webStories || []).map((s) => (s.slug || "").toLowerCase()));
        const storiesToAdd = newDbStories.filter((s) => !existingStorySlugs.has((s.slug || "").toLowerCase()));

        if (articlesToAdd.length > 0 || moviesToAdd.length > 0 || storiesToAdd.length > 0) {
          db.articles = [...articlesToAdd, ...(db.articles || [])];
          db.calendar = [...moviesToAdd, ...(db.calendar || [])];
          db.webStories = [...storiesToAdd, ...(db.webStories || [])];

          if (!db.redirects) db.redirects = [];
          const existingRedirectSources = new Set(db.redirects.map((r) => r.sourcePath));
          for (const a of articlesToAdd) {
            if (a.oldPath && !existingRedirectSources.has(a.oldPath)) {
              db.redirects.push({ sourcePath: a.oldPath, targetPath: `/${a.category}/${a.slug}`, code: 301 });
              existingRedirectSources.add(a.oldPath);
            }
          }

          const log = {
            id: `log_sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            userEmail: "system_cron@planetoffilms.com",
            action: "wordpress_auto_sync",
            resourceType: "database",
            details: `Auto-Sync: Imported ${articlesToAdd.length} articles, ${moviesToAdd.length} movies, ${storiesToAdd.length} stories.`,
            severity: "info",
          };
          db.auditLogs = [log, ...(db.auditLogs || [])].slice(0, 500);

          safeWriteFile(dbFile, JSON.stringify(db, null, 2));
          console.log(`[Sync] Updated ${dbFile}. Added ${articlesToAdd.length} articles. Total: ${db.articles.length}`);
        }
      } catch (err) {
        console.error(`[Sync] Error updating ${dbFile}:`, err.message);
      }
    }
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[Sync] Finished in ${durationSec}s! All systems synchronized.`);

  return {
    success: true,
    newPostsCount: newCleanPosts.length,
    newMoviesCount: newCleanMovies.length,
    newStoriesCount: newCleanStories.length,
    syncedAt: new Date().toISOString(),
    durationSec: Number(durationSec),
  };
}

// Check CLI arguments
const isMain = process.argv[1] && process.argv[1].includes("sync-wp.mjs");
const isDaemon = process.argv.includes("--daemon");
const intervalMinutes = Number(process.env.SYNC_INTERVAL_MINUTES) || (process.env.SYNC_INTERVAL_HOURS ? Number(process.env.SYNC_INTERVAL_HOURS) * 60 : 10);

if (isMain) {
  if (isDaemon) {
    console.log(`[Sync Daemon] Running in automated daemon mode!`);
    console.log(`[Sync Daemon] Sync will run once every ${intervalMinutes} minutes.`);
    runSync().catch(console.error);

    setInterval(() => {
      runSync().catch(console.error);
    }, intervalMinutes * 60 * 1000);
  } else {
    runSync().catch(console.error);
  }
}
