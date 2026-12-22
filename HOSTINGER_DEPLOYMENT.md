# Hostinger Node.js Deployment & Operations Guide: PlanetOfFilms.com

This comprehensive guide details how to deploy, configure, and maintain **PlanetOfFilms.com** on Hostinger's Node.js Application Manager (hPanel) or Hostinger Cloud/VPS.

---

## 1. Architecture Summary

| Component | Technology | Hostinger Configuration |
|---|---|---|
| **Runtime** | Plain Node.js (Node 20+ or 22 LTS) | Zero Express/Koa/Fastify; minimal overhead |
| **Frontend** | React 19 + Vite 6 + Tailwind CSS v4 | Built into `dist/` with lightweight server-side SEO prerender |
| **Database** | `database-db.new.json` (~35 MB) | Single persistent JSON database on persistent disk with atomic writes |
| **Backups** | Automatic rolling backups | Stored in `backups/` directory (last 7 daily snapshots + deploy backups) |
| **Process Manager** | Hostinger App Manager / PM2 | Handled via `dist/server.cjs` or `ecosystem.config.cjs` |

---

## 2. Prerequisites on Hostinger

1. A **Hostinger Cloud Hosting** or **Hostinger VPS / Business Hosting** plan that includes the **Node.js** feature in hPanel.
2. Domain `planetoffilms.com` pointing to Hostinger nameservers / A-record.
3. Free Let's Encrypt SSL active on the domain in hPanel.

---

## 3. Step-by-Step Deployment via hPanel Node.js Manager

### Step 3.1: Create the Node.js Application in hPanel
1. Log into Hostinger **hPanel**.
2. Navigate to **Websites** -> Select **planetoffilms.com** -> **Node.js**.
3. Click **Create Application** (or Edit existing):
   - **Node.js version**: Select `v20.x` or `v22.x` (LTS).
   - **Application mode**: `Production`.
   - **Application root**: `public_html` (or `apps/planetoffilms`).
   - **Application URL**: `planetoffilms.com`.
   - **Application startup file**: `dist/server.cjs`.

### Step 3.2: Upload Project Files
You can upload project files via **Git**, **SSH/SCP**, or the **hPanel File Manager**:
- Include:
  - `dist/` (build output containing `dist/index.html`, `dist/assets/`, `dist/server.cjs`)
  - `database-db.new.json`
  - `admin-users.json`
  - `package.json`
  - `package-lock.json`
  - `ecosystem.config.cjs`
  - `.env`
  - `uploads/` directory
  - `backups/` directory
  - `scripts/` directory

*(Note: Do NOT upload `node_modules`. Run `npm install --omit=dev` on the server).*

### Step 3.3: Configure Production Environment Variables (.env)
Create or edit `.env` in the application root directory:

```env
PORT=3000
HOST=0.0.0.0
NODE_ENV=production
BASE_URL=https://planetoffilms.com
DATA_DIR=/home/u123456789/domains/planetoffilms.com/public_html
SESSION_SECRET=YOUR_RANDOM_64_CHAR_HEX_KEY
CSRF_SECRET=YOUR_RANDOM_64_CHAR_CSRF_KEY
```

> **To generate secure random secrets:**
> Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` on your machine and copy the generated strings.

### Step 3.4: Install Dependencies & Start Application
Inside the Hostinger SSH Terminal or the hPanel "NPM" section:
```bash
# 1. Install production dependencies
npm install --omit=dev

# 2. Build if running build directly on server (requires dev dependencies temporarily):
# npm install && npm run build && npm prune --omit=dev

# 3. Start or Restart via hPanel:
# Click "Restart Application" in the Hostinger Node.js control panel.
```

If deploying via PM2 on Hostinger VPS:
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

---

## 4. Admin Credentials & Handover

### Default Superadmin Login:
- **Admin Portal URL**: `https://planetoffilms.com/admin` (or click "Admin Login" in footer)
- **Email**: `admin@planetoffilms.com`
- **Initial Password**: `Admin@POF2026!`

> **Security Note:**
> Upon initial login, navigate to **Settings** in the CMS dashboard and update your password immediately.
> To create a new admin or reset an existing admin's password via CLI:
> ```bash
> npx tsx scripts/create-admin.ts "newadmin@planetoffilms.com" "YourStrongPassword123!" "superadmin"
> ```

---

## 5. Maintenance, Backups & Disaster Recovery

### Automated Rolling Backups
- The server automatically creates a rolling daily backup of `database-db.new.json` inside the `backups/` folder.
- Backups are timestamped: `database-backup-YYYY-MM-DD.json`.
- The server preserves the last **7 rolling daily snapshots**.

### Manual Pre-Deploy Backup
Before making major content changes or deploying code updates, run:
```bash
cp database-db.new.json backups/database-pre-deploy-$(date +%F).json
```

### Disaster Recovery / Rollback
If `database-db.new.json` is ever corrupted (e.g. disk power cut during manual editing), the server:
1. Detects corruption immediately on startup.
2. Logs a critical recovery event.
3. Automatically falls back to the newest valid backup in `backups/`.
4. Restores service with zero downtime.

To manually restore an older backup:
```bash
cp backups/database-backup-YYYY-MM-DD.json database-db.new.json
# Restart server in hPanel or: pm2 restart planetoffilms
```

---

## 6. Daily / Hourly Live WordPress Sync

Because the legacy WordPress editorial team may continue publishing while migration is finalizing:
- **Instant One-Off Sync**:
  ```bash
  npm run sync:wp
  ```
- **Continuous Background Daemon (checks every 15 minutes)**:
  ```bash
  npm run sync:wp:daemon
  ```
- **Admin One-Click Sync**:
  The Admin CMS includes a live **"Sync Latest from WordPress"** button on the dashboard. Clicking it triggers an incremental API sync that finishes in under 5 seconds.

---

## 7. Migration Scripts & Tools

| Script Command | Purpose |
|---|---|
| `npm run images:download` | Scans all image URLs, downloads them to `uploads/`, skips already downloaded images, and writes `image-download-report.json`. Add `--rewrite` to update database URLs to local relative paths. |
| `npm run links:audit` | Audits 1,854 article HTML contents for legacy WordPress internal links. Add `--fix` to rewrite valid links to modern permalinks. Generates `broken-links-report.json`. |
| `npm run migration:check` | Crawls all 2,278 legacy WordPress `oldPath` URLs against the server and verifies that 100% of them return HTTP 200 or 301 -> 200. Generates `migration-audit-report.json`. |

---

## 8. Performance Checklist (Core Web Vitals)

- **LCP (< 2.5s)**: Static assets are served with Brotli and Gzip compression with `max-age=31536000, immutable`.
- **CLS (< 0.1)**: Images in article and calendar views have explicit aspect ratios and responsive Tailwind wrappers.
- **SEO & Social Sharing**:
  - Full server-side HTML injection on every route (`resolveSeoForRoute`).
  - Google NewsArticle JSON-LD on all articles.
  - Google Movie JSON-LD on all movie calendar detail pages.
  - Organization, BreadcrumbList, and WebSite SearchAction schemas.
  - Real HTTP 404 status code returned for non-existent routes.
