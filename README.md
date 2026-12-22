# PlanetOfFilms.com — Production Platform & Revamp

> **A high-performance global cinema trade and journalism platform powered by React 19, TypeScript, and a high-throughput plain Node.js backend with an in-memory indexed JSON database.**

---

## 1. Architectural Highlights

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, Framer Motion.
- **Backend:** **Pure Plain Node.js** (`node:http`, `node:url`, `node:fs`, `node:zlib`, `node:crypto`). **Zero Express / Fastify / Koa dependencies**.
- **Database:** Single persistent JSON database (`database-db.new.json`, ~35 MB) managed by an in-memory indexed layer (`server/db.ts`) with async queued writes, atomic temp-file swapping, and automatic 7-day rolling backups.
- **SEO & Search Ranking Protection:** Server-side meta tag injection (`server/seo.ts`) injecting dynamic `<title>`, `<meta description>`, Open Graph, Twitter Cards, canonical tags, and Google-compliant structured data (`NewsArticle`, `Movie`, `BreadcrumbList`, `WebSite`, `Organization`).
- **301 Redirect Engine:** Over 2,278 legacy WordPress permalinks (`oldPath`) are indexed and returned via HTTP 301 before SPA fallback, guaranteeing zero broken links and zero search engine traffic loss.
- **Security:** `crypto.scrypt` password hashing, timing-safe equality, HMAC signed HttpOnly + SameSite cookies, CSRF protection, sliding-window rate limiters, HTML sanitization allow-list, and CSP/HSTS headers.

---

## 2. The 35 MB JSON Database: Architecture & Trade-Off Documentation

### Why JSON Over Relational/Document Databases?
PlanetOfFilms migrated from WordPress (which required complex MySQL queries, PHP overhead, and plugins) to a single portable JSON file (`database-db.new.json`).

### Trade-Offs & Mitigations

| Concern | Potential Bottleneck | PlanetOfFilms Engineering Solution |
|---|---|---|
| **Memory Footprint** | Parsing 35 MB on every request would degrade throughput. | **In-Memory Singleton:** Loaded once on server startup into RAM (~75 MB total Node process memory). Queries operate on lightning-fast in-memory arrays and Map indexes (`O(1)` slug lookups). |
| **Write Contention** | Multiple concurrent CMS admin writes could corrupt the file. | **Serialized Async Queue:** All mutating operations pass through a write queue (`db.persist()`). Writes are performed to a `.tmp.<timestamp>` file and swapped atomically using `fs.renameSync`. |
| **Event Loop Blocking** | Serializing 35 MB of JSON with `JSON.stringify` takes ~25–35 ms. | Writes are debounced and queued. Admin mutations return immediate in-memory responses while persistence flushes safely in the background. |
| **Data Integrity** | Unexpected power failure or ungraceful kill could leave an empty file. | **Rolling 7-Day Backups & Corrupt Recovery:** Daily snapshots saved to `backups/`. If primary file is corrupted, the system detects it on boot, logs a recovery event, and auto-restores from the newest valid backup. |
| **Payload Bandwidth** | Returning full WordPress HTML in article lists would exhaust memory and bandwidth. | **Payload Stripping:** `db.getArticles()` pagination explicitly strips the heavy HTML `content` field. Only detail endpoints (`/api/articles/:slug` or `/<category>/<slug>`) deliver full HTML. |

---

## 3. Data Model & Collections

The database contains over 4,500 active entities imported from legacy WordPress:

```
database-db.new.json (~35 MB)
├── articles (1,854 items: news, trade, features, movie-analysis, festivals-awards)
├── authors (10 editorial writers with bios, avatars, and roles)
├── calendar (346 movies classified into 6 global regions: USA, India, South India, Europe, East Asia, World)
├── categories (25 taxonomy categories)
├── pages (15 legal/static pages: About, Contact, Privacy, Terms, Disclaimer, Editorial Policy)
├── webStories (59 Google Web Stories)
├── ottListings (5 OTT platforms and streaming recommendations)
├── polls (interactive cinephile polls with IP vote tracking)
├── subscribers (newsletter email subscribers)
├── redirects (2,278 legacy WordPress oldPath 301 mapping rules)
├── auditLogs (immutable audit trail of all administrative mutations)
└── systemStatus (real-time CMS health and WordPress sync metrics)
```

---

## 4. Public API Reference

All public endpoints support caching headers (`Cache-Control`, `ETag`) and gzip/brotli compression:

