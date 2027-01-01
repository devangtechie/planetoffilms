// src/types.ts
// PlanetOfFilms core data models according to SOW

export type ArticleCategory =
  | 'news'
  | 'trade'
  | 'features'
  | 'movie-analysis'
  | 'festivals-awards';

export type UserRole = 'admin' | 'editor' | 'author' | 'contributor' | 'superadmin';
export type PostStatus = 'draft' | 'pending_review' | 'scheduled' | 'published' | 'trash';
export type PostType = 'news' | 'article' | 'blog';

export type SectionKey =
  | 'home'
  | 'features'
  | 'trade'
  | 'news-hollywood'
  | 'news-bollywood'
  | 'news-ckj'
  | 'news-europe'
  | 'news-world'
  | 'movie-analysis'
  | 'festivals-awards'
  | 'movie-calendar';

export interface CmsUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  authorId?: string;
  createdAt: string;
  active?: boolean;
}

export interface PostTemplate {
  id: string;
  name: string;
  postType: PostType;
  description: string;
  defaultCategory: ArticleCategory;
  defaultSubcategory?: string;
  defaultSections: SectionKey[];
  placeholderHtml: string;
  defaultTags: string[];
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  label: string;
  target: string;
  location: 'header' | 'footer';
  order: number;
  visible: boolean;
}

export interface HomepageSectionConfig {
  id: string;
  key: string;
  title: string;
  subtitle?: string;
  enabled: boolean;
  order: number;
  maxItems: number;
  sourceCategory?: string;
}

export interface FestivalAwardEntry {
  id: string;
  name: string;
  dates: string;
  location: string;
  category: 'Festival' | 'Awards';
  topAward: string;
  status: 'Upcoming' | 'Active' | 'Concluded';
  year: number;
  relatedArticleSlug?: string;
}

export type CalendarRegion =
  | 'usa'
  | 'india'
  | 'south-india'
  | 'europe'
  | 'east-asia'
  | 'world';

export interface Author {
  id: string;
  name: string;
  avatar: string;
  bio: string;
  role: string;
}

export interface Article {
  id: string;
  title: string;
  subHeadline?: string;
  slug: string;
  summary: string;
  content: string; // Full HTML content (only returned in detail endpoints)
  authorId: string;
  coAuthorIds?: string[];
  category: ArticleCategory;
  subcategory?: string;
  wpCategories?: string[];
  sections?: SectionKey[];
  postType?: PostType;
  templateId?: string;
  status?: PostStatus;
  scheduledAt?: string | null;
  tags: string[];
  image: string;
  imageAlt?: string;
  ogImage?: string;
  focalPoint?: "center" | "top" | "bottom";
  isHero?: boolean;
  isTrending?: boolean;
  isEditorPick?: boolean;
  publishDate: string;
  updatedAt?: string;
  createdBy?: string;
  metaTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  views: number;
  wpId?: number;
  oldPath?: string | null;
  seoFromWordPress?: boolean;
  schemaData?: any; // JSON-LD structured data
}

// Lightweight item for lists, feeds, and cards (content HTML omitted)
export type ArticleListItem = Omit<Article, 'content'>;

export interface MovieCalendarEntry {
  id: string;
  title: string;
  slug: string;
  releaseDate: string | null; // YYYY-MM-DD or null
  region: CalendarRegion | null;
  country?: string;
  genre: string[];
  director: string;
  cast: string[];
  description: string;
  content?: string;
  posterUrl: string;
  trailerUrl?: string;
  isArchived: boolean;
  theatricalStatus?: string;
  distribution?: string;
  projectionFormats?: string;
  audienceStatus?: string;
  platforms?: string[];
  badge?: string;
  source?: "calendar" | "what-to-watch";
  wpId?: number;
  oldPath?: string | null;
  relatedArticles?: string[];
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent: number | null;
}

export interface StaticPage {
  id: string;
  slug: string;
  title: string;
  contentHtml: string;
  oldPath?: string | null;
  publishedAt?: string;
}

export interface WebStorySlide {
  id: string;
  imageUrl: string;
  kicker?: string;
  heading: string;
  text?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  bgColor?: string;
  textColor?: string;
  bodyColor?: string;
  fontFamily?: 'Roboto' | 'Playfair Display' | 'Montserrat' | 'Merriweather' | 'Inter';
  mediaFrame?: 'full-bleed' | 'framed-top';
  durationSec?: number;
  layout?: 'bottom-card' | 'top-headline' | 'center-spotlight' | 'quote-editorial' | 'minimal-caption';
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  fontSize?: 'sm' | 'md' | 'lg';
  animation?: 'none' | 'fade-in' | 'zoom-in' | 'fly-in-bottom' | 'fly-in-left' | 'pulse';
  overlayOpacity?: number;
}

export interface WebStory {
  id: string;
  title: string;
  slug: string;
  posterUrl: string | null;
  link: string;
  oldPath?: string | null;
  publishedAt?: string;
  publisherName?: string;
  status?: 'published' | 'draft';
  slides?: WebStorySlide[];
}

