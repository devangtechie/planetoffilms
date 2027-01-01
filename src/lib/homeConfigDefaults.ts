// src/lib/homeConfigDefaults.ts
// Default Home Page content configuration and safe deep-merge helper.

import { BoxOfficeRegion, HomePageConfig } from "../types";

export const BOX_OFFICE_REGIONS: Array<{
  key: BoxOfficeRegion;
  label: string;
  localColLabel: string;
}> = [
  { key: "usa", label: "USA", localColLabel: "Domestic" },
  { key: "india", label: "India", localColLabel: "India Gross" },
  { key: "china", label: "China", localColLabel: "China Gross" },
  { key: "korea", label: "Korea", localColLabel: "Korea Gross" },
  { key: "uk", label: "UK", localColLabel: "UK Gross" },
];

export const DEFAULT_HOME_SECTION_ORDER = [
  "hero",
  "ticker",
  "highlights",
  "trending",
  "features",
  "boxOffice",
  "ott",
  "latest",
  "festivals",
  "hiddenGems",
  "webStories",
  "reviews",
  "analysis",
  "newsletter",
  "calendar",
];

export const HOME_SECTION_LABELS: Record<string, string> = {
  hero: "1. Hero Carousel Spotlight",
  ticker: "2. Live Wire Ticker Strip",
  highlights: "3. Curated Split Highlights (2 Cards)",
  trending: "4. Trending Content Modules & Hot Topics",
  features: "5. Feature Stories & Editor's Picks Carousel",
  boxOffice: "6. Box Office Leaderboard & Trade Pulse",
  ott: "7. What to Watch (OTT Releases)",
  latest: "8. The Latest Feed, Poll & Fast Wire",
  festivals: "9. Festivals & Awards Circuit",
  hiddenGems: "10. Hidden Gems Filmstrip Carousel",
  webStories: "11. Google Web Stories Carousel",
  reviews: "12. Review Roundups & Verdicts",
  analysis: "13. Review Round Up & Deconstructions",
  newsletter: "14. Weekly Newsletter Dispatch",
  calendar: "15. On the Global Horizon Calendar",
};

