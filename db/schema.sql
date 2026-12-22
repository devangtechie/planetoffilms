-- Planet of Films - PostgreSQL 16 Relational Schema
-- Covers Users & 4-Tier RBAC, WordPress-style Posts, Multi-Section Placement,
-- Templates, Tags, Categories, Media Library, Menus, Homepage Sections,
-- Movie Calendar, Festivals & Awards, Polls, Redirects, and Audit Logs.

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(120) PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'contributor', -- admin | editor | author | contributor
  author_id VARCHAR(120),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(160) UNIQUE NOT NULL,
  parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS post_templates (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  post_type VARCHAR(32) NOT NULL DEFAULT 'news', -- news | article | blog
  description TEXT DEFAULT '',
  default_category VARCHAR(64) NOT NULL DEFAULT 'news',
  default_subcategory VARCHAR(120),
  default_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  placeholder_html TEXT NOT NULL DEFAULT '',
  default_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS posts (
  id VARCHAR(120) PRIMARY KEY,
  title TEXT NOT NULL,
  sub_headline TEXT DEFAULT '',
  slug VARCHAR(320) UNIQUE NOT NULL,
  summary TEXT DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  author_id VARCHAR(120) NOT NULL DEFAULT 'auth_1',
  created_by VARCHAR(255),
  category VARCHAR(64) NOT NULL DEFAULT 'news',
  subcategory VARCHAR(160),
  post_type VARCHAR(32) NOT NULL DEFAULT 'news',
  template_id VARCHAR(120),
  status VARCHAR(32) NOT NULL DEFAULT 'published', -- draft | pending_review | scheduled | published | trash
  scheduled_at TIMESTAMPTZ,
  image TEXT DEFAULT '',
  og_image TEXT DEFAULT '',
  focal_point VARCHAR(16) DEFAULT 'center',
  is_hero BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  is_editor_pick BOOLEAN NOT NULL DEFAULT FALSE,
  publish_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  meta_title TEXT DEFAULT '',
  meta_description TEXT DEFAULT '',
  canonical_url TEXT DEFAULT '',
  views INTEGER NOT NULL DEFAULT 0,
  wp_id INTEGER,
  old_path TEXT,
  seo_from_wordpress BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_posts_slug ON posts(slug);
CREATE INDEX IF NOT EXISTS idx_posts_status_pubdate ON posts(status, publish_date DESC);
CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);

CREATE TABLE IF NOT EXISTS post_sections (
  post_id VARCHAR(120) NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  section_key VARCHAR(64) NOT NULL,
  PRIMARY KEY (post_id, section_key)
);

CREATE INDEX IF NOT EXISTS idx_post_sections_key ON post_sections(section_key);

CREATE TABLE IF NOT EXISTS tags (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(160) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS post_tags (
  post_id VARCHAR(120) NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE IF NOT EXISTS media_assets (
  id VARCHAR(120) PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  url TEXT NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  storage_provider VARCHAR(32) NOT NULL DEFAULT 'local', -- local | s3
  uploaded_by VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menus (
  id VARCHAR(120) PRIMARY KEY,
  label VARCHAR(160) NOT NULL,
  target VARCHAR(255) NOT NULL,
  location VARCHAR(32) NOT NULL DEFAULT 'header', -- header | footer
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS homepage_sections (
  id VARCHAR(120) PRIMARY KEY,
  section_key VARCHAR(64) UNIQUE NOT NULL,
  title VARCHAR(200) NOT NULL,
  subtitle TEXT DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  max_items INTEGER NOT NULL DEFAULT 6,
  source_category VARCHAR(64)
);

CREATE TABLE IF NOT EXISTS calendar_entries (
  id VARCHAR(120) PRIMARY KEY,
  title TEXT NOT NULL,
  slug VARCHAR(320) UNIQUE NOT NULL,
  release_date DATE,
  region VARCHAR(64),
  genres JSONB NOT NULL DEFAULT '[]'::jsonb,
  director VARCHAR(255) DEFAULT 'Unknown',
  cast_list JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT DEFAULT '',
  poster_url TEXT DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  wp_id INTEGER,
  old_path TEXT
);

CREATE INDEX IF NOT EXISTS idx_calendar_region_date ON calendar_entries(region, release_date);

CREATE TABLE IF NOT EXISTS festivals_awards (
  id VARCHAR(120) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  dates VARCHAR(160) NOT NULL,
  location VARCHAR(255) NOT NULL,
  category VARCHAR(32) NOT NULL DEFAULT 'Festival', -- Festival | Awards
  top_award VARCHAR(255) DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'Upcoming', -- Upcoming | Active | Concluded
  event_year INTEGER NOT NULL DEFAULT 2026,
  related_article_slug VARCHAR(320)
);

CREATE TABLE IF NOT EXISTS polls (
  id VARCHAR(120) PRIMARY KEY,
  question TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  total_votes INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS redirects (
  source_path TEXT PRIMARY KEY,
  target_path TEXT NOT NULL,
  code INTEGER NOT NULL DEFAULT 301
);

CREATE TABLE IF NOT EXISTS subscribers (
  email VARCHAR(255) PRIMARY KEY,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(120) PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_email VARCHAR(255) NOT NULL,
  action VARCHAR(120) NOT NULL,
  resource_type VARCHAR(64) NOT NULL,
  details TEXT NOT NULL,
  severity VARCHAR(16) NOT NULL DEFAULT 'info'
);