export interface OttListing {
  id: string;
  title: string;
  slug: string;
  posterUrl: string | null;
  trailerUrl?: string;
  platforms: string[];
  badge?: string;
  articleSlug?: string;
  summary?: string;
  oldPath?: string | null;
  publishedAt?: string;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  status: 'active' | 'past';
  startDate: string;
  endDate: string;
  totalVotes: number;
  image?: string;
}

export interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
}

export interface RedirectRule {
  sourcePath: string;
  targetPath: string;
  code: 301 | 302;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userEmail: string;
  action: string;
  resourceType: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface SystemStatus {
  apiVersion: string;
  backupStatus: 'successful' | 'running' | 'failed';
  lastBackupTime: string;
  disasterRecoveryState: 'active' | 'standby';
  serverLoad: string;
  activeSessions: number;
  soc2Compliant: boolean;
  dbMigrationVersion: string;
}

export interface CustomPostTypeDef {
  id: string;
  label: string;
  singularLabel: string;
  slug: string;
  description: string;
  showInNav: boolean;
}

export interface CustomFieldDef {
  id: string;
  name: string;
  label: string;
  type: "text" | "textarea" | "url" | "number" | "date";
  appliesTo: "article" | "movie" | "ott";
  defaultValue?: string;
}

export interface SitePluginsConfig {
  siteKit: {
    enabled: boolean;
    ga4MeasurementId: string;
    gscVerificationMeta: string;
    adsensePublisherId: string;
  };
  oneSignal: {
    enabled: boolean;
    appId: string;
    promptMessage: string;
  };
  akismet: {
    enabled: boolean;
    blockLinksOver: number;
    spamKeywords: string[];
    rateLimitPerMinute: number;
    autoHoldSuspicious: boolean;
    blockedCount: number;
  };
  cache: {
    enabled: boolean;
    lastPurgedAt: string;
  };
  customPostTypes: CustomPostTypeDef[];
  customFields: CustomFieldDef[];
  pluginStates: Record<string, boolean>;
  updatedAt?: string;
}

export interface AdSlotsConfig {
  enabled: boolean;
  leaderboardHtml: string;
  sidebarHtml: string;
  inFeedHtml: string;
  resolvedPinnedArticles?: Article[];
  updatedAt?: string;
}

export interface TrafficAnalyticsData {
  totalPageviews: number;
  totalVisits: number;
  totalSessions?: number;
  newUsers?: number;
  returningUsers?: number;
  engagedSessions?: number;
  totalEngagementSec?: number;
  knownVisitors?: string[];
  daily: Record<
    string,
    {
      visits: number;
      pageviews: number;
      sessions?: number;
      engagedSessions?: number;
      engagementSec?: number;
      newUsers?: number;
      returningUsers?: number;
    }
  >;
  hourly?: Record<string, { visits: number; pageviews: number }>;
  byPage: Record<string, number>;
  byPath?: Record<
    string,
    {
      pageviews: number;
      visits: number;
      totalSec: number;
      title?: string;
      page?: string;
      category?: string;
    }
  >;
  byCategory: Record<string, number>;
  bySource: Record<string, number>;
  byChannel?: Record<string, number>;
  byCampaign?: Record<string, number>;
  byBrowser?: Record<string, number>;
  byOs?: Record<string, number>;
  byLanguage?: Record<string, number>;
  byCountry?: Record<string, number>;
  countryMeta?: Record<string, { code: string; name: string; pageviews: number; visits: number }>;
  byCity?: Record<string, number>;
  byDevice: { desktop: number; mobile: number; tablet: number };
  sessionMeta?: Record<
    string,
    { date: string; hits: number; durationSec: number; engaged: boolean; lastAt: number }
  >;
  recentHits: Array<{
    path: string;
    title?: string;
    page: string;
    category?: string;
    source: string;
    channel?: string;
    device: string;
    browser?: string;
    os?: string;
    country?: string;
    countryCode?: string;
    city?: string;
    isNewUser?: boolean;
    durationSec?: number;
    sessionId?: string;
    timestamp: string;
  }>;
}

export type BoxOfficeRegion = "usa" | "india" | "china" | "korea" | "uk";

export interface BoxOfficeLeaderboardItem {
  rank: number;
  title: string;
  distributor: string;
  weekend: string;
  domestic: string;
  worldwide: string;
  change: string;
  isPositive: boolean;
}

export interface StudioMarketShareItem {
  studio: string;
  share: string;
  gross: string;
}

export interface HomePageConfig {
  sectionOrder: string[];
  hero: {
    enabled: boolean;
    badgeLabel: string;
    readMoreLabel: string;
    autoAdvanceSec: number;
    maxSlides: number;
    pinnedArticleIds: string[];
    customTitle: string;
    customSummary: string;
    customImage: string;
  };
  ticker: {
    enabled: boolean;
    label: string;
    maxItems: number;
    customItems: Array<{ id: string; text: string; url?: string }>;
  };
  highlights: {
    enabled: boolean;
    articleIds: string[];
  };
  trending: {
    enabled: boolean;
    kicker: string;
    title: string;
    rightNote: string;
    hotTopicsLabel: string;
    hotTopics: Array<{ tag: string; page: string }>;
    maxItems: number;
    pinnedArticleIds?: string[];
  };
  features: {
    enabled: boolean;
    kicker: string;
    title: string;
    ctaLabel: string;
    badgePrefix: string;
    maxItems: number;
    pinnedArticleIds?: string[];
  };
  boxOffice: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    tableKicker: string;
    tableSubtitle: string;
    tablePeriodBadge: string;
    analysisHeading: string;
    analysisBadge: string;
    leaderboard: BoxOfficeLeaderboardItem[];
    regionalLeaderboards?: Partial<Record<BoxOfficeRegion, BoxOfficeLeaderboardItem[]>>;
    studioMarketShareTitle?: string;
    studioMarketShare?: StudioMarketShareItem[];
    pinnedArticleIds?: string[];
  };
  ott: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    bannerText: string;
    platforms: string[];
  };
  latest: {
    enabled: boolean;
    kicker: string;
    title: string;
    ctaLabel: string;
    showCategoryFilters: boolean;
    showPollWidget: boolean;
    pollKicker: string;
    pollBadge: string;
    pollFooterCta: string;
    showFastWire: boolean;
    fastWireTitle: string;
    fastWireCta: string;
    pinnedArticleIds?: string[];
    fastWireArticleIds?: string[];
  };
  festivals: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    circuitsLabel: string;
    circuits: Array<{ label: string; tag: string }>;
    pinnedArticleIds?: string[];
  };
  hiddenGems: {
    enabled: boolean;
    kicker: string;
    title: string;
    rightBadge: string;
    pinnedArticleIds?: string[];
  };
  webStories: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
  };
  reviews: {
    enabled: boolean;
    kicker: string;
    title: string;
    ctaLabel: string;
    pinnedArticleIds?: string[];
  };
  analysis: {
    enabled: boolean;
    title: string;
    ctaLabel: string;
    cardKicker: string;
    pinnedArticleIds?: string[];
  };
  newsletter: {
    enabled: boolean;
    kicker: string;
    title: string;
    description: string;
    bullets: string[];
    inputPlaceholder: string;
    buttonLabel: string;
    footnote: string;
  };
  calendar: {
    enabled: boolean;
    kicker: string;
    title: string;
    ctaLabel: string;
    maxItems: number;
  };
  customBanner: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    ctaLabel: string;
    ctaUrl: string;
    theme: 'dark' | 'light' | 'gold';
    position: 'top' | 'middle' | 'bottom';
  };
  editorialPage?: {
    kicker: string;
    title: string;
    subtitle: string;
    sectionHeading: string;
    curatedArticleIds: string[];
    showAutoFallback: boolean;
  };
  festivalsPage?: {
    spotlights: AwardSpotlightItem[];
    circuitDispatchArticleIds: string[];
  };
  resolvedPinnedArticles?: Article[];
  updatedAt?: string;
}

