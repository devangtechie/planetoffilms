// src/components/AdminDashboard.tsx
// WordPress-Style (wp-admin) Editorial CMS Console
// Features: 4-Tier RBAC (Admin, Editor, Author, Contributor), 2-Column Rich-Text Post Editor,
// Post Templates (News/Article/Blog), Multi-Section Checkboxes, Tag Autocomplete,
// Media Library Picker, Menus, Homepage Sections, Calendar Bulk-Edit, Polls, SEO Audit & Elasticsearch Sync.

import React, { useState, useEffect } from "react";
import {
  Shield, Calendar, RefreshCw, Plus, Edit, Trash, CheckCircle2,
  FileCode, Users, Layers, Image as ImageIcon, DollarSign, Lock,
  LogOut, Search, Filter, Save, Globe, LayoutDashboard, Tag,
  FileText, Menu as MenuIcon, Layout, Trophy, ExternalLink, X,
  BarChart3, Share2, User, Eye, EyeOff, ArrowLeft, MessageSquare, Film, Database,
  Sparkles, Puzzle, Tv, Mail, Copy, Download,
} from "lucide-react";
import {
  Article, ArticleComment, Author, MovieCalendarEntry, Poll, AuditLog,
  CalendarRegion, CmsUser, PostTemplate, Category,
  MenuItem, FestivalAwardEntry, PostStatus, WebStory, HomePageConfig,
  RedirectRule, SystemStatus, OttListing,
} from "../types";
import {
  createArticle, updateArticle, deleteArticle, approvePost,
  fetchCalendar, createCalendarEntry, updateCalendarEntry, deleteCalendarEntry, bulkUpdateCalendar,
  fetchAdminOttListings,
  fetchAdminSubscribers, deleteAdminSubscriber,
  fetchAuthors, createAuthor, updateAuthor, deleteAuthor, createPoll, updatePoll, updatePollStatus, deletePoll,
  fetchAuditLogs, uploadMedia, deleteMediaItem, fetchSeoAudit,
  checkAdminAuth, adminLogin, adminLogout,
  fetchAdminPosts, fetchAdminPostById, fetchUsers, saveUser, deleteUser,
  fetchPostTemplates, savePostTemplate, deletePostTemplate,
  fetchCategories, saveCategory, deleteCategory,
  fetchTags, fetchMenusAdmin, saveMenus,
  fetchFestivalsAwards, saveFestivalAward, deleteFestivalAward,
  fetchMediaLibrary,
  fetchAdSlots, saveAdSlots, fetchAdminAnalytics,
  fetchAdminComments, updateAdminCommentStatus, deleteAdminComment,
  fetchAdminWebStories, saveWebStory, deleteWebStory, syncWpWebStories,
  fetchAdminHomeConfig, saveHomeConfig,
  fetchRedirects, createRedirect, deleteRedirect,
  fetchSystemStatus, triggerBackup, triggerWpSync,
  fetchInfrastructureStatus, triggerElasticsearchReindex, triggerMysqlMigration,
  fetchAdminSitemap, generateAdminSitemap, updateAdminSitemapSettings, AdminSitemapResponse,
} from "../lib/api";
import { DEFAULT_HOME_CONFIG, mergeHomeConfig } from "../lib/homeConfigDefaults";
import { MEDIA_ACCEPT_ATTR, isVideoUrl } from "../lib/mediaAccept";
import { formatDateTime } from "../lib/formatters";
import WpPostEditor from "./admin/WpPostEditor";
import WpMediaModal, { InsertMediaOptions, MediaModalAction } from "./admin/WpMediaModal";
import RichTextEditor from "./admin/RichTextEditor";
import WpWhatToWatchManager from "./admin/WpWhatToWatchManager";
import WpPluginsSuite from "./admin/WpPluginsSuite";
import WpBoxOfficeManager from "./admin/WpBoxOfficeManager";
import WpEditorialPageManager from "./admin/WpEditorialPageManager";
import WpFestivalPageCurator from "./admin/WpFestivalPageCurator";
import WpAnalyticsPanel, { AnalyticsSummaryPayload } from "./admin/WpAnalyticsPanel";
import WpSearchConsolePanel from "./admin/WpSearchConsolePanel";
import WpSocialSharePanel from "./admin/WpSocialSharePanel";
import WpWebStoryEditor from "./admin/WpWebStoryEditor";
import WpHomeContentEditor from "./admin/WpHomeContentEditor";
import { WpSitemapManager } from "./admin/WpSitemapManager";
import WebStoryPlayerModal from "./WebStoryPlayerModal";
import {
  WpDashboardHome, WpTemplatesManager, WpUsersManager,
  WpTaxonomiesManager, WpAppearanceManager, WpFestivalsManager,
} from "./admin/WpCmsModules";

interface AdminDashboardProps {
  articles: Article[];
  authors: Author[];
  calendar: MovieCalendarEntry[];
  polls: Poll[];
  onRefreshData: () => void;
  onClose: () => void;
}

