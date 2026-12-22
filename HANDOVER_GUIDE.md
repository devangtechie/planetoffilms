# Planet of Films — Node.js CMS, PostgreSQL & Elasticsearch Handover Guide

This document explains how to run, configure, migrate, and deploy the **Planet of Films** WordPress-style Node.js CMS stack.

---

## 1. Architecture Overview

| Component | Technology | Notes |
|---|---|---|
| **Web & API Server** | Node.js 22 (`server.ts` + `dist/server.cjs`) | REST APIs, scrypt auth, 4-Role RBAC, CSRF, 301 Redirects, Server SEO |
| **Frontend & Admin CMS** | React 19 + Vite 6 + Tailwind CSS v4 | Includes WordPress-style `wp-admin` console at `/admin` |
| **Database (Source of Truth)** | PostgreSQL 16 (`db/schema.sql` + `server/postgres.ts`) | Automatic JSON fallback (`database-db.new.json`) when `DATABASE_URL` is unset |
| **Related Posts & Search** | Elasticsearch 8 (`server/search.ts`) | `GET /api/posts/:slug/related` (`tags^3`, `title^2`, `body^1`) with TTL cache & DB fallback |
| **Container Orchestration** | `docker-compose.yml` + `Dockerfile` | Spins up PostgreSQL 16 + Elasticsearch 8 + Node.js CMS together |

---

## 2. Quick Start with Docker (PostgreSQL + Elasticsearch + CMS)

1. Copy `.env.example` to `.env` and set strong `SESSION_SECRET` / `CSRF_SECRET` values.
2. Start all services:
   ```bash
   docker compose up -d --build
   ```
   - PostgreSQL automatically creates all tables from `db/schema.sql`.
   - Elasticsearch 8 starts on port `9200`.
   - The Planet of Films website & `/admin` CMS start on `http://localhost:3000`.

3. **One-Time Data Migration into PostgreSQL:**
   Imports all 1,977+ posts, tags, categories, 346 movie calendar entries, polls, redirects, templates, menus, and users:
   ```bash
   DATABASE_URL="postgres://pof_admin:pof_strong_password_change_me@localhost:5432/planetoffilms" npm run db:migrate
   ```

4. **One-Time Bulk Indexing into Elasticsearch:**
   ```bash
   ELASTICSEARCH_URL="http://localhost:9200" npm run es:index
   ```
   *(Or log into `/admin` -> **System & Search** -> click **Bulk Index All Posts**.)*

---

## 3. WordPress-Style Admin Panel (`/admin`)

- **URL:** `/admin`
- **Default Admin Account:** `admin@planetoffilms.com` / `Admin@POF2026!` (2FA PIN: `849201`) — **change password or create new accounts under Users & Roles immediately upon going live.**

### Supported User Roles (4-Tier RBAC)
1. **Admin (`admin`):** Full system access — Users & Roles, Post Templates, Menus, Homepage Sections, 301 Redirects, Ad Slots, Backups, Elasticsearch Reindex, and all posts.
2. **Editor (`editor`):** Create, edit, schedule, publish, and delete any post; review & publish Contributor submissions; manage Categories, Tags, Movie Calendar, Festivals & Awards, Polls, and Media Library.
3. **Author (`author`):** Create, edit, and publish their own posts only + upload Media.
4. **Contributor (`contributor`):** Create and edit their own drafts + **Submit for Review** (cannot publish or edit already-published posts).

### Key Editorial Features
- **Post Templates (`News`, `Article`, `Blog`):** Top selector in the editor loads saved layout blocks, default category, and section checkboxes. Admins can create, edit, and clone templates under **Post Templates**.
- **2-Column Rich-Text Editor:** Left side has Headline, Editable Permalink Slug, Sub-headline, Visual/Code WYSIWYG Rich-Text Editor, Excerpt, and SEO/Open Graph fields. Right side has Publish/Draft/Schedule/Review box, **Sections & Categories Checkbox List** (multi-page placement), **Free-Text Tags with Autocomplete**, Featured Image picker, and Author/Spotlight controls.

---

## 4. Elasticsearch Auto Related Posts API

- **Endpoint:** `GET /api/posts/:slug/related?limit=6` (also `/api/articles/:slug/related`)
- Matches `tags` (boost x3), `title` keywords (boost x2), and `body` keywords (boost x1), excludes current post, filters `status = published`, sorts by relevance + recency, and caches responses briefly.
- Automatically syncs on post create/update/publish and deletes from index on unpublish/delete.
- Automatically falls back to the in-process weighted keyword+tag relevance scorer if Elasticsearch is unreachable or not yet configured.

---

## 5. Production Deployment Checklist

- Set strong random `SESSION_SECRET` and `CSRF_SECRET` environment variables.
- Configure managed PostgreSQL (`DATABASE_URL`) and Elasticsearch (`ELASTICSEARCH_URL`) for high-concurrency traffic (1,000+ concurrent users).
- Run `npm run lint`, `npm test`, and `npm run build` before deploying updates.
