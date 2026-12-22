-- Planet of Films - MySQL / MariaDB Schema (Hostinger Cloud Startup Compatible)
-- Uses safe `pof_` table prefix so existing WordPress (`wp_*`) tables remain 100% untouched.
-- Compatible with MySQL 8.0+ and MariaDB 10.4+ (utf8mb4).

CREATE TABLE IF NOT EXISTS pof_users (
  id VARCHAR(120) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  username VARCHAR(120) NULL,
  name VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'contributor',
  author_id VARCHAR(120) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  hidden TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pof_posts (
  id VARCHAR(120) PRIMARY KEY,
  title TEXT NOT NULL,
  sub_headline TEXT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  summary LONGTEXT NULL,
  content LONGTEXT NOT NULL,
  author_id VARCHAR(120) NOT NULL DEFAULT 'auth_1',
  created_by VARCHAR(255) NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'news',
  subcategory VARCHAR(160) NULL,
  wp_categories LONGTEXT NULL,
  post_type VARCHAR(32) NOT NULL DEFAULT 'news',
  template_id VARCHAR(120) NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'published',
  scheduled_at DATETIME NULL,
  image TEXT NULL,
  image_alt TEXT NULL,
  og_image TEXT NULL,
  focal_point VARCHAR(16) NOT NULL DEFAULT 'center',
  is_hero TINYINT(1) NOT NULL DEFAULT 0,
  is_trending TINYINT(1) NOT NULL DEFAULT 0,
  is_editor_pick TINYINT(1) NOT NULL DEFAULT 0,
  publish_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  meta_title TEXT NULL,
  meta_description TEXT NULL,
  canonical_url TEXT NULL,
  views INT NOT NULL DEFAULT 0,
  wp_id INT NULL,
  old_path TEXT NULL,
  seo_from_wordpress TINYINT(1) NOT NULL DEFAULT 1,
  INDEX idx_pof_posts_status_pub (status, publish_date),
  INDEX idx_pof_posts_cat_pub (category, publish_date),
  INDEX idx_pof_posts_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pof_post_sections (
  post_id VARCHAR(120) NOT NULL,
  section_key VARCHAR(64) NOT NULL,
  PRIMARY KEY (post_id, section_key),
  CONSTRAINT fk_pof_post_sections_post
    FOREIGN KEY (post_id) REFERENCES pof_posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pof_tags (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(160) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pof_post_tags (
  post_id VARCHAR(120) NOT NULL,
  tag_id INT NOT NULL,
  PRIMARY KEY (post_id, tag_id),
  CONSTRAINT fk_pof_post_tags_post
    FOREIGN KEY (post_id) REFERENCES pof_posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_pof_post_tags_tag
    FOREIGN KEY (tag_id) REFERENCES pof_tags(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pof_calendar_entries (
  id VARCHAR(120) PRIMARY KEY,
  title TEXT NOT NULL,
  slug VARCHAR(255) NULL,
  release_date DATE NULL,
  region VARCHAR(64) NULL,
  genres LONGTEXT NULL,
  director VARCHAR(255) NULL,
  cast_list LONGTEXT NULL,
  description LONGTEXT NULL,
  poster_url TEXT NULL,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  wp_id INT NULL,
  old_path TEXT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_pof_calendar_release (release_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pof_cms_kv (
  kv_key VARCHAR(191) PRIMARY KEY,
  kv_value LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pof_media_blobs (
  filename VARCHAR(191) PRIMARY KEY,
  mime_type VARCHAR(120) NOT NULL,
  data_base64 LONGTEXT NOT NULL,
  size_bytes INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
