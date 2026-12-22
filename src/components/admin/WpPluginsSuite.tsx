import React, { useState, useMemo, useEffect } from "react";
import {
  Puzzle,
  Search,
  CheckCircle2,
  Shield,
  Zap,
  Globe,
  Bell,
  Plus,
  Trash,
  Save,
  Settings,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { CustomFieldDef, CustomPostTypeDef, SitePluginsConfig } from "../../types";
import {
  fetchAdminPluginsConfig,
  saveAdminPluginsConfig,
  testAkismetSpam,
  purgeSiteCache,
} from "../../lib/api";
import { formatDateTime } from "../../lib/formatters";

interface WpPluginsSuiteProps {
  onOpenTab: (tab: string) => void;
  isAdminOnly: boolean;
  stats: {
    webStories: number;
    templates: number;
    sitemapUrls: number;
    todayViews: number;
    polls: number;
    comments: number;
    ott: number;
    calendar: number;
    adEnabled: boolean;
  };
}

interface PluginDef {
  id: string;
  name: string;
  version: string;
  vendor: string;
  category:
    | "google-seo"
    | "editorial"
    | "security-speed"
    | "acf-cpt"
    | "page-builder"
    | "engagement";
  desc: string;
  actionType: "tab" | "config";
  target: string;
  actionLabel: string;
}

const ALL_PLUGINS: PluginDef[] = [
  {
    id: "acf",
    name: "Advanced Custom Fields",
    version: "6.8.13.1",
    vendor: "WP Engine",
    category: "acf-cpt",
    desc: "Add custom structured fields (text, textarea, URL, number, date) to Articles, Movie Calendar, and What to Watch.",
    actionType: "config",
    target: "acf",
    actionLabel: "Manage Fields",
  },
  {
    id: "akismet",
    name: "Akismet Anti-spam: Spam Protection",
    version: "5.7.2",
    vendor: "Automattic",
    category: "security-speed",
    desc: "Live spam protection for reader comments with keyword filtering, max link threshold, rate limiting, auto-hold queue & tester.",
    actionType: "config",
    target: "akismet",
    actionLabel: "Configure & Test",
  },
  {
    id: "amp",
    name: "AMP",
    version: "2.5.5",
    vendor: "AMP Project Contributors",
    category: "google-seo",
    desc: "Strict AMP HTML generation powering Google Web Stories (/api/web-stories/:slug/amp) with amp-custom CSS & zero inline violations.",
    actionType: "tab",
    target: "web-stories",
    actionLabel: "Open AMP Stories",
  },
  {
    id: "cpt-ui",
    name: "Custom Post Type UI",
    version: "1.19.3",
    vendor: "WebDevStudios",
    category: "acf-cpt",
    desc: "Register and manage custom content types and taxonomies alongside News, Reviews, Blogs, Movies, OTT & Festivals.",
    actionType: "config",
    target: "cpt-ui",
    actionLabel: "Manage Post Types",
  },
  {
    id: "disable-gutenberg",
    name: "Disable Gutenberg (Classic Editor)",
    version: "3.4",
    vendor: "Jeff Starr",
    category: "editorial",
    desc: "Classic rich-text editor enabled globally across Posts & Movie Calendar (Bold, Italic, Underline, Alignment, Color, 30% Media Wrap).",
    actionType: "tab",
    target: "posts",
    actionLabel: "Open Editor",
  },
  {
    id: "elementor",
    name: "Elementor",
    version: "4.4.3",
    vendor: "Elementor.com",
    category: "page-builder",
    desc: "Visual drag-style Home Page Editor to reorder sections, swap headlines, pin articles & customize every block live.",
    actionType: "tab",
    target: "homepage-sections",
    actionLabel: "Open Page Builder",
  },
  {
    id: "essential-addons",
    name: "Essential Addons for Elementor",
    version: "6.8.13",
    vendor: "WPDeveloper",
    category: "page-builder",
    desc: "Data Tables (Box Office regional tabs), Movie Calendar, Filterable Galleries & Media Library widgets built natively.",
    actionType: "tab",
    target: "calendar",
    actionLabel: "Open Modules",
  },
  {
    id: "hostinger-tools",
    name: "Hostinger Tools (Cloud Runtime)",
    version: "3.0.87",
    vendor: "Hostinger / Vercel Edge",
    category: "security-speed",
    desc: "Cloud deployment diagnostics, database health, automated backups, and WordPress sync controls.",
    actionType: "tab",
    target: "overview",
    actionLabel: "Open Dashboard",
  },
  {
    id: "jetpack",
    name: "Jetpack",
    version: "16.5",
    vendor: "Automattic",
    category: "security-speed",
    desc: "CSP/HSTS/Nosniff headers, login rate-limiting, HMAC auth, audit logging, traffic analytics, and social share distribution.",
    actionType: "tab",
    target: "analytics",
    actionLabel: "Open Analytics",
  },
  {
    id: "litespeed-cache",
    name: "LiteSpeed Cache",
    version: "7.9.5",
    vendor: "LiteSpeed Technologies",
    category: "security-speed",
    desc: "Gzip compression, immutable static caching, Vite code-splitting & one-click cache purge/revalidation.",
    actionType: "config",
    target: "litespeed-cache",
    actionLabel: "Cache Settings",
  },
  {
    id: "magical-posts-display",
    name: "Magical Posts Display",
    version: "1.3.4",
    vendor: "Noor Alam",
    category: "editorial",
    desc: "Display articles, blogs, and custom cinema posts across hero sliders, carousels, trending strips & category grids.",
    actionType: "tab",
    target: "homepage-sections",
    actionLabel: "Configure Layouts",
  },
  {
    id: "onesignal",
    name: "OneSignal Push Notifications",
    version: "3.9.6",
    vendor: "OneSignal",
    category: "engagement",
    desc: "Browser Web Push notifications — enter your OneSignal App ID to inject the live OneSignal v16 SDK across every page.",
    actionType: "config",
    target: "onesignal",
    actionLabel: "Configure Push",
  },
  {
    id: "permalink-manager",
    name: "Permalink Manager Lite",
    version: "2.6.3",
    vendor: "Maciej Bis",
    category: "google-seo",
    desc: "Clean lowercase hyphenated slugs across Posts, Movies & OTT plus 301 redirect rules preserving legacy WordPress URLs.",
    actionType: "tab",
    target: "seo-audit",
    actionLabel: "Manage Slugs & SEO",
  },
  {
    id: "powerpack-lite",
    name: "PowerPack Lite for Elementor",
    version: "3.3.1",
    vendor: "PowerPack Addons Team",
    category: "page-builder",
    desc: "Extended editorial layout blocks: Breaking ticker, Critic Recommendation grid, Latest Releases & Festival cards.",
    actionType: "tab",
    target: "homepage-sections",
    actionLabel: "Customize Blocks",
  },
  {
    id: "premium-addons",
    name: "Premium Addons for Elementor",
    version: "4.11.129",
    vendor: "Leap13",
    category: "page-builder",
    desc: "Post carousels, advanced sliders, mega menu overlay, modal popups & interactive OTT/Calendar cards.",
    actionType: "tab",
    target: "homepage-sections",
    actionLabel: "Customize Addons",
  },
  {
    id: "pro-elements",
    name: "PRO Elements",
    version: "4.4.2",
    vendor: "PROElements.org",
    category: "page-builder",
    desc: "Dynamic homepage template controls, custom banner injections, pinned hero slots & multi-section editorial templates.",
    actionType: "tab",
    target: "templates",
    actionLabel: "Open Templates",
  },
  {
    id: "rank-math",
    name: "Rank Math SEO",
    version: "1.0.285",
    vendor: "Rank Math SEO",
    category: "google-seo",
    desc: "Full SEO meta title/description, OpenGraph, NewsArticle/Movie JSON-LD schema, canonicals & auto XML Sitemaps.",
    actionType: "tab",
    target: "seo-audit",
    actionLabel: "Open SEO Audit",
  },
  {
    id: "related-posts",
    name: "Related Posts By Taxonomy",
    version: "2.7.10",
    vendor: "keesiemijer",
    category: "editorial",
    desc: "Automatic & manually pinned related stories on Articles, Movie Calendar dossiers & What to Watch cards.",
    actionType: "tab",
    target: "what-to-watch",
    actionLabel: "Manage Related",
  },
  {
    id: "royal-elementor-addons",
    name: "Royal Elementor Addons",
    version: "1.7.1074",
    vendor: "WP Royal",
    category: "page-builder",
    desc: "Dark-mode magazine grids, featured storytelling cards, video previews & responsive mobile layouts.",
    actionType: "tab",
    target: "homepage-sections",
    actionLabel: "Open Builder",
  },
  {
    id: "site-kit",
    name: "Site Kit by Google",
    version: "1.194.0",
    vendor: "Google",
    category: "google-seo",
    desc: "Connect real Google Analytics 4 (GA4), Search Console Verification Meta & AdSense Auto Ads — injected live into <head>.",
    actionType: "config",
    target: "site-kit",
    actionLabel: "Configure Google IDs",
  },
  {
    id: "sticky-header-effects",
    name: "Sticky Header Effects for Elementor",
    version: "2.2.3",
    vendor: "POSIMYTH",
    category: "page-builder",
    desc: "Frozen sticky navigation bar with scroll-shrink, full-word boundary guard, swipe arrows & active section highlight.",
    actionType: "tab",
    target: "homepage-sections",
    actionLabel: "Header Settings",
  },
  {
    id: "the-post-grid",
    name: "The Post Grid",
    version: "7.9.12",
    vendor: "RadiusTheme",
    category: "editorial",
    desc: "Filterable archive grids by category, tag, author & date across News, Features, Trade, Review Round Up & Editorial.",
    actionType: "tab",
    target: "posts",
    actionLabel: "Manage Posts",
  },
  {
    id: "web-stories",
    name: "Web Stories",
    version: "1.42.0",
    vendor: "Google",
    category: "google-seo",
    desc: "Google Web Stories Studio with 9:16 visual builder, Google starter templates, touch-swipe player & AMP validation.",
    actionType: "tab",
    target: "web-stories",
    actionLabel: "Open Web Stories",
  },
  {
    id: "web-stories-widgets",
    name: "Web Stories Widgets For Elementor",
    version: "1.2.8",
    vendor: "Cool Plugins",
    category: "google-seo",
    desc: "Responsive Web Stories slider & grid widgets embedded across Homepage and /web-stories archive.",
    actionType: "tab",
    target: "web-stories",
    actionLabel: "Open Widgets",
  },
  {
    id: "wp-polls",
    name: "WP-Polls",
    version: "3.0.4",
    vendor: "Lester 'GaMerZ' Chan",
    category: "engagement",
    desc: "Interactive reader polls with create/edit, image upload, one-vote-per-visitor enforcement & live percentage bars.",
    actionType: "tab",
    target: "polls",
    actionLabel: "Open Polls",
  },
];

const CATEGORIES = [
  { id: "all", label: "All Plugins (25)" },
  { id: "google-seo", label: "Google & SEO" },
  { id: "editorial", label: "Editorial" },
  { id: "security-speed", label: "Security & Speed" },
  { id: "acf-cpt", label: "ACF & CPT" },
  { id: "page-builder", label: "Page Builder" },
  { id: "engagement", label: "Engagement & Push" },
];

export default function WpPluginsSuite({ onOpenTab, isAdminOnly, stats }: WpPluginsSuiteProps) {
  const [config, setConfig] = useState<SitePluginsConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeConfigPanel, setActiveConfigPanel] = useState<string | null>(null);

  // Akismet tester
  const [spamTestText, setSpamTestText] = useState("Free crypto giveaway! Visit http://spam1.example http://spam2.example http://spam3.example");
  const [spamTestResult, setSpamTestResult] = useState<{ isSpam: boolean; score: number; reasons: string[] } | null>(null);
  const [keywordsText, setKeywordsText] = useState("");

  // ACF new field state
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState<CustomFieldDef["type"]>("text");
  const [newFieldTarget, setNewFieldTarget] = useState<CustomFieldDef["appliesTo"]>("movie");

  // CPT UI new type state
  const [newCptLabel, setNewCptLabel] = useState("");
  const [newCptSingular, setNewCptSingular] = useState("");
  const [newCptSlug, setNewCptSlug] = useState("");
  const [newCptDesc, setNewCptDesc] = useState("");

  const loadConfig = async () => {
    setLoading(true);
    const data = await fetchAdminPluginsConfig();
    if (data) {
      setConfig(data);
      setKeywordsText((data.akismet?.spamKeywords || []).join(", "));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const persistConfig = async (next: SitePluginsConfig, msg = "Plugin settings saved.") => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await saveAdminPluginsConfig(next);
      setConfig(saved);
      setKeywordsText((saved.akismet?.spamKeywords || []).join(", "));
      setNotice(msg);
    } catch (err: any) {
      setError(err?.message || "Failed to save plugin settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePlugin = async (pluginId: string) => {
    if (!config) return;
    const nextState = config.pluginStates[pluginId] === false;
    await persistConfig(
      {
        ...config,
        pluginStates: { ...config.pluginStates, [pluginId]: nextState },
      },
      `Plugin "${pluginId}" ${nextState ? "activated" : "deactivated"}.`
    );
  };

  const handlePurgeCache = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await purgeSiteCache();
      if (config) {
        setConfig({ ...config, cache: { ...config.cache, lastPurgedAt: res.lastPurgedAt } });
      }
      setNotice(`Cache purged & revalidated at ${formatDateTime(res.lastPurgedAt)}.`);
    } catch (err: any) {
      setError(err?.message || "Failed to purge cache.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestSpam = async () => {
    try {
      const res = await testAkismetSpam("Test Visitor", spamTestText);
      setSpamTestResult(res);
    } catch (err: any) {
      setError(err?.message || "Spam test failed.");
    }
  };

  const handleAddCustomField = async () => {
    if (!config || !newFieldLabel.trim()) return;
    const cleanName = (newFieldName.trim() || newFieldLabel.trim())
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/(^_|_$)/g, "");
    const item: CustomFieldDef = {
      id: `acf_${Date.now()}`,
      name: cleanName,
      label: newFieldLabel.trim(),
      type: newFieldType,
      appliesTo: newFieldTarget,
    };
    setNewFieldName("");
    setNewFieldLabel("");
    await persistConfig(
      { ...config, customFields: [...(config.customFields || []), item] },
      `Custom field "${item.label}" added to ACF.`
    );
  };

  const handleDeleteCustomField = async (id: string) => {
    if (!config) return;
    await persistConfig(
      { ...config, customFields: config.customFields.filter((f) => f.id !== id) },
      "Custom field removed."
    );
  };

  const handleAddCpt = async () => {
    if (!config || !newCptLabel.trim()) return;
    const cleanSlug = (newCptSlug.trim() || newCptLabel.trim())
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const item: CustomPostTypeDef = {
      id: `cpt_${Date.now()}`,
      label: newCptLabel.trim(),
      singularLabel: newCptSingular.trim() || newCptLabel.trim(),
      slug: cleanSlug,
      description: newCptDesc.trim(),
      showInNav: true,
    };
    setNewCptLabel("");
    setNewCptSingular("");
    setNewCptSlug("");
    setNewCptDesc("");
    await persistConfig(
      { ...config, customPostTypes: [...(config.customPostTypes || []), item] },
      `Custom Post Type "${item.label}" registered.`
    );
  };

  const handleDeleteCpt = async (id: string) => {
    if (!config) return;
    await persistConfig(
      { ...config, customPostTypes: config.customPostTypes.filter((c) => c.id !== id) },
      "Custom Post Type removed."
    );
  };

  const filteredPlugins = useMemo(() => {
    return ALL_PLUGINS.filter((p) => {
      const catOk = categoryFilter === "all" || p.category === categoryFilter;
      const q = searchQuery.toLowerCase().trim();
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        p.vendor.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [categoryFilter, searchQuery]);

  if (loading || !config) {
    return (
      <div className="bg-white border border-[#C3C4C7] p-8 text-center text-xs text-[#646970]">
        Loading WordPress &amp; Google Plugins Suite...
      </div>
    );
  }

  const activeCount = ALL_PLUGINS.filter((p) => config.pluginStates[p.id] !== false).length;

  return (
    <div className="space-y-5">
      <div className="border-b border-[#C3C4C7] pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-normal text-[#1D2327] flex items-center gap-2">
            <Puzzle className="w-6 h-6 text-[#2271B1]" /> Installed Plugins Suite ({activeCount}/{ALL_PLUGINS.length} Active)
          </h2>
          <p className="text-xs text-[#646970] mt-1">
            All 25 WordPress plugins implemented natively with real settings, live head-script injection, comment spam protection, ACF custom fields, CPT UI, cache purge, and module links.
          </p>
        </div>
        {activeConfigPanel && (
          <button
            type="button"
            onClick={() => setActiveConfigPanel(null)}
            className="flex items-center gap-1.5 border border-[#8C8F94] bg-white px-3 py-1.5 text-xs font-semibold rounded-sm cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to All 25 Plugins
          </button>
        )}
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs">
          {error}
        </div>
      )}

      {/* ─── DEDICATED LIVE CONFIGURATION PANELS ─── */}
      {activeConfigPanel === "site-kit" && (
        <div className="bg-white border border-[#C3C4C7] p-6 max-w-3xl space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-[#DCDCDE] pb-3">
            <Globe className="w-5 h-5 text-[#2271B1]" />
            <h3 className="text-base font-semibold text-[#1D2327]">Site Kit by Google — Live Settings</h3>
          </div>
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.siteKit.enabled}
              onChange={(e) => setConfig({ ...config, siteKit: { ...config.siteKit, enabled: e.target.checked } })}
            />
            Enable live Google Site Kit script injection into site &lt;head&gt;
          </label>
          <div>
            <label className="block font-medium mb-1">Google Analytics 4 (GA4) Measurement ID</label>
            <input
              type="text"
              value={config.siteKit.ga4MeasurementId}
              onChange={(e) => setConfig({ ...config, siteKit: { ...config.siteKit, ga4MeasurementId: e.target.value } })}
              placeholder="G-XXXXXXXXXX"
              className="w-full border border-[#8C8F94] px-3 py-2 font-mono rounded-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Google Search Console Verification Meta Content</label>
            <input
              type="text"
              value={config.siteKit.gscVerificationMeta}
              onChange={(e) => setConfig({ ...config, siteKit: { ...config.siteKit, gscVerificationMeta: e.target.value } })}
              placeholder="Paste content token from google-site-verification meta tag"
              className="w-full border border-[#8C8F94] px-3 py-2 font-mono rounded-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Google AdSense Publisher ID</label>
            <input
              type="text"
              value={config.siteKit.adsensePublisherId}
              onChange={(e) => setConfig({ ...config, siteKit: { ...config.siteKit, adsensePublisherId: e.target.value } })}
              placeholder="ca-pub-1234567890123456"
              className="w-full border border-[#8C8F94] px-3 py-2 font-mono rounded-sm"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => persistConfig(config, "Site Kit by Google settings saved & active.")}
            className="bg-[#2271B1] text-white font-semibold px-4 py-2 rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Save Site Kit Settings
          </button>
        </div>
      )}

      {activeConfigPanel === "onesignal" && (
        <div className="bg-white border border-[#C3C4C7] p-6 max-w-3xl space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-[#DCDCDE] pb-3">
            <Bell className="w-5 h-5 text-[#2271B1]" />
            <h3 className="text-base font-semibold text-[#1D2327]">OneSignal Push Notifications — Live SDK</h3>
          </div>
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={config.oneSignal.enabled}
              onChange={(e) => setConfig({ ...config, oneSignal: { ...config.oneSignal, enabled: e.target.checked } })}
            />
            Enable OneSignal Web Push SDK on all frontend pages
          </label>
          <div>
            <label className="block font-medium mb-1">OneSignal App ID (UUID)</label>
            <input
              type="text"
              value={config.oneSignal.appId}
              onChange={(e) => setConfig({ ...config, oneSignal: { ...config.oneSignal, appId: e.target.value } })}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="w-full border border-[#8C8F94] px-3 py-2 font-mono rounded-sm"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Browser Prompt Message</label>
            <input
              type="text"
              value={config.oneSignal.promptMessage}
              onChange={(e) => setConfig({ ...config, oneSignal: { ...config.oneSignal, promptMessage: e.target.value } })}
              className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => persistConfig(config, "OneSignal Web Push settings saved.")}
            className="bg-[#2271B1] text-white font-semibold px-4 py-2 rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Save OneSignal Settings
          </button>
        </div>
      )}

      {activeConfigPanel === "akismet" && (
        <div className="bg-white border border-[#C3C4C7] p-6 max-w-3xl space-y-5 text-xs">
          <div className="flex items-center justify-between border-b border-[#DCDCDE] pb-3">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-semibold text-[#1D2327]">Akismet Anti-spam Protection</h3>
            </div>
            <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono rounded-sm">
              Blocked / Held: {config.akismet.blockedCount}
            </span>
          </div>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={config.akismet.enabled}
                onChange={(e) => setConfig({ ...config, akismet: { ...config.akismet, enabled: e.target.checked } })}
              />
              Protection Active
            </label>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={config.akismet.autoHoldSuspicious}
                onChange={(e) => setConfig({ ...config, akismet: { ...config.akismet, autoHoldSuspicious: e.target.checked } })}
              />
              Auto-hold suspicious comments in Pending queue (uncheck to hard-reject)
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Max Allowed Links per Comment</label>
              <input
                type="number"
                min={0}
                max={10}
                value={config.akismet.blockLinksOver}
                onChange={(e) => setConfig({ ...config, akismet: { ...config.akismet, blockLinksOver: Number(e.target.value) } })}
                className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Rate Limit (comments / minute / IP)</label>
              <input
                type="number"
                min={1}
                max={60}
                value={config.akismet.rateLimitPerMinute}
                onChange={(e) => setConfig({ ...config, akismet: { ...config.akismet, rateLimitPerMinute: Number(e.target.value) } })}
                className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Blocked Spam Keywords (comma-separated)</label>
            <textarea
              rows={3}
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm font-mono text-[11px]"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              persistConfig(
                {
                  ...config,
                  akismet: {
                    ...config.akismet,
                    spamKeywords: keywordsText.split(",").map((k) => k.trim()).filter(Boolean),
                  },
                },
                "Akismet Anti-spam rules saved."
              )
            }
            className="bg-[#2271B1] text-white font-semibold px-4 py-2 rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Save Spam Rules
          </button>

          <div className="pt-4 border-t border-[#DCDCDE] space-y-2">
            <label className="block font-semibold text-[#1D2327]">Live Spam Filter Tester</label>
            <textarea
              rows={2}
              value={spamTestText}
              onChange={(e) => setSpamTestText(e.target.value)}
              className="w-full border border-[#C3C4C7] px-3 py-2 rounded-sm"
            />
            <button
              type="button"
              onClick={handleTestSpam}
              className="px-3 py-1.5 bg-[#1D2327] text-white rounded-sm font-semibold cursor-pointer"
            >
              Test Comment Against Akismet
            </button>
            {spamTestResult && (
              <div className={`p-3 border rounded-sm ${spamTestResult.isSpam ? "bg-red-50 border-red-300 text-red-800" : "bg-emerald-50 border-emerald-300 text-emerald-800"}`}>
                <strong>{spamTestResult.isSpam ? `FLAGGED AS SPAM (Score: ${spamTestResult.score})` : `CLEAN (Score: ${spamTestResult.score})`}</strong>
                {spamTestResult.reasons.length > 0 && (
                  <ul className="list-disc pl-4 mt-1">
                    {spamTestResult.reasons.map((r, idx) => <li key={idx}>{r}</li>)}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {activeConfigPanel === "litespeed-cache" && (
        <div className="bg-white border border-[#C3C4C7] p-6 max-w-3xl space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-[#DCDCDE] pb-3">
            <Zap className="w-5 h-5 text-amber-600" />
            <h3 className="text-base font-semibold text-[#1D2327]">LiteSpeed Cache &amp; Performance Optimizer</h3>
          </div>
          <p className="text-[#50575E]">
            Active Optimizations: <strong>Gzip Compression</strong>, <strong>Immutable Asset Headers</strong> (`/assets`, `/icons`, `/team`), <strong>Vite Code-Splitting</strong>, <strong>Lazy Route Views</strong>, and <strong>Prerendered HTML Snapshot</strong>.
          </p>
          <p className="text-[#646970] font-mono">
            Last Purged: {config.cache?.lastPurgedAt ? new Date(config.cache.lastPurgedAt).toLocaleString() : "Never"}
          </p>
          <button
            type="button"
            disabled={saving}
            onClick={handlePurgeCache}
            className="bg-[#2271B1] text-white font-semibold px-4 py-2 rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${saving ? "animate-spin" : ""}`} /> Purge All Cache
          </button>
        </div>
      )}

      {activeConfigPanel === "acf" && (
        <div className="bg-white border border-[#C3C4C7] p-6 max-w-4xl space-y-5 text-xs">
          <div className="border-b border-[#DCDCDE] pb-3">
            <h3 className="text-base font-semibold text-[#1D2327]">Advanced Custom Fields (ACF) Registry</h3>
            <p className="text-[#646970] mt-0.5">Define extra custom fields for Articles, Movie Calendar, or What to Watch entries.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-[#F6F7F7] p-3.5 border border-[#C3C4C7]">
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="Field Label (e.g. IMDb Rating)"
              className="border border-[#8C8F94] px-2.5 py-1.5 bg-white rounded-sm"
            />
            <input
              type="text"
              value={newFieldName}
              onChange={(e) => setNewFieldName(e.target.value)}
              placeholder="field_key (auto)"
              className="border border-[#8C8F94] px-2.5 py-1.5 bg-white font-mono rounded-sm"
            />
            <select
              value={newFieldType}
              onChange={(e) => setNewFieldType(e.target.value as CustomFieldDef["type"])}
              className="border border-[#8C8F94] px-2.5 py-1.5 bg-white rounded-sm"
            >
              <option value="text">Text</option>
              <option value="textarea">Textarea</option>
              <option value="url">URL</option>
              <option value="number">Number</option>
              <option value="date">Date</option>
            </select>
            <select
              value={newFieldTarget}
              onChange={(e) => setNewFieldTarget(e.target.value as CustomFieldDef["appliesTo"])}
              className="border border-[#8C8F94] px-2.5 py-1.5 bg-white rounded-sm"
            >
              <option value="article">Articles / Posts</option>
              <option value="movie">Movie Calendar</option>
              <option value="ott">What to Watch (OTT)</option>
            </select>
            <button
              type="button"
              onClick={handleAddCustomField}
              disabled={saving || !newFieldLabel.trim()}
              className="sm:col-span-4 bg-[#2271B1] text-white font-semibold px-3 py-1.5 rounded-sm inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" /> Add Custom Field
            </button>
          </div>
          <div className="border border-[#C3C4C7]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7]">
                <tr>
                  <th className="p-2.5">Label</th>
                  <th className="p-2.5">Key</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Applies To</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F1]">
                {config.customFields.length === 0 ? (
                  <tr><td colSpan={5} className="p-6 text-center text-[#646970]">No custom fields defined yet. Add one above.</td></tr>
                ) : (
                  config.customFields.map((f) => (
                    <tr key={f.id}>
                      <td className="p-2.5 font-semibold">{f.label}</td>
                      <td className="p-2.5 font-mono text-[#50575E]">{f.name}</td>
                      <td className="p-2.5 uppercase">{f.type}</td>
                      <td className="p-2.5 uppercase">{f.appliesTo}</td>
                      <td className="p-2.5 text-right">
                        <button type="button" onClick={() => handleDeleteCustomField(f.id)} className="text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer">
                          <Trash className="w-3 h-3" /> Delete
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

      {activeConfigPanel === "cpt-ui" && (
        <div className="bg-white border border-[#C3C4C7] p-6 max-w-4xl space-y-5 text-xs">
          <div className="border-b border-[#DCDCDE] pb-3">
            <h3 className="text-base font-semibold text-[#1D2327]">Custom Post Type UI (CPT UI)</h3>
            <p className="text-[#646970] mt-0.5">Built-in Post Types: News, Feature, Trade, Review Round Up, Editorial, Web Stories, Movie Calendar, What to Watch, Festivals &amp; Awards.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#F6F7F7] p-3.5 border border-[#C3C4C7]">
            <input
              type="text"
              value={newCptLabel}
              onChange={(e) => setNewCptLabel(e.target.value)}
              placeholder="Plural Label (e.g. Interviews)"
              className="border border-[#8C8F94] px-2.5 py-1.5 bg-white rounded-sm"
            />
            <input
              type="text"
              value={newCptSingular}
              onChange={(e) => setNewCptSingular(e.target.value)}
              placeholder="Singular Label (e.g. Interview)"
              className="border border-[#8C8F94] px-2.5 py-1.5 bg-white rounded-sm"
            />
            <input
              type="text"
              value={newCptSlug}
              onChange={(e) => setNewCptSlug(e.target.value)}
              placeholder="slug (auto)"
              className="border border-[#8C8F94] px-2.5 py-1.5 bg-white font-mono rounded-sm"
            />
            <input
              type="text"
              value={newCptDesc}
              onChange={(e) => setNewCptDesc(e.target.value)}
              placeholder="Description (optional)"
              className="sm:col-span-3 border border-[#8C8F94] px-2.5 py-1.5 bg-white rounded-sm"
            />
            <button
              type="button"
              onClick={handleAddCpt}
              disabled={saving || !newCptLabel.trim()}
              className="sm:col-span-3 bg-[#2271B1] text-white font-semibold px-3 py-1.5 rounded-sm inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" /> Register Custom Post Type
            </button>
          </div>
          <div className="border border-[#C3C4C7]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F7F7] border-b border-[#C3C4C7]">
                <tr>
                  <th className="p-2.5">Plural / Singular</th>
                  <th className="p-2.5">Slug</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F1]">
                {config.customPostTypes.length === 0 ? (
                  <tr><td colSpan={4} className="p-6 text-center text-[#646970]">No extra custom post types registered yet.</td></tr>
                ) : (
                  config.customPostTypes.map((c) => (
                    <tr key={c.id}>
                      <td className="p-2.5 font-semibold">{c.label} <span className="text-[#646970] font-normal">({c.singularLabel})</span></td>
                      <td className="p-2.5 font-mono text-[#50575E]">{c.slug}</td>
                      <td className="p-2.5 text-[#50575E]">{c.description || "—"}</td>
                      <td className="p-2.5 text-right">
                        <button type="button" onClick={() => handleDeleteCpt(c.id)} className="text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer">
                          <Trash className="w-3 h-3" /> Delete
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

      {/* ─── ALL 25 WORDPRESS PLUGINS GRID ─── */}
      {!activeConfigPanel && (
        <>
          <div className="bg-white border border-[#C3C4C7] p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryFilter(c.id)}
                  className={`px-2.5 py-1 text-xs rounded-sm cursor-pointer ${
                    categoryFilter === c.id
                      ? "bg-[#2271B1] text-white font-semibold"
                      : "bg-[#F6F7F7] border border-[#C3C4C7] text-[#50575E]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-64">
              <Search className="w-3.5 h-3.5 text-[#646970] absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search plugins..."
                className="w-full border border-[#8C8F94] pl-8 pr-3 py-1 text-xs rounded-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlugins.map((plugin) => {
              const isActive = config.pluginStates[plugin.id] !== false;
              const liveBadge =
                plugin.id === "web-stories" ? `${stats.webStories} Stories`
                  : plugin.id === "wp-polls" ? `${stats.polls} Polls`
                  : plugin.id === "pro-elements" ? `${stats.templates} Templates`
                  : plugin.id === "rank-math" ? `${stats.sitemapUrls} URLs`
                  : plugin.id === "jetpack" ? `${stats.todayViews} Views Today`
                  : plugin.id === "akismet" ? `${config.akismet.blockedCount} Blocked`
                  : plugin.id === "acf" ? `${config.customFields.length} Fields`
                  : plugin.id === "cpt-ui" ? `${config.customPostTypes.length} Custom CPTs`
                  : plugin.id === "site-kit" ? (config.siteKit.enabled ? "Connected" : "Setup Ready")
                  : plugin.id === "onesignal" ? (config.oneSignal.enabled && config.oneSignal.appId ? "Live SDK" : "Setup Ready")
                  : plugin.id === "related-posts" ? `${stats.ott} OTT Cards`
                  : isActive ? "Active" : "Inactive";

              return (
                <div
                  key={plugin.id}
                  className={`bg-white border p-4 flex flex-col justify-between gap-3 ${
                    isActive ? "border-[#C3C4C7]" : "border-[#DCDCDE] opacity-75"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#F0F6FC] text-[#2271B1] border border-[#2271B1]/20 rounded-sm">
                        {plugin.vendor} · v{plugin.version}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 border rounded-sm ${
                          isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-neutral-100 text-neutral-600 border-neutral-300"
                        }`}
                      >
                        {liveBadge}
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm text-[#1D2327]">{plugin.name}</h3>
                    <p className="text-xs text-[#646970] mt-1 leading-relaxed">{plugin.desc}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-[#F0F0F1]">
                    <button
                      type="button"
                      onClick={() => {
                        if (plugin.actionType === "config") {
                          setActiveConfigPanel(plugin.target);
                        } else if (plugin.target === "templates" && !isAdminOnly) {
                          onOpenTab("posts");
                        } else {
                          onOpenTab(plugin.target);
                        }
                      }}
                      className="flex-1 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm cursor-pointer inline-flex items-center justify-center gap-1"
                    >
                      <Settings className="w-3 h-3" /> {plugin.actionLabel}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleTogglePlugin(plugin.id)}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold border rounded-sm cursor-pointer ${
                        isActive
                          ? "border-[#8C8F94] bg-[#F6F7F7] text-[#50575E] hover:text-red-600"
                          : "border-emerald-500 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
