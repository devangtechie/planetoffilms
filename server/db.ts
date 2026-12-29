// server/db.ts
// Framework-independent, high-performance in-memory database with indexed lookups,
// serialized atomic writes, and rolling backup management.

import fs from "fs";
import path from "path";
import {
  AdSlotsConfig,
  Article,
  ArticleCategory,
  ArticleComment,
  ArticleListItem,
  Author,
  CalendarRegion,
  Category,
  DatabaseSchema,
  FestivalAwardEntry,
  HomePageConfig,
  HomepageSectionConfig,
  MenuItem,
  MovieCalendarEntry,
  OttListing,
  SitePluginsConfig,
  Poll,
  PostStatus,
  PostTemplate,
  PostType,
  RedirectRule,
  SectionKey,
  SitemapPostEntry,
  SitemapState,
  StaticPage,
  TrafficAnalyticsData,
  WebStory,
  AuditLog,
  SystemStatus,
} from "../src/types.js";
import { remoteDb } from "./remoteDb.js";
import { searchEngine, isPublishedArticle, scoreHeadlineMatch, scoreTextMatch, stripHtml } from "./search.js";
import { notifySearchEnginesAsync } from "./indexing.js";
import { generatePostSeo } from "../src/lib/seoGenerator.js";
import { DEFAULT_HOME_CONFIG, mergeHomeConfig } from "../src/lib/homeConfigDefaults.js";
import {
  buildMainSitemapXml,
  buildNewsSitemapXml,
  buildPostsSitemapXml,
  buildSinglePostSitemapXml,
  buildSitemapIndexXml,
  buildWebStoriesSitemapXml,
  computeSitemapState,
  listSitemapPosts,
  normalizeBaseUrl,
  writeStaticSitemapFiles,
} from "./sitemap.js";