| Method | Endpoint | Query Parameters | Description |
|---|---|---|---|
| `GET` | `/api/articles` | `page, limit, category, subcategory, tag, search, isHero, isTrending, sort` | Paginated article listing (HTML `content` stripped for fast transfer). |
| `GET` | `/api/articles/trending` | — | Top trending stories for carousels and sidebars. |
| `GET` | `/api/articles/:slug` | — | Complete article detail including full sanitized HTML content and related articles. |
| `GET` | `/api/calendar` | `region, year, month, search, sort` | Global Movie Release Calendar entries filtered across 6 regions. |
| `GET` | `/api/calendar/:slug` | — | Movie premiere detail with director, cast, trailer, and synopsis. |
| `GET` | `/api/categories` | — | Category hierarchy and metadata. |
| `GET` | `/api/authors` | — | Editorial desk authors with bios and avatar images. |
| `GET` | `/api/polls` | — | Active and past polls with live percentage vote distributions. |
| `POST` | `/api/polls/:id/vote` | Body: `{ optionId }` | Cast vote with IP-based deduplication (1 vote per visitor per poll). |
| `GET` | `/api/web-stories` | — | Google Web Stories micro-content listings. |
| `GET` | `/api/ott-listings` | — | "What to Watch" streaming recommendations. |
| `POST` | `/api/newsletter` | Body: `{ email, website_url_hp? }` | Newsletter subscription with honeypot and rate limiting. |
| `POST` | `/api/contact` | Body: `{ name, email, message, hp_field? }` | Contact inquiry handler with honeypot spam protection. |
| `GET` | `/sitemap.xml` | — | Dynamic XML sitemap indexing all articles, movies, and categories. |
| `GET` | `/robots.txt` | — | Configurable crawlers policy. |

---

## 5. Admin CMS API Reference

All mutating admin endpoints require a valid HttpOnly session cookie (`pof_admin_session`) and matching `X-CSRF-Token` header:

| Method | Endpoint | Payload / Parameters | Description |
|---|---|---|---|
| `POST` | `/api/admin/login` | `{ email, password }` | Authenticates admin using `crypto.scrypt`. Returns CSRF token and sets HttpOnly cookie. |
| `POST` | `/api/admin/logout` | — | Clears session cookie and invalidates session. |
| `GET` | `/api/admin/me` | — | Verifies active session state and permissions. |
| `POST` | `/api/admin/articles` | Article fields | Creates new article with HTML sanitization allow-list. |
| `PUT` | `/api/admin/articles/:id` | Article fields | Updates article content and SEO metadata. |
| `DELETE` | `/api/admin/articles/:id` | — | Deletes article and records audit log. |
| `PUT` | `/api/admin/calendar/bulk` | `{ updates: [{ id, region, releaseDate, genre }] }` | **Bulk Gap Editor:** Updates missing regions/dates in batch. |
| `PUT` | `/api/admin/authors/:id` | `{ name, bio, avatar, role }` | Updates author profile and avatar. |
| `POST` | `/api/admin/media/upload` | `{ fileData: "base64...", filename }` | Secure media uploader saving to `uploads/`. |
| `GET` | `/api/admin/media` | — | Lists uploaded media files. |
| `POST` | `/api/admin/sync-wp` | — | Triggers instant live sync from WordPress REST API. |
| `GET` | `/api/admin/audit-logs` | — | Retrieves security audit logs. |

---

## 6. Development & Deployment Commands

```bash
# Install dependencies
npm install

# Run development server with live Vite HMR
npm run dev

# Run production build (Frontend Vite bundle + Server CJS bundling)
npm run build

# Start production server
npm start

# Run verification test suites
npx tsx test/phase1.test.ts   # Core Node.js API & Database Tests (7 tests)
npx tsx test/phase2.test.ts   # Auth, CSRF & Admin CMS Tests (5 tests)
npx tsx test/phase3.test.ts   # Frontend & Calendar Regions Tests (5 tests)
npx tsx test/phase4.test.ts   # SEO, Prerender & Migration Tests (8 tests)
npx tsx test/phase5.test.ts   # Performance, Caching & Security Tests (6 tests)
```

---

## 7. Migration & Maintenance Scripts

### Download and Localize Images
Downloads all WordPress images from `planetoffilms.com/wp-content/uploads/` to `uploads/`:
```bash
npm run images:download
# With automatic database URL rewriting:
npx tsx scripts/download-images.ts --rewrite
```

### Internal Link Audit & Modernization
Scans 1,854 article contents for legacy WordPress link structures:
```bash
npm run links:audit
# Automatically rewrite valid old links to modern permalinks:
npx tsx scripts/check-links.ts --fix
```

### 301 Migration Route Crawler
Verifies all 2,278 legacy WordPress URLs return HTTP 200 or 301 -> 200:
```bash
npm run migration:check
```

### Live WordPress Incremental Sync
Syncs newly published articles and movie entries from live WordPress in seconds:
```bash
npm run sync:wp
# Or run continuous 15-minute background sync:
npm run sync:wp:daemon
```

---

## 8. Admin Credentials Handover

- **Default Superadmin:** `admin@planetoffilms.com`
- **Initial Password:** `Admin@POF2026!`
- **Portal URL:** `https://planetoffilms.com/admin` (or footer Admin link)

To create or reset an admin password via CLI:
```bash
npx tsx scripts/create-admin.ts "editor@planetoffilms.com" "StrongPassword123!" "editor"
```

For Hostinger Node.js hosting deployment instructions, refer to [HOSTINGER_DEPLOYMENT.md](file:///D:/client/planet-of-films/HOSTINGER_DEPLOYMENT.md).