export interface AwardSpotlightItem {
  id: string;
  badge: string;
  subtitle: string;
  title: string;
  summary: string;
  image: string;
  authorName?: string;
  articleSlug?: string;
  active: boolean;
}

export interface SitemapPostEntry {
  id: string;
  title: string;
  slug: string;
  category: string;
  status: string;
  loc: string;
  postSitemapUrl: string;
  lastmod: string;
}

export interface SitemapState {
  autoGenerate: boolean;
  baseUrl: string;
  lastGeneratedAt: string;
  triggerReason: string;
  lastPostTitle?: string;
  lastPostSlug?: string;
  totalUrls: number;
  articleCount: number;
  newsCount: number;
  webStoriesCount: number;
  calendarCount: number;
  categoriesCount: number;
  coreRoutesCount: number;
}

export interface DatabaseSchema {
  articles: Article[];
  authors: Author[];
  calendar: MovieCalendarEntry[];
  categories: Category[];
  pages: StaticPage[];
  webStories: WebStory[];
  ottListings: OttListing[];
  polls: Poll[];
  subscribers: string[];
  subscriberMeta?: Record<string, { subscribedAt: string; source?: string; page?: string }>;
  redirects: RedirectRule[];
  auditLogs: AuditLog[];
  systemStatus: SystemStatus;
  postTemplates?: PostTemplate[];
  menus?: MenuItem[];
  homepageSections?: HomepageSectionConfig[];
  homeConfig?: HomePageConfig;
  festivalsAwards?: FestivalAwardEntry[];
  adSlots?: AdSlotsConfig;
  analytics?: TrafficAnalyticsData;
  deletedMedia?: string[];
  comments?: ArticleComment[];
  sitemapState?: SitemapState;
  pluginsConfig?: SitePluginsConfig;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  articleSlug?: string;
  articleTitle?: string;
  name: string;
  email?: string;
  content: string;
  createdAt: string;
  status?: 'approved' | 'hidden' | 'pending';
  parentId?: string;
  rating?: number;
}