export const DEFAULT_HOME_CONFIG: HomePageConfig = {
  sectionOrder: [...DEFAULT_HOME_SECTION_ORDER],
  hero: {
    enabled: true,
    badgeLabel: "Top Story",
    readMoreLabel: "Read Top Story",
    autoAdvanceSec: 7,
    maxSlides: 5,
    pinnedArticleIds: [],
    customTitle: "",
    customSummary: "",
    customImage: "",
  },
  ticker: {
    enabled: true,
    label: "Live Wire",
    maxItems: 10,
    customItems: [],
  },
  highlights: {
    enabled: true,
    articleIds: [],
  },
  trending: {
    enabled: true,
    kicker: "High Velocity Readers' Choice",
    title: "Trending Content Modules",
    rightNote: "Updated Hourly Based on Reader Engagement",
    hotTopicsLabel: "Hot Topics:",
    hotTopics: [
      { tag: "#BoxOfficeRecord", page: "trade" },
      { tag: "#OscarsRace", page: "festivals-awards" },
      { tag: "#Cannes2026", page: "festivals-awards" },
      { tag: "#IMAXExclusive", page: "features" },
      { tag: "#A24Studio", page: "features" },
      { tag: "#HollywoodTrade", page: "trade" },
    ],
    maxItems: 6,
    pinnedArticleIds: [],
  },
  features: {
    enabled: true,
    kicker: "In-Depth Features & Essays",
    title: "Feature Stories & Editor's Picks",
    ctaLabel: "All Features",
    badgePrefix: "Pick",
    maxItems: 8,
    pinnedArticleIds: [],
  },
  boxOffice: {
    enabled: true,
    kicker: "Theatrical Intelligence & Metrics",
    title: "Box Office & Theatrical Pulse",
    subtitle: "Weekend grosses, studio distribution analysis, and worldwide theatrical tracking updated weekly.",
    ctaLabel: "Full Box Office Tracker & Wire",
    tableKicker: "Top 5 Weekend Estimates",
    tableSubtitle: "Domestic & Global Theatrical Ranking",
    tablePeriodBadge: "October 2026 Weekend",
    analysisHeading: "Industry Trade Analysis",
    analysisBadge: "Latest Dispatches",
    studioMarketShareTitle: "Studio Market Share (2025–26)",
    studioMarketShare: [
      { studio: "Warner Bros. Discovery", share: "24.2%", gross: "$1.42B" },
      { studio: "Universal Pictures", share: "21.8%", gross: "$1.28B" },
      { studio: "Walt Disney Studios", share: "19.5%", gross: "$1.14B" },
      { studio: "Sony Pictures", share: "12.3%", gross: "$720M" },
      { studio: "Paramount Pictures", share: "9.8%", gross: "$575M" },
      { studio: "Independent / A24 / Neon", share: "12.4%", gross: "$730M" },
    ],
    pinnedArticleIds: [],
    leaderboard: [
      {
        rank: 1,
        title: "Dune: Part Three",
        distributor: "Warner Bros. / Legendary",
        weekend: "$82.5M",
        domestic: "$245.8M",
        worldwide: "$612.4M",
        change: "+14%",
        isPositive: true,
      },
      {
        rank: 2,
        title: "Avengers: Doomsday",
        distributor: "Marvel Studios / Disney",
        weekend: "$68.2M",
        domestic: "$410.5M",
        worldwide: "$1,085.2M",
        change: "-28%",
        isPositive: false,
      },
      {
        rank: 3,
        title: "Ramayana: Part 1",
        distributor: "Namit Malhotra / Prime Focus",
        weekend: "$34.1M",
        domestic: "$72.0M",
        worldwide: "$198.5M",
        change: "NEW",
        isPositive: true,
      },
      {
        rank: 4,
        title: "Wife & Dog",
        distributor: "Guy Ritchie / Black Bear",
        weekend: "$19.4M",
        domestic: "$48.2M",
        worldwide: "$88.6M",
        change: "-18%",
        isPositive: false,
      },
      {
        rank: 5,
        title: "Mouthwashing: The Movie",
        distributor: "A24 / Neon",
        weekend: "$11.8M",
        domestic: "$26.4M",
        worldwide: "$41.2M",
        change: "NEW",
        isPositive: true,
      },
    ],
    regionalLeaderboards: {
      usa: [
        { rank: 1, title: "Dune: Part Three", distributor: "Warner Bros. / Legendary", weekend: "$82.5M", domestic: "$245.8M", worldwide: "$612.4M", change: "+14%", isPositive: true },
        { rank: 2, title: "Avengers: Doomsday", distributor: "Marvel Studios / Disney", weekend: "$68.2M", domestic: "$410.5M", worldwide: "$1,085.2M", change: "-28%", isPositive: false },
        { rank: 3, title: "Ramayana: Part 1", distributor: "Namit Malhotra / Prime Focus", weekend: "$34.1M", domestic: "$72.0M", worldwide: "$198.5M", change: "NEW", isPositive: true },
        { rank: 4, title: "Wife & Dog", distributor: "Guy Ritchie / Black Bear", weekend: "$19.4M", domestic: "$48.2M", worldwide: "$88.6M", change: "-18%", isPositive: false },
        { rank: 5, title: "Mouthwashing: The Movie", distributor: "A24 / Neon", weekend: "$11.8M", domestic: "$26.4M", worldwide: "$41.2M", change: "NEW", isPositive: true },
      ],
      india: [
        { rank: 1, title: "Ramayana: Part 1", distributor: "Prime Focus / Dharma", weekend: "₹142.0 Cr", domestic: "₹485.0 Cr", worldwide: "₹690.5 Cr", change: "+18%", isPositive: true },
        { rank: 2, title: "Pushpa: Chapter 3", distributor: "Mythri Movie Makers", weekend: "₹84.5 Cr", domestic: "₹318.2 Cr", worldwide: "₹445.0 Cr", change: "-14%", isPositive: false },
        { rank: 3, title: "Stree Returns", distributor: "Maddock Films", weekend: "₹46.2 Cr", domestic: "₹194.6 Cr", worldwide: "₹248.0 Cr", change: "+9%", isPositive: true },
        { rank: 4, title: "Dune: Part Three", distributor: "Warner Bros. India", weekend: "₹21.4 Cr", domestic: "₹68.5 Cr", worldwide: "$612.4M", change: "NEW", isPositive: true },
        { rank: 5, title: "Toxic: Goa Noir", distributor: "KVN Productions", weekend: "₹18.8 Cr", domestic: "₹92.1 Cr", worldwide: "₹124.3 Cr", change: "-22%", isPositive: false },
      ],
      china: [
        { rank: 1, title: "The Wandering Earth 3", distributor: "China Film Group", weekend: "¥412.0M", domestic: "¥1,680M", worldwide: "$264.0M", change: "+12%", isPositive: true },
        { rank: 2, title: "Ne Zha: Rebirth", distributor: "Beijing Enlight", weekend: "¥285.4M", domestic: "¥1,120M", worldwide: "$178.5M", change: "-16%", isPositive: false },
        { rank: 3, title: "Dune: Part Three", distributor: "Legendary / China Film", weekend: "¥134.8M", domestic: "¥420.5M", worldwide: "$612.4M", change: "NEW", isPositive: true },
        { rank: 4, title: "Creation of the Gods III", distributor: "Beijing Jingxi", weekend: "¥98.2M", domestic: "¥645.0M", worldwide: "$94.2M", change: "-24%", isPositive: false },
        { rank: 5, title: "Harbin Zero Hour", distributor: "Bona Film Group", weekend: "¥64.0M", domestic: "¥215.0M", worldwide: "$32.8M", change: "+6%", isPositive: true },
      ],
      korea: [
        { rank: 1, title: "No Other Choice", distributor: "CJ ENM / Moho Film", weekend: "₩9.4B", domestic: "₩34.8B", worldwide: "$48.2M", change: "+21%", isPositive: true },
        { rank: 2, title: "Harbin Circuit", distributor: "Showbox", weekend: "₩6.8B", domestic: "₩27.1B", worldwide: "$25.6M", change: "-12%", isPositive: false },
        { rank: 3, title: "Dune: Part Three", distributor: "Warner Bros. Korea", weekend: "₩5.2B", domestic: "₩18.4B", worldwide: "$612.4M", change: "NEW", isPositive: true },
        { rank: 4, title: "Exhuma: Origins", distributor: "Showbox Corp.", weekend: "₩3.9B", domestic: "₩41.5B", worldwide: "$38.9M", change: "-19%", isPositive: false },
        { rank: 5, title: "Seoul 1997", distributor: "Lotte Entertainment", weekend: "₩2.4B", domestic: "₩11.2B", worldwide: "$9.8M", change: "+7%", isPositive: true },
      ],
      uk: [
        { rank: 1, title: "Dune: Part Three", distributor: "Warner Bros. UK", weekend: "£11.6M", domestic: "£42.4M", worldwide: "$612.4M", change: "+8%", isPositive: true },
        { rank: 2, title: "28 Years Later: Part II", distributor: "Sony Pictures UK", weekend: "£8.4M", domestic: "£24.9M", worldwide: "$138.0M", change: "NEW", isPositive: true },
        { rank: 3, title: "Wife & Dog", distributor: "Black Bear / StudioCanal", weekend: "£5.2M", domestic: "£17.8M", worldwide: "$88.6M", change: "-15%", isPositive: false },
        { rank: 4, title: "Avengers: Doomsday", distributor: "Walt Disney UK", weekend: "£4.7M", domestic: "£58.1M", worldwide: "$1,085.2M", change: "-31%", isPositive: false },
        { rank: 5, title: "Hamnet", distributor: "Focus / Universal UK", weekend: "£2.9M", domestic: "£14.2M", worldwide: "$64.5M", change: "+11%", isPositive: true },
      ],
    },
  },
  ott: {
    enabled: true,
    kicker: "Streaming Intelligence",
    title: "What to Watch (OTT Releases)",
    subtitle: "Curated 2024–2026 releases & essential cinema streaming on Netflix, Prime Video, Apple TV+, MUBI, and Max.",
    ctaLabel: "All Releases",
    bannerText: "Latest Streaming Releases (2024–2026) & Digital Premieres",
    platforms: ["Netflix", "Prime Video", "Apple TV+", "MUBI", "Max"],
  },
  latest: {
    enabled: true,
    kicker: "Real-Time Journalism",
    title: "The Latest",
    ctaLabel: "All News",
    showCategoryFilters: true,
    showPollWidget: true,
    pollKicker: "Industry Consensus",
    pollBadge: "Active Poll",
    pollFooterCta: "View All Industry Polls & Historical Debates",
    showFastWire: true,
    fastWireTitle: "Fast Wire & Bulletins",
    fastWireCta: "All News",
    pinnedArticleIds: [],
    fastWireArticleIds: [],
  },
  festivals: {
    enabled: true,
    kicker: "Prestige Cinema Intelligence",
    title: "Festivals & Awards Circuit",
    subtitle: "Live dispatches, jury deliberations, red carpet exclusives, and gold statuette predictions from Cannes, Venice, Sundance, and the Academy Awards.",
    ctaLabel: "Full Awards & Festival Tracker",
    circuitsLabel: "Key Circuits:",
    pinnedArticleIds: [],
    circuits: [
      { label: "99th Academy Awards (Oscars)", tag: "oscars" },
      { label: "79th Festival de Cannes", tag: "cannes" },
      { label: "83rd Venice Biennale", tag: "venice" },
      { label: "Sundance 2027", tag: "sundance" },
      { label: "77th Berlinale", tag: "berlinale" },
      { label: "TIFF Toronto", tag: "tiff" },
    ],
  },
  hiddenGems: {
    enabled: true,
    kicker: "Curated Cinephile Selections",
    title: "Related Content: Hidden Gems & Overlooked Masterpieces",
    rightBadge: "Curated Archive",
    pinnedArticleIds: [],
  },
  webStories: {
    enabled: true,
    kicker: "Visual Micro-Cinema",
    title: "Google Web Stories",
    subtitle: "Tap-through visual micro-stories and cinema rankings optimized for mobile discovery.",
    ctaLabel: "All Web Stories",
  },
  reviews: {
    enabled: true,
    kicker: "Critical Consensus",
    title: "Review Roundups & Verdicts",
    ctaLabel: "All Reviews",
    pinnedArticleIds: [],
  },
  analysis: {
    enabled: true,
    title: "Review Round Up & Thematic Deconstructions",
    ctaLabel: "More Reviews & Verdicts",
    cardKicker: "Review Round Up",
    pinnedArticleIds: [],
  },
  newsletter: {
    enabled: true,
    kicker: "The Planet of Films Dispatch",
    title: "Independent Film Journalism, Delivered Weekly",
    description: "The Planet of Films Dispatch delivers rigorous box office metrics, festival dispatches from Cannes and Venice, and director deconstructions straight to your inbox.",
    bullets: [
      "Daily Wire & Red Carpet Reports",
      "Theatrical Box Office Intel",
      "Exclusive Director Essays",
    ],
    inputPlaceholder: "Enter your professional email address...",
    buttonLabel: "Subscribe Now",
    footnote: "Double opt-in verification. Zero spam. Unsubscribe at any time with one click.",
  },
  calendar: {
    enabled: true,
    kicker: "Theatrical Calendar · Upcoming 2026/2027",
    title: "On the Global Horizon",
    ctaLabel: "Movie Calendar",
    maxItems: 5,
  },
  customBanner: {
    enabled: false,
    kicker: "Editorial Spotlight",
    title: "Special Coverage Banner",
    subtitle: "Highlight a major festival, film retrospective, or partnership announcement across the homepage.",
    imageUrl: "",
    ctaLabel: "Explore Coverage",
    ctaUrl: "/features",
    theme: "gold",
    position: "top",
  },
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export function mergeHomeConfig(raw?: Partial<HomePageConfig> | null): HomePageConfig {
  const input = raw || {};
  const validOrder = Array.isArray(input.sectionOrder) && input.sectionOrder.length > 0
    ? [
        ...input.sectionOrder.filter((k) => DEFAULT_HOME_SECTION_ORDER.includes(k)),
        ...DEFAULT_HOME_SECTION_ORDER.filter((k) => !input.sectionOrder!.includes(k)),
      ]
    : [...DEFAULT_HOME_SECTION_ORDER];

  return {
    sectionOrder: validOrder,
    hero: { ...DEFAULT_HOME_CONFIG.hero, ...(input.hero || {}) },
    ticker: { ...DEFAULT_HOME_CONFIG.ticker, ...(input.ticker || {}) },
    highlights: { ...DEFAULT_HOME_CONFIG.highlights, ...(input.highlights || {}) },
    trending: {
      ...DEFAULT_HOME_CONFIG.trending,
      ...(input.trending || {}),
      hotTopics: Array.isArray(input.trending?.hotTopics)
        ? input.trending!.hotTopics
        : DEFAULT_HOME_CONFIG.trending.hotTopics,
    },
    features: { ...DEFAULT_HOME_CONFIG.features, ...(input.features || {}) },
    boxOffice: {
      ...DEFAULT_HOME_CONFIG.boxOffice,
      ...(input.boxOffice || {}),
      leaderboard: Array.isArray(input.boxOffice?.leaderboard)
        ? input.boxOffice!.leaderboard
        : DEFAULT_HOME_CONFIG.boxOffice.leaderboard,
      regionalLeaderboards: {
        usa: Array.isArray(input.boxOffice?.regionalLeaderboards?.usa)
          ? input.boxOffice!.regionalLeaderboards!.usa
          : Array.isArray(input.boxOffice?.leaderboard)
          ? input.boxOffice!.leaderboard
          : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards!.usa!,
        india: Array.isArray(input.boxOffice?.regionalLeaderboards?.india)
          ? input.boxOffice!.regionalLeaderboards!.india
          : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards!.india!,
        china: Array.isArray(input.boxOffice?.regionalLeaderboards?.china)
          ? input.boxOffice!.regionalLeaderboards!.china
          : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards!.china!,
        korea: Array.isArray(input.boxOffice?.regionalLeaderboards?.korea)
          ? input.boxOffice!.regionalLeaderboards!.korea
          : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards!.korea!,
        uk: Array.isArray(input.boxOffice?.regionalLeaderboards?.uk)
          ? input.boxOffice!.regionalLeaderboards!.uk
          : DEFAULT_HOME_CONFIG.boxOffice.regionalLeaderboards!.uk!,
      },
      studioMarketShareTitle:
        input.boxOffice?.studioMarketShareTitle || DEFAULT_HOME_CONFIG.boxOffice.studioMarketShareTitle,
      studioMarketShare:
        Array.isArray(input.boxOffice?.studioMarketShare) && input.boxOffice!.studioMarketShare.length > 0
          ? input.boxOffice!.studioMarketShare
          : DEFAULT_HOME_CONFIG.boxOffice.studioMarketShare,
    },
    ott: {
      ...DEFAULT_HOME_CONFIG.ott,
      ...(input.ott || {}),
      platforms: Array.isArray(input.ott?.platforms)
        ? input.ott!.platforms
        : DEFAULT_HOME_CONFIG.ott.platforms,
    },
    latest: { ...DEFAULT_HOME_CONFIG.latest, ...(input.latest || {}) },
    festivals: {
      ...DEFAULT_HOME_CONFIG.festivals,
      ...(input.festivals || {}),
      circuits: Array.isArray(input.festivals?.circuits)
        ? input.festivals!.circuits
        : DEFAULT_HOME_CONFIG.festivals.circuits,
    },
    hiddenGems: { ...DEFAULT_HOME_CONFIG.hiddenGems, ...(input.hiddenGems || {}) },
    webStories: { ...DEFAULT_HOME_CONFIG.webStories, ...(input.webStories || {}) },
    reviews: { ...DEFAULT_HOME_CONFIG.reviews, ...(input.reviews || {}) },
    analysis: { ...DEFAULT_HOME_CONFIG.analysis, ...(input.analysis || {}) },
    newsletter: {
      ...DEFAULT_HOME_CONFIG.newsletter,
      ...(input.newsletter || {}),
      bullets: Array.isArray(input.newsletter?.bullets)
        ? input.newsletter!.bullets
        : DEFAULT_HOME_CONFIG.newsletter.bullets,
    },
    calendar: { ...DEFAULT_HOME_CONFIG.calendar, ...(input.calendar || {}) },
    customBanner: { ...DEFAULT_HOME_CONFIG.customBanner, ...(input.customBanner || {}) },
    editorialPage: {
      kicker: input.editorialPage?.kicker || "Columns, Opinion Essays & Bureau Voices",
      title: input.editorialPage?.title || "Editorial",
      subtitle:
        input.editorialPage?.subtitle ||
        "Long-form critical essays, staff perspectives, and writer profiles from the Planet of Films editorial bureau.",
      sectionHeading: input.editorialPage?.sectionHeading || "Latest Editorial Dispatches",
      curatedArticleIds: Array.isArray(input.editorialPage?.curatedArticleIds)
        ? input.editorialPage!.curatedArticleIds
        : [],
      showAutoFallback: input.editorialPage?.showAutoFallback !== false,
    },
    festivalsPage: {
      spotlights: Array.isArray(input.festivalsPage?.spotlights)
        ? input.festivalsPage!.spotlights
        : [],
      circuitDispatchArticleIds: Array.isArray(input.festivalsPage?.circuitDispatchArticleIds)
        ? input.festivalsPage!.circuitDispatchArticleIds
        : [],
    },
    resolvedPinnedArticles: Array.isArray(input.resolvedPinnedArticles) ? input.resolvedPinnedArticles : undefined,
    updatedAt: input.updatedAt || DEFAULT_HOME_CONFIG.updatedAt,
  };
}