const DEFAULT_POST_TEMPLATES: PostTemplate[] = [
  {
    id: "tpl_news",
    name: "Google News / Breaking Dispatch",
    postType: "news",
    description: "Fast-turnaround cinema news update with lead summary, dateline, key bullet highlights, and industry source block (NewsArticle JSON-LD ready).",
    defaultCategory: "news",
    defaultSubcategory: "Hollywood",
    defaultSections: ["home", "news-hollywood"],
    placeholderHtml: "<p><strong>LOS ANGELES / MUMBAI —</strong> Lead breaking news paragraph summarizing the announcement, cast, and release timeline.</p><h2>Key Highlights</h2><ul><li>First major development detail</li><li>Studio / production house confirmation</li></ul><blockquote><p>Official quote from the filmmaker, actor, or studio representative.</p></blockquote><p>Additional context, box office outlook, and upcoming slate impact.</p>",
    defaultTags: ["Breaking News", "Cinema Update"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_article",
    name: "Feature Dossier (In-Depth)",
    postType: "article",
    description: "Long-form critical essay, interview, or feature dossier with structured chapters and editorial pull quotes.",
    defaultCategory: "features",
    defaultSubcategory: "Deep Dive",
    defaultSections: ["home", "features"],
    placeholderHtml: "<p>Opening thesis paragraph setting the cinematic, cultural, or historical stakes of the feature.</p><h2>Visual Language & Craft</h2><p>Analyze cinematography, score, pacing, and directorial signature here.</p><blockquote><p>Memorable pull-quote highlighting the central editorial insight.</p></blockquote><h2>Cultural Impact & Verdict</h2><p>Closing perspective and legacy assessment for readers.</p>",
    defaultTags: ["POF Feature", "In Depth"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_blog",
    name: "Editorial Blog / Opinion",
    postType: "blog",
    description: "Personal columnist perspective, listicle, or festival diary written in first-person editorial voice.",
    defaultCategory: "movie-analysis",
    defaultSubcategory: "Column",
    defaultSections: ["home", "movie-analysis"],
    placeholderHtml: "<p>Hook the reader with an engaging observation from recent cinema news or theatrical releases.</p><h2>Why It Matters Right Now</h2><p>Expand on your perspective with specific film examples and audience reactions.</p><p>Invite readers to share their take in our weekly polls.</p>",
    defaultTags: ["Editorial", "Opinion"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_google_review",
    name: "Google Critic Film Review (Review Schema)",
    postType: "article",
    description: "Structured film review template formatted for Google Review snippets with Rating, Credits, Plot Summary, Performances, and Verdict.",
    defaultCategory: "features",
    defaultSubcategory: "Film Reviews",
    defaultSections: ["home", "features"],
    placeholderHtml: "<p><strong>Verdict Summary:</strong> One-line critical takeaway summarizing why the film succeeds or falters.</p><h2>Premise & Direction</h2><p>Outline the central premise and evaluate the director's vision without major spoilers.</p><h2>Performances & Technical Craft</h2><ul><li><strong>Lead Performances:</strong> Standout turns and chemistry</li><li><strong>Cinematography & Score:</strong> Visual tone and musical atmosphere</li><li><strong>Screenplay & Pacing:</strong> Structure and emotional payoff</li></ul><blockquote><p><strong>POF Rating:</strong> ★★★★☆ (4.0 / 5) — Essential big-screen viewing.</p></blockquote><h2>Final Word</h2><p>Closing recommendation for theatrical vs streaming audiences.</p>",
    defaultTags: ["Film Review", "POF Verdict"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_google_live_blog",
    name: "Google Live Coverage / Box Office & Awards Tracker",
    postType: "news",
    description: "Chronological live-blog style dispatch for Film Festivals, Oscars/Cannes winners, or Opening Weekend Box Office updates.",
    defaultCategory: "trade",
    defaultSubcategory: "Box Office",
    defaultSections: ["home", "trade"],
    placeholderHtml: "<p><strong>LIVE TRACKER —</strong> Continuous updates on weekend grosses, jury announcements, and industry milestones.</p><h2>Latest Update (Day Total & Circuits)</h2><p>Key numbers across North America, India, UK, China, and South Korea.</p><h2>Regional Breakdown Table Highlights</h2><ul><li><strong>Domestic / Opening Day:</strong> Figure &amp; screen count</li><li><strong>International Markets:</strong> Holdover momentum</li><li><strong>Cumulative Total:</strong> Milestone outlook</li></ul><p>Check back for verified studio actuals and trade analyst projections.</p>",
    defaultTags: ["Box Office", "Trade Tracker"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_google_qa_interview",
    name: "Director & Cast Q&A Interview",
    postType: "article",
    description: "Clean Google-indexed Q&A conversation layout highlighting filmmaker insights, behind-the-scenes stories, and pull quotes.",
    defaultCategory: "features",
    defaultSubcategory: "Special Feature",
    defaultSections: ["home", "features"],
    placeholderHtml: "<p>An exclusive conversation with the creative team discussing their latest project, inspirations, and theatrical vision.</p><h3>Q: What sparked the initial concept for this film?</h3><p>Filmmaker response exploring the genesis of the story.</p><h3>Q: How did you collaborate on the visual aesthetic and soundscape?</h3><p>Discussion on production design, locations, and score.</p><blockquote><p>Notable interview quote selected for social sharing and Google Top Stories.</p></blockquote><h3>Q: What do you hope audiences carry home after the credits roll?</h3><p>Closing reflection from the interview subject.</p>",
    defaultTags: ["Exclusive Interview", "Filmmakers"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_google_top5_listicle",
    name: "Google Top 5 / Curated Watchlist (ItemList)",
    postType: "blog",
    description: "Ranked watchlist, franchise guide, or Top-5 Essential Films list formatted for Google Rich Results and Discover engagement.",
    defaultCategory: "features",
    defaultSubcategory: "What to Watch",
    defaultSections: ["home", "features"],
    placeholderHtml: "<p>Introductory curator note explaining how these five standout titles were selected for this weekend's watchlist.</p><h2>5. Opening Pick — Title (Year)</h2><p><strong>Director:</strong> Name | <strong>Where to Watch:</strong> Platform — Brief pitch on why it deserves a spot.</p><h2>4. Essential Cult Gem — Title (Year)</h2><p>Standout craft and performance notes.</p><h2>3. International Spotlight — Title (Year)</h2><p>Festival pedigree and global acclaim.</p><h2>2. Modern Masterpiece — Title (Year)</h2><p>Legacy and critical consensus.</p><h2>1. Must-Watch Classic — Title (Year)</h2><p>The definitive pick on top of the list.</p>",
    defaultTags: ["What to Watch", "Curated List"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_google_explained",
    name: "Ending Explained & Movie Breakdown (FAQ Style)",
    postType: "article",
    description: "SEO-focused breakdown covering plot twists, symbolism, post-credits scenes, and reader FAQs.",
    defaultCategory: "movie-analysis",
    defaultSubcategory: "Movie Analysis",
    defaultSections: ["home", "movie-analysis"],
    placeholderHtml: "<p><strong>Spoiler Warning:</strong> Detailed analysis of the final act, hidden motifs, and narrative payoff.</p><h2>What Really Happened in the Final Sequence?</h2><p>Break down the closing twist and character motivations clearly.</p><h2>Key Symbolism &amp; Easter Eggs</h2><ul><li>Visual motif #1 explained</li><li>Callback to the opening act</li></ul><h2>Frequently Asked Questions</h2><h3>Is there a post-credits scene or sequel setup?</h3><p>Direct, concise answer optimized for Google Featured Snippets.</p>",
    defaultTags: ["Ending Explained", "Movie Analysis"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "tpl_google_festival_dispatch",
    name: "Festival Premiere & Red Carpet Dispatch",
    postType: "news",
    description: "Coverage template for Cannes, Venice, TIFF, Sundance, IFFI, and Awards Season premieres with standing ovation and acquisition notes.",
    defaultCategory: "festivals-awards",
    defaultSubcategory: "Festival and Awards",
    defaultSections: ["home", "festivals-awards"],
    placeholderHtml: "<p><strong>FESTIVAL DISPATCH —</strong> Coverage from the world premiere screening, jury reaction, and theatrical distribution outlook.</p><h2>Premiere Buzz &amp; Audience Reaction</h2><p>Describe the reception, Q&amp;A highlights, and critical consensus on the ground.</p><h2>Awards Prospects &amp; Release Outlook</h2><p>Assess likely categories, distributors, and theatrical calendar window.</p>",
    defaultTags: ["Festivals & Awards", "Premiere"],
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const DEFAULT_MENUS: MenuItem[] = [
  { id: "menu_home", label: "Home", target: "home", location: "header", order: 1, visible: true },
  { id: "menu_features", label: "Features", target: "features", location: "header", order: 2, visible: true },
  { id: "menu_trade", label: "Trade", target: "trade", location: "header", order: 3, visible: true },
  { id: "menu_news", label: "News", target: "news", location: "header", order: 4, visible: true },
  { id: "menu_festivals", label: "Festivals & Awards", target: "festivals-awards", location: "header", order: 5, visible: true },
  { id: "menu_calendar", label: "Movie Calendar", target: "movie-calendar", location: "header", order: 6, visible: true },
  { id: "menu_polls", label: "Polls", target: "polls", location: "header", order: 7, visible: true },
  { id: "menu_team", label: "Our Team", target: "team", location: "header", order: 8, visible: true },
  { id: "menu_about", label: "About Us", target: "about-us", location: "footer", order: 1, visible: true },
  { id: "menu_contact", label: "Contact Us", target: "contact-us", location: "footer", order: 2, visible: true },
  { id: "menu_privacy", label: "Privacy Policy", target: "privacy-policy", location: "footer", order: 3, visible: true },
  { id: "menu_editorial", label: "Editorial Policy", target: "editorial-policy", location: "footer", order: 4, visible: true },
  { id: "menu_terms", label: "Terms of Service", target: "terms-of-service", location: "footer", order: 5, visible: true },
];

const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  { id: "sec_hero", key: "hero", title: "Lead Spotlight", subtitle: "Primary front-page hero story", enabled: true, order: 1, maxItems: 1 },
  { id: "sec_latest", key: "latest", title: "Latest Dispatches", subtitle: "Real-time cinema headlines", enabled: true, order: 2, maxItems: 8 },
  { id: "sec_features", key: "features", title: "In-Depth Features", subtitle: "Long-form essays & dossiers", enabled: true, order: 3, maxItems: 4, sourceCategory: "features" },
  { id: "sec_trade", key: "trade", title: "Box Office & Trade", subtitle: "Industry intelligence", enabled: true, order: 4, maxItems: 4, sourceCategory: "trade" },
  { id: "sec_calendar", key: "calendar", title: "Upcoming Releases", subtitle: "Global theatrical schedule", enabled: true, order: 5, maxItems: 6 },
  { id: "sec_stories", key: "web-stories", title: "Google Web Stories", subtitle: "Visual mobile stories", enabled: true, order: 6, maxItems: 8 },
];

const DEFAULT_FESTIVALS_AWARDS: FestivalAwardEntry[] = [
  { id: "fest_1", name: "Cannes Film Festival", dates: "May 12 - May 23, 2026", location: "Cannes, France", category: "Festival", topAward: "Palme d'Or", status: "Upcoming", year: 2026 },
  { id: "fest_2", name: "Venice International Film Festival", dates: "August 26 - September 5, 2026", location: "Venice Lido, Italy", category: "Festival", topAward: "Golden Lion", status: "Upcoming", year: 2026 },
  { id: "fest_3", name: "Toronto International Film Festival (TIFF)", dates: "September 10 - September 20, 2026", location: "Toronto, Canada", category: "Festival", topAward: "People's Choice Award", status: "Upcoming", year: 2026 },
  { id: "fest_4", name: "Busan International Film Festival (BIFF)", dates: "October 7 - October 16, 2026", location: "Busan, South Korea", category: "Festival", topAward: "New Currents Award", status: "Upcoming", year: 2026 },
  { id: "fest_5", name: "84th Golden Globe Awards", dates: "January 10, 2027", location: "Beverly Hills, USA", category: "Awards", topAward: "Best Motion Picture", status: "Upcoming", year: 2027 },
  { id: "fest_6", name: "98th Academy Awards (Oscars)", dates: "March 15, 2026", location: "Hollywood, USA", category: "Awards", topAward: "Best Picture", status: "Concluded", year: 2026 },
];

const DEFAULT_AD_SLOTS: AdSlotsConfig = {
  enabled: true,
  leaderboardHtml:
    '<div style="width:100%;max-width:728px;min-height:90px;background:linear-gradient(135deg,#0E0E0E 0%,#1E1B14 100%);border:1px solid #C5A059;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;color:#FAF8F5;box-sizing:border-box;"><div><div style="font-size:10px;letter-spacing:0.2em;text-transform:uppercase;color:#C5A059;font-weight:700;">Sponsored Placement · 728x90 Leaderboard</div><div style="font-size:15px;font-weight:700;margin-top:2px;">Advertise Your Film, Festival or Brand on Planet of Films</div></div><a href="/contact-us" style="background:#C5A059;color:#0E0E0E;padding:7px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;text-decoration:none;white-space:nowrap;">Book Ad Slot</a></div>',
  sidebarHtml:
    '<div style="width:100%;max-width:300px;min-height:250px;margin:0 auto;background:#0E0E0E;border:1px solid #C5A059;padding:20px;display:flex;flex-direction:column;justify-content:space-between;color:#FFFFFF;box-sizing:border-box;"><div style="font-size:10px;letter-spacing:0.2em;text-transform:uppercase;color:#C5A059;font-weight:700;">Partner Spotlight · 300x250</div><div><div style="font-size:20px;font-weight:700;line-height:1.25;margin:10px 0 8px;">Reach Global Cinema Audiences Daily</div><p style="font-size:12px;color:#B8B5AE;line-height:1.5;margin:0;">High-visibility sidebar display placement across all editorial stories and hub pages.</p></div><a href="/contact-us" style="display:inline-block;background:#C5A059;color:#0E0E0E;padding:8px 14px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;text-align:center;text-decoration:none;margin-top:12px;">Sponsor This Space</a></div>',
  inFeedHtml:
    '<div style="width:100%;min-height:120px;background:#FAF8F5;border:1px solid #DDD9D0;border-left:4px solid #C5A059;padding:18px 22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;box-sizing:border-box;"><div><div style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#C5A059;font-weight:700;">Featured Partner · In-Feed Native Ad</div><div style="font-size:18px;font-weight:700;color:#0E0E0E;margin-top:3px;">Promote Theatrical Releases, OTT Premieres &amp; Film Awards</div><div style="font-size:13px;color:#555;margin-top:2px;">Configure Google AdSense or custom campaign banners anytime from Admin Panel.</div></div><a href="/contact-us" style="background:#0E0E0E;color:#FFFFFF;padding:9px 16px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;text-decoration:none;white-space:nowrap;">Learn More</a></div>',
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function createEmptyAnalytics(): TrafficAnalyticsData {
  return {
    totalPageviews: 0,
    totalVisits: 0,
    totalSessions: 0,
    newUsers: 0,
    returningUsers: 0,
    engagedSessions: 0,
    totalEngagementSec: 0,
    knownVisitors: [],
    daily: {},
    hourly: {},
    byPage: {},
    byPath: {},
    byCategory: {},
    bySource: {},
    byChannel: {},
    byCampaign: {},
    byBrowser: {},
    byOs: {},
    byLanguage: {},
    byCountry: {},
    countryMeta: {},
    byCity: {},
    byDevice: { desktop: 0, mobile: 0, tablet: 0 },
    sessionMeta: {},
    recentHits: [],
  };
}

const DATA_DIR = process.env.DATA_DIR || process.cwd();
const WRITABLE_DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp" : process.cwd());
const DB_FILE_NAME = process.env.DB_FILE || "database-db.new.json";
const DB_PATH = path.resolve(DATA_DIR, DB_FILE_NAME);
const DB_WRITE_PATH = path.resolve(WRITABLE_DATA_DIR, DB_FILE_NAME);
const BACKUPS_DIR = path.resolve(WRITABLE_DATA_DIR, "backups");

export class DatabaseService {
  private static instance: DatabaseService | null = null;

  private data: DatabaseSchema;
  private writeQueue: Promise<void> = Promise.resolve();
  private isWriting = false;

  // In-memory indexes for sub-millisecond lookups
  private articlesById = new Map<string, Article>();
  private articlesBySlug = new Map<string, Article>();
  private articlesByCategory = new Map<ArticleCategory, Article[]>();
  private articlesByTag = new Map<string, Article[]>();
  private articlesByAuthor = new Map<string, Article[]>();
  private articlesByOldPath = new Map<string, Article>();

  private moviesById = new Map<string, MovieCalendarEntry>();
  private moviesBySlug = new Map<string, MovieCalendarEntry>();
  private moviesByRegion = new Map<CalendarRegion, MovieCalendarEntry[]>();
  private moviesByOldPath = new Map<string, MovieCalendarEntry>();

  private authorsById = new Map<string, Author>();
  private categoriesById = new Map<number, Category>();
  private categoriesBySlug = new Map<string, Category>();
  private pagesBySlug = new Map<string, StaticPage>();
  private webStoriesBySlug = new Map<string, WebStory>();
  private redirectsBySource = new Map<string, RedirectRule>();

  private constructor() {
    this.ensureBackupsDir();
    this.data = this.loadWithFallback();
    this.ensureCmsDefaults();
    this.buildIndexes();
    if (!process.env.VERCEL) {
      this.scheduleDailyBackup();
    }
  }

  private ensureCmsDefaults() {
    if (!this.data.postTemplates || this.data.postTemplates.length === 0) {
      this.data.postTemplates = [...DEFAULT_POST_TEMPLATES];
    } else {
      const existingTplIds = new Set(this.data.postTemplates.map((t) => t.id));
      for (const tpl of DEFAULT_POST_TEMPLATES) {
        if (!existingTplIds.has(tpl.id)) {
          this.data.postTemplates.push(tpl);
        }
      }
    }
    if (!this.data.menus || this.data.menus.length === 0) {
      this.data.menus = [...DEFAULT_MENUS];
    }
    if (!this.data.homepageSections || this.data.homepageSections.length === 0) {
      this.data.homepageSections = [...DEFAULT_HOMEPAGE_SECTIONS];
    }
    if (!this.data.festivalsAwards || this.data.festivalsAwards.length === 0) {
      this.data.festivalsAwards = [...DEFAULT_FESTIVALS_AWARDS];
    }
    if (!this.data.adSlots) {
      this.data.adSlots = { ...DEFAULT_AD_SLOTS };
    }
    if (!this.data.analytics) {
      this.data.analytics = createEmptyAnalytics();
    }
    if (!Array.isArray(this.data.deletedMedia)) {
      this.data.deletedMedia = [];
    }
    if (!Array.isArray(this.data.comments)) {
      this.data.comments = [];
    }
    if (!this.data.sitemapState) {
      this.data.sitemapState = computeSitemapState(this.data, {
        triggerReason: "Initial Auto-Generate",
      });
      writeStaticSitemapFiles(this.data, this.data.sitemapState.baseUrl);
    }
    this.data.homeConfig = mergeHomeConfig(this.data.homeConfig);
  }

  private activeVisitors = new Map<string, number>();
  private dailyVisitorSets = new Map<string, Set<string>>();
  private pendingAnalyticsWrites = 0;
  private deletedArticleIds = new Set<string>();
  private pgHydrated = false;
  private lastPgRecentSyncAt = 0;

  public async syncRecentFromPostgres(force = false): Promise<void> {
    if (!remoteDb.isEnabled()) return;
    const now = Date.now();
    if (!force && now - this.lastPgRecentSyncAt < 2000) return;
    this.lastPgRecentSyncAt = now;
    try {
      const [recentPg, deletedList] = await Promise.all([
        remoteDb.loadRecentArticles(40),
        remoteDb.getKv<string[]>("deleted_article_ids"),
      ]);
      if (Array.isArray(deletedList)) {
        for (const id of deletedList) this.deletedArticleIds.add(id);
      }
      if (!recentPg.length && !this.deletedArticleIds.size) return;

      const byId = new Map<string, Article>();
      for (const a of this.data.articles || []) {
        if (!this.deletedArticleIds.has(a.id)) byId.set(a.id, a);
      }
      for (const a of recentPg) {
        if (!this.deletedArticleIds.has(a.id)) {
          const prev = byId.get(a.id);
          const prevTs = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
          const nextTs = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
          if (!prev || nextTs >= prevTs) {
            byId.set(a.id, a);
          }
        }
      }
      this.data.articles = Array.from(byId.values()).sort(
        (a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime()
      );
      this.buildIndexes();
    } catch {}
  }

  public async getArticleBySlugOrIdFresh(slugOrId: string): Promise<Article | null> {
    if (!slugOrId) return null;
    if (remoteDb.isEnabled()) {
      const pgArt =
        (await remoteDb.getArticleBySlug(slugOrId)) ||
        (await remoteDb.getArticleById(slugOrId));
      if (pgArt && !this.deletedArticleIds.has(pgArt.id)) {
        const idx = this.data.articles.findIndex((a) => a.id === pgArt.id);
        if (idx !== -1) this.data.articles[idx] = pgArt;
        else this.data.articles.unshift(pgArt);
        this.buildIndexes();
        return pgArt;
      }
    }
    return this.getArticleBySlug(slugOrId) || this.getArticleById(slugOrId);
  }

  public async initPostgresSync(): Promise<void> {
    if (this.pgHydrated || !remoteDb.isEnabled()) return;
    this.pgHydrated = true;
    try {
      const deletedList = await remoteDb.getKv<string[]>("deleted_article_ids");
      if (Array.isArray(deletedList)) {
        for (const id of deletedList) this.deletedArticleIds.add(id);
      }

      const pgArticles = await remoteDb.loadAllArticles();
      if (pgArticles.length > 0 || this.deletedArticleIds.size > 0) {
        const mergedMap = new Map<string, Article>();
        for (const a of this.data.articles || []) {
          if (!this.deletedArticleIds.has(a.id)) mergedMap.set(a.id, a);
        }
        for (const a of pgArticles) {
          if (!this.deletedArticleIds.has(a.id)) mergedMap.set(a.id, a);
        }
        this.data.articles = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime()
        );
      }

      const dyn = await remoteDb.getKv<Record<string, any>>("cms_dynamic_state");
      if (dyn && typeof dyn === "object") {
        if (Array.isArray(dyn.webStories)) this.data.webStories = dyn.webStories;
        if (Array.isArray(dyn.polls)) this.data.polls = dyn.polls;
        if (Array.isArray(dyn.comments)) this.data.comments = dyn.comments;
        if (dyn.homeConfig) this.data.homeConfig = mergeHomeConfig(dyn.homeConfig);
        if (dyn.adSlots) this.data.adSlots = dyn.adSlots;
        if (Array.isArray(dyn.categories)) this.data.categories = dyn.categories;
        if (Array.isArray(dyn.authors)) this.data.authors = dyn.authors;
        if (Array.isArray(dyn.calendar) && dyn.calendar.length > 0) this.data.calendar = dyn.calendar;
        if (Array.isArray(dyn.ottListings) && dyn.ottListings.length > 0) this.data.ottListings = dyn.ottListings;
        if (dyn.pluginsConfig && typeof dyn.pluginsConfig === "object") this.data.pluginsConfig = dyn.pluginsConfig;
        if (Array.isArray(dyn.menus)) this.data.menus = dyn.menus;
        if (Array.isArray(dyn.homepageSections)) this.data.homepageSections = dyn.homepageSections;
        if (Array.isArray(dyn.festivalsAwards)) this.data.festivalsAwards = dyn.festivalsAwards;
        if (Array.isArray(dyn.postTemplates)) {
          const existingIds = new Set(dyn.postTemplates.map((t: PostTemplate) => t.id));
          const mergedTemplates = [...dyn.postTemplates];
          for (const defTpl of DEFAULT_POST_TEMPLATES) {
            if (!existingIds.has(defTpl.id)) mergedTemplates.push(defTpl);
          }
          this.data.postTemplates = mergedTemplates;
        }
        if (Array.isArray(dyn.deletedMedia)) this.data.deletedMedia = dyn.deletedMedia;
        if (dyn.sitemapState) this.data.sitemapState = dyn.sitemapState;
        if (Array.isArray(dyn.subscribers)) {
          const subSet = new Set([...(this.data.subscribers || []), ...dyn.subscribers]);
          this.data.subscribers = Array.from(subSet);
        }
        if (dyn.subscriberMeta && typeof dyn.subscriberMeta === "object") {
          this.data.subscriberMeta = { ...(this.data.subscriberMeta || {}), ...dyn.subscriberMeta };
        }
        if (Array.isArray(dyn.auditLogs) && dyn.auditLogs.length > 0) {
          this.data.auditLogs = dyn.auditLogs;
        }
      }

      const [pgAnalytics, pgRedirects] = await Promise.all([
        remoteDb.getKv<TrafficAnalyticsData>("cms_analytics_state"),
        remoteDb.getKv<RedirectRule[]>("cms_custom_redirects"),
      ]);
      if (pgAnalytics && typeof pgAnalytics === "object") {
        this.data.analytics = pgAnalytics;
      }
      if (Array.isArray(pgRedirects) && pgRedirects.length > 0) {
        this.data.redirects = pgRedirects;
      }

      this.buildIndexes();
    } catch (err: any) {
      console.warn("[DB] initPostgresSync warning:", err.message);
    }
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  private ensureBackupsDir() {
    if (!fs.existsSync(BACKUPS_DIR)) {
      try {
        fs.mkdirSync(BACKUPS_DIR, { recursive: true });
      } catch (err) {
        console.error("[DB] Could not create backups directory:", err);
      }
    }
  }

  /**
   * Loads the database file. If corrupt or missing, automatically falls back
   * to the latest valid backup or seed file.
   */
  private loadWithFallback(): DatabaseSchema {
    let rawText = "";

    // 1. Try warm writable copy first on Vercel (/tmp), then bundled DB_PATH
    const candidatePaths = process.env.VERCEL && DB_WRITE_PATH !== DB_PATH
      ? [DB_WRITE_PATH, DB_PATH]
      : [DB_PATH];

    for (const candidate of candidatePaths) {
      if (fs.existsSync(candidate)) {
        try {
          rawText = fs.readFileSync(candidate, "utf8").replace(/^\uFEFF/, "");
          const parsed = JSON.parse(rawText);
          console.log(`[DB] Successfully loaded database from ${candidate} (${(rawText.length / (1024 * 1024)).toFixed(2)} MB)`);
          return parsed;
        } catch (err: any) {
          console.error(`[DB] CRITICAL: Database file unreadable (${candidate}): ${err.message}`);
        }
      }
    }

    // 2. Try fallback to latest valid backup in backups/
    const restored = this.restoreFromLatestBackup();
    if (restored) return restored;

    // 3. Fallback to database-db.json if it exists
    const fallbackSeed = path.resolve(DATA_DIR, "database-db.json");
    if (fs.existsSync(fallbackSeed)) {
      try {
        rawText = fs.readFileSync(fallbackSeed, "utf8").replace(/^\uFEFF/, "");
        const parsed = JSON.parse(rawText);
        console.log(`[DB] Fallback: Loaded legacy seed database from ${fallbackSeed}`);
        return parsed;
      } catch (err: any) {
        console.error(`[DB] Could not read fallback seed: ${err.message}`);
      }
    }

    // 4. Fallback to blank initial state if nothing exists
    console.warn("[DB] Warning: No database or backup found. Initializing empty schema.");
    return {
      articles: [],
      authors: [],
      calendar: [],
      categories: [],
      pages: [],
      webStories: [],
      ottListings: [],
      polls: [],
      subscribers: [],
      redirects: [],
      auditLogs: [],
      systemStatus: {
        apiVersion: "v2.0.0",
        backupStatus: "successful",
        lastBackupTime: new Date().toISOString(),
        disasterRecoveryState: "standby",
        serverLoad: "5% CPU",
        activeSessions: 1,
        soc2Compliant: true,
        dbMigrationVersion: "v2.0.0_init",
      },
    };
  }

  /**
   * Rebuilds all indexed Maps from the in-memory array.
   */
  public buildIndexes() {
    this.articlesById.clear();
    this.articlesBySlug.clear();
    this.articlesByCategory.clear();
    this.articlesByTag.clear();
    this.articlesByAuthor.clear();
    this.articlesByOldPath.clear();

    for (const art of this.data.articles || []) {
      this.articlesById.set(art.id, art);
      if (art.slug) this.articlesBySlug.set(art.slug.toLowerCase(), art);
      if (art.oldPath) this.articlesByOldPath.set(art.oldPath, art);

      // By category
      if (art.category) {
        const cat = art.category;
        const list = this.articlesByCategory.get(cat) || [];
        list.push(art);
        this.articlesByCategory.set(cat, list);
      }

      // By tags
      for (const t of art.tags || []) {
        const tagLower = t.toLowerCase();
        const list = this.articlesByTag.get(tagLower) || [];
        list.push(art);
        this.articlesByTag.set(tagLower, list);
      }

      // By author (primary + co-authors)
      const authIds = new Set<string>();
      if (art.authorId) authIds.add(art.authorId);
      if (Array.isArray(art.coAuthorIds)) {
        for (const coId of art.coAuthorIds) {
          const cleanCoId = String(coId || "").trim();
          if (cleanCoId) authIds.add(cleanCoId);
        }
      }
      for (const aId of authIds) {
        const list = this.articlesByAuthor.get(aId) || [];
        list.push(art);
        this.articlesByAuthor.set(aId, list);
      }
    }

    // Movies
    this.moviesById.clear();
    this.moviesBySlug.clear();
    this.moviesByRegion.clear();
    this.moviesByOldPath.clear();

    for (const m of this.data.calendar || []) {
      this.moviesById.set(m.id, m);
      if (m.slug) this.moviesBySlug.set(m.slug.toLowerCase(), m);
      if (m.oldPath) this.moviesByOldPath.set(m.oldPath, m);

      if (m.region) {
        const list = this.moviesByRegion.get(m.region) || [];
        list.push(m);
        this.moviesByRegion.set(m.region, list);
      }
    }

    // Authors
    this.authorsById.clear();
    for (const a of this.data.authors || []) {
      this.authorsById.set(a.id, a);
    }

    // Categories
    this.categoriesById.clear();
    this.categoriesBySlug.clear();
    for (const c of this.data.categories || []) {
      this.categoriesById.set(c.id, c);
      this.categoriesBySlug.set(c.slug.toLowerCase(), c);
    }

    // Pages
    this.pagesBySlug.clear();
    for (const p of this.data.pages || []) {
      this.pagesBySlug.set(p.slug.toLowerCase(), p);
    }

    // Web Stories
    this.webStoriesBySlug.clear();
    for (const s of this.data.webStories || []) {
      if (s.slug) this.webStoriesBySlug.set(s.slug.toLowerCase(), s);
    }

    // Redirects (explicit + auto-derived from article/movie oldPath)
    this.redirectsBySource.clear();
    for (const r of this.data.redirects || []) {
      if (r.sourcePath) this.redirectsBySource.set(r.sourcePath, r);
    }
    for (const art of this.data.articles || []) {
      if (art.oldPath && !this.redirectsBySource.has(art.oldPath)) {
        this.redirectsBySource.set(art.oldPath, {
          sourcePath: art.oldPath,
          targetPath: `/${art.category}/${art.slug}`,
          code: 301,
        });
      }
    }

    console.log(`[DB] Indexes built: ${this.articlesById.size} articles, ${this.moviesById.size} movies, ${this.redirectsBySource.size} redirects`);
  }

  /**
   * Reloads database state from disk and rebuilds in-memory indexes.
   */
  public reload(): void {
    try {
      this.data = this.loadWithFallback();
      this.buildIndexes();
      console.log(`[DB] In-memory database reloaded successfully. Total articles: ${this.data.articles?.length || 0}`);
    } catch (err: any) {
      console.error("[DB] Failed to reload database from disk:", err.message);
    }
  }

  /**
   * Ingests articles directly into in-memory store, builds indexes, and mirrors to Postgres & Elasticsearch.
   */
  public ingestArticles(newArticles: Article[]): number {
    if (!Array.isArray(newArticles) || newArticles.length === 0) return 0;
    const existingIds = new Set(this.data.articles.map((a) => a.id));
    const existingSlugs = new Set(this.data.articles.map((a) => (a.slug || "").toLowerCase()));
    const toAdd = newArticles.filter(
      (a) => !existingIds.has(a.id) && !(a.slug && existingSlugs.has(a.slug.toLowerCase()))
    );
    if (toAdd.length === 0) return 0;

    this.data.articles = [...toAdd, ...this.data.articles];
    if (!this.data.redirects) this.data.redirects = [];
    const existingRedirectSources = new Set(this.data.redirects.map((r) => r.sourcePath));
    for (const art of toAdd) {
      if (art.oldPath && !existingRedirectSources.has(art.oldPath)) {
        this.data.redirects.push({
          sourcePath: art.oldPath,
          targetPath: `/${art.category}/${art.slug}`,
          code: 301,
        });
        existingRedirectSources.add(art.oldPath);
      }
    }
    this.buildIndexes();
    console.log(`[DB] Ingested ${toAdd.length} new articles into memory. Total: ${this.data.articles.length}`);

    for (const art of toAdd) {
      remoteDb.upsertArticle(art).catch(() => {});
      searchEngine.syncPost(art).catch(() => {});
    }
    return toAdd.length;
  }

  /**
   * Ingests movie calendar entries directly into in-memory store and mirrors to Postgres.
   */
  public ingestMovies(newMovies: MovieCalendarEntry[]): number {
    if (!Array.isArray(newMovies) || newMovies.length === 0) return 0;
    const existingIds = new Set(this.data.calendar.map((m) => m.id));
    const existingSlugs = new Set(this.data.calendar.map((m) => (m.slug || "").toLowerCase()));
    const toAdd = newMovies.filter(
      (m) => !existingIds.has(m.id) && !(m.slug && existingSlugs.has(m.slug.toLowerCase()))
    );
    if (toAdd.length === 0) return 0;

    this.data.calendar = [...toAdd, ...this.data.calendar];
    this.buildIndexes();
    console.log(`[DB] Ingested ${toAdd.length} new movies into memory. Total: ${this.data.calendar.length}`);

    for (const mov of toAdd) {
      remoteDb.upsertCalendarEntry(mov).catch(() => {});
    }
    return toAdd.length;
  }

  /**
   * Ingests Google Web Stories directly into in-memory store.
   */
  public ingestWebStories(newStories: WebStory[]): number {
    if (!Array.isArray(newStories) || newStories.length === 0) return 0;
    if (!this.data.webStories) this.data.webStories = [];
    const existingSlugs = new Set(this.data.webStories.map((s) => (s.slug || "").toLowerCase()));
    const toAdd = newStories.filter((s) => !existingSlugs.has((s.slug || "").toLowerCase()));
    if (toAdd.length === 0) return 0;

    this.data.webStories = [...toAdd, ...this.data.webStories];
    this.buildIndexes();
    console.log(`[DB] Ingested ${toAdd.length} new web stories. Total: ${this.data.webStories.length}`);
    return toAdd.length;
  }

  /**
   * Enqueues an atomic write to disk. Writes first to .tmp, then atomically renames.
   */
  public async persist(): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      this.isWriting = true;
      const tmpPath = `${DB_WRITE_PATH}.tmp.${Date.now()}`;
      try {
        const jsonStr = process.env.VERCEL
          ? JSON.stringify(this.data)
          : JSON.stringify(this.data, null, 2);
        await fs.promises.writeFile(tmpPath, jsonStr, "utf8");
        await fs.promises.rename(tmpPath, DB_WRITE_PATH);
      } catch (err: any) {
        console.error("[DB] Failed atomic write:", err.message);
        if (fs.existsSync(tmpPath)) {
          try { await fs.promises.unlink(tmpPath); } catch {}
        }
        if (err?.code === "EROFS" || err?.code === "EACCES" || process.env.VERCEL) {
          console.warn("[DB] Continuing in memory (serverless / read-only filesystem).");
        } else {
          throw err;
        }
      } finally {
        if (remoteDb.isEnabled() && this.pgHydrated) {
          await remoteDb.saveKv("cms_dynamic_state", {
            webStories: this.data.webStories,
            polls: this.data.polls,
            comments: this.data.comments,
            homeConfig: this.data.homeConfig,
            adSlots: this.data.adSlots,
            categories: this.data.categories,
            authors: this.data.authors,
            calendar: this.data.calendar,
            ottListings: this.data.ottListings,
            pluginsConfig: this.data.pluginsConfig,
            menus: this.data.menus,
            homepageSections: this.data.homepageSections,
            festivalsAwards: this.data.festivalsAwards,
            postTemplates: this.data.postTemplates,
            deletedMedia: this.data.deletedMedia,
            sitemapState: this.data.sitemapState,
            subscribers: this.data.subscribers,
            subscriberMeta: this.data.subscriberMeta,
            auditLogs: (this.data.auditLogs || []).slice(0, 250),
          }).catch(() => {});
          await remoteDb.saveKv("cms_analytics_state", this.data.analytics).catch(() => {});
        }
        this.isWriting = false;
      }
    });

    return this.writeQueue;
  }

  /**
   * Creates a timestamped backup and maintains a rolling 7-day retention.
   */
  public createBackup(tag = "daily"): string | null {
    try {
      this.ensureBackupsDir();
      const dateStr = new Date().toISOString().replace(/[:.]/g, "-");
      const backupPath = path.resolve(BACKUPS_DIR, `db-backup-${tag}-${dateStr}.json`);
      fs.writeFileSync(backupPath, JSON.stringify(this.data, null, 2), "utf8");
      this.pruneOldBackups();

      this.data.systemStatus.lastBackupTime = new Date().toISOString();
      this.data.systemStatus.backupStatus = "successful";
      return backupPath;
    } catch (err: any) {
      console.error("[DB] Backup creation failed:", err.message);
      this.data.systemStatus.backupStatus = "failed";
      return null;
    }
  }

  private pruneOldBackups(retentionDays = 7) {
    try {
      const files = fs.readdirSync(BACKUPS_DIR)
        .filter((f) => f.startsWith("db-backup-") && f.endsWith(".json"))
        .map((f) => {
          const fullPath = path.resolve(BACKUPS_DIR, f);
          return { fullPath, mtime: fs.statSync(fullPath).mtime.getTime() };
        })
        .sort((a, b) => b.mtime - a.mtime);

      // Keep up to 7 most recent backups, delete the rest
      if (files.length > retentionDays) {
        for (let i = retentionDays; i < files.length; i++) {
          try {
            fs.unlinkSync(files[i].fullPath);
          } catch {}
        }
      }
    } catch (err) {
      console.warn("[DB] Error pruning old backups:", err);
    }
  }

  private restoreFromLatestBackup(): DatabaseSchema | null {
    if (!fs.existsSync(BACKUPS_DIR)) return null;
    try {
      const backups = fs.readdirSync(BACKUPS_DIR)
        .filter((f) => f.endsWith(".json"))
        .map((f) => {
          const fullPath = path.resolve(BACKUPS_DIR, f);
          return { fullPath, mtime: fs.statSync(fullPath).mtime.getTime() };
        })
        .sort((a, b) => b.mtime - a.mtime);

      for (const b of backups) {
        try {
          const text = fs.readFileSync(b.fullPath, "utf8");
          const parsed = JSON.parse(text);
          console.warn(`[DB] Restored database from backup: ${b.fullPath}`);
          return parsed;
        } catch {}
      }
    } catch (err) {
      console.error("[DB] Could not restore from backups:", err);
    }
    return null;
  }

  private scheduleDailyBackup() {
    // Run backup every 24 hours
    setInterval(() => {
      this.createBackup("daily");
    }, 24 * 3600 * 1000);
  }

  // ==========================================
  // READ API (Pagination, Strip Content, Fast)
  // ==========================================

  /**
   * Helper to strip large HTML content from articles for list views
   */
  private toListItem(art: Article): ArticleListItem {
    const { content, ...rest } = art;
    return rest;
  }

  public getArticles(options: {
    page?: number;
    limit?: number;
    category?: ArticleCategory;
    subcategory?: string;
    section?: SectionKey;
    tag?: string;
    authorId?: string;
    ownerEmail?: string;
    ownerAuthorId?: string;
    status?: PostStatus | "all";
    postType?: PostType;
    includeAllStatuses?: boolean;
    search?: string;
    searchMode?: "headline" | "full";
    isHero?: boolean;
    isTrending?: boolean;
    isEditorPick?: boolean;
    sort?: "newest" | "oldest" | "popular";
  }) {
    const page = Math.max(1, Number(options.page) || 1);
    const maxLimit = options.includeAllStatuses ? 10000 : 500;
    const limit = Math.min(maxLimit, Math.max(1, Number(options.limit) || 20));

    let pool: Article[] = [];

    // Use fast category index if requested (also check multi-section matches when category is queried)
    if (options.category && this.articlesByCategory.has(options.category)) {
      const catPool = this.articlesByCategory.get(options.category)!;
      const sectionMatches = (this.data.articles || []).filter(
        (a) =>
          a.category !== options.category &&
          Array.isArray(a.sections) &&
          a.sections.some((s) => s === options.category || (options.category === "news" && s.startsWith("news-")))
      );
      pool = [...catPool, ...sectionMatches];
    } else if (options.tag && this.articlesByTag.has(options.tag.toLowerCase())) {
      pool = [...this.articlesByTag.get(options.tag.toLowerCase())!];
    } else if (options.authorId && this.articlesByAuthor.has(options.authorId)) {
      pool = [...this.articlesByAuthor.get(options.authorId)!];
    } else {
      pool = [...(this.data.articles || [])];
    }

    // Filter ownership BEFORE pagination when Author or Contributor logs in
    if (options.ownerEmail || options.ownerAuthorId) {
      const targetEmail = (options.ownerEmail || "").toLowerCase();
      const targetAuthId = options.ownerAuthorId || "";
      pool = pool.filter(
        (a) =>
          (targetEmail && (a.createdBy || "").toLowerCase() === targetEmail) ||
          (targetAuthId && a.authorId === targetAuthId)
      );
    }

    // Filter visibility status (public sees only published; admin can filter or see all)
    if (!options.includeAllStatuses) {
      pool = pool.filter(isPublishedArticle);
    } else if (options.status && options.status !== "all") {
      pool = pool.filter((a) => (a.status || "published") === options.status);
    }

    if (options.section) {
      pool = pool.filter(
        (a) => Array.isArray(a.sections) && a.sections.includes(options.section!)
      );
    }

    if (options.postType) {
      pool = pool.filter((a) => (a.postType || "news") === options.postType);
    }

    // Apply remaining filters
    if (options.subcategory) {
      const sub = options.subcategory.toLowerCase();
      pool = pool.filter((a) => a.subcategory?.toLowerCase() === sub);
    }
    if (options.isHero !== undefined) {
      pool = pool.filter((a) => Boolean(a.isHero) === options.isHero);
    }
    if (options.isTrending !== undefined) {
      pool = pool.filter((a) => Boolean(a.isTrending) === options.isTrending);
    }
    if (options.isEditorPick !== undefined) {
      pool = pool.filter((a) => Boolean(a.isEditorPick) === options.isEditorPick);
    }

    let relevanceScores: Map<string, number> | null = null;
    if (options.search) {
      const q = options.search.toLowerCase().trim();
      if (options.searchMode === "headline") {
        relevanceScores = new Map<string, number>();
        pool = pool.filter((a) => {
          const s = scoreHeadlineMatch(a.title, q);
          if (s > 0) {
            relevanceScores!.set(a.id, s);
            return true;
          }
          return false;
        });
      } else {
        pool = pool.filter((a) => {
          if ((a.title || "").toLowerCase().includes(q)) return true;
          if ((a.subHeadline || "").toLowerCase().includes(q)) return true;
          if ((a.slug || "").toLowerCase().includes(q)) return true;
          if (stripHtml(a.summary || "").toLowerCase().includes(q)) return true;
          if (a.tags && a.tags.some((t) => t.toLowerCase().includes(q))) return true;
          const primaryAuthor = this.authorsById.get(a.authorId);
          if (primaryAuthor && primaryAuthor.name.toLowerCase().includes(q)) return true;
          if (Array.isArray(a.coAuthorIds)) {
            for (const coId of a.coAuthorIds) {
              const coAuthor = this.authorsById.get(coId);
              if (coAuthor && coAuthor.name.toLowerCase().includes(q)) return true;
            }
          }
          return false;
        });
      }
    }

    // Sorting
    if (options.sort === "popular") {
      pool.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (options.sort === "oldest") {
      pool.sort((a, b) => new Date(a.publishDate).getTime() - new Date(b.publishDate).getTime());
    } else if (relevanceScores) {
      pool.sort((a, b) => {
        const diff = (relevanceScores!.get(b.id) || 0) - (relevanceScores!.get(a.id) || 0);
        if (diff !== 0) return diff;
        return new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime();
      });
    } else {
      // Default: newest first
      pool.sort((a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime());
    }

    const total = pool.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const start = (page - 1) * limit;
    const paginated = pool.slice(start, start + limit);

    return {
      items: paginated.map(this.toListItem),
      total,
      page,
      limit,
      totalPages,
    };
  }

  public getArticleBySlug(slug: string): Article | null {
    if (!slug) return null;
    return this.articlesBySlug.get(slug.toLowerCase()) || null;
  }

  public getArticleById(id: string): Article | null {
    if (!id) return null;
    return this.articlesById.get(id) || null;
  }

  public getRelatedArticles(slug: string, limit = 6): ArticleListItem[] {
    const current = this.getArticleBySlug(slug);
    if (!current) return [];
    return searchEngine.computeLocalRelated(current, this.data.articles || [], limit);
  }

  public async getRelatedArticlesAsync(slug: string, limit = 6): Promise<ArticleListItem[]> {
    const current = this.getArticleBySlug(slug);
    if (!current) return [];
    return searchEngine.findRelatedPosts(current, this.data.articles || [], limit);
  }

  public unifiedSearch(query: string, mode: "headline" | "full" = "headline", limit = 20) {
    const cleanQuery = (query || "").trim();
    const boundedLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    if (!cleanQuery) {
      return {
        query: "",
        mode,
        articles: [] as ArticleListItem[],
        authors: [] as Author[],
        movies: [] as MovieCalendarEntry[],
        webStories: [] as WebStory[],
        totalResults: 0,
      };
    }

    const articleResult = this.getArticles({
      search: cleanQuery,
      searchMode: mode,
      limit: boundedLimit,
      page: 1,
    });

    const authors = (this.data.authors || [])
      .map((author) => ({
        author,
        score:
          scoreTextMatch(author.name || "", cleanQuery) * 2 +
          scoreTextMatch(author.role || "", cleanQuery) +
          scoreTextMatch(author.bio || "", cleanQuery),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, boundedLimit)
      .map((x) => x.author);

    const movies = (this.data.calendar || [])
      .map((movie) => {
        const titleScore = scoreTextMatch(movie.title || "", cleanQuery) * 2;
        const directorScore = scoreTextMatch(movie.director || "", cleanQuery);
        const castScore = Array.isArray(movie.cast)
          ? Math.max(0, ...movie.cast.map((c) => scoreTextMatch(c || "", cleanQuery)))
          : 0;
        return { movie, score: Math.max(titleScore, directorScore, castScore) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, boundedLimit)
      .map((x) => x.movie);

    const webStories = this.getWebStories()
      .filter((s) => (s.status || "published") === "published")
      .map((story) => ({
        story,
        score: Math.max(
          scoreHeadlineMatch(story.title || "", cleanQuery),
          scoreTextMatch(story.title || "", cleanQuery)
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, boundedLimit)
      .map((x) => x.story);

    return {
      query: cleanQuery,
      mode,
      articles: articleResult.items,
      authors,
      movies,
      webStories,
      totalResults:
        articleResult.items.length + authors.length + movies.length + webStories.length,
    };
  }

  public getCalendar(options: {
    page?: number;
    limit?: number;
    region?: CalendarRegion;
    genre?: string;
    search?: string;
    status?: "upcoming" | "released" | "all";
    sort?: "releaseDateAsc" | "releaseDateDesc";
  }) {
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(10000, Math.max(1, Number(options.limit) || 500));

    let pool = [...(this.data.calendar || [])];
    const today = new Date().toISOString().split("T")[0];

    // Filter region
    if (options.region) {
      pool = pool.filter((m) => m.region === options.region);
    }

    // Filter genre
    if (options.genre) {
      const g = options.genre.toLowerCase();
      pool = pool.filter((m) => m.genre && m.genre.some((x) => x.toLowerCase() === g));
    }

    // Filter search
    if (options.search) {
      const q = options.search.toLowerCase().trim();
      pool = pool.filter(
        (m) =>
          (m.title || "").toLowerCase().includes(q) ||
          (m.director || "").toLowerCase().includes(q) ||
          (Array.isArray(m.cast) && m.cast.some((c) => (c || "").toLowerCase().includes(q)))
      );
    }

    // Filter status (auto-archive past releases)
    if (options.status === "upcoming") {
      pool = pool.filter((m) => !m.releaseDate || m.releaseDate >= today);
    } else if (options.status === "released") {
      pool = pool.filter((m) => m.releaseDate && m.releaseDate < today);
    }

    // Sorting
    if (options.sort === "releaseDateDesc") {
      pool.sort((a, b) => {
        if (!a.releaseDate) return 1;
        if (!b.releaseDate) return -1;
        return b.releaseDate.localeCompare(a.releaseDate);
      });
    } else {
      // Default: Active/upcoming films first (closest release date first), followed by archived films
      pool.sort((a, b) => {
        if (Boolean(a.isArchived) !== Boolean(b.isArchived)) {
          return a.isArchived ? 1 : -1;
        }
        if (!a.releaseDate && !b.releaseDate) return 0;
        if (!a.releaseDate) return 1;
        if (!b.releaseDate) return -1;
        if (a.isArchived && b.isArchived) {
          return b.releaseDate.localeCompare(a.releaseDate);
        }
        return a.releaseDate.localeCompare(b.releaseDate);
      });
    }

    const total = pool.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const start = (page - 1) * limit;
    const paginated = pool.slice(start, start + limit);

    return {
      items: paginated,
      total,
      page,
      limit,
      totalPages,
    };
  }

  public getMovieBySlug(slug: string): MovieCalendarEntry | null {
    if (!slug) return null;
    return this.moviesBySlug.get(slug.toLowerCase()) || null;
  }

  public getMovieById(id: string): MovieCalendarEntry | null {
    if (!id) return null;
    return this.moviesById.get(id) || null;
  }

  public getAuthors(): Author[] {
    return this.data.authors || [];
  }

  public async saveAuthor(authorData: Partial<Author>, userEmail = "admin"): Promise<Author> {
    if (!Array.isArray(this.data.authors)) this.data.authors = [];
    const existing = authorData.id
      ? this.data.authors.find((a) => a.id === authorData.id)
      : undefined;
    const isNew = !existing;
    const cleanName = String(authorData.name || existing?.name || "").trim();
    if (!cleanName) {
      throw new Error("Author name is required.");
    }
    const id = existing?.id || authorData.id || `auth_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const next: Author = {
      id,
      name: cleanName,
      avatar:
        authorData.avatar !== undefined
          ? String(authorData.avatar || "").trim()
          : (existing?.avatar || "/pof-logo.png"),
      bio:
        authorData.bio !== undefined
          ? String(authorData.bio || "").trim()
          : (existing?.bio || ""),
      role:
        authorData.role !== undefined
          ? String(authorData.role || "").trim()
          : (existing?.role || "Contributor"),
    };
    const idx = this.data.authors.findIndex((a) => a.id === id);
    if (idx !== -1) {
      this.data.authors[idx] = next;
    } else {
      this.data.authors.push(next);
    }
    this.addAuditLog(
      isNew ? "create_author" : "update_author",
      "author",
      `${isNew ? "Created" : "Updated"} author: "${next.name}"`,
      userEmail
    );
    this.buildIndexes();
    await this.persist();
    return next;
  }

  public async deleteAuthor(id: string, userEmail = "admin"): Promise<boolean> {
    if (!Array.isArray(this.data.authors)) return false;
    const idx = this.data.authors.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    const removed = this.data.authors.splice(idx, 1)[0];
    this.addAuditLog("delete_author", "author", `Deleted author: "${removed.name}"`, userEmail, "warning");
    this.buildIndexes();
    await this.persist();
    return true;
  }

  public getCategories(): Category[] {
    return this.data.categories || [];
  }

  public getPages(): StaticPage[] {
    return this.data.pages || [];
  }

  public getPageBySlug(slug: string): StaticPage | null {
    return this.pagesBySlug.get(slug.toLowerCase()) || null;
  }

  public getWebStories(): WebStory[] {
    return (this.data.webStories || []).map((s, idx) => ({
      ...s,
      id: s.id || s.slug || `ws_legacy_${idx}`,
      slug: s.slug || String(s.title || `story-${idx}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
      status: s.status === "draft" ? "draft" : "published",
    }));
  }

  public getWebStoryBySlugOrId(slugOrId: string): WebStory | null {
    const clean = String(slugOrId || "").trim().toLowerCase();
    if (!clean) return null;
    return (
      this.webStoriesBySlug.get(clean) ||
      this.getWebStories().find((s) => s.id === slugOrId || (s.slug || "").toLowerCase() === clean) ||
      null
    );
  }

  public async saveWebStory(storyData: Partial<WebStory>, userEmail = "admin"): Promise<WebStory> {
    if (!Array.isArray(this.data.webStories)) {
      this.data.webStories = [];
    }

    const existing = storyData.id
      ? this.data.webStories.find((s) => s.id === storyData.id || (s.slug && s.slug === storyData.id))
      : undefined;

    const rawTitle = String(storyData.title || existing?.title || "Untitled Web Story").trim();
    const cleanSlug =
      String(storyData.slug || existing?.slug || rawTitle)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || `story-${Date.now()}`;

    const id = existing?.id || storyData.id || `ws_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const slides = Array.isArray(storyData.slides)
      ? storyData.slides.map((sl, idx) => ({
          id: sl.id || `slide_${Date.now()}_${idx}`,
          imageUrl: String(sl.imageUrl || "").trim(),
          kicker: sl.kicker ? String(sl.kicker).trim() : "",
          heading: String(sl.heading || "").trim(),
          text: sl.text ? String(sl.text).trim() : "",
          ctaLabel: sl.ctaLabel ? String(sl.ctaLabel).trim() : "",
          ctaUrl: sl.ctaUrl ? String(sl.ctaUrl).trim() : "",
          bgColor: sl.bgColor || "#0E0E0E",
          textColor: sl.textColor || "#FFFFFF",
          bodyColor: sl.bodyColor || sl.textColor || "#FFFFFF",
          fontFamily: sl.fontFamily || "Roboto",
          mediaFrame: sl.mediaFrame === "framed-top" ? ("framed-top" as const) : ("full-bleed" as const),
          durationSec: Math.min(20, Math.max(3, Number(sl.durationSec) || 6)),
          layout: sl.layout || "bottom-card",
          textAlign: sl.textAlign || "left",
          fontSize: sl.fontSize || "md",
          animation: sl.animation || "fade-in",
          overlayOpacity:
            sl.overlayOpacity !== undefined
              ? Math.min(95, Math.max(0, Number(sl.overlayOpacity)))
              : 80,
        }))
      : existing?.slides || [];

    const firstSlideImg = slides.find((s) => s.imageUrl)?.imageUrl || null;
    const posterUrl =
      storyData.posterUrl !== undefined
        ? (storyData.posterUrl || firstSlideImg)
        : (existing?.posterUrl || firstSlideImg);

    const link =
      storyData.link && String(storyData.link).trim()
        ? String(storyData.link).trim()
        : `/web-stories/${cleanSlug}`;

    const next: WebStory = {
      id,
      title: rawTitle,
      slug: cleanSlug,
      posterUrl,
      link,
      oldPath: storyData.oldPath ?? existing?.oldPath ?? null,
      publishedAt: storyData.publishedAt || existing?.publishedAt || new Date().toISOString(),
      publisherName: storyData.publisherName || existing?.publisherName || "Planet of Films",
      status: storyData.status === "draft" ? "draft" : "published",
      slides,
    };

    const idx = this.data.webStories.findIndex((s) => s.id === id || (s.slug && s.slug === id) || (existing && s === existing));
    if (idx !== -1) {
      this.data.webStories[idx] = next;
    } else {
      this.data.webStories.unshift(next);
    }

    this.addAuditLog(
      existing ? "update_web_story" : "create_web_story",
      "web_story",
      `${existing ? "Updated" : "Created"} Web Story "${next.title}" (${slides.length} slides)`,
      userEmail
    );
    this.buildIndexes();
    this.refreshSitemapSync(`Web Story ${existing ? "Updated" : "Created"}: ${next.title}`, next.title, next.slug);
    await this.persist();
    if (next.status === "published" && next.slug) {
      const base = normalizeBaseUrl(this.data.sitemapState?.baseUrl);
      notifySearchEnginesAsync([`${base}/web-stories/${next.slug}`, `${base}/web-stories`], base);
    }
    return next;
  }

  public async deleteWebStory(id: string, userEmail = "admin"): Promise<boolean> {
    if (!Array.isArray(this.data.webStories)) return false;
    const cleanId = String(id || "").trim();
    const idx = this.data.webStories.findIndex(
      (s) => s.id === cleanId || (s.slug && s.slug.toLowerCase() === cleanId.toLowerCase())
    );
    if (idx === -1) return false;
    const removed = this.data.webStories.splice(idx, 1)[0];
    this.addAuditLog("delete_web_story", "web_story", `Deleted Web Story "${removed.title}"`, userEmail, "warning");
    this.buildIndexes();
    this.refreshSitemapSync(`Web Story Deleted: ${removed.title}`);
    await this.persist();
    return true;
  }

  public getHomeConfig(): HomePageConfig {
    const merged = mergeHomeConfig(this.data.homeConfig || DEFAULT_HOME_CONFIG);
    const allPinnedIds = Array.from(
      new Set([
        ...(merged.hero.pinnedArticleIds || []),
        ...(merged.highlights.articleIds || []),
        ...(merged.trending.pinnedArticleIds || []),
        ...(merged.features.pinnedArticleIds || []),
        ...(merged.boxOffice.pinnedArticleIds || []),
        ...(merged.latest.pinnedArticleIds || []),
        ...(merged.latest.fastWireArticleIds || []),
        ...(merged.festivals.pinnedArticleIds || []),
        ...(merged.hiddenGems.pinnedArticleIds || []),
        ...(merged.reviews.pinnedArticleIds || []),
        ...(merged.analysis.pinnedArticleIds || []),
      ])
    );
    const resolvedPinnedArticles: Article[] = [];
    for (const id of allPinnedIds) {
      const found = this.articlesById.get(id);
      if (found && isPublishedArticle(found)) {
        resolvedPinnedArticles.push({ ...found, content: "" });
      }
    }
    return {
      ...merged,
      resolvedPinnedArticles,
    };
  }

  public async saveHomeConfig(partial: Partial<HomePageConfig>, userEmail = "admin"): Promise<HomePageConfig> {
    const cleanedPartial = { ...(partial || {}) };
    delete cleanedPartial.resolvedPinnedArticles;
    const merged = mergeHomeConfig({
      ...(this.data.homeConfig || DEFAULT_HOME_CONFIG),
      ...cleanedPartial,
      updatedAt: new Date().toISOString(),
    });
    delete merged.resolvedPinnedArticles;
    this.data.homeConfig = merged;
    this.addAuditLog("update_home_config", "appearance", "Updated complete Home Page layout and content", userEmail);
    await this.persist();
    return this.getHomeConfig();
  }

  public getOttListings(): OttListing[] {
    return this.data.ottListings || [];
  }

  public getOttListingById(id: string): OttListing | null {
    return (this.data.ottListings || []).find((o) => o.id === id) || null;
  }

  public async saveOttListing(entry: Partial<OttListing>, userEmail = "admin"): Promise<OttListing> {
    if (!Array.isArray(this.data.ottListings)) this.data.ottListings = [];
    const isNew = !entry.id;
    const id = entry.id || `ott_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const slug = (entry.slug || entry.title || "untitled-ott")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const cleanPlatforms = Array.isArray(entry.platforms)
      ? entry.platforms.map((p) => String(p).trim()).filter(Boolean)
      : String(entry.platforms || "")
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean);

    const saved: OttListing = {
      id,
      title: String(entry.title || "Untitled Streaming Title").trim(),
      slug,
      posterUrl: entry.posterUrl ? String(entry.posterUrl).trim() : null,
      trailerUrl: entry.trailerUrl ? String(entry.trailerUrl).trim() : "",
      platforms: cleanPlatforms.length > 0 ? cleanPlatforms : ["Streaming"],
      badge: entry.badge ? String(entry.badge).trim() : "Streaming",
      articleSlug: entry.articleSlug ? String(entry.articleSlug).trim() : "",
      summary: entry.summary ? String(entry.summary).trim() : "",
      oldPath: entry.oldPath ?? null,
      publishedAt: entry.publishedAt || new Date().toISOString(),
    };

    const idx = this.data.ottListings.findIndex((o) => o.id === id);
    if (idx !== -1) {
      this.data.ottListings[idx] = saved;
    } else {
      this.data.ottListings.unshift(saved);
    }

    this.addAuditLog(
      isNew ? "create_ott_listing" : "update_ott_listing",
      "ott",
      `${isNew ? "Created" : "Updated"} What to Watch card: "${saved.title}"`,
      userEmail
    );
    await this.persist();
    return saved;
  }

  public async deleteOttListing(id: string, userEmail = "admin"): Promise<boolean> {
    if (!Array.isArray(this.data.ottListings)) return false;
    const idx = this.data.ottListings.findIndex((o) => o.id === id);
    if (idx === -1) return false;
    const removed = this.data.ottListings.splice(idx, 1)[0];
    this.addAuditLog("delete_ott_listing", "ott", `Deleted What to Watch card: "${removed.title}"`, userEmail, "warning");
    await this.persist();
    return true;
  }

  public getPolls(): Poll[] {
    return this.data.polls || [];
  }

  public getPollById(id: string): Poll | null {
    return (this.data.polls || []).find((p) => p.id === id) || null;
  }

  public getRedirects(): RedirectRule[] {
    return this.data.redirects || [];
  }

  public getRedirectBySource(path: string): RedirectRule | null {
    return this.redirectsBySource.get(path) || null;
  }

  public getAuditLogs(limit = 100): AuditLog[] {
    return (this.data.auditLogs || []).slice(0, limit);
  }

  public getSystemStatus(): SystemStatus {
    return this.data.systemStatus;
  }

  public getAllArticles(): Article[] {
    return this.data.articles || [];
  }

  public getAllCalendar(): MovieCalendarEntry[] {
    return this.data.calendar || [];
  }

  public getTagsWithCounts(query = ""): Array<{ tag: string; count: number }> {
    const q = query.toLowerCase().trim();
    const counts = new Map<string, { display: string; count: number }>();

    for (const art of this.data.articles || []) {
      for (const raw of art.tags || []) {
        const clean = raw.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (q && !key.includes(q)) continue;
        const prev = counts.get(key);
        if (prev) prev.count++;
        else counts.set(key, { display: clean, count: 1 });
      }
    }

    return Array.from(counts.values())
      .map((v) => ({ tag: v.display, count: v.count }))
      .sort((a, b) => b.count - a.count);
  }

  public getPostTemplates(): PostTemplate[] {
    if (!this.data.postTemplates) this.data.postTemplates = [...DEFAULT_POST_TEMPLATES];
    return this.data.postTemplates;
  }

  public async savePostTemplate(tpl: Partial<PostTemplate>, userEmail = "admin"): Promise<PostTemplate> {
    if (!this.data.postTemplates) this.data.postTemplates = [...DEFAULT_POST_TEMPLATES];
    const isNew = !tpl.id;
    const id = tpl.id || `tpl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const next: PostTemplate = {
      id,
      name: tpl.name || "Custom Template",
      postType: tpl.postType || "news",
      description: tpl.description || "",
      defaultCategory: tpl.defaultCategory || "news",
      defaultSubcategory: tpl.defaultSubcategory || "",
      defaultSections: tpl.defaultSections || ["home"],
      placeholderHtml: tpl.placeholderHtml || "<p>Start writing here...</p>",
      defaultTags: tpl.defaultTags || [],
      updatedAt: new Date().toISOString(),
    };
    const idx = this.data.postTemplates.findIndex((t) => t.id === id);
    if (idx !== -1) this.data.postTemplates[idx] = next;
    else this.data.postTemplates.push(next);
    this.addAuditLog(isNew ? "create_template" : "update_template", "template", `Saved template "${next.name}"`, userEmail);
    await this.persist();
    return next;
  }

  public async deletePostTemplate(id: string, userEmail = "admin"): Promise<boolean> {
    if (!this.data.postTemplates) return false;
    const idx = this.data.postTemplates.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    const removed = this.data.postTemplates.splice(idx, 1)[0];
    this.addAuditLog("delete_template", "template", `Deleted template "${removed.name}"`, userEmail, "warning");
    await this.persist();
    return true;
  }

  public getMenus(): MenuItem[] {
    if (!this.data.menus) this.data.menus = [...DEFAULT_MENUS];
    return [...this.data.menus].sort((a, b) => a.order - b.order);
  }

  public async saveMenus(items: MenuItem[], userEmail = "admin"): Promise<MenuItem[]> {
    this.data.menus = items.map((m, i) => ({ ...m, order: m.order ?? i + 1 }));
    this.addAuditLog("update_menus", "menu", `Updated ${items.length} navigation menu items`, userEmail);
    await this.persist();
    return this.data.menus;
  }

  public getHomepageSections(): HomepageSectionConfig[] {
    if (!this.data.homepageSections) this.data.homepageSections = [...DEFAULT_HOMEPAGE_SECTIONS];
    return [...this.data.homepageSections].sort((a, b) => a.order - b.order);
  }

  public async saveHomepageSections(sections: HomepageSectionConfig[], userEmail = "admin"): Promise<HomepageSectionConfig[]> {
    this.data.homepageSections = sections.map((s, i) => ({ ...s, order: s.order ?? i + 1 }));
    this.addAuditLog("update_homepage_sections", "layout", `Updated homepage section layout`, userEmail);
    await this.persist();
    return this.data.homepageSections;
  }

  public getFestivalsAwards(): FestivalAwardEntry[] {
    if (!this.data.festivalsAwards) this.data.festivalsAwards = [...DEFAULT_FESTIVALS_AWARDS];
    return this.data.festivalsAwards;
  }

  public async saveFestivalAward(entry: Partial<FestivalAwardEntry>, userEmail = "admin"): Promise<FestivalAwardEntry> {
    if (!this.data.festivalsAwards) this.data.festivalsAwards = [...DEFAULT_FESTIVALS_AWARDS];
    const id = entry.id || `fest_${Date.now()}`;
    const next: FestivalAwardEntry = {
      id,
      name: entry.name || "Film Festival",
      dates: entry.dates || "TBA 2026",
      location: entry.location || "International",
      category: entry.category || "Festival",
      topAward: entry.topAward || "Grand Jury Prize",
      status: entry.status || "Upcoming",
      year: Number(entry.year) || 2026,
      relatedArticleSlug: entry.relatedArticleSlug,
    };
    const idx = this.data.festivalsAwards.findIndex((f) => f.id === id);
    if (idx !== -1) this.data.festivalsAwards[idx] = next;
    else this.data.festivalsAwards.unshift(next);
    this.addAuditLog("save_festival_award", "festival", `Saved festival/award "${next.name}"`, userEmail);
    await this.persist();
    return next;
  }

  public async deleteFestivalAward(id: string, userEmail = "admin"): Promise<boolean> {
    if (!this.data.festivalsAwards) return false;
    const idx = this.data.festivalsAwards.findIndex((f) => f.id === id);
    if (idx === -1) return false;
    const removed = this.data.festivalsAwards.splice(idx, 1)[0];
    this.addAuditLog("delete_festival_award", "festival", `Deleted festival/award "${removed.name}"`, userEmail, "warning");
    await this.persist();
    return true;
  }

  public async saveCategory(name: string, slug?: string, parent: number | null = null, userEmail = "admin"): Promise<Category> {
    if (!this.data.categories) this.data.categories = [];
    const cleanSlug = (slug || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const existing = this.data.categories.find((c) => c.slug === cleanSlug);
    if (existing) {
      existing.name = name;
      existing.parent = parent;
      this.buildIndexes();
      await this.persist();
      return existing;
    }
    const maxId = this.data.categories.reduce((acc, c) => Math.max(acc, c.id || 0), 0);
    const created: Category = { id: maxId + 1, name, slug: cleanSlug, parent };
    this.data.categories.push(created);
    this.addAuditLog("create_category", "category", `Created category "${name}"`, userEmail);
    this.buildIndexes();
    await this.persist();
    return created;
  }

  public async deleteCategory(id: number, userEmail = "admin"): Promise<boolean> {
    if (!this.data.categories) return false;
    const idx = this.data.categories.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    const removed = this.data.categories.splice(idx, 1)[0];
    this.addAuditLog("delete_category", "category", `Deleted category "${removed.name}"`, userEmail, "warning");
    this.buildIndexes();
    await this.persist();
    return true;
  }

  // ==========================================
  // MUTATION API (Serialized Safe Writes)
  // ==========================================

  public async saveArticle(art: Partial<Article>, userEmail = "admin"): Promise<Article> {
    const isNew = !art.id;
    const id = art.id || `art_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    let slug = (art.slug || art.title || "untitled")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `post-${Date.now()}`;

    // Guarantee unique slug across distinct articles so articlesBySlug & Postgres NEVER collide
    const owner = this.articlesBySlug.get(slug.toLowerCase());
    if (owner && owner.id !== id) {
      let suffix = 2;
      while (true) {
        const candidate = `${slug}-${suffix}`;
        const existingCandidate = this.articlesBySlug.get(candidate.toLowerCase());
        if (!existingCandidate || existingCandidate.id === id) {
          slug = candidate;
          break;
        }
        suffix++;
      }
    }

    const autoSeo = generatePostSeo({
      title: art.title || "Untitled Article",
      subHeadline: art.subHeadline,
      summary: art.summary,
      content: art.content,
      category: art.category,
      subcategory: art.subcategory,
      postType: art.postType,
      tags: art.tags,
    });

    const resolvedTags =
      Array.isArray(art.tags) && art.tags.length > 0
        ? art.tags
        : autoSeo.suggestedTags.slice(0, 5);

    const resolvedAuthorId = art.authorId || "auth_1";
    const resolvedCoAuthorIds = Array.isArray(art.coAuthorIds)
      ? Array.from(
          new Set(
            art.coAuthorIds
              .map((coId) => String(coId || "").trim())
              .filter((coId) => coId && coId !== resolvedAuthorId)
          )
        )
      : undefined;

    const newArt: Article = {
      id,
      title: art.title || "Untitled Article",
      subHeadline: art.subHeadline || "",
      slug,
      summary: art.summary?.trim() ? art.summary.trim() : autoSeo.excerpt,
      content: art.content || "",
      authorId: resolvedAuthorId,
      ...(resolvedCoAuthorIds !== undefined ? { coAuthorIds: resolvedCoAuthorIds } : {}),
      createdBy: art.createdBy || userEmail,
      category: (art.category as ArticleCategory) || "news",
      subcategory: art.subcategory || "General",
      wpCategories: Array.isArray(art.wpCategories) ? art.wpCategories : undefined,
      sections: Array.isArray(art.sections) ? art.sections : undefined,
      postType: art.postType || "news",
      templateId: art.templateId,
      status: art.status || "published",
      scheduledAt: art.scheduledAt || null,
      tags: resolvedTags,
      image: art.image || "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800",
      imageAlt: art.imageAlt?.trim() || "",
      ogImage: art.ogImage || art.image || "",
      focalPoint: art.focalPoint || "center",
      isHero: Boolean(art.isHero),
      isTrending: Boolean(art.isTrending),
      isEditorPick: Boolean(art.isEditorPick),
      publishDate: art.scheduledAt && art.status === "scheduled" ? art.scheduledAt : (art.publishDate || new Date().toISOString()),
      updatedAt: new Date().toISOString(),
      metaTitle: art.metaTitle?.trim() && art.metaTitle.trim() !== art.title?.trim()
        ? art.metaTitle.trim()
        : autoSeo.metaTitle,
      metaDescription: art.metaDescription?.trim() ? art.metaDescription.trim() : autoSeo.metaDescription,
      canonicalUrl: `https://planetoffilms.com/${art.category || "news"}/${slug}`,
      views: art.views || 0,
      wpId: art.wpId,
      oldPath: art.oldPath,
      schemaData: art.schemaData,
      seoFromWordPress: art.seoFromWordPress !== undefined ? art.seoFromWordPress : true,
    };

    // If new published article is Hero, ensure no other article has isHero true
    if (newArt.isHero && isPublishedArticle(newArt)) {
      for (const a of this.data.articles) a.isHero = false;
    }

    const idx = this.data.articles.findIndex((a) => a.id === id);
    if (idx !== -1) {
      this.data.articles[idx] = newArt;
    } else {
      this.data.articles.unshift(newArt);
    }
    this.deletedArticleIds.delete(id);

    this.addAuditLog(
      isNew ? "create_article" : "update_article",
      "article",
      `${isNew ? "Created" : "Updated"} [${newArt.status}] post: "${newArt.title}"`,
      userEmail
    );

    this.buildIndexes();
    this.refreshSitemapSync(
      isNew ? `New Post Published: ${newArt.title}` : `Post Updated: ${newArt.title}`,
      isPublishedArticle(newArt) ? newArt.title : undefined,
      isPublishedArticle(newArt) ? newArt.slug : undefined
    );
    await this.persist();
    // Mirror to configured remote SQL DB (MySQL / PostgreSQL) & Elasticsearch
    await remoteDb.upsertArticle(newArt).catch(() => {});
    if (remoteDb.isEnabled()) {
      await remoteDb.saveKv("deleted_article_ids", Array.from(this.deletedArticleIds)).catch(() => {});
    }
    searchEngine.syncPost(newArt).catch(() => {});
    if (isPublishedArticle(newArt)) {
      const base = normalizeBaseUrl(this.data.sitemapState?.baseUrl);
      const urlCat = newArt.category === "movie-analysis" ? "review-round-up" : newArt.category;
      notifySearchEnginesAsync(
        [`${base}/${urlCat}/${newArt.slug}`, `${base}/sitemap.xml`, `${base}/news-sitemap.xml`],
        base
      );
    }
    return newArt;
  }

  public async deleteArticle(id: string, userEmail = "admin"): Promise<boolean> {
    const idx = this.data.articles.findIndex((a) => a.id === id);
    if (idx === -1) return false;

    const removed = this.data.articles.splice(idx, 1)[0];
    this.deletedArticleIds.add(id);
    this.addAuditLog("delete_article", "article", `Deleted article ID: ${id} ("${removed.title}")`, userEmail, "warning");

    this.buildIndexes();
    this.refreshSitemapSync(`Post Deleted: ${removed.title}`);
    await this.persist();
    await remoteDb.deleteArticle(id).catch(() => {});
    if (remoteDb.isEnabled()) {
      await remoteDb.saveKv("deleted_article_ids", Array.from(this.deletedArticleIds)).catch(() => {});
    }
    searchEngine.removePost(id).catch(() => {});
    return true;
  }

  public async saveCalendarEntry(entry: Partial<MovieCalendarEntry>, userEmail = "admin"): Promise<MovieCalendarEntry> {
    const isNew = !entry.id;
    const id = entry.id || `cal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const slug = (entry.slug || entry.title || "untitled")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const rawDesc = String(entry.description || "").trim();
    const rawContent = String(entry.content || "").trim();
    const unifiedPlain = (rawDesc || rawContent).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const unifiedHtml = rawContent || (rawDesc ? (/<[a-z][\s\S]*>/i.test(rawDesc) ? rawDesc : rawDesc.split(/\n+/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p}</p>`).join("\n")) : "");

    const newEntry: MovieCalendarEntry = {
      id,
      title: entry.title || "Untitled Film",
      slug,
      releaseDate: entry.releaseDate || null,
      region: entry.region || null,
      country: entry.country ? String(entry.country).trim() : "",
      genre: Array.isArray(entry.genre) ? entry.genre : [],
      director: entry.director || "Unknown",
      cast: Array.isArray(entry.cast) ? entry.cast : [],
      description: unifiedPlain,
      content: unifiedHtml,
      posterUrl: entry.posterUrl || "",
      trailerUrl: entry.trailerUrl ? String(entry.trailerUrl).trim() : "",
      isArchived: Boolean(entry.isArchived),
      theatricalStatus: entry.theatricalStatus || "",
      distribution: entry.distribution || "",
      projectionFormats: entry.projectionFormats || "",
      audienceStatus: entry.audienceStatus || "",
      wpId: entry.wpId,
      oldPath: entry.oldPath ?? null,
      relatedArticles: Array.isArray(entry.relatedArticles) ? entry.relatedArticles : [],
    };

    const idx = this.data.calendar.findIndex((m) => m.id === id);
    if (idx !== -1) {
      this.data.calendar[idx] = newEntry;
    } else {
      this.data.calendar.push(newEntry);
    }

    this.addAuditLog(
      isNew ? "create_calendar_entry" : "update_calendar_entry",
      "calendar",
      `${isNew ? "Created" : "Updated"} film: "${newEntry.title}"`,
      userEmail
    );

    this.buildIndexes();
    await this.persist();
    return newEntry;
  }

  public async deleteCalendarEntry(id: string, userEmail = "admin"): Promise<boolean> {
    const idx = this.data.calendar.findIndex((m) => m.id === id);
    if (idx === -1) return false;

    const removed = this.data.calendar.splice(idx, 1)[0];
    this.addAuditLog("delete_calendar_entry", "calendar", `Deleted movie: "${removed.title}"`, userEmail, "warning");

    this.buildIndexes();
    await this.persist();
    return true;
  }

  public async castPollVote(pollId: string, optionId: string): Promise<Poll | null> {
    const poll = (this.data.polls || []).find((p) => p.id === pollId);
    if (!poll || poll.status !== "active") return null;

    const opt = poll.options.find((o) => o.id === optionId);
    if (!opt) return null;

    opt.votes = (opt.votes || 0) + 1;
    poll.totalVotes = (poll.totalVotes || 0) + 1;

    await this.persist();
    return poll;
  }

  public getSubscribers(): Array<{ email: string; subscribedAt?: string; source?: string; page?: string }> {
    const subs = Array.isArray(this.data.subscribers) ? this.data.subscribers : [];
    const metaMap = this.data.subscriberMeta || {};
    const timeByEmail = new Map<string, string>();
    for (const log of this.data.auditLogs || []) {
      if (log.action === "newsletter_subscribe" && log.details) {
        const em = log.details.replace(/^New subscriber:\s*/i, "").trim().toLowerCase();
        if (em && !timeByEmail.has(em)) {
          timeByEmail.set(em, log.timestamp);
        }
      }
    }
    return subs
      .map((email) => {
        const key = email.toLowerCase();
        const meta = metaMap[key];
        return {
          email,
          subscribedAt: meta?.subscribedAt || timeByEmail.get(key),
          source: meta?.source || undefined,
          page: meta?.page || undefined,
        };
      })
      .sort((a, b) => new Date(b.subscribedAt || 0).getTime() - new Date(a.subscribedAt || 0).getTime());
  }

  public async deleteSubscriber(email: string, userEmail = "admin"): Promise<boolean> {
    if (!Array.isArray(this.data.subscribers)) return false;
    const target = String(email || "").trim().toLowerCase();
    const idx = this.data.subscribers.findIndex((e) => e.toLowerCase() === target);
    if (idx === -1) return false;
    const removed = this.data.subscribers.splice(idx, 1)[0];
    if (this.data.subscriberMeta && this.data.subscriberMeta[target]) {
      delete this.data.subscriberMeta[target];
    }
    this.addAuditLog("newsletter_unsubscribe", "newsletter", `Removed subscriber: ${removed}`, userEmail, "warning");
    await this.persist();
    return true;
  }

  public async subscribeNewsletter(
    email: string,
    meta?: { source?: string; page?: string }
  ): Promise<{ success: boolean; message: string }> {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { success: false, message: "Valid email address required." };
    }

    if (!this.data.subscribers) this.data.subscribers = [];
    if (!this.data.subscriberMeta) this.data.subscriberMeta = {};
    if (this.data.subscribers.some((e) => e.toLowerCase() === cleanEmail)) {
      return { success: true, message: "You are already subscribed!" };
    }

    this.data.subscribers.push(cleanEmail);
    this.data.subscriberMeta[cleanEmail] = {
      subscribedAt: new Date().toISOString(),
      source: meta?.source ? String(meta.source).slice(0, 80) : "Website Newsletter",
      page: meta?.page ? String(meta.page).slice(0, 180) : "/",
    };
    this.addAuditLog("newsletter_subscribe", "newsletter", `New subscriber: ${cleanEmail}`);
    await this.persist();
    return { success: true, message: "Thank you for subscribing to Planet of Films!" };
  }

  public async saveRedirect(rule: RedirectRule, userEmail = "admin"): Promise<RedirectRule> {
    if (!this.data.redirects) this.data.redirects = [];
    const idx = this.data.redirects.findIndex((r) => r.sourcePath === rule.sourcePath);
    if (idx !== -1) {
      this.data.redirects[idx] = rule;
    } else {
      this.data.redirects.push(rule);
    }

    this.addAuditLog("save_redirect", "redirect", `Redirect set: ${rule.sourcePath} -> ${rule.targetPath} (${rule.code})`, userEmail);
    this.buildIndexes();
    await this.persist();
    if (remoteDb.isEnabled()) {
      await remoteDb.saveKv("cms_custom_redirects", this.data.redirects || []).catch(() => {});
    }
    return rule;
  }

  public async deleteRedirect(sourcePath: string, userEmail = "admin"): Promise<boolean> {
    if (!this.data.redirects) return false;
    const idx = this.data.redirects.findIndex((r) => r.sourcePath === sourcePath);
    if (idx === -1) return false;

    this.data.redirects.splice(idx, 1);
    this.addAuditLog("delete_redirect", "redirect", `Removed redirect for ${sourcePath}`, userEmail, "warning");
    this.buildIndexes();
    await this.persist();
    if (remoteDb.isEnabled()) {
      await remoteDb.saveKv("cms_custom_redirects", this.data.redirects || []).catch(() => {});
    }
    return true;
  }

  public addAuditLog(
    action: string,
    resourceType: string,
    details: string,
    userEmail = "system@planetoffilms.com",
    severity: "info" | "warning" | "critical" = "info"
  ) {
    const log: AuditLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      userEmail,
      action,
      resourceType,
      details,
      severity,
    };

    this.data.auditLogs = [log, ...(this.data.auditLogs || [])].slice(0, 500);
  }

  // ─── AD SLOTS CONFIG ──────────────────────────────────

  public getAdSlots(): AdSlotsConfig {
    return this.data.adSlots || { ...DEFAULT_AD_SLOTS };
  }

  public async saveAdSlots(input: Partial<AdSlotsConfig>, userEmail = "admin"): Promise<AdSlotsConfig> {
    const current = this.getAdSlots();
    const updated: AdSlotsConfig = {
      enabled: input.enabled !== undefined ? Boolean(input.enabled) : current.enabled,
      leaderboardHtml: input.leaderboardHtml !== undefined ? String(input.leaderboardHtml) : current.leaderboardHtml,
      sidebarHtml: input.sidebarHtml !== undefined ? String(input.sidebarHtml) : current.sidebarHtml,
      inFeedHtml: input.inFeedHtml !== undefined ? String(input.inFeedHtml) : current.inFeedHtml,
      updatedAt: new Date().toISOString(),
    };
    this.data.adSlots = updated;
    this.addAuditLog("update_ads", "monetization", "Updated website ad slots configuration", userEmail);
    await this.persist();
    return updated;
  }

  // ─── WEBSITE TRAFFIC & DAILY ANALYTICS ────────────────

  public recordPageView(params: {
    path: string;
    title?: string;
    page: string;
    category?: string;
    slug?: string;
    source: string;
    channel?: string;
    campaign?: string;
    browser?: string;
    os?: string;
    language?: string;
    country?: string;
    countryCode?: string;
    city?: string;
    device: "desktop" | "mobile" | "tablet";
    visitorId: string;
    sessionId?: string;
  }) {
    if (!this.data.analytics) {
      this.data.analytics = createEmptyAnalytics();
    }
    const analytics = this.data.analytics;
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const dateKey = nowIso.slice(0, 10);
    const hourKey = nowIso.slice(0, 13); // YYYY-MM-DDTHH

    // Ensure optional GA4 containers exist for legacy DB files
    if (!analytics.hourly) analytics.hourly = {};
    if (!analytics.byPath) analytics.byPath = {};
    if (!analytics.byChannel) analytics.byChannel = {};
    if (!analytics.byCampaign) analytics.byCampaign = {};
    if (!analytics.byBrowser) analytics.byBrowser = {};
    if (!analytics.byOs) analytics.byOs = {};
    if (!analytics.byLanguage) analytics.byLanguage = {};
    if (!analytics.byCountry) analytics.byCountry = {};
    if (!analytics.countryMeta) analytics.countryMeta = {};
    if (!analytics.byCity) analytics.byCity = {};
    if (!analytics.knownVisitors) analytics.knownVisitors = [];
    if (!analytics.sessionMeta) analytics.sessionMeta = {};

    // Track active visitors (30-minute GA4 Realtime window; 5-min derived on read)
    this.activeVisitors.set(params.visitorId, now);
    for (const [vid, ts] of this.activeVisitors.entries()) {
      if (now - ts > 30 * 60 * 1000) this.activeVisitors.delete(vid);
    }

    // Real New vs Returning user tracking (capped list of last 5,000 visitor hashes)
    const knownSet = new Set(analytics.knownVisitors);
    const isNewUser = !knownSet.has(params.visitorId);
    if (isNewUser) {
      analytics.knownVisitors.push(params.visitorId);
      if (analytics.knownVisitors.length > 5000) {
        analytics.knownVisitors = analytics.knownVisitors.slice(-5000);
      }
      analytics.newUsers = (analytics.newUsers || 0) + 1;
    } else {
      analytics.returningUsers = (analytics.returningUsers || 0) + 1;
    }

    // Track unique daily visits
    let daySet = this.dailyVisitorSets.get(dateKey);
    if (!daySet) {
      daySet = new Set<string>();
      this.dailyVisitorSets.set(dateKey, daySet);
    }
    const isNewVisitToday = !daySet.has(params.visitorId);
    if (isNewVisitToday) {
      daySet.add(params.visitorId);
      analytics.totalVisits = (analytics.totalVisits || 0) + 1;
    }

    analytics.totalPageviews = (analytics.totalPageviews || 0) + 1;
    if (!analytics.daily[dateKey]) {
      analytics.daily[dateKey] = {
        visits: 0,
        pageviews: 0,
        sessions: 0,
        engagedSessions: 0,
        engagementSec: 0,
        newUsers: 0,
        returningUsers: 0,
      };
    }
    const dayBucket = analytics.daily[dateKey];
    dayBucket.pageviews += 1;
    if (isNewVisitToday) {
      dayBucket.visits += 1;
      if (isNewUser) dayBucket.newUsers = (dayBucket.newUsers || 0) + 1;
      else dayBucket.returningUsers = (dayBucket.returningUsers || 0) + 1;
    }

    // Hourly bucket (keep last 72h)
    if (!analytics.hourly[hourKey]) {
      analytics.hourly[hourKey] = { visits: 0, pageviews: 0 };
    }
    analytics.hourly[hourKey].pageviews += 1;
    if (isNewVisitToday) analytics.hourly[hourKey].visits += 1;
    const hourKeys = Object.keys(analytics.hourly).sort();
    if (hourKeys.length > 72) {
      for (const oldH of hourKeys.slice(0, hourKeys.length - 72)) {
        delete analytics.hourly[oldH];
      }
    }

    // Real GA4 Session & Engaged Session tracking
    const sid = params.sessionId || `${params.visitorId}_${dateKey}`;
    const existingSess = analytics.sessionMeta[sid];
    if (!existingSess) {
      analytics.sessionMeta[sid] = {
        date: dateKey,
        hits: 1,
        durationSec: 0,
        engaged: false,
        lastAt: now,
      };
      analytics.totalSessions = (analytics.totalSessions || 0) + 1;
      dayBucket.sessions = (dayBucket.sessions || 0) + 1;
    } else {
      existingSess.hits += 1;
      existingSess.lastAt = now;
      if (!existingSess.engaged && existingSess.hits >= 2) {
        existingSess.engaged = true;
        analytics.engagedSessions = (analytics.engagedSessions || 0) + 1;
        const sessDay = analytics.daily[existingSess.date] || dayBucket;
        sessDay.engagedSessions = (sessDay.engagedSessions || 0) + 1;
      }
    }
    const sessKeys = Object.keys(analytics.sessionMeta);
    if (sessKeys.length > 600) {
      const oldest = sessKeys
        .sort((a, b) => (analytics.sessionMeta![a].lastAt || 0) - (analytics.sessionMeta![b].lastAt || 0))
        .slice(0, sessKeys.length - 600);
      for (const k of oldest) delete analytics.sessionMeta[k];
    }

    // Section / Page / Exact Path breakdown
    const cleanPage = params.page || "home";
    analytics.byPage[cleanPage] = (analytics.byPage[cleanPage] || 0) + 1;

    const cleanPath = (params.path || "/").split("?")[0].slice(0, 180) || "/";
    if (!analytics.byPath[cleanPath]) {
      analytics.byPath[cleanPath] = {
        pageviews: 0,
        visits: 0,
        totalSec: 0,
        title: params.title,
        page: cleanPage,
        category: params.category,
      };
    }
    analytics.byPath[cleanPath].pageviews += 1;
    if (isNewVisitToday || !existingSess || existingSess.hits === 1) {
      analytics.byPath[cleanPath].visits += 1;
    }
    if (params.title) analytics.byPath[cleanPath].title = params.title;
    if (params.category) analytics.byPath[cleanPath].category = params.category;

    // Cap stored unique paths at 250 by highest pageviews
    const pathKeys = Object.keys(analytics.byPath);
    if (pathKeys.length > 250) {
      const drop = pathKeys
        .sort((a, b) => (analytics.byPath![a].pageviews || 0) - (analytics.byPath![b].pageviews || 0))
        .slice(0, pathKeys.length - 250);
      for (const k of drop) delete analytics.byPath[k];
    }

    if (params.category) {
      analytics.byCategory[params.category] = (analytics.byCategory[params.category] || 0) + 1;
    }
    analytics.bySource[params.source] = (analytics.bySource[params.source] || 0) + 1;
    const channel = params.channel || "Direct";
    analytics.byChannel[channel] = (analytics.byChannel[channel] || 0) + 1;
    if (params.campaign) {
      analytics.byCampaign[params.campaign] = (analytics.byCampaign[params.campaign] || 0) + 1;
    }
    if (params.browser) {
      analytics.byBrowser[params.browser] = (analytics.byBrowser[params.browser] || 0) + 1;
    }
    if (params.os) {
      analytics.byOs[params.os] = (analytics.byOs[params.os] || 0) + 1;
    }
    if (params.language) {
      analytics.byLanguage[params.language] = (analytics.byLanguage[params.language] || 0) + 1;
    }
    const cName = params.country || "Unknown / Local";
    const cCode = params.countryCode || "LOCAL";
    analytics.byCountry[cName] = (analytics.byCountry[cName] || 0) + 1;
    if (!analytics.countryMeta[cName]) {
      analytics.countryMeta[cName] = { code: cCode, name: cName, pageviews: 0, visits: 0 };
    }
    analytics.countryMeta[cName].pageviews += 1;
    if (isNewVisitToday) {
      analytics.countryMeta[cName].visits += 1;
    }
    if (params.city) {
      const cityLabel = cCode !== "LOCAL" && cCode !== "UNK" ? `${params.city}, ${cCode}` : params.city;
      analytics.byCity[cityLabel] = (analytics.byCity[cityLabel] || 0) + 1;
      const cityKeys = Object.keys(analytics.byCity);
      if (cityKeys.length > 100) {
        const dropCity = cityKeys
          .sort((a, b) => (analytics.byCity![a] || 0) - (analytics.byCity![b] || 0))
          .slice(0, cityKeys.length - 100);
        for (const ck of dropCity) delete analytics.byCity[ck];
      }
    }
    analytics.byDevice[params.device] = (analytics.byDevice[params.device] || 0) + 1;

    analytics.recentHits = [
      {
        path: cleanPath,
        title: params.title,
        page: cleanPage,
        category: params.category,
        source: params.source,
        channel,
        device: params.device,
        browser: params.browser,
        os: params.os,
        country: cName,
        countryCode: cCode,
        city: params.city,
        isNewUser,
        durationSec: 0,
        sessionId: sid,
        timestamp: nowIso,
      },
      ...(analytics.recentHits || []),
    ].slice(0, 120);

    // Prune daily buckets older than 90 days
    const dailyKeys = Object.keys(analytics.daily).sort();
    if (dailyKeys.length > 90) {
      for (const oldKey of dailyKeys.slice(0, dailyKeys.length - 90)) {
        delete analytics.daily[oldKey];
      }
    }

    this.pendingAnalyticsWrites += 1;
    if (this.pendingAnalyticsWrites >= 5 && !this.isWriting) {
      this.pendingAnalyticsWrites = 0;
      this.persist().catch(() => {});
    }
  }

  public recordEngagement(params: {
    sessionId?: string;
    visitorId?: string;
    path?: string;
    durationSec: number;
  }) {
    const secs = Math.min(1800, Math.max(1, Math.round(Number(params.durationSec) || 0)));
    if (!secs || !this.data.analytics) return;
    const analytics = this.data.analytics;
    const now = Date.now();
    const dateKey = new Date(now).toISOString().slice(0, 10);

    if (params.visitorId) {
      this.activeVisitors.set(params.visitorId, now);
    }

    analytics.totalEngagementSec = (analytics.totalEngagementSec || 0) + secs;
    if (!analytics.daily[dateKey]) {
      analytics.daily[dateKey] = { visits: 0, pageviews: 0, sessions: 0, engagedSessions: 0, engagementSec: 0 };
    }
    analytics.daily[dateKey].engagementSec = (analytics.daily[dateKey].engagementSec || 0) + secs;

    const cleanPath = (params.path || "/").split("?")[0].slice(0, 180) || "/";
    if (analytics.byPath && analytics.byPath[cleanPath]) {
      analytics.byPath[cleanPath].totalSec = (analytics.byPath[cleanPath].totalSec || 0) + secs;
    }

    if (params.sessionId && analytics.sessionMeta && analytics.sessionMeta[params.sessionId]) {
      const sess = analytics.sessionMeta[params.sessionId];
      sess.durationSec = (sess.durationSec || 0) + secs;
      sess.lastAt = now;
      if (!sess.engaged && sess.durationSec >= 10) {
        sess.engaged = true;
        analytics.engagedSessions = (analytics.engagedSessions || 0) + 1;
        const sessDay = analytics.daily[sess.date] || analytics.daily[dateKey];
        sessDay.engagedSessions = (sessDay.engagedSessions || 0) + 1;
      }
    }

    // Update matching recent hit duration if present
    const hit = (analytics.recentHits || []).find(
      (h) => (!params.sessionId || h.sessionId === params.sessionId) && h.path === cleanPath
    );
    if (hit) {
      hit.durationSec = (hit.durationSec || 0) + secs;
    }

    this.pendingAnalyticsWrites += 1;
    if (this.pendingAnalyticsWrites >= 8 && !this.isWriting) {
      this.pendingAnalyticsWrites = 0;
      this.persist().catch(() => {});
    }
  }

  public getAnalyticsSummary(daysParam = 14) {
    if (!this.data.analytics) {
      this.data.analytics = createEmptyAnalytics();
    }
    const analytics = this.data.analytics;
    const now = Date.now();
    const rangeDays = [1, 7, 14, 30, 90].includes(Number(daysParam)) ? Number(daysParam) : 14;

    let active5m = 0;
    let active30m = 0;
    for (const [vid, ts] of this.activeVisitors.entries()) {
      const age = now - ts;
      if (age > 30 * 60 * 1000) {
        this.activeVisitors.delete(vid);
        continue;
      }
      active30m += 1;
      if (age <= 5 * 60 * 1000) active5m += 1;
    }

    const buildSeries = (n: number) => {
      const list: Array<{
        date: string;
        visits: number;
        pageviews: number;
        sessions: number;
        engagedSessions: number;
        engagementSec: number;
        newUsers: number;
        returningUsers: number;
      }> = [];
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(now - i * 86400 * 1000).toISOString().slice(0, 10);
        const b = analytics.daily[d] || { visits: 0, pageviews: 0 };
        list.push({
          date: d,
          visits: b.visits || 0,
          pageviews: b.pageviews || 0,
          sessions: b.sessions ?? b.visits ?? 0,
          engagedSessions: b.engagedSessions || 0,
          engagementSec: b.engagementSec || 0,
          newUsers: b.newUsers || 0,
          returningUsers: b.returningUsers || 0,
        });
      }
      return list;
    };

    const series = buildSeries(rangeDays);
    const series14d = buildSeries(14);

    // 24-hour continuous hourly series
    const hourly24: Array<{ hour: string; label: string; visits: number; pageviews: number }> = [];
    for (let i = 23; i >= 0; i--) {
      const dt = new Date(now - i * 3600 * 1000);
      const key = dt.toISOString().slice(0, 13);
      const b = analytics.hourly?.[key] || { visits: 0, pageviews: 0 };
      hourly24.push({
        hour: key,
        label: `${key.slice(11, 13)}:00`,
        visits: b.visits || 0,
        pageviews: b.pageviews || 0,
      });
    }

    const todayKey = new Date(now).toISOString().slice(0, 10);
    const todayBucket = analytics.daily[todayKey] || { visits: 0, pageviews: 0 };
    const last7dViews = series14d.slice(-7).reduce((sum, x) => sum + x.pageviews, 0);
    const last7dVisits = series14d.slice(-7).reduce((sum, x) => sum + x.visits, 0);

    const rangeViews = series.reduce((sum, x) => sum + x.pageviews, 0);
    const rangeVisits = series.reduce((sum, x) => sum + x.visits, 0);
    const rangeSessions = series.reduce((sum, x) => sum + x.sessions, 0);
    const rangeEngagedSessions = series.reduce((sum, x) => sum + x.engagedSessions, 0);
    const rangeEngagementSec = series.reduce((sum, x) => sum + x.engagementSec, 0);

    const totalSessions = analytics.totalSessions || analytics.totalVisits || 0;
    const engagedSessions = analytics.engagedSessions || 0;
    const totalEngagementSec = analytics.totalEngagementSec || 0;
    const engagementRate = totalSessions > 0 ? Math.round((engagedSessions / totalSessions) * 1000) / 10 : 0;
    const bounceRate = totalSessions > 0 ? Math.round((100 - engagementRate) * 10) / 10 : 0;
    const avgEngagementSec = totalSessions > 0 ? Math.round(totalEngagementSec / totalSessions) : 0;
    const pagesPerSession =
      totalSessions > 0 ? Math.round(((analytics.totalPageviews || 0) / totalSessions) * 100) / 100 : 0;

    // Include baseline cumulative article views across migrated catalog
    const cumulativeArticleViews = this.data.articles.reduce((acc, a) => acc + (a.views || 0), 0);

    const topPages = Object.entries(analytics.byPath || {})
      .map(([p, v]) => ({
        path: p,
        title: v.title || p,
        page: v.page || "page",
        category: v.category,
        pageviews: v.pageviews || 0,
        visits: v.visits || 0,
        avgDurationSec: v.visits > 0 ? Math.round((v.totalSec || 0) / v.visits) : 0,
      }))
      .sort((a, b) => b.pageviews - a.pageviews)
      .slice(0, 40);

    const topArticles = [...this.data.articles]
      .filter((a) => (a.status || "published") === "published")
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 10)
      .map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        category: a.category,
        subcategory: a.subcategory,
        views: a.views || 0,
        publishDate: a.publishDate,
      }));

    // Active pages in last 30 min from recent hits
    const activePagesMap = new Map<string, number>();
    for (const h of analytics.recentHits || []) {
      const ts = new Date(h.timestamp).getTime();
      if (now - ts <= 30 * 60 * 1000) {
        activePagesMap.set(h.path, (activePagesMap.get(h.path) || 0) + 1);
      }
    }
    const activePages = Array.from(activePagesMap.entries())
      .map(([p, hits]) => ({ path: p, hits }))
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 8);

    const totalCountryViews = Object.values(analytics.byCountry || {}).reduce((s, v) => s + v, 0);
    const countries = Object.entries(analytics.countryMeta || {})
      .map(([, meta]) => ({
        code: meta.code,
        name: meta.name,
        pageviews: meta.pageviews || 0,
        visits: meta.visits || 0,
        sharePct: totalCountryViews > 0 ? Math.round(((meta.pageviews || 0) / totalCountryViews) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.pageviews - a.pageviews);
    // Fallback if older rows populated byCountry without countryMeta
    if (countries.length === 0 && analytics.byCountry) {
      for (const [name, pv] of Object.entries(analytics.byCountry)) {
        countries.push({
          code: "UNK",
          name,
          pageviews: pv,
          visits: pv,
          sharePct: totalCountryViews > 0 ? Math.round((pv / totalCountryViews) * 1000) / 10 : 0,
        });
      }
      countries.sort((a, b) => b.pageviews - a.pageviews);
    }

    const cities = Object.entries(analytics.byCity || {})
      .map(([name, hits]) => ({ name, hits }))
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 30);

    return {
      rangeDays,
      activeVisitorsNow: active5m,
      activeVisitors30m: active30m,
      activePages,
      todayVisits: todayBucket.visits,
      todayPageviews: todayBucket.pageviews,
      last7dVisits,
      last7dPageviews: last7dViews,
      rangeVisits,
      rangePageviews: rangeViews,
      rangeSessions,
      rangeEngagedSessions,
      rangeEngagementSec,
      totalTrackedVisits: analytics.totalVisits || 0,
      totalTrackedPageviews: analytics.totalPageviews || 0,
      totalSessions,
      engagedSessions,
      engagementRate,
      bounceRate,
      avgEngagementSec,
      pagesPerSession,
      newUsers: analytics.newUsers || 0,
      returningUsers: analytics.returningUsers || 0,
      subscriberCount: (this.data.subscribers || []).length,
      cumulativeArticleViews,
      series,
      series14d,
      hourly24,
      topPages,
      countries,
      cities,
      byPage: analytics.byPage || {},
      byCategory: analytics.byCategory || {},
      bySource: analytics.bySource || {},
      byChannel: analytics.byChannel || {},
      byCampaign: analytics.byCampaign || {},
      byBrowser: analytics.byBrowser || {},
      byOs: analytics.byOs || {},
      byLanguage: analytics.byLanguage || {},
      byCountry: analytics.byCountry || {},
      byCity: analytics.byCity || {},
      byDevice: analytics.byDevice || { desktop: 0, mobile: 0, tablet: 0 },
      topArticles,
      recentHits: analytics.recentHits || [],
    };
  }

  public getRawData(): DatabaseSchema {
    return this.data;
  }

  public getDeletedMediaSet(): Set<string> {
    return new Set(
      (this.data.deletedMedia || [])
        .map((f) => path.basename(String(f || "").trim()))
        .filter(Boolean)
    );
  }

  public isMediaDeleted(filename: string): boolean {
    const safeName = path.basename(String(filename || "").trim());
    if (!safeName) return false;
    return this.getDeletedMediaSet().has(safeName);
  }

  public async markMediaDeleted(filename: string): Promise<void> {
    const safeName = path.basename(String(filename || "").trim());
    if (!safeName || safeName === "." || safeName === "..") return;
    if (!Array.isArray(this.data.deletedMedia)) {
      this.data.deletedMedia = [];
    }
    if (!this.data.deletedMedia.includes(safeName)) {
      this.data.deletedMedia.push(safeName);
      if (this.data.deletedMedia.length > 2000) {
        this.data.deletedMedia = this.data.deletedMedia.slice(-2000);
      }
      await this.persist();
    }
  }

  public async unmarkMediaDeleted(filename: string): Promise<void> {
    const safeName = path.basename(String(filename || "").trim());
    if (!safeName || !Array.isArray(this.data.deletedMedia)) return;
    const next = this.data.deletedMedia.filter((f) => f !== safeName);
    if (next.length !== this.data.deletedMedia.length) {
      this.data.deletedMedia = next;
      await this.persist();
    }
  }

  // ─── VIEWER COMMENTS (PUBLIC & ADMIN MODERATION) ─────

  public getCommentsForArticle(articleId: string, articleSlug?: string): ArticleComment[] {
    const cleanId = String(articleId || "").trim();
    const cleanSlug = String(articleSlug || "").trim().toLowerCase();
    return (this.data.comments || [])
      .filter((c) => {
        if ((c.status || "approved") !== "approved") return false;
        const matchId = cleanId && c.articleId === cleanId;
        const matchSlug = cleanSlug && (c.articleSlug || "").toLowerCase() === cleanSlug;
        return Boolean(matchId || matchSlug);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(({ email: _omitEmail, ...pub }) => pub);
  }

  public async addArticleComment(input: {
    articleId: string;
    articleSlug?: string;
    articleTitle?: string;
    name: string;
    email?: string;
    content: string;
    parentId?: string;
    rating?: number;
    statusOverride?: "approved" | "pending";
  }): Promise<ArticleComment> {
    if (!Array.isArray(this.data.comments)) {
      this.data.comments = [];
    }
    const cleanName = String(input.name || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const cleanContent = String(input.content || "").trim().slice(0, 1500);
    const cleanEmail = input.email ? String(input.email).trim().slice(0, 160) : undefined;
    const rawRating = Number(input.rating);
    const cleanRating = Number.isFinite(rawRating) && rawRating >= 1 && rawRating <= 5 ? Math.round(rawRating) : undefined;

    const item: ArticleComment = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      articleId: String(input.articleId || "").trim(),
      articleSlug: input.articleSlug ? String(input.articleSlug).trim() : undefined,
      articleTitle: input.articleTitle ? String(input.articleTitle).trim() : undefined,
      name: cleanName,
      email: cleanEmail || undefined,
      content: cleanContent,
      createdAt: new Date().toISOString(),
      status: input.statusOverride || "approved",
      parentId: input.parentId ? String(input.parentId).trim() : undefined,
      rating: cleanRating,
    };

    this.data.comments.unshift(item);
    this.addAuditLog(
      "viewer_comment",
      "comment",
      `New comment by ${cleanName} on "${item.articleTitle || item.articleSlug || item.articleId}"`,
      cleanEmail || cleanName
    );
    await this.persist();
    const { email: _omitEmail, ...pub } = item;
    return pub;
  }

  public getPluginsConfig(): SitePluginsConfig {
    const raw = (this.data.pluginsConfig || {}) as Partial<SitePluginsConfig>;
    const defaultStates: Record<string, boolean> = {
      "acf": true,
      "akismet": true,
      "amp": true,
      "cpt-ui": true,
      "disable-gutenberg": true,
      "elementor": true,
      "essential-addons": true,
      "hostinger-tools": true,
      "jetpack": true,
      "litespeed-cache": true,
      "magical-posts-display": true,
      "onesignal": true,
      "permalink-manager": true,
      "powerpack-lite": true,
      "premium-addons": true,
      "pro-elements": true,
      "rank-math": true,
      "related-posts": true,
      "royal-elementor-addons": true,
      "site-kit": true,
      "sticky-header-effects": true,
      "the-post-grid": true,
      "web-stories": true,
      "web-stories-widgets": true,
      "wp-polls": true,
    };
    return {
      siteKit: {
        enabled: raw.siteKit?.enabled ?? true,
        ga4MeasurementId: raw.siteKit?.ga4MeasurementId || "G-OVT4GRT24Z",
        gscVerificationMeta: raw.siteKit?.gscVerificationMeta || "",
        adsensePublisherId: raw.siteKit?.adsensePublisherId || "",
      },
      oneSignal: {
        enabled: raw.oneSignal?.enabled ?? false,
        appId: raw.oneSignal?.appId || "",
        promptMessage: raw.oneSignal?.promptMessage || "Get instant breaking cinema & box office alerts.",
      },
      akismet: {
        enabled: raw.akismet?.enabled ?? true,
        blockLinksOver: typeof raw.akismet?.blockLinksOver === "number" ? raw.akismet.blockLinksOver : 2,
        spamKeywords: Array.isArray(raw.akismet?.spamKeywords)
          ? raw.akismet!.spamKeywords
          : ["viagra", "casino", "crypto giveaway", "whatsapp me", "earn money fast", "free followers", "telegram.me", "porn"],
        rateLimitPerMinute: typeof raw.akismet?.rateLimitPerMinute === "number" ? raw.akismet.rateLimitPerMinute : 5,
        autoHoldSuspicious: raw.akismet?.autoHoldSuspicious ?? true,
        blockedCount: typeof raw.akismet?.blockedCount === "number" ? raw.akismet.blockedCount : 0,
      },
      cache: {
        enabled: raw.cache?.enabled ?? true,
        lastPurgedAt: raw.cache?.lastPurgedAt || new Date().toISOString(),
      },
      customPostTypes: Array.isArray(raw.customPostTypes) ? raw.customPostTypes : [],
      customFields: Array.isArray(raw.customFields) ? raw.customFields : [],
      pluginStates: { ...defaultStates, ...(raw.pluginStates || {}) },
      updatedAt: raw.updatedAt,
    };
  }

  public async savePluginsConfig(partial: Partial<SitePluginsConfig>, userEmail = "admin"): Promise<SitePluginsConfig> {
    const current = this.getPluginsConfig();
    const merged: SitePluginsConfig = {
      siteKit: { ...current.siteKit, ...(partial.siteKit || {}) },
      oneSignal: { ...current.oneSignal, ...(partial.oneSignal || {}) },
      akismet: { ...current.akismet, ...(partial.akismet || {}) },
      cache: { ...current.cache, ...(partial.cache || {}) },
      customPostTypes: Array.isArray(partial.customPostTypes) ? partial.customPostTypes : current.customPostTypes,
      customFields: Array.isArray(partial.customFields) ? partial.customFields : current.customFields,
      pluginStates: { ...current.pluginStates, ...(partial.pluginStates || {}) },
      updatedAt: new Date().toISOString(),
    };
    this.data.pluginsConfig = merged;
    this.addAuditLog("update_plugins_config", "plugins", "Updated Plugins Suite settings", userEmail);
    await this.persist();
    return merged;
  }

  public evaluateAkismetSpam(name: string, content: string): { isSpam: boolean; score: number; reasons: string[] } {
    const cfg = this.getPluginsConfig();
    if (cfg.pluginStates["akismet"] === false || !cfg.akismet.enabled) {
      return { isSpam: false, score: 0, reasons: [] };
    }
    const blob = `${name || ""} ${content || ""}`.toLowerCase();
    const reasons: string[] = [];
    let score = 0;

    const linkMatches = blob.match(/https?:\/\/|www\./gi) || [];
    if (linkMatches.length > cfg.akismet.blockLinksOver) {
      score += 50;
      reasons.push(`Contains ${linkMatches.length} links (limit: ${cfg.akismet.blockLinksOver})`);
    }
    for (const kw of cfg.akismet.spamKeywords || []) {
      const k = String(kw || "").trim().toLowerCase();
      if (k && blob.includes(k)) {
        score += 40;
        reasons.push(`Matched spam keyword: "${k}"`);
      }
    }
    if (/(.)\1{6,}/.test(blob)) {
      score += 25;
      reasons.push("Repeated character flood detected");
    }
    return { isSpam: score >= 40, score, reasons };
  }

  public async incrementAkismetBlocked(): Promise<void> {
    const current = this.getPluginsConfig();
    current.akismet.blockedCount = (current.akismet.blockedCount || 0) + 1;
    this.data.pluginsConfig = current;
    await this.persist();
  }

  public getAllCommentsForAdmin(): ArticleComment[] {
    return [...(this.data.comments || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public async updateCommentStatus(
    id: string,
    status: "approved" | "hidden",
    userEmail = "admin"
  ): Promise<ArticleComment | null> {
    const c = (this.data.comments || []).find((item) => item.id === id);
    if (!c) return null;
    c.status = status;
    this.addAuditLog("moderate_comment", "comment", `Set comment ${id} status to ${status}`, userEmail);
    await this.persist();
    return c;
  }

  public async deleteComment(id: string, userEmail = "admin"): Promise<boolean> {
    if (!Array.isArray(this.data.comments)) return false;
    const idx = this.data.comments.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    this.data.comments.splice(idx, 1);
    this.addAuditLog("delete_comment", "comment", `Deleted comment ${id}`, userEmail, "warning");
    await this.persist();
    return true;
  }

  // ─── AUTOMATIC XML SITEMAP MANAGEMENT ─────────────────

  private refreshSitemapSync(reason: string, lastPostTitle?: string, lastPostSlug?: string) {
    const autoEnabled = this.data.sitemapState?.autoGenerate !== false;
    const baseUrl = normalizeBaseUrl(this.data.sitemapState?.baseUrl);
    if (!autoEnabled) return;
    this.data.sitemapState = computeSitemapState(this.data, {
      baseUrl,
      autoGenerate: true,
      triggerReason: reason,
      lastPostTitle,
      lastPostSlug,
    });
    writeStaticSitemapFiles(this.data, baseUrl);
  }

  public getSitemapSummary(search = "", limit = 60): {
    state: SitemapState;
    endpoints: Array<{ id: string; name: string; path: string; description: string }>;
    posts: SitemapPostEntry[];
  } {
    const baseUrl = normalizeBaseUrl(this.data.sitemapState?.baseUrl);
    const state = computeSitemapState(this.data, {
      baseUrl,
      autoGenerate: this.data.sitemapState?.autoGenerate !== false,
      triggerReason: this.data.sitemapState?.triggerReason || "Automatic Sync",
      lastPostTitle: this.data.sitemapState?.lastPostTitle,
      lastPostSlug: this.data.sitemapState?.lastPostSlug,
    });
    if (this.data.sitemapState?.lastGeneratedAt) {
      state.lastGeneratedAt = this.data.sitemapState.lastGeneratedAt;
    }

    return {
      state,
      endpoints: [
        { id: "main", name: "Master XML Sitemap", path: "/sitemap.xml", description: `All pages, categories, ${state.articleCount} published posts, calendar & stories` },
        { id: "index", name: "Sitemap Index", path: "/sitemap_index.xml", description: "Master sitemap index linking all child XML sitemaps" },
        { id: "posts", name: "Posts XML Sitemap", path: "/post-sitemap.xml", description: `${state.articleCount} published articles ordered newest-first` },
        { id: "news", name: "Google News XML Sitemap", path: "/news-sitemap.xml", description: `${state.newsCount} latest news dispatches with <news:news> schema` },
        { id: "stories", name: "Web Stories XML Sitemap", path: "/web-stories-sitemap.xml", description: `${state.webStoriesCount} Google Web Stories URLs` },
      ],
      posts: listSitemapPosts(this.data, baseUrl, search, limit),
    };
  }

  public getSitemapXmlByType(
    type: "main" | "index" | "posts" | "news" | "stories" | "single",
    slug?: string
  ): string | null {
    const baseUrl = normalizeBaseUrl(this.data.sitemapState?.baseUrl);
    if (type === "single") {
      const target = slug ? this.getArticleBySlug(slug) || this.getArticleById(slug) : undefined;
      if (!target || !isPublishedArticle(target)) return null;
      return buildSinglePostSitemapXml(target, baseUrl);
    }
    if (type === "index") return buildSitemapIndexXml(this.data, baseUrl);
    if (type === "posts") return buildPostsSitemapXml(this.data, baseUrl);
    if (type === "news") return buildNewsSitemapXml(this.data, baseUrl);
    if (type === "stories") return buildWebStoriesSitemapXml(this.data, baseUrl);
    return buildMainSitemapXml(this.data, baseUrl);
  }

  public async regenerateSitemaps(triggerReason = "Manual Generate in Admin Panel", userEmail = "admin") {
    const baseUrl = normalizeBaseUrl(this.data.sitemapState?.baseUrl);
    this.data.sitemapState = computeSitemapState(this.data, {
      baseUrl,
      autoGenerate: this.data.sitemapState?.autoGenerate !== false,
      triggerReason,
    });
    const { writtenDirs } = writeStaticSitemapFiles(this.data, baseUrl);
    this.addAuditLog(
      "generate_sitemap",
      "sitemap",
      `Generated XML sitemaps (${this.data.sitemapState.totalUrls} URLs, trigger: ${triggerReason})`,
      userEmail
    );
    await this.persist();
    return {
      ...this.getSitemapSummary(),
      writtenDirsCount: writtenDirs.length,
    };
  }

  public async updateSitemapSettings(
    settings: { autoGenerate?: boolean; baseUrl?: string },
    userEmail = "admin"
  ) {
    const nextAuto = settings.autoGenerate !== undefined
      ? Boolean(settings.autoGenerate)
      : (this.data.sitemapState?.autoGenerate !== false);
    const nextBaseUrl = settings.baseUrl !== undefined
      ? normalizeBaseUrl(settings.baseUrl)
      : normalizeBaseUrl(this.data.sitemapState?.baseUrl);

    this.data.sitemapState = computeSitemapState(this.data, {
      baseUrl: nextBaseUrl,
      autoGenerate: nextAuto,
      triggerReason: "Settings Updated",
    });
    writeStaticSitemapFiles(this.data, nextBaseUrl);
    this.addAuditLog(
      "update_sitemap_settings",
      "sitemap",
      `Updated sitemap settings (autoGenerate=${nextAuto}, baseUrl=${nextBaseUrl})`,
      userEmail
    );
    await this.persist();
    return this.getSitemapSummary();
  }
}