export default function AdminDashboard({
  articles,
  authors,
  calendar,
  polls,
  onRefreshData,
  onClose,
}: AdminDashboardProps) {
  // ─── AUTHENTICATION STATE ─────────────────────────────
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // ─── WORDPRESS NAVIGATION STATE ───────────────────────
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Posts & Editor
  const [adminPosts, setAdminPosts] = useState<Article[]>([]);
  const [hasLoadedPosts, setHasLoadedPosts] = useState(false);
  const [postCounts, setPostCounts] = useState<Record<string, number>>({});
  const [postTotal, setPostTotal] = useState<number>(0);
  const [postPage, setPostPage] = useState<number>(1);
  const [isLoadingPosts, setIsLoadingPosts] = useState<boolean>(false);
  const [isLoadingMorePosts, setIsLoadingMorePosts] = useState<boolean>(false);
  const [postStatusFilter, setPostStatusFilter] = useState<PostStatus | "all">("all");
  const [postSearch, setPostSearch] = useState("");
  const [editingPost, setEditingPost] = useState<Article | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  // Templates, Taxonomies, Users, Appearance, Festivals
  const [templates, setTemplates] = useState<PostTemplate[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tagsList, setTagsList] = useState<Array<{ tag: string; count: number }>>([]);
  const [usersList, setUsersList] = useState<CmsUser[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [festivals, setFestivals] = useState<FestivalAwardEntry[]>([]);

  // Calendar states
  const [editingCal, setEditingCal] = useState<MovieCalendarEntry | null>(null);
  const [isCreatingCal, setIsCreatingCal] = useState(false);
  const [calTitle, setCalTitle] = useState("");
  const [calSlug, setCalSlug] = useState("");
  const [calDate, setCalDate] = useState("");
  const [calRegion, setCalRegion] = useState<string>("usa");
  const [calCountry, setCalCountry] = useState<string>("");
  const [calGenre, setCalGenre] = useState("");
  const [calDirector, setCalDirector] = useState("");
  const [calCast, setCalCast] = useState("");
  const [calDesc, setCalDesc] = useState("");
  const [calPoster, setCalPoster] = useState("");
  const [calTrailerUrl, setCalTrailerUrl] = useState("");
  const [calIsArchived, setCalIsArchived] = useState(false);
  const [calTheatricalStatus, setCalTheatricalStatus] = useState("");
  const [calDistribution, setCalDistribution] = useState("");
  const [calProjectionFormats, setCalProjectionFormats] = useState("");
  const [calAudienceStatus, setCalAudienceStatus] = useState("");
  const [calRelatedArticles, setCalRelatedArticles] = useState("");
  const [calSearch, setCalSearch] = useState("");
  const [calRegionFilter, setCalRegionFilter] = useState("all");
  const [calCountryFilter, setCalCountryFilter] = useState("all");
  const [calGenreFilter, setCalGenreFilter] = useState("all");
  const [calStatusFilter, setCalStatusFilter] = useState<"upcoming" | "archived" | "all">("all");
  const [calSortOrder, setCalSortOrder] = useState<"date-asc" | "date-desc" | "title-asc">("date-asc");
  const [calVisibleCount, setCalVisibleCount] = useState<number>(100);
  const [isSavingCal, setIsSavingCal] = useState(false);
  const [isUploadingCalImg, setIsUploadingCalImg] = useState(false);
  const [calError, setCalError] = useState("");
  const [calNotice, setCalNotice] = useState("");
  const [adminCalendarList, setAdminCalendarList] = useState<MovieCalendarEntry[] | null>(null);
  const [adminOttList, setAdminOttList] = useState<OttListing[]>([]);
  const [subscribersList, setSubscribersList] = useState<Array<{ email: string; subscribedAt?: string; source?: string; page?: string }>>([]);
  const [subscriberSearch, setSubscriberSearch] = useState("");
  const [subscriberNotice, setSubscriberNotice] = useState("");

  // Bulk Calendar Gap Filling
  const [bulkFilter, setBulkFilter] = useState<"missing-region" | "missing-date" | "all">("missing-region");
  const [bulkEdits, setBulkEdits] = useState<Record<string, { region?: any; country?: string; releaseDate?: string; genre?: string[]; isArchived?: boolean }>>({});
  const [isBulkSaving, setIsBulkSaving] = useState(false);

  // Authors state
  const [editingAuthor, setEditingAuthor] = useState<Author | null>(null);
  const [isCreatingAuthor, setIsCreatingAuthor] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [authorBio, setAuthorBio] = useState("");
  const [authorAvatar, setAuthorAvatar] = useState("");
  const [authorRole, setAuthorRole] = useState("");
  const [isSavingAuthor, setIsSavingAuthor] = useState(false);
  const [isUploadingAuthorImg, setIsUploadingAuthorImg] = useState(false);
  const [authorError, setAuthorError] = useState("");
  const [authorNotice, setAuthorNotice] = useState("");
  const [adminAuthorsList, setAdminAuthorsList] = useState<Author[] | null>(null);

  // SEO Audit & Polls
  const [seoAuditItems, setSeoAuditItems] = useState<any[]>([]);
  const [seoSearch, setSeoSearch] = useState("");
  const [sitemapSummary, setSitemapSummary] = useState<AdminSitemapResponse | null>(null);
  const [isCreatingPoll, setIsCreatingPoll] = useState(false);
  const [editingPoll, setEditingPoll] = useState<Poll | null>(null);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<Array<{ id?: string; text: string; votes?: number }>>([
    { text: "" },
    { text: "" },
  ]);
  const [pollImage, setPollImage] = useState("");
  const [pollStatus, setPollStatus] = useState<"active" | "past">("active");
  const [pollEndDate, setPollEndDate] = useState("");
  const [isUploadingPollMedia, setIsUploadingPollMedia] = useState(false);

  // Media Library
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [deletingMediaName, setDeletingMediaName] = useState("");
  const [mediaLibrary, setMediaLibrary] = useState<Array<{ filename: string; url: string; size: number; mtime: string }>>([]);
  const [mediaPickerConfig, setMediaPickerConfig] = useState<{
    initialAction: MediaModalAction;
    onInsert?: (opts: InsertMediaOptions) => void;
    onSetFeatured?: (url: string) => void;
  } | null>(null);

  // Monetization Slots (Backend DB-synced)
  const [adEnabled, setAdEnabled] = useState(true);
  const [adLeaderboard, setAdLeaderboard] = useState("");
  const [adSidebar, setAdSidebar] = useState("");
  const [adInFeed, setAdInFeed] = useState("");
  const [isSavingAds, setIsSavingAds] = useState(false);
  const [adsSaveMessage, setAdsSaveMessage] = useState("");

  // Traffic Analytics & Social Share state
  const [analyticsData, setAnalyticsData] = useState<AnalyticsSummaryPayload | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState<number>(14);
  const [sharePostId, setSharePostId] = useState<string>("");
  const [commentsList, setCommentsList] = useState<ArticleComment[]>([]);
  const [webStoriesList, setWebStoriesList] = useState<WebStory[]>([]);
  const [previewWebStory, setPreviewWebStory] = useState<WebStory | null>(null);
  const [homeConfig, setHomeConfig] = useState<HomePageConfig>(() => mergeHomeConfig(DEFAULT_HOME_CONFIG));

  // Audit logs for Social Share history & Studio Developer tools
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [redirects, setRedirects] = useState<RedirectRule[]>([]);
  const [redSource, setRedSource] = useState("");
  const [redTarget, setRedTarget] = useState("");
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [infraStatus, setInfraStatus] = useState<{
    database?: { engine: string; configured: boolean; connected: boolean; postCount?: number };
    postgres: { configured: boolean; connected: boolean; engine?: string; postCount?: number };
    elasticsearch: { configured: boolean; connected: boolean; index: string; docs?: number };
    mediaStorage: string;
  } | null>(null);
  const [isSyncingWp, setIsSyncingWp] = useState(false);
  const [isReindexingEs, setIsReindexingEs] = useState(false);
  const [isMigratingMysql, setIsMigratingMysql] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");

  const rawRole = String(currentUser?.role || "contributor").toLowerCase();
  const userRole: "admin" | "editor" | "author" | "contributor" =
    rawRole === "superadmin" || rawRole === "admin" ? "admin" :
    rawRole === "editor" ? "editor" :
    rawRole === "author" ? "author" : "contributor";

  const isStudioOnly = Boolean(
    currentUser?.isStudio || String(currentUser?.email || "").toLowerCase() === "studio@planetoffilms.com"
  );
  const isAdminOnly = userRole === "admin";
  const isEditorOrAdmin = userRole === "admin" || userRole === "editor";
  const isAuthorOrContrib = userRole === "author" || userRole === "contributor";

  useEffect(() => {
    checkAdminAuth().then((res) => {
      if (res.authenticated) {
        const studioAccount = Boolean(
          res.user?.isStudio || String(res.user?.email || "").toLowerCase() === "studio@planetoffilms.com"
        );
        setIsAuthenticated(true);
        setCurrentUser(res.user);
        loadAdminData(res.user?.role, studioAccount);
      }
    });
  }, []);

  const loadAdminData = async (roleOverride?: string, isStudioOverride?: boolean) => {
    const activeRoleRaw = String(roleOverride || currentUser?.role || "contributor").toLowerCase();
    const canManageEditorial = activeRoleRaw === "superadmin" || activeRoleRaw === "admin" || activeRoleRaw === "editor";
    const canManageSite = activeRoleRaw === "superadmin" || activeRoleRaw === "admin";
    const canViewStudio = isStudioOverride !== undefined ? isStudioOverride : isStudioOnly;

    const safe = <T,>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback);
    const [
      postsRes, tpls, cats, tgs, mediaList, festList,
      logs, seo, usrs, mns,
      analyticsRes, adsRes, commentsRes, storiesRes, homeCfgRes, sitemapRes,
      authorsRes, calRes, ottRes, subsRes,
      redRes, sysRes, infraRes,
    ] = await Promise.all([
      safe(fetchAdminPosts({ page: 1, limit: 100 }), { items: [], total: 0 }),
      safe(fetchPostTemplates(), []),
      safe(fetchCategories(), []),
      safe(fetchTags("", 200), []),
      safe(fetchMediaLibrary(), []),
      canManageEditorial ? safe(fetchFestivalsAwards(), []) : Promise.resolve([]),
      canManageEditorial ? safe(fetchAuditLogs(), []) : Promise.resolve([]),
      canManageEditorial ? safe(fetchSeoAudit(), { total: 0, items: [] }) : Promise.resolve({ total: 0, items: [] }),
      canManageSite ? safe(fetchUsers(), []) : Promise.resolve([]),
      canManageSite ? safe(fetchMenusAdmin(), []) : Promise.resolve([]),
      canManageEditorial ? safe(fetchAdminAnalytics(analyticsDays), null) : Promise.resolve(null),
      canManageSite ? safe(fetchAdSlots(), null) : Promise.resolve(null),
      canManageEditorial ? safe(fetchAdminComments(), []) : Promise.resolve([]),
      activeRoleRaw !== "contributor" ? safe(fetchAdminWebStories(), []) : Promise.resolve([]),
      canManageEditorial ? safe(fetchAdminHomeConfig(), null) : Promise.resolve(null),
      canManageEditorial ? safe(fetchAdminSitemap(), null) : Promise.resolve(null),
      canManageEditorial ? safe(fetchAuthors(), []) : Promise.resolve([]),
      canManageEditorial ? safe(fetchCalendar({ limit: 2000 }), []) : Promise.resolve([]),
      canManageEditorial ? safe(fetchAdminOttListings(), []) : Promise.resolve([]),
      canManageEditorial ? safe(fetchAdminSubscribers(), []) : Promise.resolve([]),
      canViewStudio ? safe(fetchRedirects(), []) : Promise.resolve([]),
      canViewStudio ? safe(fetchSystemStatus(), null) : Promise.resolve(null),
      canViewStudio ? safe(fetchInfrastructureStatus(), null) : Promise.resolve(null),
    ]);

    setAdminPosts(postsRes.items || []);
    setPostTotal(typeof postsRes.total === "number" ? postsRes.total : (postsRes.items || []).length);
    setPostPage(1);
    setPostCounts(postsRes.counts || {});
    setHasLoadedPosts(true);
    setTemplates(tpls);
    setCategories(cats);
    setTagsList(tgs);
    setMediaLibrary(mediaList);
    setFestivals(festList);
    setAuditLogs(Array.isArray(logs) ? logs : []);
    setSeoAuditItems(seo?.items || []);
    setUsersList(usrs);
    setMenus(mns);
    setAnalyticsData(analyticsRes);
    setCommentsList(Array.isArray(commentsRes) ? commentsRes : []);
    setWebStoriesList(Array.isArray(storiesRes) ? storiesRes : []);
    if (homeCfgRes) setHomeConfig(mergeHomeConfig(homeCfgRes));
    setSitemapSummary(sitemapRes || null);
    if (Array.isArray(authorsRes) && authorsRes.length > 0) setAdminAuthorsList(authorsRes);
    if (Array.isArray(calRes) && calRes.length > 0) setAdminCalendarList(calRes);
    if (Array.isArray(ottRes)) setAdminOttList(ottRes);
    if (Array.isArray(subsRes)) setSubscribersList(subsRes);
    setRedirects(Array.isArray(redRes) ? redRes : []);
    setSystemStatus(sysRes || null);
    setInfraStatus(infraRes || null);
    if (adsRes) {
      setAdEnabled(adsRes.enabled !== false);
      setAdLeaderboard(adsRes.leaderboardHtml || "");
      setAdSidebar(adsRes.sidebarHtml || "");
      setAdInFeed(adsRes.inFeedHtml || "");
    }
  };

  const loadPostsFromServer = async (opts: {
    page: number;
    status?: PostStatus | "all";
    search?: string;
    append?: boolean;
  }) => {
    const targetStatus = opts.status ?? postStatusFilter;
    const targetSearch = (opts.search ?? postSearch).trim();
    if (opts.append) {
      setIsLoadingMorePosts(true);
    } else {
      setIsLoadingPosts(true);
    }
    try {
      const res = await fetchAdminPosts({
        page: opts.page,
        limit: 100,
        status: targetStatus,
        search: targetSearch || undefined,
      });
      const items = res.items || [];
      setAdminPosts((prev) => {
        if (!opts.append) return items;
        const existingIds = new Set(prev.map((p) => p.id));
        const fresh = items.filter((p) => !existingIds.has(p.id));
        return [...prev, ...fresh];
      });
      setPostTotal(typeof res.total === "number" ? res.total : items.length);
      setPostPage(opts.page);
      if (res.counts) setPostCounts(res.counts);
      setHasLoadedPosts(true);
    } finally {
      setIsLoadingPosts(false);
      setIsLoadingMorePosts(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !hasLoadedPosts) return;
    const timer = setTimeout(() => {
      loadPostsFromServer({ page: 1, status: postStatusFilter, search: postSearch, append: false });
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postSearch, postStatusFilter]);

  const handleLoadMorePosts = () => {
    loadPostsFromServer({
      page: postPage + 1,
      status: postStatusFilter,
      search: postSearch,
      append: true,
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError("");
    const res = await adminLogin(loginEmail.trim(), loginPassword);
    setIsLoggingIn(false);

    if (res.success) {
      const studioAccount = Boolean(
        res.user?.isStudio || String(res.user?.email || "").toLowerCase() === "studio@planetoffilms.com"
      );
      setIsAuthenticated(true);
      setCurrentUser(res.user);
      setActiveTab("dashboard");
      setIsEditorOpen(false);
      loadAdminData(res.user?.role, studioAccount);
    } else {
      setLoginError(res.error || "Login failed. Check credentials.");
    }
  };

  const handleLogout = async () => {
    await adminLogout();
    setIsAuthenticated(false);
    setCurrentUser(null);
    setAdminPosts([]);
    setHasLoadedPosts(false);
    setRedirects([]);
    setSystemStatus(null);
    setInfraStatus(null);
    setSyncMessage("");
  };

  const handleApprovePost = async (id: string) => {
    await approvePost(id);
    onRefreshData();
    loadAdminData();
  };

  // ─── STUDIO DEVELOPER HANDLERS ────────────────────────
  const handleWpSync = async () => {
    setIsSyncingWp(true);
    setSyncMessage("");
    const res = await triggerWpSync();
    setIsSyncingWp(false);
    setSyncMessage(res.message || (res.success ? "WordPress sync completed." : "Sync failed."));
    onRefreshData();
    loadAdminData();
  };

  const handleTriggerBackup = async () => {
    const updated = await triggerBackup();
    if (updated) setSystemStatus(updated);
  };

  const handleMysqlMigrate = async () => {
    if (!window.confirm("Migrate all JSON data (articles, movies, users, stories, OTT, settings) into MySQL pof_* tables now?")) {
      return;
    }
    setIsMigratingMysql(true);
    setSyncMessage("Migrating data into MySQL pof_* tables... Please wait (~15–45s).");
    const res = await triggerMysqlMigration();
    setIsMigratingMysql(false);
    setSyncMessage(
      res.success
        ? `MySQL migration complete! Posts: ${res.posts ?? 0}, Movies: ${res.movies ?? 0}, Stories: ${res.webStories ?? 0}, OTT: ${res.ottListings ?? 0}, Users: ${res.users ?? 0}.`
        : `MySQL migration failed: ${res.error || "Unknown error"}`
    );
    const infra = await fetchInfrastructureStatus();
    if (infra) setInfraStatus(infra);
  };

  const handleEsReindex = async () => {
    setIsReindexingEs(true);
    const res = await triggerElasticsearchReindex();
    setIsReindexingEs(false);
    setSyncMessage(
      res.success
        ? `Elasticsearch reindex completed (${res.indexed ?? 0} indexed, ${res.failed ?? 0} failed).`
        : "Elasticsearch reindex failed."
    );
    const infra = await fetchInfrastructureStatus();
    if (infra) setInfraStatus(infra);
  };

  const handleCreateRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!redSource.trim() || !redTarget.trim()) return;
    const created = await createRedirect({
      sourcePath: redSource.trim(),
      targetPath: redTarget.trim(),
      code: 301,
    });
    if (created) {
      setRedSource("");
      setRedTarget("");
      loadAdminData();
    }
  };

  const handleDeleteRedirect = async (sourcePath: string) => {
    await deleteRedirect(sourcePath);
    loadAdminData();
  };

  // ─── POST EDITOR ACTIONS ──────────────────────────────
  const openNewPostEditor = () => {
    setEditingPost(null);
    setIsEditorOpen(true);
    setActiveTab("posts");
  };

  const openEditPostEditor = async (art: Article) => {
    const full = await fetchAdminPostById(art.id);
    if (!full && !art.content) {
      alert("Could not load full article body from server. Please refresh and try again.");
      return;
    }
    setEditingPost(full || art);
    setIsEditorOpen(true);
    setActiveTab("posts");
  };

  const handleSavePost = async (payload: Partial<Article>) => {
    const saved = payload.id
      ? await updateArticle(payload.id, payload)
      : await createArticle(payload);

    if (!saved?.id) {
      throw new Error("Server did not return a saved post ID. Please refresh and log in again.");
    }

    setIsEditorOpen(false);
    setEditingPost(null);
    setSharePostId(saved.id);
    await Promise.all([Promise.resolve(onRefreshData()), loadAdminData()]);
  };

  const handleDeleteArticle = async (id: string) => {
    if (confirm("Are you sure you want to permanently delete this post?")) {
      await deleteArticle(id);
      onRefreshData();
      loadAdminData();
    }
  };

  const handleQuickDraft = async (title: string, body: string) => {
    try {
      await createArticle({
        title,
        content: `<p>${body}</p>`,
        summary: body.slice(0, 160),
        status: "draft",
        category: "news",
        postType: "news",
        authorId: currentUser?.authorId || authors[0]?.id || "auth_1",
      });
      onRefreshData();
      loadAdminData();
    } catch (err: any) {
      alert(err?.message || "Could not save Quick Draft. Please check your session and try again.");
    }
  };

  // ─── CALENDAR ACTIONS ─────────────────────────────────
  const resetCalForm = () => {
    setEditingCal(null);
    setIsCreatingCal(false);
    setCalTitle("");
    setCalSlug("");
    setCalDate("");
    setCalRegion("usa");
    setCalCountry("");
    setCalGenre("");
    setCalDirector("");
    setCalCast("");
    setCalDesc("");
    setCalPoster("");
    setCalTrailerUrl("");
    setCalIsArchived(false);
    setCalTheatricalStatus("");
    setCalDistribution("");
    setCalProjectionFormats("");
    setCalAudienceStatus("");
    setCalRelatedArticles("");
  };

  const handleSaveCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCalError("");
    setCalNotice("");
    if (!calTitle.trim()) {
      setCalError("Please enter a film title.");
      return;
    }
    setIsSavingCal(true);
    try {
      const rawOverview = calDesc.trim();
      const plainSummary = rawOverview.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const htmlContent = rawOverview
        ? (/<[a-z][\s\S]*>/i.test(rawOverview)
            ? rawOverview
            : rawOverview.split(/\n+/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p}</p>`).join("\n"))
        : "";
      const payload: Partial<MovieCalendarEntry> = {
        title: calTitle.trim(),
        slug: calSlug.trim() || undefined,
        releaseDate: calDate || null,
        region: calRegion as CalendarRegion,
        country: calCountry.trim(),
        genre: calGenre.split(",").map((g) => g.trim()).filter(Boolean),
        director: calDirector.trim(),
        cast: calCast.split(",").map((c) => c.trim()).filter(Boolean),
        description: plainSummary,
        content: htmlContent,
        posterUrl: calPoster.trim() || "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=600&fit=crop",
        trailerUrl: calTrailerUrl.trim(),
        isArchived: calIsArchived,
        theatricalStatus: calTheatricalStatus.trim(),
        distribution: calDistribution.trim(),
        projectionFormats: calProjectionFormats.trim(),
        audienceStatus: calAudienceStatus.trim(),
        relatedArticles: calRelatedArticles.split(",").map((r) => r.trim()).filter(Boolean),
      };

      const saved = editingCal
        ? await updateCalendarEntry(editingCal.id, payload)
        : await createCalendarEntry(payload);

      setCalNotice(`${editingCal ? "Updated" : "Published"} "${saved.title}" to Movie Calendar.`);
      resetCalForm();
      const latestCal = await fetchCalendar({ limit: 2000 });
      if (Array.isArray(latestCal)) setAdminCalendarList(latestCal);
      onRefreshData();
      await loadAdminData();
    } catch (err: any) {
      setCalError(err?.message || "Failed to save movie calendar entry.");
    } finally {
      setIsSavingCal(false);
    }
  };

  const handleToggleArchiveCal = async (mov: MovieCalendarEntry) => {
    setCalError("");
    try {
      const updated = await updateCalendarEntry(mov.id, { ...mov, isArchived: !mov.isArchived });
      setCalNotice(`"${updated.title}" moved to ${updated.isArchived ? "Past Releases (Archived)" : "Upcoming Releases"}.`);
      const latestCal = await fetchCalendar({ limit: 2000 });
      if (Array.isArray(latestCal)) setAdminCalendarList(latestCal);
      onRefreshData();
      await loadAdminData();
    } catch (err: any) {
      setCalError(err?.message || "Failed to update archive status.");
    }
  };

  const toggleCalGenreChip = (genreLabel: string) => {
    const existing = calGenre.split(",").map((g) => g.trim()).filter(Boolean);
    const exists = existing.some((g) => g.toLowerCase() === genreLabel.toLowerCase());
    const next = exists
      ? existing.filter((g) => g.toLowerCase() !== genreLabel.toLowerCase())
      : [...existing, genreLabel];
    setCalGenre(next.join(", "));
  };

  const handleUploadCalPoster = async (file: File | null) => {
    if (!file) return;
    setIsUploadingCalImg(true);
    setCalError("");
    const reader = new FileReader();
    reader.onerror = () => {
      setIsUploadingCalImg(false);
      setCalError("Could not read image file.");
    };
    reader.onload = async () => {
      try {
        const res = await uploadMedia(String(reader.result || ""), file.name);
        if (res && res.url) {
          setCalPoster(res.url);
          const latestMedia = await fetchMediaLibrary();
          setMediaLibrary(latestMedia || []);
        } else {
          setCalError(res?.error || "Poster upload failed.");
        }
      } catch (err: any) {
        setCalError(err?.message || "Poster upload failed.");
      } finally {
        setIsUploadingCalImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const startEditCal = (mov: MovieCalendarEntry) => {
    setCalError("");
    setCalNotice("");
    setEditingCal(mov);
    setIsCreatingCal(true);
    setCalTitle(mov.title || "");
    setCalSlug(mov.slug || "");
    setCalDate(mov.releaseDate || "");
    setCalRegion(mov.region || "usa");
    setCalCountry(mov.country || "");
    setCalGenre((mov.genre || []).join(", "));
    setCalDirector(mov.director || "");
    setCalCast((mov.cast || []).join(", "));
    setCalDesc(
      mov.content && mov.content.trim()
        ? mov.content
        : mov.description && mov.description.trim()
          ? (/<[a-z][\s\S]*>/i.test(mov.description)
              ? mov.description
              : mov.description.split(/\n+/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p}</p>`).join("\n"))
          : ""
    );
    setCalPoster(mov.posterUrl || "");
    setCalTrailerUrl(mov.trailerUrl || "");
    setCalIsArchived(Boolean(mov.isArchived));
    setCalTheatricalStatus(mov.theatricalStatus || "");
    setCalDistribution(mov.distribution || "");
    setCalProjectionFormats(mov.projectionFormats || "");
    setCalAudienceStatus(mov.audienceStatus || "");
    setCalRelatedArticles((mov.relatedArticles || []).join(", "));
  };

  const handleDeleteCalendar = async (id: string) => {
    if (confirm("Delete this film from the movie calendar?")) {
      setCalError("");
      try {
        await deleteCalendarEntry(id);
        setCalNotice("Film deleted from calendar.");
        setAdminCalendarList((prev) => (prev ? prev.filter((m) => m.id !== id) : prev));
        onRefreshData();
        await loadAdminData();
      } catch (err: any) {
        setCalError(err?.message || "Failed to delete movie entry.");
      }
    }
  };

  // ─── POLL ACTIONS ─────────────────────────────────────
  const openNewPollForm = () => {
    setEditingPoll(null);
    setPollQuestion("");
    setPollOptions([{ text: "" }, { text: "" }]);
    setPollImage("");
    setPollStatus("active");
    setPollEndDate(new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10));
    setIsCreatingPoll(true);
  };

  const openEditPollForm = (poll: Poll) => {
    setEditingPoll(poll);
    setPollQuestion(poll.question || "");
    setPollOptions(
      (poll.options || []).length >= 2
        ? poll.options.map((o) => ({ id: o.id, text: o.text, votes: o.votes }))
        : [{ text: "" }, { text: "" }]
    );
    setPollImage(poll.image || "");
    setPollStatus(poll.status === "past" ? "past" : "active");
    setPollEndDate(poll.endDate ? String(poll.endDate).slice(0, 10) : new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10));
    setIsCreatingPoll(true);
  };

  const handlePollMediaFileUpload = async (file: File | null) => {
    if (!file) return;
    setIsUploadingPollMedia(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setIsUploadingPollMedia(false);
      alert("Could not read selected image file.");
    };
    reader.onload = async () => {
      try {
        const b64 = String(reader.result || "");
        const res = await uploadMedia(b64, file.name);
        if (res && res.url) {
          setPollImage(res.url);
          const latestMedia = await fetchMediaLibrary();
          setMediaLibrary(latestMedia || []);
        } else {
          alert(res?.error || "Poll media upload failed.");
        }
      } catch (err: any) {
        alert(err?.message || "Poll media upload failed.");
      } finally {
        setIsUploadingPollMedia(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSavePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOpts = pollOptions
      .map((o) => ({ ...o, text: o.text.trim() }))
      .filter((o) => o.text.length > 0);
    if (validOpts.length < 2) {
      alert("Please provide at least 2 poll options.");
      return;
    }

    const endIso = pollEndDate
      ? new Date(`${pollEndDate}T23:59:59.000Z`).toISOString()
      : new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

    if (editingPoll) {
      await updatePoll(editingPoll.id, {
        question: pollQuestion.trim(),
        options: validOpts.map((o, idx) => ({
          id: o.id || `opt_${Date.now()}_${idx}`,
          text: o.text,
          votes: o.votes || 0,
        })),
        status: pollStatus,
        endDate: endIso,
        image: pollImage.trim(),
      });
    } else {
      await createPoll({
        question: pollQuestion.trim(),
        options: validOpts.map((o, idx) => ({ id: `opt_${Date.now()}_${idx}`, text: o.text, votes: 0 })),
        status: pollStatus,
        startDate: new Date().toISOString(),
        endDate: endIso,
        totalVotes: 0,
        image: pollImage.trim(),
      });
    }

    setIsCreatingPoll(false);
    setEditingPoll(null);
    setPollQuestion("");
    setPollOptions([{ text: "" }, { text: "" }]);
    setPollImage("");
    onRefreshData();
    loadAdminData();
  };

  const handleTogglePollStatus = async (poll: Poll) => {
    const nextStatus = poll.status === "active" ? "past" : "active";
    await updatePollStatus(poll.id, nextStatus);
    onRefreshData();
    loadAdminData();
  };

  const handleDeletePollItem = async (pollId: string) => {
    if (confirm("Delete this audience poll?")) {
      await deletePoll(pollId);
      onRefreshData();
      loadAdminData();
    }
  };

  // ─── BULK CALENDAR GAP EDITING ────────────────────────
  const handleBulkChange = (id: string, field: "region" | "country" | "releaseDate" | "isArchived", val: string | boolean) => {
    setBulkEdits((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: typeof val === "boolean" ? val : (val || undefined) },
    }));
  };

  const handleSaveBulkEdits = async () => {
    const updates = Object.entries(bulkEdits).map(([id, changes]: [string, any]) => ({ id, ...changes }));
    if (updates.length === 0) {
      alert("No pending changes to save.");
      return;
    }
    setIsBulkSaving(true);
    const success = await bulkUpdateCalendar(updates);
    setIsBulkSaving(false);

    if (success) {
      setBulkEdits({});
      onRefreshData();
      loadAdminData();
      alert(`Successfully saved ${updates.length} movie updates!`);
    } else {
      alert("Failed to save bulk edits.");
    }
  };

  // ─── AUTHOR ACTIONS ───────────────────────────────────
  const startNewAuthor = () => {
    setAuthorError("");
    setAuthorNotice("");
    setEditingAuthor(null);
    setIsCreatingAuthor(true);
    setAuthorName("");
    setAuthorBio("");
    setAuthorAvatar("");
    setAuthorRole("Film Critic & Contributor");
  };

  const startEditAuthor = (auth: Author) => {
    setAuthorError("");
    setAuthorNotice("");
    setEditingAuthor(auth);
    setIsCreatingAuthor(true);
    setAuthorName(auth.name);
    setAuthorBio(auth.bio);
    setAuthorAvatar(auth.avatar);
    setAuthorRole(auth.role);
  };

  const handleUploadAuthorAvatar = async (file: File | null) => {
    if (!file) return;
    setIsUploadingAuthorImg(true);
    setAuthorError("");
    const reader = new FileReader();
    reader.onerror = () => {
      setIsUploadingAuthorImg(false);
      setAuthorError("Could not read avatar file.");
    };
    reader.onload = async () => {
      try {
        const res = await uploadMedia(String(reader.result || ""), file.name);
        if (res && res.url) {
          setAuthorAvatar(res.url);
          const latestMedia = await fetchMediaLibrary();
          setMediaLibrary(latestMedia || []);
        } else {
          setAuthorError(res?.error || "Avatar upload failed.");
        }
      } catch (err: any) {
        setAuthorError(err?.message || "Avatar upload failed.");
      } finally {
        setIsUploadingAuthorImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAuthor = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthorError("");
    setAuthorNotice("");
    if (!authorName.trim()) {
      setAuthorError("Author display name is required.");
      return;
    }
    setIsSavingAuthor(true);
    try {
      const payload = {
        name: authorName.trim(),
        bio: authorBio.trim(),
        avatar: authorAvatar.trim() || "/pof-logo.png",
        role: authorRole.trim() || "Contributor",
      };
      const saved = editingAuthor
        ? await updateAuthor(editingAuthor.id, payload)
        : await createAuthor(payload);
      setAuthorNotice(`${editingAuthor ? "Updated" : "Added"} author "${saved.name}".`);
      setEditingAuthor(null);
      setIsCreatingAuthor(false);
      onRefreshData();
      await loadAdminData();
    } catch (err: any) {
      setAuthorError(err?.message || "Failed to save author profile.");
    } finally {
      setIsSavingAuthor(false);
    }
  };

  const handleDeleteAuthor = async (auth: Author) => {
    if (!confirm(`Delete editorial author "${auth.name}"? Existing articles remain intact.`)) return;
    setAuthorError("");
    setAuthorNotice("");
    try {
      await deleteAuthor(auth.id);
      setAuthorNotice(`Deleted author "${auth.name}".`);
      onRefreshData();
      await loadAdminData();
    } catch (err: any) {
      setAuthorError(err?.message || "Failed to delete author.");
    }
  };

  // ─── MEDIA UPLOAD ─────────────────────────────────────
  const handleMediaUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaFile) return;
    setIsUploading(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setIsUploading(false);
      alert("Could not read selected file.");
    };
    reader.onload = async () => {
      try {
        const b64 = reader.result as string;
        const res = await uploadMedia(b64, mediaFile.name);
        if (res && res.url) {
          setUploadedUrl(res.url);
          const latestMedia = await fetchMediaLibrary();
          setMediaLibrary(latestMedia || []);
          setMediaFile(null);
        } else {
          alert(res?.error || "Media upload failed. Please try again.");
        }
      } catch (err: any) {
        alert(err?.message || "Media upload failed.");
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsDataURL(mediaFile);
  };

  const handleDeleteMedia = async (filename: string, url: string) => {
    if (!confirm(`Delete "${filename}" permanently from Media Library?`)) return;
    setDeletingMediaName(filename);
    const ok = await deleteMediaItem(filename);
    setDeletingMediaName("");
    if (!ok) {
      alert(`Could not delete "${filename}".`);
      return;
    }
    setMediaLibrary((prev) => prev.filter((m) => m.filename !== filename));
    if (uploadedUrl === url) setUploadedUrl("");
    const latestMedia = await fetchMediaLibrary();
    setMediaLibrary((latestMedia || []).filter((m) => m.filename !== filename));
  };

  // ─── LOGIN GATE VIEW ──────────────────────────────────
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0B0C0E] text-[#1D2327] flex flex-col font-sans">
        <header className="border-b border-white/10 bg-[#0B0C0E]/95 backdrop-blur px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/pof-logo.png"
              alt="Planet of Films"
              className="h-7 w-auto object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C5A059] border-l border-white/15 pl-3">
              Editorial Console
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-300 hover:text-white border border-white/15 hover:border-white/30 px-3.5 py-1.5 rounded-sm transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Website
          </button>
        </header>

        <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-sm overflow-hidden shadow-2xl border border-white/10 bg-white">
            {/* Left Executive Editorial Brand Panel */}
            <div className="md:col-span-5 bg-[#121317] text-white p-8 sm:p-10 flex flex-col justify-between relative border-b md:border-b-0 md:border-r border-[#C5A059]/30">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#C5A059] via-[#E5C787] to-[#C5A059]" />
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[#C5A059]">
                  <Shield className="w-3.5 h-3.5" />
                  Authorized Portal
                </div>
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-snug">
                    Planet of Films
                  </h1>
                  <p className="text-xs uppercase tracking-[0.18em] text-neutral-400 mt-1">
                    Content &amp; Publishing Suite
                  </p>
                </div>
                <p className="text-sm text-neutral-300 leading-relaxed">
                  Centralized newsroom workspace for managing editorial stories, releases, media assets, traffic insights, and site configuration.
                </p>
              </div>

              <div className="mt-10 pt-6 border-t border-white/10 space-y-2.5 text-xs text-neutral-400">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059]" />
                  <span>Role-based editorial permissions</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059]" />
                  <span>Encrypted session &amp; audit protection</span>
                </div>
              </div>
            </div>

            {/* Right Sign-In Form */}
            <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center bg-white">
              <div className="mb-7">
                <h2 className="text-2xl font-bold text-[#111214] tracking-tight">
                  Sign in to Admin
                </h2>
                <p className="text-sm text-[#646970] mt-1">
                  Enter your username or email and password to continue.
                </p>
              </div>

              {loginError && (
                <div className="bg-red-50 border border-red-200 border-l-4 border-l-red-600 text-red-700 px-3.5 py-2.5 mb-5 text-xs rounded-sm">
                  {loginError}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label htmlFor="admin-login-identifier" className="block text-xs font-semibold uppercase tracking-wider text-[#3C434A] mb-1.5">
                    Username or Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8C8F94] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-login-identifier"
                      type="text"
                      autoComplete="username"
                      autoFocus
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Enter username or email"
                      required
                      className="w-full border border-[#C3C4C7] focus:border-[#111214] focus:ring-1 focus:ring-[#111214] bg-white text-[#111214] pl-10 pr-3.5 py-2.5 text-sm rounded-sm outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-login-password" className="block text-xs font-semibold uppercase tracking-wider text-[#3C434A] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8C8F94] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                      className="w-full border border-[#C3C4C7] focus:border-[#111214] focus:ring-1 focus:ring-[#111214] bg-white text-[#111214] pl-10 pr-10 py-2.5 text-sm rounded-sm outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#646970] hover:text-[#111214] p-0.5 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-[#111214] hover:bg-[#23252A] text-white text-sm font-semibold py-2.5 px-4 rounded-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border border-[#111214]"
                >
                  <Lock className="w-4 h-4 text-[#C5A059]" />
                  {isLoggingIn ? "Signing In..." : "Sign In"}
                </button>
              </form>

              <p className="mt-6 pt-4 border-t border-[#F0F0F1] text-[11px] text-[#646970] text-center">
                Protected editorial system · All administrative actions are logged.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── AUTHENTICATED WORDPRESS DASHBOARD ────────────────
  const safeCalendar = adminCalendarList ?? calendar ?? [];
  const safeAuthors = adminAuthorsList ?? authors ?? [];
  const safePolls = polls || [];
  const postSource = hasLoadedPosts ? adminPosts : (isAuthorOrContrib ? [] : articles || []);
  const postsNavLabel =
    userRole === "contributor"
      ? "My Drafts & Reviews"
      : userRole === "author"
      ? "My Posts"
      : "All Posts";

  const filteredPosts = postSource.filter((art) => {
    const st = art.status || "published";
    const matchStatus = postStatusFilter === "all" || st === postStatusFilter;
    const q = postSearch.toLowerCase().trim();
    const matchSearch =
      !q ||
      art.title.toLowerCase().includes(q) ||
      (art.tags || []).some((t) => t.toLowerCase().includes(q)) ||
      (art.category || "").toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const pendingPosts = postSource.filter((p) => p.status === "pending_review");
  const missingRegionMovies = safeCalendar.filter((m) => !m.region);
  const missingDateMovies = safeCalendar.filter((m) => !m.releaseDate);
  const CALENDAR_COUNTRIES = [
    "United States", "United Kingdom", "India", "France", "Germany", "Japan",
    "South Korea", "China", "Spain", "Italy", "Australia", "Canada",
  ];
  const CALENDAR_GENRES = [
    "Action", "Drama", "Sci-Fi", "Thriller", "Comedy",
    "Horror", "Art-House", "Animation", "Documentary",
  ];
  const filteredCalendar = safeCalendar
    .filter((m) => {
      const matchesRegion =
        calRegionFilter === "all" ||
        m.region === calRegionFilter ||
        (calRegionFilter === "world" && (!m.region || m.region === "world"));
      const matchesCountry =
        calCountryFilter === "all" ||
        `${m.country || ""} ${m.description || ""} ${m.region || ""}`.toLowerCase().includes(calCountryFilter);
      const matchesGenre =
        calGenreFilter === "all" ||
        (m.genre || []).map((g) => g.toLowerCase()).includes(calGenreFilter) ||
        (m.description || "").toLowerCase().includes(calGenreFilter);
      const matchesStatus =
        calStatusFilter === "all" ||
        (calStatusFilter === "upcoming" ? !m.isArchived : Boolean(m.isArchived));
      const q = calSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (m.title && m.title.toLowerCase().includes(q)) ||
        (m.director && m.director.toLowerCase().includes(q)) ||
        (m.cast || []).some((c) => c.toLowerCase().includes(q));
      return matchesRegion && matchesCountry && matchesGenre && matchesStatus && matchesSearch;
    })
    .sort((a, b) => {
      if (calSortOrder === "title-asc") return (a.title || "").localeCompare(b.title || "");
      if (calSortOrder === "date-desc") {
        if (!a.releaseDate) return 1;
        if (!b.releaseDate) return -1;
        return b.releaseDate.localeCompare(a.releaseDate);
      }
      if (!a.releaseDate && !b.releaseDate) return 0;
      if (!a.releaseDate) return 1;
      if (!b.releaseDate) return -1;
      return a.releaseDate.localeCompare(b.releaseDate);
    });

  const navItemCls = (tab: string) =>
    `w-full text-left px-3 py-2 text-xs flex items-center gap-2.5 transition cursor-pointer ${
      activeTab === tab
        ? "bg-[#2271B1] text-white font-semibold"
        : "text-[#F0F0F1] hover:bg-[#2C3338] hover:text-[#72AEE6]"
    }`;

  return (
    <div className="fixed inset-0 z-50 bg-[#F0F0F1] text-[#1D2327] flex flex-col font-sans overflow-hidden">
      {/* WORDPRESS TOP ADMIN BAR (#1D2327) */}
      <div className="h-10 bg-[#1D2327] text-[#F0F0F1] px-3 sm:px-4 flex items-center justify-between flex-shrink-0 border-b border-[#3C434A] text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-1 text-[#F0F0F1] hover:text-white cursor-pointer"
            title="Toggle Menu"
          >
            <MenuIcon className="w-4 h-4" />
          </button>
          <span className="font-bold text-white flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#72AEE6]" />
            Planet of Films
          </span>
          <button
            type="button"
            onClick={onClose}
            className="hidden sm:flex items-center gap-1 px-2 py-1 hover:bg-[#2C3338] text-[#A7AAAD] hover:text-white rounded-sm cursor-pointer"
          >
            <ExternalLink className="w-3 h-3" /> Visit Site
          </button>
          <button
            type="button"
            onClick={openNewPostEditor}
            className="flex items-center gap-1 px-2.5 py-1 bg-[#2271B1] hover:bg-[#135E96] text-white rounded-sm font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Post
          </button>
          {isStudioOnly && (
            <>
              <button
                type="button"
                onClick={handleWpSync}
                disabled={isSyncingWp}
                className="hidden sm:flex items-center gap-1 px-2 py-1 bg-[#2C3338] hover:bg-[#3C434A] text-[#F0F0F1] rounded-sm cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingWp ? "animate-spin" : ""}`} /> Sync WP
              </button>
              <button
                type="button"
                onClick={handleTriggerBackup}
                className="hidden md:flex items-center gap-1 px-2 py-1 bg-[#2C3338] hover:bg-[#3C434A] text-[#F0F0F1] rounded-sm cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" /> Backup
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline text-[#A7AAAD]">
            Welcome, <strong className="text-white">{currentUser?.name || currentUser?.email}</strong>
          </span>
          {isStudioOnly && (
            <span className="px-2 py-0.5 bg-purple-900/60 text-purple-200 border border-purple-400/40 rounded-sm uppercase text-[10px] font-bold">
              Studio
            </span>
          )}
          <span className="px-2 py-0.5 bg-[#2C3338] text-[#72AEE6] rounded-sm uppercase text-[10px] font-bold">
            {userRole}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1 px-2 py-1 hover:bg-red-600/20 text-red-300 rounded-sm cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Log Out
          </button>
        </div>
      </div>

      {/* MAIN CONTAINER: WORDPRESS SIDEBAR + LIGHT CONTENT CANVAS */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* WP LEFT SIDEBAR (#1D2327) */}
        <aside
          className={`${
            mobileMenuOpen ? "block fixed inset-y-10 left-0 z-40" : "hidden md:flex"
          } w-52 bg-[#1D2327] flex-col justify-between overflow-y-auto flex-shrink-0 border-r border-[#3C434A]`}
        >
          <div className="py-2 space-y-0.5">
            <button
              onClick={() => { setActiveTab("dashboard"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
              className={navItemCls("dashboard")}
            >
              <LayoutDashboard className="w-4 h-4" /> Dashboard
            </button>

            <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#A7AAAD]">
              Editorial
            </div>

            <button
              onClick={() => { setActiveTab("posts"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
              className={navItemCls("posts")}
            >
              <FileCode className="w-4 h-4" />
              <span>{postsNavLabel} ({postCounts.all ?? (postTotal || postSource.length)})</span>
            </button>

            <button
              onClick={() => { openNewPostEditor(); setMobileMenuOpen(false); }}
              className="w-full text-left pl-9 pr-3 py-1.5 text-[11px] text-[#A7AAAD] hover:text-[#72AEE6] hover:bg-[#2C3338] cursor-pointer"
            >
              + Add New Post
            </button>

            {isEditorOrAdmin && (
              <>
                <button
                  onClick={() => { setActiveTab("categories"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
                  className={navItemCls("categories")}
                >
                  <Layers className="w-4 h-4" /> Categories
                </button>
                <button
                  onClick={() => { setActiveTab("tags"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
                  className={navItemCls("tags")}
                >
                  <Tag className="w-4 h-4" /> Tags ({tagsList.length})
                </button>
              </>
            )}

            {isAdminOnly && (
              <button
                onClick={() => { setActiveTab("templates"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
                className={navItemCls("templates")}
              >
                <FileText className="w-4 h-4" /> Post Templates
              </button>
            )}

            <button
              onClick={() => { setActiveTab("media"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
              className={navItemCls("media")}
            >
              <ImageIcon className="w-4 h-4" /> Media Library
            </button>

            {userRole !== "contributor" && (
              <button
                onClick={() => { setActiveTab("web-stories"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
                className={navItemCls("web-stories")}
              >
                <Film className="w-4 h-4 text-[#C5A059]" /> Web Stories ({webStoriesList.length})
              </button>
            )}

            {isEditorOrAdmin && (
              <>
                <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#A7AAAD]">
                  Cinema &amp; Audience
                </div>
                <button
                  onClick={() => { setActiveTab("calendar"); resetCalForm(); setMobileMenuOpen(false); }}
                  className={navItemCls("calendar")}
                >
                  <Calendar className="w-4 h-4" /> Movie Calendar ({safeCalendar.length})
                </button>
                <button
                  onClick={() => { setActiveTab("what-to-watch"); setMobileMenuOpen(false); }}
                  className={navItemCls("what-to-watch")}
                >
                  <Tv className="w-4 h-4 text-[#C5A059]" /> What to Watch ({adminOttList.length})
                </button>
                <button
                  onClick={() => { setActiveTab("box-office"); setMobileMenuOpen(false); }}
                  className={navItemCls("box-office")}
                >
                  <BarChart3 className="w-4 h-4 text-emerald-400" /> Box Office &amp; Studios
                </button>
                <button
                  onClick={() => { setActiveTab("editorial-page"); setMobileMenuOpen(false); }}
                  className={navItemCls("editorial-page")}
                >
                  <FileText className="w-4 h-4 text-amber-400" /> Editorial Page
                </button>
                <button
                  onClick={() => { setActiveTab("bulk-calendar"); setMobileMenuOpen(false); }}
                  className={navItemCls("bulk-calendar")}
                >
                  <Filter className="w-4 h-4 text-amber-400" />
                  <span>Gap Fill Tool</span>
                  {missingRegionMovies.length > 0 && (
                    <span className="ml-auto bg-amber-500/20 text-amber-300 text-[10px] px-1.5 rounded">
                      {missingRegionMovies.length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => { setActiveTab("festivals"); setMobileMenuOpen(false); }}
                  className={navItemCls("festivals")}
                >
                  <Trophy className="w-4 h-4 text-amber-300" /> Festivals &amp; Awards
                </button>
                <button
                  onClick={() => { setActiveTab("polls"); setMobileMenuOpen(false); }}
                  className={navItemCls("polls")}
                >
                  <CheckCircle2 className="w-4 h-4" /> Polls ({safePolls.length})
                </button>
                <button
                  onClick={() => { setActiveTab("comments"); setMobileMenuOpen(false); }}
                  className={navItemCls("comments")}
                >
                  <MessageSquare className="w-4 h-4 text-[#72AEE6]" /> Comments ({commentsList.length})
                </button>
                <button
                  onClick={() => { setActiveTab("subscribers"); setMobileMenuOpen(false); }}
                  className={navItemCls("subscribers")}
                >
                  <Mail className="w-4 h-4 text-emerald-400" /> Subscribers ({subscribersList.length})
                </button>
                <button
                  onClick={() => { setActiveTab("authors"); setMobileMenuOpen(false); }}
                  className={navItemCls("authors")}
                >
                  <Users className="w-4 h-4" /> Editorial Authors
                </button>
                <button
                  onClick={() => { setActiveTab("homepage-sections"); setMobileMenuOpen(false); }}
                  className={navItemCls("homepage-sections")}
                >
                  <Layout className="w-4 h-4 text-[#C5A059]" /> Home Page Editor
                </button>
              </>
            )}

            {isAdminOnly && (
              <>
                <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#A7AAAD]">
                  Appearance &amp; Users
                </div>
                <button
                  onClick={() => { setActiveTab("menus"); setMobileMenuOpen(false); }}
                  className={navItemCls("menus")}
                >
                  <MenuIcon className="w-4 h-4" /> Menus
                </button>
                <button
                  onClick={() => { setActiveTab("users"); setMobileMenuOpen(false); }}
                  className={navItemCls("users")}
                >
                  <Users className="w-4 h-4 text-[#72AEE6]" /> Users &amp; Roles
                </button>
              </>
            )}

            {userRole !== "contributor" && (
              <button
                onClick={() => { setActiveTab("social-share"); setIsEditorOpen(false); setMobileMenuOpen(false); }}
                className={navItemCls("social-share")}
              >
                <Share2 className="w-4 h-4 text-[#72AEE6]" /> Social Media Share
              </button>
            )}

            {isEditorOrAdmin && (
              <>
                <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#A7AAAD]">
                  Tools &amp; Analytics
                </div>
                <button
                  onClick={() => { setActiveTab("analytics"); setMobileMenuOpen(false); }}
                  className={navItemCls("analytics")}
                >
                  <BarChart3 className="w-4 h-4 text-[#72AEE6]" /> Website Traffic
                </button>
                <button
                  onClick={() => { setActiveTab("search-console"); setMobileMenuOpen(false); }}
                  className={navItemCls("search-console")}
                >
                  <Globe className="w-4 h-4 text-sky-400" /> Search Console
                </button>
                <button
                  onClick={() => { setActiveTab("seo-audit"); setMobileMenuOpen(false); }}
                  className={navItemCls("seo-audit")}
                >
                  <Globe className="w-4 h-4 text-emerald-400" /> SEO Audit Tool
                </button>
                <button
                  onClick={() => { setActiveTab("sitemap"); setMobileMenuOpen(false); }}
                  className={navItemCls("sitemap")}
                >
                  <FileCode className="w-4 h-4 text-emerald-400" /> XML Sitemap
                </button>
                <button
                  onClick={() => { setActiveTab("plugins"); setMobileMenuOpen(false); }}
                  className={navItemCls("plugins")}
                >
                  <Puzzle className="w-4 h-4 text-[#C5A059]" /> Google &amp; Plugins
                </button>
              </>
            )}

            {isAdminOnly && (
              <button
                onClick={() => { setActiveTab("monetization"); setMobileMenuOpen(false); }}
                className={navItemCls("monetization")}
              >
                <DollarSign className="w-4 h-4 text-emerald-400" /> Ad Slots
              </button>
            )}

            {isStudioOnly && (
              <>
                <div className="pt-3 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-purple-300">
                  Studio Developer
                </div>
                <button
                  onClick={() => { setActiveTab("redirects"); setMobileMenuOpen(false); }}
                  className={navItemCls("redirects")}
                >
                  <RefreshCw className="w-4 h-4 text-purple-300" /> 301 Redirects
                </button>
                <button
                  onClick={() => { setActiveTab("audit"); setMobileMenuOpen(false); }}
                  className={navItemCls("audit")}
                >
                  <Database className="w-4 h-4 text-purple-300" /> System &amp; Search
                </button>
              </>
            )}
          </div>
        </aside>

        {/* CONTENT PANEL */}
        <main className="flex-1 bg-[#F0F0F1] p-4 sm:p-6 overflow-y-auto">
          {isStudioOnly && syncMessage && (
            <div className="mb-4 px-3 py-2 bg-white border-l-4 border-[#2271B1] text-xs text-[#1D2327] flex items-center justify-between shadow-sm">
              <span>{syncMessage}</span>
              <button onClick={() => setSyncMessage("")} className="text-[#50575E] hover:text-black cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB: DASHBOARD */}
          {activeTab === "dashboard" && (
            <WpDashboardHome
              counts={postCounts}
              pendingPosts={pendingPosts}
              calendarCount={safeCalendar.length}
              pollsCount={safePolls.length}
              userRole={userRole}
              isStudio={isStudioOnly}
              infraStatus={isStudioOnly ? infraStatus : null}
              onNewPost={openNewPostEditor}
              onEditPost={openEditPostEditor}
              onApprovePost={isEditorOrAdmin ? handleApprovePost : undefined}
              onQuickDraft={handleQuickDraft}
              onNavigateTab={(t) => setActiveTab(t)}
            />
          )}

          {/* TAB: POSTS (ALL POSTS + 2-COLUMN WP EDITOR) */}
          {activeTab === "posts" && (
            isEditorOpen ? (
              <WpPostEditor
                editingPost={editingPost}
                templates={templates}
                authors={safeAuthors}
                categories={categories}
                userRole={userRole}
                userAuthorId={currentUser?.authorId}
                onSave={handleSavePost}
                onCancel={() => { setIsEditorOpen(false); setEditingPost(null); }}
                onOpenMediaPicker={(initialAction, onInsert, onSetFeatured) =>
                  setMediaPickerConfig({ initialAction, onInsert, onSetFeatured })
                }
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h2 className="text-2xl font-normal text-[#1D2327]">{postsNavLabel}</h2>
                    <button
                      type="button"
                      onClick={openNewPostEditor}
                      className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] bg-[#F6F7F7] hover:bg-[#2271B1] hover:text-white text-xs font-semibold rounded-sm cursor-pointer transition"
                    >
                      Add New
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#646970] absolute left-2.5 top-2" />
                      <input
                        type="text"
                        value={postSearch}
                        onChange={(e) => setPostSearch(e.target.value)}
                        placeholder="Search posts or tags..."
                        className="border border-[#8C8F94] bg-white pl-8 pr-3 py-1 text-xs text-[#1D2327] rounded-sm w-60"
                      />
                    </div>
                  </div>
                </div>

                {/* WordPress Status Sub-tabs + Showing X of Y */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-b border-[#C3C4C7] pb-2">
                  <div className="flex flex-wrap items-center gap-3">
                    {(["all", "published", "pending_review", "draft", "scheduled", "trash"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPostStatusFilter(st)}
                        className={`cursor-pointer capitalize ${
                          postStatusFilter === st
                            ? "font-bold text-[#1D2327] underline"
                            : "text-[#2271B1] hover:text-[#135E96]"
                        }`}
                      >
                        {st.replace("_", " ")} ({postCounts[st] ?? (st === postStatusFilter ? postTotal : 0)})
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-[#646970]">
                    Showing <strong className="text-[#1D2327]">{filteredPosts.length}</strong> of{" "}
                    <strong className="text-[#1D2327]">{Math.max(postTotal, filteredPosts.length)}</strong> total posts
                    {isLoadingPosts ? " · Loading..." : ""}
                  </span>
                </div>

                {/* WordPress Posts Table */}
                <div className="bg-white border border-[#C3C4C7] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7] text-[#1D2327]">
                      <tr>
                        <th className="p-3">Title</th>
                        <th className="p-3">Author</th>
                        <th className="p-3">Categories / Sections</th>
                        <th className="p-3">Tags</th>
                        <th className="p-3">Status &amp; Date</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F1] text-[#1D2327]">
                      {filteredPosts.map((art) => {
                        const st = art.status || "published";
                        const authorObj = safeAuthors.find((a) => a.id === art.authorId);
                        return (
                          <tr key={art.id} className="hover:bg-[#F6F7F7]">
                            <td className="p-3 max-w-sm">
                              <div className="flex items-center gap-3">
                                <img src={art.image} alt={art.title} className="w-12 h-9 object-cover bg-[#F0F0F1] flex-shrink-0 rounded-sm" />
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditPostEditor(art)}
                                    className="font-semibold text-[#2271B1] hover:underline text-left line-clamp-1 cursor-pointer"
                                  >
                                    {art.title}
                                  </button>
                                  <div className="text-[10px] text-[#646970] uppercase">
                                    {art.postType || "news"} · /{art.category}/{art.slug}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 text-[#50575E]">{authorObj?.name || art.createdBy || "Editorial"}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-[#F0F0F1] rounded-sm capitalize">{art.category}</span>
                              {art.sections && art.sections.length > 0 && (
                                <div className="text-[10px] text-[#646970] mt-0.5">{art.sections.slice(0, 3).join(", ")}</div>
                              )}
                            </td>
                            <td className="p-3 max-w-[160px] truncate text-[#646970]">
                              {(art.tags || []).slice(0, 3).join(", ") || "—"}
                            </td>
                            <td className="p-3">
                              <span className={`px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase ${
                                st === "published" ? "bg-emerald-100 text-emerald-800" :
                                st === "pending_review" ? "bg-amber-100 text-amber-800" :
                                st === "scheduled" ? "bg-blue-100 text-blue-800" :
                                "bg-neutral-200 text-neutral-700"
                              }`}>
                                {st.replace("_", " ")}
                              </span>
                              <div className="text-[11px] text-[#646970] mt-0.5 whitespace-nowrap">
                                {formatDateTime(art.publishDate)}
                              </div>
                              {art.updatedAt && art.updatedAt !== art.publishDate && (
                                <div className="text-[10px] text-[#8C8F94] whitespace-nowrap">
                                  Updated: {formatDateTime(art.updatedAt)}
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-right space-x-2 whitespace-nowrap">
                              {isEditorOrAdmin && st === "pending_review" && (
                                <button
                                  type="button"
                                  onClick={() => handleApprovePost(art.id)}
                                  className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                                >
                                  Approve &amp; Publish
                                </button>
                              )}
                              {userRole !== "contributor" && st === "published" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSharePostId(art.id);
                                    setActiveTab("social-share");
                                  }}
                                  className="text-[#1877F2] hover:underline cursor-pointer"
                                >
                                  Share
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditPostEditor(art)}
                                className="text-[#2271B1] hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              {(isEditorOrAdmin || userRole === "author" || (userRole === "contributor" && st !== "published")) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteArticle(art.id)}
                                  className="text-red-600 hover:underline cursor-pointer"
                                >
                                  Delete
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredPosts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-[#646970]">
                            {isLoadingPosts ? "Loading posts..." : "No posts found matching your current filter."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Server-Backed Load More / Pagination Bar */}
                {adminPosts.length < postTotal && (
                  <div className="bg-white border border-[#C3C4C7] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-[#646970]">
                      Showing <strong className="text-[#1D2327]">{adminPosts.length}</strong> of{" "}
                      <strong className="text-[#1D2327]">{postTotal}</strong> total posts
                    </span>
                    <button
                      type="button"
                      disabled={isLoadingMorePosts}
                      onClick={handleLoadMorePosts}
                      className="px-4 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white font-semibold rounded-sm cursor-pointer disabled:opacity-50"
                    >
                      {isLoadingMorePosts
                        ? "Loading More..."
                        : `Load More Posts (+${Math.min(100, postTotal - adminPosts.length)})`}
                    </button>
                  </div>
                )}
              </div>
            )
          )}

          {/* TAB: CATEGORIES & TAGS */}
          {activeTab === "categories" && isEditorOrAdmin && (
            <WpTaxonomiesManager
              mode="categories"
              categories={categories}
              tags={tagsList}
              onSaveCategory={async (name, slug) => {
                await saveCategory(name, slug);
                loadAdminData();
              }}
              onDeleteCategory={async (id) => {
                await deleteCategory(id);
                loadAdminData();
              }}
            />
          )}

          {activeTab === "tags" && isEditorOrAdmin && (
            <WpTaxonomiesManager
              mode="tags"
              categories={categories}
              tags={tagsList}
              onSaveCategory={async () => {}}
              onDeleteCategory={async () => {}}
            />
          )}

          {/* TAB: POST TEMPLATES (Admin) */}
          {activeTab === "templates" && isAdminOnly && (
            <WpTemplatesManager
              templates={templates}
              onSave={async (tpl) => {
                await savePostTemplate(tpl);
                loadAdminData();
              }}
              onDelete={async (id) => {
                await deletePostTemplate(id);
                loadAdminData();
              }}
            />
          )}

          {/* TAB: USERS & ROLES (Admin) */}
          {activeTab === "users" && isAdminOnly && (
            <WpUsersManager
              users={usersList}
              authors={safeAuthors}
              onSaveUser={async (data) => {
                const res = await saveUser(data);
                if (res.ok) loadAdminData();
                return res;
              }}
              onDeleteUser={async (email) => {
                if (confirm(`Delete user ${email}?`)) {
                  await deleteUser(email);
                  loadAdminData();
                }
              }}
            />
          )}

          {/* TAB: MENUS & HOMEPAGE SECTIONS (Admin) */}
          {activeTab === "menus" && isAdminOnly && (
            <WpAppearanceManager
              mode="menus"
              menus={menus}
              sections={[]}
              onSaveMenus={async (items) => {
                await saveMenus(items);
                alert("Navigation menus updated!");
                loadAdminData();
              }}
              onSaveSections={async () => {}}
            />
          )}

          {activeTab === "homepage-sections" && isEditorOrAdmin && (
            <WpHomeContentEditor
              homeConfig={homeConfig}
              articles={postSource}
              onSaveHomeConfig={async (cfg) => {
                const saved = await saveHomeConfig(cfg);
                if (saved) {
                  setHomeConfig(mergeHomeConfig(saved));
                  onRefreshData();
                }
                return saved;
              }}
              onOpenMediaPicker={(onPicked) =>
                setMediaPickerConfig({
                  initialAction: "featured-image",
                  onSetFeatured: onPicked,
                })
              }
              onRefreshLibrary={async () => {
                const latest = await fetchMediaLibrary();
                setMediaLibrary(latest || []);
              }}
            />
          )}

          {activeTab === "web-stories" && userRole !== "contributor" && (
            <WpWebStoryEditor
              webStories={webStoriesList}
              articles={postSource}
              mediaItems={mediaLibrary}
              onSaveStory={async (story) => {
                const saved = await saveWebStory(story);
                if (saved) {
                  onRefreshData();
                  loadAdminData();
                }
                return saved;
              }}
              onDeleteStory={async (id) => {
                const ok = await deleteWebStory(id);
                if (ok) {
                  setWebStoriesList((prev) => prev.filter((s) => s.id !== id));
                  onRefreshData();
                  await loadAdminData();
                }
                return ok;
              }}
              onSyncWpStories={async () => {
                const res = await syncWpWebStories();
                onRefreshData();
                await loadAdminData();
                return res;
              }}
              onOpenMediaPicker={(onPicked) =>
                setMediaPickerConfig({
                  initialAction: "featured-image",
                  onSetFeatured: onPicked,
                })
              }
              onRefreshLibrary={async () => {
                const latest = await fetchMediaLibrary();
                setMediaLibrary(latest || []);
              }}
              onPreviewStory={(st) => setPreviewWebStory(st)}
            />
          )}

          {/* TAB: FESTIVALS & AWARDS */}
          {activeTab === "festivals" && isEditorOrAdmin && (
            <>
              <WpFestivalsManager
                entries={festivals}
                onSave={async (entry) => {
                  await saveFestivalAward(entry);
                  onRefreshData();
                  await loadAdminData();
                }}
                onDelete={async (id) => {
                  await deleteFestivalAward(id);
                  onRefreshData();
                  await loadAdminData();
                }}
              />
              <WpFestivalPageCurator
                homeConfig={homeConfig}
                articles={adminPosts.length > 0 ? adminPosts : articles}
                onSaved={(next) => {
                  setHomeConfig(next);
                  onRefreshData();
                }}
              />
            </>
          )}

          {/* TAB: GOOGLE & WORDPRESS PLUGINS SUITE (ALL 25 PLUGINS) */}
          {activeTab === "plugins" && isEditorOrAdmin && (
            <WpPluginsSuite
              onOpenTab={(tab) => setActiveTab(tab)}
              isAdminOnly={isAdminOnly}
              stats={{
                webStories: webStoriesList.length,
                templates: templates.length,
                sitemapUrls: sitemapSummary?.state?.totalUrls ?? 0,
                todayViews: analyticsData?.todayPageviews ?? 0,
                polls: safePolls.length,
                comments: commentsList.length,
                ott: adminOttList.length,
                calendar: safeCalendar.length,
                adEnabled,
              }}
            />
          )}

          {/* TAB: MOVIE CALENDAR */}
          {activeTab === "calendar" && isEditorOrAdmin && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C3C4C7] pb-4">
                <div>
                  <h2 className="text-2xl font-normal text-[#1D2327]">Movie Calendar ({safeCalendar.length})</h2>
                  <p className="text-xs text-[#646970]">Manage theatrical releases, regions, directors, and posters.</p>
                </div>
                {!isCreatingCal && (
                  <button
                    onClick={() => { resetCalForm(); setCalError(""); setCalNotice(""); setIsCreatingCal(true); }}
                    className="flex items-center gap-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> New Film Entry
                  </button>
                )}
              </div>

              {calNotice && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">
                  {calNotice}
                </div>
              )}
              {calError && (
                <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">
                  {calError}
                </div>
              )}

              {isCreatingCal ? (
                <div className="bg-white border border-[#C3C4C7] p-6 max-w-5xl">
                  <h3 className="text-sm font-semibold text-[#1D2327] mb-4">
                    {editingCal ? `Edit Film: "${editingCal.title}"` : "Add Film to Theatrical Calendar"}
                  </h3>
                  <form onSubmit={handleSaveCalendar} className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-medium mb-1">Film Title *</label>
                        <input type="text" value={calTitle} onChange={(e) => setCalTitle(e.target.value)} required
                          className="w-full border border-[#8C8F94] px-3 py-2 text-sm rounded-sm" placeholder="e.g. Oppenheimer" />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">URL Slug <span className="text-[#646970] font-normal">(/movies/slug — optional)</span></label>
                        <input type="text" value={calSlug} onChange={(e) => setCalSlug(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 text-xs font-mono rounded-sm" placeholder="auto-generated-from-title" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div>
                        <label className="block font-medium mb-1 flex items-center justify-between">
                          <span>Release Date</span>
                          {calDate && (
                            <button type="button" onClick={() => setCalDate("")} className="text-[10px] text-[#2271B1] hover:underline cursor-pointer">
                              Set TBD
                            </button>
                          )}
                        </label>
                        <input type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" />
                        {!calDate && <span className="text-[10px] text-amber-700 mt-0.5 block">Currently TBD (No Date)</span>}
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Release Region</label>
                        <select value={calRegion} onChange={(e) => setCalRegion(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm bg-white">
                          <option value="usa">USA (Hollywood)</option>
                          <option value="india">India (Hindi / Bollywood)</option>
                          <option value="south-india">South India</option>
                          <option value="europe">Europe (UK, France, Spain, Germany)</option>
                          <option value="east-asia">East Asia (China, Korea, Japan)</option>
                          <option value="world">Rest of the World</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Country</label>
                        <select value={calCountry} onChange={(e) => setCalCountry(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm bg-white">
                          <option value="">-- Select Country --</option>
                          {CALENDAR_COUNTRIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Archive Status</label>
                        <label className="flex items-center gap-2 border border-[#8C8F94] px-3 py-2 rounded-sm bg-[#F6F7F7] cursor-pointer">
                          <input type="checkbox" checked={calIsArchived} onChange={(e) => setCalIsArchived(e.target.checked)} />
                          <span className="font-medium">{calIsArchived ? "Past Release (Archived)" : "Upcoming Release"}</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-medium mb-1">Director</label>
                        <input type="text" value={calDirector} onChange={(e) => setCalDirector(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" placeholder="e.g. Christopher Nolan" />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Lead Cast (comma separated)</label>
                        <input type="text" value={calCast} onChange={(e) => setCalCast(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" placeholder="e.g. Cillian Murphy, Emily Blunt, Matt Damon" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="block font-medium">Genres (comma separated or quick select)</label>
                        <input type="text" value={calGenre} onChange={(e) => setCalGenre(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" placeholder="Drama, Thriller" />
                        <div className="flex flex-wrap gap-1.5">
                          {CALENDAR_GENRES.map((g) => {
                            const active = calGenre.split(",").map((x) => x.trim().toLowerCase()).includes(g.toLowerCase());
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => toggleCalGenreChip(g)}
                                className={`px-2 py-0.5 text-[10px] border rounded-sm cursor-pointer transition ${
                                  active
                                    ? "bg-[#2271B1] text-white border-[#2271B1] font-semibold"
                                    : "bg-[#F6F7F7] text-[#50575E] border-[#C3C4C7] hover:border-[#2271B1]"
                                }`}
                              >
                                {g}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="block font-medium">Poster Image (/uploads/... or URL)</label>
                        <div className="flex gap-3 items-start">
                          <div className="w-16 aspect-[2/3] bg-[#F0F0F1] border border-[#C3C4C7] flex-shrink-0 overflow-hidden flex items-center justify-center text-[10px] text-[#646970]">
                            {calPoster ? (
                              <img src={calPoster} alt="Poster preview" className="w-full h-full object-cover" />
                            ) : (
                              <span>No Poster</span>
                            )}
                          </div>
                          <div className="flex-1 space-y-2">
                            <input type="text" value={calPoster} onChange={(e) => setCalPoster(e.target.value)}
                              placeholder="/uploads/... or https://..."
                              className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm font-mono text-[11px]" />
                            <div className="flex flex-wrap gap-2">
                              <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
                                <ImageIcon className="w-3 h-3" /> {isUploadingCalImg ? "Uploading..." : "Upload Poster"}
                                <input
                                  type="file"
                                  accept={MEDIA_ACCEPT_ATTR}
                                  disabled={isUploadingCalImg}
                                  className="hidden"
                                  onChange={(e) => {
                                    handleUploadCalPoster(e.target.files?.[0] || null);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  setMediaPickerConfig({
                                    initialAction: "featured-image",
                                    onSetFeatured: (url) => setCalPoster(url),
                                  })
                                }
                                className="px-2.5 py-1 border border-[#8C8F94] bg-[#F6F7F7] rounded-sm cursor-pointer"
                              >
                                Media Library
                              </button>
                              {calPoster && (
                                <button
                                  type="button"
                                  onClick={() => setCalPoster("")}
                                  className="px-2.5 py-1 border border-red-300 text-red-600 bg-white rounded-sm cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#F0F0F1]">
                      <div>
                        <label className="block font-medium mb-1">Theatrical Status</label>
                        <input type="text" value={calTheatricalStatus} onChange={(e) => setCalTheatricalStatus(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" placeholder="Confirmed Premiere Schedule" />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Distribution</label>
                        <input type="text" value={calDistribution} onChange={(e) => setCalDistribution(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" placeholder="Wide Theatrical Release" />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Projection Formats</label>
                        <input type="text" value={calProjectionFormats} onChange={(e) => setCalProjectionFormats(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" placeholder="IMAX / Standard DCP / 4K" />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Audience Status</label>
                        <input type="text" value={calAudienceStatus} onChange={(e) => setCalAudienceStatus(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm" placeholder="Highly Anticipated" />
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium mb-1.5">
                        Synopsis &amp; Production Overview <span className="text-[#646970] font-normal">(Bold, Italic, Underline, Alignment, Color, Lists, Media — used on cards, modal &amp; /movies/:slug page)</span>
                      </label>
                      <RichTextEditor
                        value={calDesc}
                        onChange={setCalDesc}
                        onOpenMediaPicker={(act, cb) =>
                          setMediaPickerConfig({
                            initialAction: act,
                            onInsert: cb,
                            onSetFeatured: (u) => setCalPoster(u),
                          })
                        }
                        onSetFeaturedImage={(u) => setCalPoster(u)}
                        placeholder="Write the official synopsis, production notes, festival buzz, and release overview..."
                      />
                    </div>

                    <div className="space-y-2 p-3.5 bg-[#F6F7F7] border border-[#C3C4C7] rounded-sm">
                      <label className="block font-semibold text-[#1D2327]">
                        Official Trailer Video Link <span className="text-[#646970] font-normal">(YouTube, Vimeo, direct MP4/WebM URL, or upload video)</span>
                      </label>
                      <input
                        type="text"
                        value={calTrailerUrl}
                        onChange={(e) => setCalTrailerUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/... or /uploads/trailer.mp4"
                        className="w-full border border-[#8C8F94] px-3 py-2 bg-white rounded-sm font-mono text-[11px]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
                          <Film className="w-3 h-3" /> {isUploadingCalImg ? "Uploading..." : "Upload Trailer Video"}
                          <input
                            type="file"
                            accept={MEDIA_ACCEPT_ATTR}
                            disabled={isUploadingCalImg}
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              if (file) {
                                setIsUploadingCalImg(true);
                                setCalError("");
                                const reader = new FileReader();
                                reader.onload = async () => {
                                  try {
                                    const res = await uploadMedia(String(reader.result || ""), file.name);
                                    if (res?.url) {
                                      setCalTrailerUrl(res.url);
                                      const latestMedia = await fetchMediaLibrary();
                                      setMediaLibrary(latestMedia || []);
                                    } else {
                                      setCalError(res?.error || "Trailer upload failed.");
                                    }
                                  } catch (err: any) {
                                    setCalError(err?.message || "Trailer upload failed.");
                                  } finally {
                                    setIsUploadingCalImg(false);
                                  }
                                };
                                reader.readAsDataURL(file);
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setMediaPickerConfig({
                              initialAction: "featured-image",
                              onSetFeatured: (url) => setCalTrailerUrl(url),
                            })
                          }
                          className="px-2.5 py-1 border border-[#8C8F94] bg-white rounded-sm cursor-pointer"
                        >
                          Media Library
                        </button>
                        {calTrailerUrl && (
                          <button
                            type="button"
                            onClick={() => setCalTrailerUrl("")}
                            className="px-2.5 py-1 border border-red-300 text-red-600 bg-white rounded-sm cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium mb-1">Related Articles <span className="text-[#646970] font-normal">(comma-separated article slugs or IDs)</span></label>
                      <input type="text" value={calRelatedArticles} onChange={(e) => setCalRelatedArticles(e.target.value)}
                        className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm font-mono text-[11px]" placeholder="article-slug-one, article-slug-two" />
                      <p className="text-[10px] text-[#646970] mt-1">
                        Leave empty for automatic matching by movie title &amp; director, or enter specific article slugs to pin them under Related Coverage.
                      </p>
                    </div>

                    <div className="flex gap-2 pt-3 border-t border-[#DCDCDE]">
                      <button type="submit" disabled={isSavingCal || isUploadingCalImg}
                        className="bg-[#2271B1] text-white font-semibold px-5 py-2 rounded-sm cursor-pointer disabled:opacity-50">
                        {isSavingCal ? "Saving..." : editingCal ? "Update Film" : "Publish Film"}
                      </button>
                      <button type="button" onClick={resetCalForm} className="border border-[#8C8F94] bg-[#F6F7F7] px-4 py-2 rounded-sm cursor-pointer">
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-white border border-[#C3C4C7] p-3 space-y-3">
                    <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="w-4 h-4 text-[#646970] absolute left-3 top-2" />
                        <input type="text" value={calSearch} onChange={(e) => setCalSearch(e.target.value)}
                          placeholder="Search title, director, or cast..."
                          className="w-full border border-[#8C8F94] pl-9 pr-3 py-1.5 text-xs rounded-sm" />
                      </div>
                      <select value={calRegionFilter} onChange={(e) => setCalRegionFilter(e.target.value)}
                        className="border border-[#8C8F94] px-2.5 py-1.5 text-xs bg-white rounded-sm">
                        <option value="all">All Regions</option>
                        <option value="usa">USA (Hollywood)</option>
                        <option value="india">India (Hindi)</option>
                        <option value="south-india">South India</option>
                        <option value="europe">Europe</option>
                        <option value="east-asia">East Asia</option>
                        <option value="world">Rest of World</option>
                      </select>
                      <select value={calCountryFilter} onChange={(e) => setCalCountryFilter(e.target.value)}
                        className="border border-[#8C8F94] px-2.5 py-1.5 text-xs bg-white rounded-sm">
                        <option value="all">All Countries</option>
                        {CALENDAR_COUNTRIES.map((c) => (
                          <option key={c} value={c.toLowerCase()}>{c}</option>
                        ))}
                      </select>
                      <select value={calGenreFilter} onChange={(e) => setCalGenreFilter(e.target.value)}
                        className="border border-[#8C8F94] px-2.5 py-1.5 text-xs bg-white rounded-sm">
                        <option value="all">All Genres</option>
                        {CALENDAR_GENRES.map((g) => (
                          <option key={g} value={g.toLowerCase()}>{g}</option>
                        ))}
                      </select>
                      <select value={calSortOrder} onChange={(e) => setCalSortOrder(e.target.value as any)}
                        className="border border-[#8C8F94] px-2.5 py-1.5 text-xs bg-white rounded-sm">
                        <option value="date-asc">Date: Upcoming First</option>
                        <option value="date-desc">Date: Latest First</option>
                        <option value="title-asc">Title: A to Z</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F0F1] text-xs">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setCalStatusFilter("upcoming")}
                          className={`px-2.5 py-1 rounded-sm cursor-pointer ${calStatusFilter === "upcoming" ? "bg-[#2271B1] text-white font-semibold" : "bg-[#F6F7F7] border border-[#C3C4C7] text-[#50575E]"}`}>
                          Upcoming Only ({safeCalendar.filter((m) => !m.isArchived).length})
                        </button>
                        <button type="button" onClick={() => setCalStatusFilter("archived")}
                          className={`px-2.5 py-1 rounded-sm cursor-pointer ${calStatusFilter === "archived" ? "bg-[#2271B1] text-white font-semibold" : "bg-[#F6F7F7] border border-[#C3C4C7] text-[#50575E]"}`}>
                          Past Releases / Archived ({safeCalendar.filter((m) => m.isArchived).length})
                        </button>
                        <button type="button" onClick={() => setCalStatusFilter("all")}
                          className={`px-2.5 py-1 rounded-sm cursor-pointer ${calStatusFilter === "all" ? "bg-[#2271B1] text-white font-semibold" : "bg-[#F6F7F7] border border-[#C3C4C7] text-[#50575E]"}`}>
                          All Films ({safeCalendar.length})
                        </button>
                      </div>
                      <span className="text-[11px] text-[#646970]">
                        Showing <strong className="text-[#1D2327]">{Math.min(filteredCalendar.length, calVisibleCount)}</strong> of{" "}
                        <strong className="text-[#1D2327]">{filteredCalendar.length}</strong> entries
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredCalendar.slice(0, calVisibleCount).map((mov) => (
                      <div key={mov.id} className="bg-white border border-[#C3C4C7] p-3.5 flex gap-3">
                        <img
                          src={mov.posterUrl || "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=200&h=300&fit=crop"}
                          alt={mov.title}
                          className="w-20 aspect-[2/3] object-cover bg-[#F0F0F1] flex-shrink-0"
                          loading="lazy"
                        />
                        <div className="flex-1 min-w-0 flex flex-col justify-between text-xs">
                          <div>
                            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                              <span className="text-[10px] font-semibold uppercase bg-[#F0F6FC] text-[#2271B1] px-1.5 py-0.5 rounded-sm">
                                {mov.region || "unassigned"}
                              </span>
                              {mov.country && (
                                <span className="text-[10px] bg-[#F6F7F7] border border-[#DCDCDE] text-[#50575E] px-1.5 py-0.5 rounded-sm">
                                  {mov.country}
                                </span>
                              )}
                              {mov.isArchived ? (
                                <span className="text-[10px] font-semibold uppercase bg-neutral-700 text-white px-1.5 py-0.5 rounded-sm">
                                  Archived
                                </span>
                              ) : null}
                              <span className={`text-[10px] ${mov.releaseDate ? "text-[#646970]" : "text-amber-700 font-semibold"}`}>
                                {mov.releaseDate || "TBD"}
                              </span>
                            </div>
                            <h4 className="font-semibold text-[#1D2327] text-sm line-clamp-1 mb-1">{mov.title}</h4>
                            <p className="text-[11px] text-[#646970] line-clamp-2">
                              {mov.director ? `Dir: ${mov.director}` : ""}
                              {mov.cast && mov.cast.length > 0 ? ` · Cast: ${mov.cast.slice(0, 3).join(", ")}` : ""}
                              {!mov.director && !(mov.cast && mov.cast.length > 0) ? (mov.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : ""}
                            </p>
                            {mov.genre && mov.genre.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {mov.genre.slice(0, 3).map((g) => (
                                  <span key={g} className="text-[9px] bg-[#F0F0F1] text-[#50575E] px-1.5 py-0.5 rounded-sm">{g}</span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-3 pt-2 border-t border-[#F0F0F1] mt-2">
                            <button onClick={() => startEditCal(mov)} className="text-[#2271B1] hover:underline cursor-pointer">Edit</button>
                            <button onClick={() => handleToggleArchiveCal(mov)} className="text-amber-700 hover:underline cursor-pointer">
                              {mov.isArchived ? "Unarchive" : "Archive"}
                            </button>
                            <button onClick={() => handleDeleteCalendar(mov.id)} className="text-red-600 hover:underline cursor-pointer">Delete</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  {filteredCalendar.length > calVisibleCount && (
                    <div className="bg-white border border-[#C3C4C7] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-[#646970]">
                        Showing <strong className="text-[#1D2327]">{Math.min(filteredCalendar.length, calVisibleCount)}</strong> of{" "}
                        <strong className="text-[#1D2327]">{filteredCalendar.length}</strong> entries
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCalVisibleCount((c) => c + 100)}
                          className="px-3.5 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white font-semibold rounded-sm cursor-pointer"
                        >
                          Load More (+{Math.min(100, filteredCalendar.length - calVisibleCount)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalVisibleCount(filteredCalendar.length)}
                          className="px-3.5 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-[#1D2327] font-medium rounded-sm cursor-pointer"
                        >
                          Show All ({filteredCalendar.length})
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB: NEWSLETTER SUBSCRIBERS */}
          {activeTab === "subscribers" && isEditorOrAdmin && (() => {
            const q = subscriberSearch.toLowerCase().trim();
            const filteredSubs = q
              ? subscribersList.filter((s) => s.email.toLowerCase().includes(q))
              : subscribersList;
            const handleExportCsv = () => {
              const csv = [
                "email,subscribedAt,source,page",
                ...subscribersList.map(
                  (s) => `"${s.email}","${s.subscribedAt || ""}","${(s.source || "").replace(/"/g, '""')}","${(s.page || "").replace(/"/g, '""')}"`
                ),
              ].join("\n");
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `planet-of-films-subscribers-${new Date().toISOString().split("T")[0]}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            };
            const handleCopyAll = async () => {
              try {
                await navigator.clipboard.writeText(subscribersList.map((s) => s.email).join(", "));
                setSubscriberNotice(`Copied ${subscribersList.length} email(s) to clipboard.`);
                setTimeout(() => setSubscriberNotice(""), 3000);
              } catch {}
            };
            const handleRemoveSub = async (email: string) => {
              if (!confirm(`Remove subscriber "${email}"?`)) return;
              const ok = await deleteAdminSubscriber(email);
              if (ok) {
                setSubscribersList((prev) => prev.filter((s) => s.email !== email));
                setSubscriberNotice(`Removed "${email}".`);
              }
            };
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C3C4C7] pb-4">
                  <div>
                    <h2 className="text-2xl font-normal text-[#1D2327] flex items-center gap-2">
                      <Mail className="w-5 h-5 text-[#2271B1]" /> Newsletter Subscribers ({subscribersList.length})
                    </h2>
                    <p className="text-xs text-[#646970]">
                      View every reader subscribed to The Dispatch newsletter, export CSV, or copy email addresses.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyAll}
                      disabled={subscribersList.length === 0}
                      className="px-3 py-1.5 border border-[#8C8F94] bg-white text-xs font-semibold rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy All Emails
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      disabled={subscribersList.length === 0}
                      className="px-3 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  </div>
                </div>

                {subscriberNotice && (
                  <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">
                    {subscriberNotice}
                  </div>
                )}

                <div className="bg-white border border-[#C3C4C7] p-3">
                  <div className="relative max-w-sm">
                    <Search className="w-4 h-4 text-[#646970] absolute left-3 top-2" />
                    <input
                      type="text"
                      value={subscriberSearch}
                      onChange={(e) => setSubscriberSearch(e.target.value)}
                      placeholder="Search subscriber email..."
                      className="w-full border border-[#8C8F94] pl-9 pr-3 py-1.5 text-xs rounded-sm"
                    />
                  </div>
                </div>

                <div className="bg-white border border-[#C3C4C7] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7] text-[#1D2327]">
                      <tr>
                        <th className="p-3 w-12">#</th>
                        <th className="p-3">Email Address</th>
                        <th className="p-3">Source / Page</th>
                        <th className="p-3">Subscribed Date &amp; Time</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F1]">
                      {filteredSubs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-[#646970]">
                            {subscribersList.length === 0
                              ? "No real newsletter subscribers yet. When readers subscribe on the website, they appear here automatically."
                              : "No subscribers matched your search."}
                          </td>
                        </tr>
                      ) : (
                        filteredSubs.map((sub, idx) => (
                          <tr key={sub.email} className="hover:bg-[#F6F7F7]">
                            <td className="p-3 text-[#646970]">{idx + 1}</td>
                            <td className="p-3 font-medium text-[#1D2327]">{sub.email}</td>
                            <td className="p-3 text-[#50575E]">
                              <div className="text-[11px] font-medium text-[#1D2327]">{sub.source || "Website"}</div>
                              {sub.page && <div className="text-[10px] font-mono text-[#646970]">{sub.page}</div>}
                            </td>
                            <td className="p-3 text-[#50575E] whitespace-nowrap">
                              {sub.subscribedAt ? formatDateTime(sub.subscribedAt) : "—"}
                            </td>
                            <td className="p-3 text-right space-x-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(sub.email);
                                    setSubscriberNotice(`Copied "${sub.email}".`);
                                    setTimeout(() => setSubscriberNotice(""), 2000);
                                  } catch {}
                                }}
                                className="text-[#2271B1] hover:underline cursor-pointer"
                              >
                                Copy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveSub(sub.email)}
                                className="text-red-600 hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* TAB: BOX OFFICE TRACKER & STUDIO MARKET SHARE */}
          {activeTab === "box-office" && isEditorOrAdmin && (
            <WpBoxOfficeManager
              homeConfig={homeConfig}
              onSaved={(next) => {
                setHomeConfig(next);
                onRefreshData();
              }}
            />
          )}

          {/* TAB: EDITORIAL PAGE CURATOR */}
          {activeTab === "editorial-page" && isEditorOrAdmin && (
            <WpEditorialPageManager
              homeConfig={homeConfig}
              articles={adminPosts.length > 0 ? adminPosts : articles}
              onSaved={(next) => {
                setHomeConfig(next);
                onRefreshData();
              }}
            />
          )}

          {/* TAB: WHAT TO WATCH (OTT LISTINGS) */}
          {activeTab === "what-to-watch" && isEditorOrAdmin && (
            <WpWhatToWatchManager
              listings={adminOttList}
              articles={adminPosts.length > 0 ? adminPosts : articles}
              onRefresh={async () => {
                onRefreshData();
                await loadAdminData();
              }}
              onRefreshMedia={(items) => setMediaLibrary(items)}
              onOpenMediaPicker={(cb) =>
                setMediaPickerConfig({
                  initialAction: "featured-image",
                  onSetFeatured: cb,
                })
              }
            />
          )}

          {/* TAB: BULK CALENDAR GAP FILLING */}
          {activeTab === "bulk-calendar" && isEditorOrAdmin && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C3C4C7] pb-3">
                <div>
                  <h2 className="text-xl font-semibold text-[#1D2327]">Movie Data Gap Editor</h2>
                  <p className="text-xs text-[#646970]">Mass-classify missing regions, dates, and genres inline.</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex bg-white border border-[#C3C4C7] p-0.5 text-xs">
                    <button onClick={() => setBulkFilter("missing-region")}
                      className={`px-3 py-1 cursor-pointer ${bulkFilter === "missing-region" ? "bg-[#2271B1] text-white font-semibold" : "text-[#50575E]"}`}>
                      Missing Region ({missingRegionMovies.length})
                    </button>
                    <button onClick={() => setBulkFilter("missing-date")}
                      className={`px-3 py-1 cursor-pointer ${bulkFilter === "missing-date" ? "bg-[#2271B1] text-white font-semibold" : "text-[#50575E]"}`}>
                      Missing Date ({missingDateMovies.length})
                    </button>
                    <button onClick={() => setBulkFilter("all")}
                      className={`px-3 py-1 cursor-pointer ${bulkFilter === "all" ? "bg-[#2271B1] text-white font-semibold" : "text-[#50575E]"}`}>
                      All ({safeCalendar.length})
                    </button>
                  </div>
                  <button
                    onClick={handleSaveBulkEdits}
                    disabled={isBulkSaving || Object.keys(bulkEdits).length === 0}
                    className="flex items-center gap-1.5 bg-[#2271B1] text-white px-3.5 py-1.5 text-xs font-semibold rounded-sm disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save {Object.keys(bulkEdits).length} Updates
                  </button>
                </div>
              </div>

              <div className="bg-white border border-[#C3C4C7] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7] text-[#1D2327]">
                    <tr>
                      <th className="p-3">Film Title</th>
                      <th className="p-3">Director</th>
                      <th className="p-3">Region</th>
                      <th className="p-3">Country</th>
                      <th className="p-3">Release Date (YYYY-MM-DD)</th>
                      <th className="p-3">Archived</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0F1]">
                    {(bulkFilter === "missing-region" ? missingRegionMovies : bulkFilter === "missing-date" ? missingDateMovies : safeCalendar).slice(0, 50).map((m) => {
                      const curRegion = bulkEdits[m.id]?.region !== undefined ? bulkEdits[m.id].region : m.region || "";
                      const curCountry = bulkEdits[m.id]?.country !== undefined ? bulkEdits[m.id].country : m.country || "";
                      const curDate = bulkEdits[m.id]?.releaseDate !== undefined ? bulkEdits[m.id].releaseDate : m.releaseDate || "";
                      const curArchived = bulkEdits[m.id]?.isArchived !== undefined ? Boolean(bulkEdits[m.id].isArchived) : Boolean(m.isArchived);
                      return (
                        <tr key={m.id} className="hover:bg-[#F6F7F7]">
                          <td className="p-3 font-medium text-[#1D2327]">{m.title}</td>
                          <td className="p-3 text-[#646970]">{m.director}</td>
                          <td className="p-3">
                            <select value={curRegion} onChange={(e) => handleBulkChange(m.id, "region", e.target.value)}
                              className="border border-[#8C8F94] px-2 py-1 text-xs bg-white rounded-sm">
                              <option value="">-- Unassigned --</option>
                              <option value="usa">USA</option>
                              <option value="india">India (Hindi)</option>
                              <option value="south-india">South India</option>
                              <option value="europe">Europe</option>
                              <option value="east-asia">East Asia</option>
                              <option value="world">World Cinema</option>
                            </select>
                          </td>
                          <td className="p-3">
                            <select value={curCountry} onChange={(e) => handleBulkChange(m.id, "country", e.target.value)}
                              className="border border-[#8C8F94] px-2 py-1 text-xs bg-white rounded-sm">
                              <option value="">-- Country --</option>
                              {CALENDAR_COUNTRIES.map((c) => (
                                <option key={c} value={c}>{c}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-3">
                            <input type="text" value={curDate} placeholder="YYYY-MM-DD"
                              onChange={(e) => handleBulkChange(m.id, "releaseDate", e.target.value)}
                              className="border border-[#8C8F94] px-2 py-1 text-xs rounded-sm w-32" />
                          </td>
                          <td className="p-3">
                            <input type="checkbox" checked={curArchived} onChange={(e) => handleBulkChange(m.id, "isArchived", e.target.checked)} />
                          </td>
                          <td className="p-3">
                            {bulkEdits[m.id] ? <span className="text-amber-700 font-semibold">Unsaved</span> : <span className="text-[#646970]">Synced</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: POLLS */}
          {activeTab === "polls" && isEditorOrAdmin && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#C3C4C7] pb-4">
                <div>
                  <h2 className="text-2xl font-normal text-[#1D2327]">Audience Polls ({safePolls.length})</h2>
                  <p className="text-xs text-[#646970]">Create or edit engagement polls, upload poll media, monitor votes, and archive finished polls.</p>
                </div>
                {!isCreatingPoll && (
                  <button
                    type="button"
                    onClick={openNewPollForm}
                    className="flex items-center gap-1.5 bg-[#2271B1] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Create Poll
                  </button>
                )}
              </div>

              {isCreatingPoll ? (
                <div className="bg-white border border-[#C3C4C7] p-6 max-w-2xl">
                  <div className="flex items-center justify-between border-b border-[#F0F0F1] pb-3 mb-4">
                    <h3 className="text-base font-semibold text-[#1D2327]">
                      {editingPoll ? "Edit Audience Poll" : "Create New Audience Poll"}
                    </h3>
                    {editingPoll && (
                      <span className="text-[11px] font-mono text-[#646970]">ID: {editingPoll.id}</span>
                    )}
                  </div>
                  <form onSubmit={handleSavePoll} className="space-y-4 text-xs">
                    <div>
                      <label className="block font-medium mb-1">Poll Question</label>
                      <input
                        type="text"
                        value={pollQuestion}
                        onChange={(e) => setPollQuestion(e.target.value)}
                        placeholder="Ask readers a cinema question..."
                        required
                        className="w-full border border-[#8C8F94] px-3 py-2 text-sm rounded-sm"
                      />
                    </div>

                    {/* Poll Media Upload & Library Picker */}
                    <div className="border border-[#DCDCDE] bg-[#F6F7F7] p-3.5 rounded-sm space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="font-medium text-[#1D2327]">Poll Media Image (Optional)</label>
                        {pollImage && (
                          <button
                            type="button"
                            onClick={() => setPollImage("")}
                            className="text-red-600 hover:underline text-[11px] cursor-pointer"
                          >
                            Remove Image
                          </button>
                        )}
                      </div>

                      {pollImage && (
                        <div className="w-full max-w-xs aspect-[16/9] border border-[#C3C4C7] bg-white overflow-hidden">
                          <img src={pollImage} alt="Poll media preview" className="w-full h-full object-cover" />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="px-3 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{isUploadingPollMedia ? "Uploading..." : "Upload Image"}</span>
                          <input
                            type="file"
                            accept={MEDIA_ACCEPT_ATTR}
                            disabled={isUploadingPollMedia}
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              handlePollMediaFileUpload(file);
                              e.target.value = "";
                            }}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setMediaPickerConfig({
                              initialAction: "featured-image",
                              onSetFeatured: (url) => setPollImage(url),
                            })
                          }
                          className="px-3 py-1.5 border border-[#8C8F94] bg-white hover:bg-[#F0F0F1] text-[#1D2327] font-medium rounded-sm cursor-pointer"
                        >
                          Choose from Media Library
                        </button>
                      </div>

                      <input
                        type="text"
                        value={pollImage}
                        onChange={(e) => setPollImage(e.target.value)}
                        placeholder="Or paste image URL (/uploads/... or https://...)"
                        className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 rounded-sm font-mono text-[11px]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium mb-1">Status</label>
                        <select
                          value={pollStatus}
                          onChange={(e) => setPollStatus(e.target.value as "active" | "past")}
                          className="w-full border border-[#8C8F94] px-3 py-1.5 rounded-sm bg-white"
                        >
                          <option value="active">Active (Open for Voting)</option>
                          <option value="past">Archived (Closed)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Closing Date</label>
                        <input
                          type="date"
                          value={pollEndDate}
                          onChange={(e) => setPollEndDate(e.target.value)}
                          className="w-full border border-[#8C8F94] px-3 py-1.5 rounded-sm bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block font-medium">Options</label>
                      {pollOptions.map((opt, idx) => (
                        <div key={opt.id || idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) => {
                              const updated = [...pollOptions];
                              updated[idx] = { ...updated[idx], text: e.target.value };
                              setPollOptions(updated);
                            }}
                            placeholder={`Option ${idx + 1}`}
                            required={idx < 2}
                            className="flex-1 border border-[#8C8F94] px-3 py-1.5 rounded-sm"
                          />
                          {editingPoll && typeof opt.votes === "number" && (
                            <span className="text-[11px] font-mono text-[#646970] whitespace-nowrap">
                              {opt.votes} votes
                            </span>
                          )}
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                              className="text-red-600 px-2 cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      ))}
                      {pollOptions.length < 8 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions([...pollOptions, { text: "" }])}
                          className="text-[#2271B1] hover:underline cursor-pointer"
                        >
                          + Add Option
                        </button>
                      )}
                    </div>
                    <div className="flex gap-2 pt-3 border-t border-[#DCDCDE]">
                      <button
                        type="submit"
                        disabled={isUploadingPollMedia}
                        className="bg-[#2271B1] text-white font-semibold px-5 py-2 rounded-sm cursor-pointer disabled:opacity-50"
                      >
                        {editingPoll ? "Save Changes" : "Publish Poll"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingPoll(false);
                          setEditingPoll(null);
                        }}
                        className="border border-[#8C8F94] px-4 py-2 rounded-sm cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {safePolls.map((poll) => {
                    const totalVotes = poll.totalVotes || (poll.options || []).reduce((acc, o) => acc + (o.votes || 0), 0);
                    return (
                      <div key={poll.id} className="bg-white border border-[#C3C4C7] p-5 flex flex-col justify-between text-xs">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className={`px-2 py-0.5 rounded-sm font-semibold uppercase text-[10px] ${
                              poll.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-700"
                            }`}>
                              {poll.status === "active" ? "Active" : "Archived"}
                            </span>
                            <span className="text-[#646970]">{totalVotes} votes</span>
                          </div>
                          {poll.image && (
                            <div className="w-full aspect-[16/9] bg-[#F0F0F1] border border-[#DCDCDE] overflow-hidden mb-3">
                              <img src={poll.image} alt={poll.question} className="w-full h-full object-cover" />
                            </div>
                          )}
                          <h4 className="font-semibold text-[#1D2327] text-sm mb-3">{poll.question}</h4>
                          <div className="space-y-2 mb-4">
                            {(poll.options || []).map((opt) => {
                              const pct = totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;
                              return (
                                <div key={opt.id}>
                                  <div className="flex justify-between mb-0.5">
                                    <span>{opt.text}</span>
                                    <span className="text-[#2271B1] font-semibold">{opt.votes || 0} ({pct}%)</span>
                                  </div>
                                  <div className="w-full bg-[#F0F0F1] h-2 rounded-full overflow-hidden">
                                    <div className="bg-[#2271B1] h-full" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F0F0F1]">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditPollForm(poll)}
                              className="text-[#1D2327] font-semibold hover:text-[#2271B1] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit className="w-3 h-3" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePollStatus(poll)}
                              className="text-[#2271B1] hover:underline cursor-pointer"
                            >
                              Mark as {poll.status === "active" ? "Archived" : "Active"}
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeletePollItem(poll.id)}
                            className="text-red-600 hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: EDITORIAL AUTHORS */}
          {activeTab === "authors" && isEditorOrAdmin && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C3C4C7] pb-4">
                <div>
                  <h2 className="text-2xl font-normal text-[#1D2327]">Editorial Authors ({safeAuthors.length})</h2>
                  <p className="text-xs text-[#646970]">Add, edit, or manage writers, film critics, and contributors displayed across bylines.</p>
                </div>
                {!isCreatingAuthor && (
                  <button
                    type="button"
                    onClick={startNewAuthor}
                    className="flex items-center gap-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add New Author
                  </button>
                )}
              </div>

              {authorNotice && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">
                  {authorNotice}
                </div>
              )}
              {authorError && (
                <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">
                  {authorError}
                </div>
              )}

              {isCreatingAuthor ? (
                <form onSubmit={handleSaveAuthor} className="bg-white border border-[#C3C4C7] p-5 max-w-xl space-y-3 text-xs">
                  <h3 className="font-semibold text-sm">
                    {editingAuthor ? `Edit Author: ${editingAuthor.name}` : "Add New Editorial Author"}
                  </h3>
                  <div>
                    <label className="block font-medium mb-1">Display Name *</label>
                    <input type="text" required value={authorName} onChange={(e) => setAuthorName(e.target.value)}
                      className="w-full border border-[#8C8F94] px-3 py-1.5 rounded-sm" placeholder="e.g. Ananya Rao" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block font-medium">Avatar Photo (/uploads/... or URL)</label>
                    <input type="text" value={authorAvatar} onChange={(e) => setAuthorAvatar(e.target.value)}
                      className="w-full border border-[#8C8F94] px-3 py-1.5 rounded-sm font-mono text-[11px]" placeholder="/uploads/... or https://..." />
                    <div className="flex flex-wrap gap-2">
                      <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
                        <ImageIcon className="w-3 h-3" /> {isUploadingAuthorImg ? "Uploading..." : "Upload Photo"}
                        <input
                          type="file"
                          accept={MEDIA_ACCEPT_ATTR}
                          disabled={isUploadingAuthorImg}
                          className="hidden"
                          onChange={(e) => {
                            handleUploadAuthorAvatar(e.target.files?.[0] || null);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setMediaPickerConfig({
                            initialAction: "featured-image",
                            onSetFeatured: (url) => setAuthorAvatar(url),
                          })
                        }
                        className="px-2.5 py-1 border border-[#8C8F94] bg-[#F6F7F7] rounded-sm cursor-pointer"
                      >
                        Media Library
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Editorial Role</label>
                    <input type="text" value={authorRole} onChange={(e) => setAuthorRole(e.target.value)}
                      className="w-full border border-[#8C8F94] px-3 py-1.5 rounded-sm" placeholder="e.g. Senior Film Critic" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Biography</label>
                    <textarea rows={4} value={authorBio} onChange={(e) => setAuthorBio(e.target.value)}
                      className="w-full border border-[#8C8F94] px-3 py-1.5 rounded-sm" placeholder="Short critic biography..." />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button type="submit" disabled={isSavingAuthor || isUploadingAuthorImg}
                      className="bg-[#2271B1] text-white px-4 py-1.5 font-semibold rounded-sm cursor-pointer disabled:opacity-50">
                      {isSavingAuthor ? "Saving..." : editingAuthor ? "Update Author" : "Create Author"}
                    </button>
                    <button type="button" onClick={() => { setEditingAuthor(null); setIsCreatingAuthor(false); }}
                      className="border border-[#8C8F94] px-4 py-1.5 rounded-sm cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {safeAuthors.map((auth) => (
                    <div key={auth.id} className="bg-white border border-[#C3C4C7] p-4 flex gap-3 items-start text-xs">
                      <img src={auth.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"} alt={auth.name} className="w-12 h-12 rounded-full object-cover border border-[#C3C4C7]" />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm text-[#1D2327] truncate">{auth.name}</h4>
                        <p className="text-[#2271B1] mb-1 truncate">{auth.role}</p>
                        <p className="text-[#646970] line-clamp-2 mb-2">{auth.bio}</p>
                        <div className="flex items-center gap-3">
                          <button type="button" onClick={() => startEditAuthor(auth)} className="text-[#2271B1] hover:underline cursor-pointer">Edit Profile</button>
                          <button type="button" onClick={() => handleDeleteAuthor(auth)} className="text-red-600 hover:underline cursor-pointer">Delete</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: MEDIA LIBRARY */}
          {activeTab === "media" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#C3C4C7] pb-3">
                <div>
                  <h2 className="text-2xl font-normal text-[#1D2327]">Media Library</h2>
                  <p className="text-xs text-[#646970]">Upload and manage images for articles, polls, and web stories.</p>
                </div>
              </div>

              <form onSubmit={handleMediaUpload} className="bg-white border border-[#C3C4C7] p-5 max-w-xl space-y-3 text-xs">
                <label className="block font-medium">Upload Any Image or Video Format (JPG/.JPG, JPEG, PNG, WEBP, GIF, SVG, AVIF, BMP, TIFF, HEIC, MP4/.MP4, MOV, WEBM, MKV, AVI, M4V, 3GP, OGV)</label>
                <input type="file" accept={MEDIA_ACCEPT_ATTR} onChange={(e) => setMediaFile(e.target.files?.[0] || null)} className="block w-full border border-dashed border-[#8C8F94] p-4 bg-[#F6F7F7]" />
                <button type="submit" disabled={!mediaFile || isUploading} className="bg-[#2271B1] text-white px-4 py-2 font-semibold rounded-sm disabled:opacity-50 cursor-pointer">
                  {isUploading ? "Uploading..." : "Upload to Media Library"}
                </button>
                {uploadedUrl && (
                  <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800">
                    Uploaded! URL: <code className="select-all font-mono">{uploadedUrl}</code>
                  </div>
                )}
              </form>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {mediaLibrary.map((m) => (
                  <div key={m.filename} className="bg-white border border-[#C3C4C7] p-2 text-[11px]">
                    {isVideoUrl(m.url) ? (
                      <video src={m.url} controls muted playsInline preload="metadata" className="w-full aspect-square object-cover bg-black mb-1.5" />
                    ) : (
                      <img src={m.url} alt={m.filename} className="w-full aspect-square object-cover bg-[#F0F0F1] mb-1.5" />
                    )}
                    <div className="truncate font-mono text-[#50575E] mb-1.5">{m.filename}</div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => { navigator.clipboard.writeText(m.url); alert(`Copied ${m.url}`); }}
                        className="text-[#2271B1] hover:underline cursor-pointer"
                      >
                        Copy URL
                      </button>
                      <button
                        type="button"
                        disabled={deletingMediaName === m.filename}
                        onClick={() => handleDeleteMedia(m.filename, m.url)}
                        className="text-red-600 hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-50"
                      >
                        <Trash className="w-3 h-3" /> {deletingMediaName === m.filename ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: COMMENTS MODERATION */}
          {activeTab === "comments" && isEditorOrAdmin && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C3C4C7] pb-3">
                <div>
                  <h2 className="text-2xl font-normal text-[#1D2327]">
                    Reader Comments ({commentsList.length})
                  </h2>
                  <p className="text-xs text-[#646970]">
                    Moderate viewer comments posted on articles, reviews, news, and blogs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const latest = await fetchAdminComments();
                    setCommentsList(latest);
                  }}
                  className="px-3 py-1.5 border border-[#C3C4C7] bg-white hover:bg-[#F6F7F7] text-xs font-medium rounded-sm cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>

              {commentsList.length === 0 ? (
                <div className="bg-white border border-[#C3C4C7] p-8 text-center text-xs text-[#646970]">
                  No reader comments yet. Comments submitted on published posts will appear here.
                </div>
              ) : (
                <div className="bg-white border border-[#C3C4C7] divide-y divide-[#F0F0F1] text-xs">
                  {commentsList.map((cmt) => {
                    const isHidden = cmt.status === "hidden";
                    return (
                      <div key={cmt.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#1D2327]">{cmt.name}</span>
                            {cmt.email && (
                              <span className="text-[11px] font-mono text-[#646970]">({cmt.email})</span>
                            )}
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded-sm ${
                                isHidden
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {cmt.status === "pending" ? "Pending (Held)" : isHidden ? "Hidden" : "Approved"}
                            </span>
                            <span className="text-[11px] text-[#646970]">
                              {formatDateTime(cmt.createdAt)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#2271B1] font-medium truncate">
                            On: {cmt.articleTitle || cmt.articleSlug || cmt.articleId}
                          </div>
                          <p className="text-xs text-[#2C3338] whitespace-pre-line break-words leading-relaxed pt-1">
                            {cmt.content}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              const nextStatus = isHidden ? "approved" : "hidden";
                              const ok = await updateAdminCommentStatus(cmt.id, nextStatus);
                              if (ok) {
                                setCommentsList((prev) =>
                                  prev.map((c) => (c.id === cmt.id ? { ...c, status: nextStatus } : c))
                                );
                              }
                            }}
                            className="px-2.5 py-1 border border-[#C3C4C7] bg-white hover:bg-[#F6F7F7] rounded-sm text-xs cursor-pointer"
                          >
                            {isHidden ? "Approve" : "Hide"}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm(`Delete comment by "${cmt.name}" permanently?`)) return;
                              const ok = await deleteAdminComment(cmt.id);
                              if (ok) {
                                setCommentsList((prev) => prev.filter((c) => c.id !== cmt.id));
                              }
                            }}
                            className="px-2.5 py-1 border border-red-200 text-red-600 hover:bg-red-50 rounded-sm text-xs cursor-pointer inline-flex items-center gap-1"
                          >
                            <Trash className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: SEO AUDIT */}
          {activeTab === "seo-audit" && isEditorOrAdmin && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-normal text-[#1D2327]">SEO Audit Tool ({seoAuditItems.length} flagged)</h2>
                  <p className="text-xs text-[#646970]">Articles missing custom Meta Descriptions or Meta Titles.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("sitemap")}
                    className="px-3 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-medium rounded-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileCode className="w-3.5 h-3.5" /> XML Sitemap Manager
                  </button>
                  <input type="text" value={seoSearch} onChange={(e) => setSeoSearch(e.target.value)}
                    placeholder="Filter by headline..." className="border border-[#8C8F94] bg-white px-3 py-1.5 text-xs rounded-sm w-60" />
                </div>
              </div>

              <div className="bg-white border border-[#C3C4C7] divide-y divide-[#F0F0F1] text-xs">
                {seoAuditItems.filter((i) => !seoSearch || i.title.toLowerCase().includes(seoSearch.toLowerCase())).slice(0, 40).map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-[#1D2327]">{item.title}</div>
                      <div className="text-[#646970]">Meta Description: {item.metaDescription || "Missing"}</div>
                    </div>
                    <button onClick={() => openEditPostEditor(item)} className="px-3 py-1 bg-[#2271B1] text-white rounded-sm cursor-pointer">
                      Fix in Editor
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: AUTOMATIC XML SITEMAP MANAGER */}
          {activeTab === "sitemap" && isEditorOrAdmin && (
            <WpSitemapManager
              summary={sitemapSummary}
              onRefresh={async (searchStr) => {
                const res = await fetchAdminSitemap(searchStr || "");
                if (res) setSitemapSummary(res);
              }}
              onGenerate={async () => {
                const res = await generateAdminSitemap();
                if (res) setSitemapSummary(res);
              }}
              onUpdateSettings={async (settings) => {
                const res = await updateAdminSitemapSettings(settings);
                if (res) setSitemapSummary(res);
              }}
            />
          )}

          {/* TAB: SOCIAL MEDIA DIRECT SHARE */}
          {activeTab === "social-share" && userRole !== "contributor" && (
            <WpSocialSharePanel
              posts={postSource}
              auditLogs={auditLogs}
              initialPostId={sharePostId}
              onShared={() => loadAdminData()}
            />
          )}

          {/* TAB: GOOGLE SEARCH CONSOLE & PAGE INDEXING */}
          {activeTab === "search-console" && isEditorOrAdmin && (
            <WpSearchConsolePanel
              articles={postSource}
              isAdminOnly={isAdminOnly}
            />
          )}

          {/* TAB: WEBSITE TRAFFIC & DAILY VISITS ANALYTICS */}
          {activeTab === "analytics" && isEditorOrAdmin && (
            <WpAnalyticsPanel
              analytics={analyticsData}
              rangeDays={analyticsDays}
              onOpenGoogleSetup={() => setActiveTab("search-console")}
              onChangeRange={async (days) => {
                setAnalyticsDays(days);
                const latest = await fetchAdminAnalytics(days);
                if (latest) setAnalyticsData(latest);
              }}
              onRefresh={async () => {
                const latest = await fetchAdminAnalytics(analyticsDays);
                if (latest) setAnalyticsData(latest);
              }}
            />
          )}

          {/* TAB: MONETIZATION (WEBSITE AD SLOTS) */}
          {activeTab === "monetization" && isAdminOnly && (
            <div className="space-y-4 max-w-3xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-normal text-[#1D2327]">Website Ad &amp; Sponsor Slots</h2>
                  <p className="text-xs text-[#646970]">
                    Configure AdSense / GAM scripts or custom HTML banners displayed across Header, Sidebar, and In-Feed placements.
                  </p>
                </div>
              </div>
              <div className="bg-white border border-[#C3C4C7] p-5 space-y-4 text-xs">
                <label className="flex items-center gap-2 font-semibold text-[#1D2327] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adEnabled}
                    onChange={(e) => setAdEnabled(e.target.checked)}
                    className="accent-[#2271B1]"
                  />
                  <span>Enable Ad Placements on Public Website</span>
                </label>
                <div>
                  <label className="block font-medium mb-1">Header Leaderboard (728x90) — Above Page Content</label>
                  <textarea rows={3} value={adLeaderboard} onChange={(e) => setAdLeaderboard(e.target.value)} className="w-full border border-[#8C8F94] p-2 font-mono rounded-sm" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Sidebar Rectangle (300x250) — Home &amp; Article Sidebars</label>
                  <textarea rows={3} value={adSidebar} onChange={(e) => setAdSidebar(e.target.value)} className="w-full border border-[#8C8F94] p-2 font-mono rounded-sm" />
                </div>
                <div>
                  <label className="block font-medium mb-1">In-Feed Native Slot (336x280 / Banner) — Home Feed &amp; Article Body</label>
                  <textarea rows={3} value={adInFeed} onChange={(e) => setAdInFeed(e.target.value)} className="w-full border border-[#8C8F94] p-2 font-mono rounded-sm" />
                </div>
                {adsSaveMessage && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-sm">
                    {adsSaveMessage}
                  </div>
                )}
                <button
                  type="button"
                  disabled={isSavingAds}
                  onClick={async () => {
                    setIsSavingAds(true);
                    setAdsSaveMessage("");
                    const saved = await saveAdSlots({
                      enabled: adEnabled,
                      leaderboardHtml: adLeaderboard,
                      sidebarHtml: adSidebar,
                      inFeedHtml: adInFeed,
                    });
                    setIsSavingAds(false);
                    if (saved) {
                      setAdsSaveMessage("Ad slots saved and published live on the website!");
                      onRefreshData();
                    } else {
                      alert("Failed to save ad slots.");
                    }
                  }}
                  className="bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 font-semibold rounded-sm cursor-pointer disabled:opacity-50"
                >
                  {isSavingAds ? "Saving..." : "Save Ad Placements"}
                </button>
              </div>
            </div>
          )}

          {/* TAB: 301 REDIRECTS (STUDIO ONLY) */}
          {isStudioOnly && activeTab === "redirects" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-medium text-[#1D2327]">301 Redirects Manager (Studio Developer)</h1>
                <span className="text-xs text-[#50575E]">{redirects.length} active rule(s)</span>
              </div>
              <form
                onSubmit={handleCreateRedirect}
                className="bg-white border border-[#C3C4C7] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#1D2327] mb-1">Source Path</label>
                  <input
                    type="text"
                    value={redSource}
                    onChange={(e) => setRedSource(e.target.value)}
                    placeholder="/old-post-slug"
                    className="w-full px-3 py-1.5 border border-[#8C8F94] text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1D2327] mb-1">Target Path</label>
                  <input
                    type="text"
                    value={redTarget}
                    onChange={(e) => setRedTarget(e.target.value)}
                    placeholder="/new-post-slug"
                    className="w-full px-3 py-1.5 border border-[#8C8F94] text-xs"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-medium cursor-pointer"
                >
                  Add 301 Redirect
                </button>
              </form>

              <div className="bg-white border border-[#C3C4C7] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7]">
                    <tr>
                      <th className="p-2.5">Source Path</th>
                      <th className="p-2.5">Target Path</th>
                      <th className="p-2.5">HTTP Code</th>
                      <th className="p-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {redirects.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-4 text-center text-[#50575E]">No redirects configured.</td>
                      </tr>
                    ) : (
                      redirects.slice(0, 120).map((r) => (
                        <tr key={r.sourcePath} className="border-t border-[#F0F0F1] hover:bg-[#F6F7F7]">
                          <td className="p-2.5 font-mono text-[#1D2327]">{r.sourcePath}</td>
                          <td className="p-2.5 font-mono text-[#2271B1]">{r.targetPath}</td>
                          <td className="p-2.5">{r.code || 301}</td>
                          <td className="p-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteRedirect(r.sourcePath)}
                              className="text-red-600 hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: SYSTEM & SEARCH INFRASTRUCTURE (STUDIO ONLY) */}
          {isStudioOnly && activeTab === "audit" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-medium text-[#1D2327]">System, Search &amp; Audit Console (Studio Only)</h1>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleWpSync}
                    disabled={isSyncingWp}
                    className="px-3 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {isSyncingWp ? "Syncing..." : "Sync WP Posts"}
                  </button>
                  <button
                    type="button"
                    onClick={handleMysqlMigrate}
                    disabled={isMigratingMysql}
                    className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {isMigratingMysql ? "Migrating MySQL..." : "Migrate JSON → MySQL"}
                  </button>
                  <button
                    type="button"
                    onClick={handleEsReindex}
                    disabled={isReindexingEs}
                    className="px-3 py-1.5 bg-[#1D2327] hover:bg-black text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {isReindexingEs ? "Indexing..." : "Bulk Reindex ES"}
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerBackup}
                    className="px-3 py-1.5 border border-[#8C8F94] bg-white hover:bg-[#F6F7F7] text-[#1D2327] text-xs font-medium cursor-pointer"
                  >
                    Run Snapshot
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-[#C3C4C7] p-4 space-y-1.5 text-xs">
                  <div className="font-semibold text-[#1D2327] text-sm">
                    {infraStatus?.database?.engine === "mysql"
                      ? "MySQL Database (pof_*)"
                      : infraStatus?.database?.engine === "postgresql"
                      ? "PostgreSQL Database"
                      : "Database Engine"}
                  </div>
                  <div>Status: <strong className={infraStatus?.postgres.connected ? "text-emerald-700" : "text-amber-700"}>{infraStatus?.postgres.connected ? "Connected" : infraStatus?.postgres.configured ? "Configured (Offline)" : "JSON Store Fallback"}</strong></div>
                  <div>Engine: <strong className="uppercase">{infraStatus?.database?.engine || infraStatus?.postgres.engine || "json"}</strong></div>
                  <div>Indexed Posts: <strong>{infraStatus?.postgres.postCount ?? "-"}</strong></div>
                  <div>Media Storage: <strong>{infraStatus?.mediaStorage || "local"}</strong></div>
                </div>

                <div className="bg-white border border-[#C3C4C7] p-4 space-y-1.5 text-xs">
                  <div className="font-semibold text-[#1D2327] text-sm">Elasticsearch Index</div>
                  <div>Status: <strong className={infraStatus?.elasticsearch.connected ? "text-emerald-700" : "text-amber-700"}>{infraStatus?.elasticsearch.connected ? "Connected" : infraStatus?.elasticsearch.configured ? "Configured (Offline)" : "Not Configured"}</strong></div>
                  <div>Index Name: <span className="font-mono">{infraStatus?.elasticsearch.index || "pof-articles"}</span></div>
                  <div>Documents: <strong>{infraStatus?.elasticsearch.docs ?? 0}</strong></div>
                </div>

                <div className="bg-white border border-[#C3C4C7] p-4 space-y-1.5 text-xs">
                  <div className="font-semibold text-[#1D2327] text-sm">Server &amp; Snapshots</div>
                  <div>Backup State: <strong>{systemStatus?.backupStatus || "successful"}</strong></div>
                  <div>Last Snapshot: <strong>{systemStatus?.lastBackupTime || "N/A"}</strong></div>
                  <div>API / Migration: <strong>{systemStatus?.apiVersion || "v1"} / {systemStatus?.dbMigrationVersion || "1.0"}</strong></div>
                  <div>Server Load: <strong>{systemStatus?.serverLoad || "normal"}</strong></div>
                </div>
              </div>

              <div className="bg-white border border-[#C3C4C7] overflow-x-auto">
                <div className="px-4 py-2.5 border-b border-[#C3C4C7] bg-[#F6F7F7] font-semibold text-xs text-[#1D2327]">
                  Admin Audit Logs ({auditLogs.length})
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7]">
                    <tr>
                      <th className="p-2.5">Time</th>
                      <th className="p-2.5">User</th>
                      <th className="p-2.5">Action</th>
                      <th className="p-2.5">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-4 text-center text-[#50575E]">No audit logs recorded yet.</td>
                      </tr>
                    ) : (
                      auditLogs.slice(0, 50).map((log) => (
                        <tr key={log.id} className="border-t border-[#F0F0F1] hover:bg-[#F6F7F7]">
                          <td className="p-2.5 whitespace-nowrap text-[#50575E]">{formatDateTime(log.timestamp)}</td>
                          <td className="p-2.5 font-medium">{log.userEmail}</td>
                          <td className="p-2.5 uppercase font-semibold text-[11px]">{log.action}</td>
                          <td className="p-2.5 text-[#50575E]">{log.details}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* WORDPRESS 30/70 MEDIA MANAGER MODAL */}
      {mediaPickerConfig && (
        <WpMediaModal
          initialAction={mediaPickerConfig.initialAction}
          mediaLibrary={mediaLibrary}
          onRefreshLibrary={async () => {
            const latest = await fetchMediaLibrary();
            setMediaLibrary(latest || []);
          }}
          onInsertMedia={mediaPickerConfig.onInsert}
          onSetFeaturedImage={mediaPickerConfig.onSetFeatured}
          onClose={() => setMediaPickerConfig(null)}
        />
      )}
      {previewWebStory && (
        <WebStoryPlayerModal story={previewWebStory} onClose={() => setPreviewWebStory(null)} />
      )}
    </div>
  );
}
