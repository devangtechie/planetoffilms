// src/components/admin/WpWebStoryEditor.tsx
// Google Web Stories Studio (WordPress Plugin-Style 3-View Experience):
// 1. My Stories Dashboard (#/ — All / Drafts / Published, Search, Sort, Grid/List, Sync WP Stories, Duplicate/Preview/AMP/Delete)
// 2. Explore Templates Gallery (#/templates-gallery — Categorized Multi-Page Google Templates with Slide Carousel, See Details & Use Template)
// 3. 3-Pane Studio Editor (#page=<slideId> — Left Library [Media | Text | Themes | Layouts & Post Auto-Build],
//    Center Zoomable 9:16 Canvas + Bottom Page Filmstrip Bar, Right Inspector [Design | Document + AMP Checklist])

import React, { useMemo, useState } from "react";
import {
  Plus,
  Edit,
  Trash2,
  Eye,
  ArrowLeft,
  ArrowRight,
  Copy,
  Image as ImageIcon,
  Film,
  Save,
  ExternalLink,
  Sparkles,
  Search,
  LayoutGrid,
  List as ListIcon,
  Type,
  Palette,
  Layers,
  CheckCircle2,
  AlertCircle,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Sliders,
  FileText,
  Grid,
} from "lucide-react";
import { Article, WebStory, WebStorySlide } from "../../types";
import { uploadMedia } from "../../lib/api";
import { MEDIA_ACCEPT_ATTR } from "../../lib/mediaAccept";
import { GoogleStoryTemplate, WP_OFFICIAL_GOOGLE_TEMPLATES } from "../../lib/googleWebStoryTemplates";

interface MediaItem {
  filename: string;
  url: string;
  size: number;
  mtime: string;
}

interface WpWebStoryEditorProps {
  webStories: WebStory[];
  articles: Article[];
  mediaItems?: MediaItem[];
  onSaveStory: (story: Partial<WebStory>) => Promise<WebStory | null>;
  onDeleteStory: (id: string) => Promise<boolean>;
  onSyncWpStories?: () => Promise<{ success: boolean; imported: number; updated: number }>;
  onOpenMediaPicker: (onPicked: (url: string) => void) => void;
  onRefreshLibrary: () => Promise<void> | void;
  onPreviewStory: (story: WebStory) => void;
}

const POF_CINEMA_TEMPLATES: GoogleStoryTemplate[] = [
  {
    id: "gws_breaking_flash",
    name: "Breaking Entertainment Flash",
    category: "News & Breaking",
    createdBy: "Google Web Stories",
    description: "High-impact 3-page breaking announcement deck with dark cinematic gradient, key takeaways, and article CTA.",
    accentColor: "#B91C1C",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "BREAKING NEWS",
        heading: "Major Studio Announcement Headline",
        text: "Confirmed cast, director, and global theatrical release window revealed today.",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 5,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "lg",
        animation: "zoom-in",
        overlayOpacity: 85,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "KEY HIGHLIGHTS",
        heading: "What We Know So Far",
        text: "Principal photography begins this quarter ahead of an international festival premiere.",
        bgColor: "#141418",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "center-spotlight",
        textAlign: "center",
        fontSize: "md",
        animation: "fade-in",
        overlayOpacity: 78,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "READ FULL DISPATCH",
        heading: "Explore Complete Coverage",
        text: "Swipe up or tap below for full cast list, reactions, and release timeline.",
        ctaLabel: "Read Full Article",
        ctaUrl: "/",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 7,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-bottom",
        overlayOpacity: 85,
      },
    ],
  },
  {
    id: "gws_film_review",
    name: "Critic Film Review & Verdict",
    category: "Film Reviews",
    createdBy: "Google Editorial",
    description: "4-page critical review layout covering Premise, Performances, Craft & Star Rating Verdict.",
    accentColor: "#C5A059",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "FILM REVIEW",
        heading: "Film Title — Critic Review",
        text: "Directed by Filmmaker Name | Now Playing in Theatres",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 5,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "lg",
        animation: "fade-in",
        overlayOpacity: 82,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "PERFORMANCES",
        heading: "Commanding Lead Performances",
        text: "Nuanced screen presence carries even the quietest dramatic sequences effortlessly.",
        bgColor: "#18181B",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "quote-editorial",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-left",
        overlayOpacity: 80,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "VISUAL CRAFT",
        heading: "Aesthetic Brilliance & Score",
        text: "Breathtaking cinematography paired with an evocative orchestral soundtrack.",
        bgColor: "#121216",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "top-headline",
        textAlign: "left",
        fontSize: "md",
        animation: "fade-in",
        overlayOpacity: 75,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "POF VERDICT · ★★★★☆",
        heading: "4.0 / 5 — Big-Screen Must Watch",
        text: "Visually arresting and emotionally resonant theatrical filmmaking.",
        ctaLabel: "Read Full Review",
        ctaUrl: "/features",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 7,
        layout: "center-spotlight",
        textAlign: "center",
        fontSize: "lg",
        animation: "zoom-in",
        overlayOpacity: 85,
      },
    ],
  },
  {
    id: "gws_box_office",
    name: "Box Office Weekend Countdown",
    category: "Box Office",
    createdBy: "Google Trade Deck",
    description: "Top-grossing weekend chart visual deck tailored for USA, India, China, Korea & UK circuits.",
    accentColor: "#059669",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "GLOBAL BOX OFFICE",
        heading: "Weekend Box Office Chart",
        text: "How the biggest theatrical releases performed across worldwide territories.",
        bgColor: "#0B1215",
        textColor: "#FFFFFF",
        durationSec: 5,
        layout: "top-headline",
        textAlign: "left",
        fontSize: "lg",
        animation: "fade-in",
        overlayOpacity: 80,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "#1 WORLDWIDE",
        heading: "$100M+ Opening Milestone",
        text: "Fueled by strong Saturday walk-ups and IMAX premium large-format screens.",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "center-spotlight",
        textAlign: "center",
        fontSize: "lg",
        animation: "zoom-in",
        overlayOpacity: 82,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "TRADE ANALYSIS",
        heading: "Circuit-by-Circuit Numbers",
        text: "Explore verified collections across North America, India, China, Korea & UK.",
        ctaLabel: "Open Box Office Hub",
        ctaUrl: "/trade",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 7,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-bottom",
        overlayOpacity: 85,
      },
    ],
  },
  {
    id: "gws_festival_carpet",
    name: "Festival & Red Carpet Lookbook",
    category: "Festivals & Awards",
    createdBy: "Google Web Stories",
    description: "Prestige coverage deck for Cannes, Venice, TIFF, Sundance, BIFF, and Academy Awards.",
    accentColor: "#7C3AED",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "WORLD PREMIERE",
        heading: "Standing Ovation at Festival Gala",
        text: "Inside the Gala Screening & Red Carpet Arrivals.",
        bgColor: "#140D1F",
        textColor: "#FFFFFF",
        durationSec: 5,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "lg",
        animation: "fade-in",
        overlayOpacity: 78,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "CRITICS QUOTE",
        heading: "Frontrunner for Palme d'Or / Oscar",
        text: "Jury and press hail the screenplay, editing, and breakout lead performance.",
        ctaLabel: "Explore Festivals",
        ctaUrl: "/festivals-awards",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "quote-editorial",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-bottom",
        overlayOpacity: 82,
      },
    ],
  },
  {
    id: "gws_top10_list",
    name: "Ranked Top 5 / Top 10 Listicle",
    category: "Entertainment & Lists",
    createdBy: "Google Templates",
    description: "Clean numbered countdown story perfect for Best Performances, Directors, or Cult Classics.",
    accentColor: "#DB2777",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "RANKED COUNTDOWN",
        heading: "Top Movies of the Year Ranked",
        text: "From hidden festival discoveries to towering global spectacles.",
        bgColor: "#180E18",
        textColor: "#FFFFFF",
        durationSec: 5,
        layout: "center-spotlight",
        textAlign: "center",
        fontSize: "lg",
        animation: "zoom-in",
        overlayOpacity: 80,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "#3 & #2 PICKS",
        heading: "Audience & Critic Favorites",
        text: "Breakout performances and unforgettable visual sequences.",
        bgColor: "#111115",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-left",
        overlayOpacity: 80,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "#1 TOP PICK",
        heading: "The Definitive Must-Watch",
        text: "Tap below to read the full ranked list and streaming guide.",
        ctaLabel: "See Full List",
        ctaUrl: "/features",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 7,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-bottom",
        overlayOpacity: 84,
      },
    ],
  },
  {
    id: "gws_biography",
    name: "Filmmaker & Star Spotlight",
    category: "Celebrity & Trivia",
    createdBy: "Google Web Stories",
    description: "Portrait-first visual biography tracing breakthroughs, iconic scenes, and upcoming slate.",
    accentColor: "#2563EB",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "ARTIST SPOTLIGHT",
        heading: "The Evolution of a Modern Icon",
        text: "Defining milestones from indie breakthrough to global stardom.",
        bgColor: "#0F172A",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "lg",
        animation: "fade-in",
        overlayOpacity: 80,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "UPCOMING SLATE",
        heading: "Next Big-Screen Projects",
        text: "Track confirmed release dates in our global Movie Calendar.",
        ctaLabel: "Open Calendar",
        ctaUrl: "/movie-calendar",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-bottom",
        overlayOpacity: 82,
      },
    ],
  },
  {
    id: "gws_trivia_quiz",
    name: "Cinema Trivia & Easter Eggs",
    category: "Celebrity & Trivia",
    createdBy: "Google Discover",
    description: "High-retention trivia & secret details reveal story crafted for Google Discover clicks.",
    accentColor: "#EA580C",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "CINEMA TRIVIA",
        heading: "Did You Spot This Hidden Detail?",
        text: "Swipe right to uncover on-set secrets audiences missed on first watch.",
        bgColor: "#1A120B",
        textColor: "#FFFFFF",
        durationSec: 5,
        layout: "top-headline",
        textAlign: "center",
        fontSize: "lg",
        animation: "zoom-in",
        overlayOpacity: 80,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "THE REVEAL",
        heading: "Filmed Practically On Location",
        text: "Months of architectural location scouting replaced CGI backdrops.",
        ctaLabel: "Read Analysis",
        ctaUrl: "/movie-analysis",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 7,
        layout: "center-spotlight",
        textAlign: "center",
        fontSize: "md",
        animation: "fade-in",
        overlayOpacity: 84,
      },
    ],
  },
  {
    id: "gws_ott_guide",
    name: "This Friday OTT Watchlist",
    category: "OTT & Streaming",
    createdBy: "Google Templates",
    description: "Weekend streaming guide highlighting Netflix, Prime Video, Apple TV+, & Disney+ premieres.",
    accentColor: "#0D9488",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "THIS FRIDAY",
        heading: "5 Must-Watch Streaming Premieres",
        text: "Handpicked OTT & theatrical picks selected by Planet of Films editors.",
        bgColor: "#0A1A1A",
        textColor: "#FFFFFF",
        durationSec: 5,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "lg",
        animation: "fade-in",
        overlayOpacity: 80,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "EDITOR'S TOP PICK",
        heading: "Streaming Worldwide This Weekend",
        text: "Acclaimed cinematography, gripping pace, and standout ensemble cast.",
        ctaLabel: "What to Watch",
        ctaUrl: "/what-to-watch",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "bottom-card",
        textAlign: "left",
        fontSize: "md",
        animation: "fly-in-bottom",
        overlayOpacity: 82,
      },
    ],
  },
  {
    id: "gws_photo_essay",
    name: "Minimal Visual Photo Story",
    category: "Entertainment & Lists",
    createdBy: "Google Web Stories",
    description: "Full-bleed visual photography layout with subtle bottom captions and breathing space.",
    accentColor: "#4F46E5",
    slides: [
      {
        imageUrl: "/movie_collage.png",
        kicker: "IN FRAMES",
        heading: "Behind the Camera",
        text: "Clean edge-to-edge composition letting stills speak first.",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "minimal-caption",
        textAlign: "left",
        fontSize: "sm",
        animation: "fade-in",
        overlayOpacity: 60,
      },
      {
        imageUrl: "/movie_collage.png",
        kicker: "GALLERY",
        heading: "Final Frame",
        text: "Curated archival visual gallery on Planet of Films.",
        ctaLabel: "Explore Features",
        ctaUrl: "/features",
        bgColor: "#0E0E0E",
        textColor: "#FFFFFF",
        durationSec: 6,
        layout: "minimal-caption",
        textAlign: "left",
        fontSize: "sm",
        animation: "zoom-in",
        overlayOpacity: 65,
      },
    ],
  },
];

const GOOGLE_WEB_STORY_TEMPLATES: GoogleStoryTemplate[] = [
  ...POF_CINEMA_TEMPLATES,
  ...WP_OFFICIAL_GOOGLE_TEMPLATES,
];

const TEXT_STYLE_PRESETS: Array<{
  name: string;
  sample: string;
  patch: Partial<WebStorySlide>;
}> = [
  {
    name: "Hero Display Headline",
    sample: "Bold Large Cover Title",
    patch: { layout: "bottom-card", fontSize: "lg", textAlign: "left", animation: "zoom-in" },
  },
  {
    name: "Center Spotlight Card",
    sample: "Centered Feature Typography",
    patch: { layout: "center-spotlight", fontSize: "lg", textAlign: "center", animation: "fade-in" },
  },
  {
    name: "Editorial Pull-Quote",
    sample: "Italic Gold-Bordered Quote",
    patch: { layout: "quote-editorial", fontSize: "md", textAlign: "left", kicker: "QUOTE" },
  },
  {
    name: "Top News Headline",
    sample: "Top-Anchored Breaking Title",
    patch: { layout: "top-headline", fontSize: "md", textAlign: "left", kicker: "BREAKING" },
  },
  {
    name: "Minimal Photo Caption",
    sample: "Subtle Caption Bottom-Left",
    patch: { layout: "minimal-caption", fontSize: "sm", textAlign: "left", overlayOpacity: 60 },
  },
];

const COLOR_THEMES: Array<{ name: string; bg: string; text: string; scrim: number }> = [
  { name: "Obsidian Gold", bg: "#0E0E0E", text: "#FFFFFF", scrim: 80 },
  { name: "Breaking Crimson", bg: "#1F0909", text: "#FFFFFF", scrim: 84 },
  { name: "Festival Violet", bg: "#140D1F", text: "#FFFFFF", scrim: 78 },
  { name: "Trade Emerald", bg: "#071813", text: "#FFFFFF", scrim: 80 },
  { name: "Midnight Blue", bg: "#0B1324", text: "#FFFFFF", scrim: 76 },
  { name: "Light Paper", bg: "#FAF8F5", text: "#111111", scrim: 25 },
];

function createBlankSlide(index: number): WebStorySlide {
  const uid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `slide_${Date.now()}_${index}`;
  return {
    id: uid,
    imageUrl: "",
    kicker: index === 0 ? "COVER STORY" : `SLIDE ${index + 1}`,
    heading: index === 0 ? "Story Cover Headline" : "Next Key Highlight",
    text: "",
    ctaLabel: "",
    ctaUrl: "",
    bgColor: "#0E0E0E",
    textColor: "#FFFFFF",
    durationSec: 6,
    layout: "bottom-card",
    textAlign: "left",
    fontSize: index === 0 ? "lg" : "md",
    animation: "fade-in",
    overlayOpacity: 80,
  };
}

export default function WpWebStoryEditor({
  webStories,
  articles,
  mediaItems = [],
  onSaveStory,
  onDeleteStory,
  onSyncWpStories,
  onOpenMediaPicker,
  onRefreshLibrary,
  onPreviewStory,
}: WpWebStoryEditorProps) {
  // 3 Plugin Routes matching Google Web Stories for WordPress:
  // dashboard (#/), templates (#/templates-gallery), editor (#page=<id>)
  const [studioRoute, setStudioRoute] = useState<"dashboard" | "templates" | "editor">("dashboard");
  const [editingStory, setEditingStory] = useState<Partial<WebStory> | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  // Dashboard filters
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "title" | "slides">("newest");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");

  // Templates Gallery state
  const [tplCategory, setTplCategory] = useState<string>("All");
  const [tplSearch, setTplSearch] = useState("");
  const [tplSlideIdx, setTplSlideIdx] = useState<Record<string, number>>({});
  const [detailTemplate, setDetailTemplate] = useState<GoogleStoryTemplate | null>(null);

  // Studio 3-Pane Editor UI state
  const [leftTab, setLeftTab] = useState<"media" | "text" | "styles" | "layouts">("media");
  const [rightTab, setRightTab] = useState<"design" | "document">("design");
  const [stageZoom, setStageZoom] = useState<75 | 100 | 115>(100);
  const [showSafeGuides, setShowSafeGuides] = useState(false);

  // Async state
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingWp, setIsSyncingWp] = useState(false);
  const [isUploadingImg, setIsUploadingImg] = useState(false);
  const [articleTemplateId, setArticleTemplateId] = useState("");
  const [articleSearch, setArticleSearch] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const openEditorWithStory = (story: Partial<WebStory>) => {
    setErrorMessage("");
    setStatusMessage("");
    const safeSlides =
      story.slides && story.slides.length > 0
        ? story.slides.map((s, idx) => ({ ...createBlankSlide(idx), ...s, id: s.id || createBlankSlide(idx).id }))
        : [createBlankSlide(0), createBlankSlide(1)];
    setEditingStory({ ...story, slides: safeSlides });
    setActiveSlideIdx(0);
    setStudioRoute("editor");
  };

  const startNewStory = () => {
    openEditorWithStory({
      title: "",
      slug: "",
      posterUrl: "",
      link: "",
      publisherName: "Planet of Films",
      status: "published",
      slides: [createBlankSlide(0), createBlankSlide(1)],
    });
  };

  const startEditStory = (story: WebStory) => {
    openEditorWithStory(story);
  };

  const duplicateExistingStory = async (story: WebStory) => {
    setErrorMessage("");
    try {
      const saved = await onSaveStory({
        title: `${story.title} (Copy)`,
        posterUrl: story.posterUrl,
        publisherName: story.publisherName || "Planet of Films",
        status: "draft",
        slides: (story.slides && story.slides.length > 0 ? story.slides : [createBlankSlide(0)]).map((s, i) => ({
          ...s,
          id: createBlankSlide(i).id,
        })),
      });
      if (saved) {
        setStatusMessage(`Duplicated "${story.title}" as draft.`);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to duplicate Web Story.");
    }
  };

  const startFromGoogleTemplate = (tpl: GoogleStoryTemplate) => {
    const stampedSlides: WebStorySlide[] = tpl.slides.map((sl, i) => ({
      ...createBlankSlide(i),
      ...sl,
    }));
    openEditorWithStory({
      title: tpl.name,
      slug: "",
      posterUrl: stampedSlides[0]?.imageUrl || "/movie_collage.png",
      link: "",
      publisherName: "Planet of Films",
      status: "published",
      slides: stampedSlides,
    });
    setDetailTemplate(null);
  };

  const applyGoogleTemplateToOpenStory = (tplId: string) => {
    const tpl = GOOGLE_WEB_STORY_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl || !editingStory) return;
    const stampedSlides: WebStorySlide[] = tpl.slides.map((sl, i) => ({
      ...createBlankSlide(i),
      ...sl,
    }));
    setEditingStory((prev) =>
      prev
        ? {
            ...prev,
            posterUrl: prev.posterUrl || stampedSlides[0]?.imageUrl || "/movie_collage.png",
            slides: stampedSlides,
          }
        : prev
    );
    setActiveSlideIdx(0);
  };

  const handleDirectUpload = async (file: File | null, onUrl: (url: string) => void) => {
    if (!file) return;
    setIsUploadingImg(true);
    setErrorMessage("");
    const reader = new FileReader();
    reader.onerror = () => {
      setIsUploadingImg(false);
      setErrorMessage("Could not read selected image file.");
    };
    reader.onload = async () => {
      try {
        const res = await uploadMedia(String(reader.result || ""), file.name);
        if (res && res.url) {
          onUrl(res.url);
          await onRefreshLibrary();
        } else {
          setErrorMessage(res?.error || "Image upload failed.");
        }
      } catch (err: any) {
        setErrorMessage(err?.message || "Image upload failed.");
      } finally {
        setIsUploadingImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const autoFillFromArticle = (articleId: string) => {
    const art = articles.find((a) => a.id === articleId);
    if (!art || !editingStory) return;

    const plainText = String(art.content || art.summary || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const sentences = plainText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20);

    const newSlides: WebStorySlide[] = [
      {
        ...createBlankSlide(0),
        imageUrl: art.image || "",
        kicker: (art.subcategory || art.category || "Cinema").toUpperCase(),
        heading: art.title,
        text: art.summary ? art.summary.slice(0, 140) : "",
        durationSec: 6,
      },
      {
        ...createBlankSlide(1),
        imageUrl: art.image || "",
        kicker: "KEY INSIGHT",
        heading: "Story Highlights",
        text: sentences[0]?.slice(0, 180) || art.summary || "",
        layout: "center-spotlight",
        textAlign: "center",
        durationSec: 6,
      },
      {
        ...createBlankSlide(2),
        imageUrl: art.image || "",
        kicker: "FULL STORY",
        heading: "Continue Reading on Planet of Films",
        text: sentences[1]?.slice(0, 150) || "Tap below to open the complete editorial article.",
        ctaLabel: "Read Full Article",
        ctaUrl: `/${art.category}/${art.slug}`,
        layout: "bottom-card",
        durationSec: 7,
      },
    ];

    setEditingStory((prev) =>
      prev
        ? {
            ...prev,
            title: prev.title || art.title,
            posterUrl: prev.posterUrl || art.image || "",
            slides: newSlides,
          }
        : prev
    );
    setActiveSlideIdx(0);
    setArticleTemplateId("");
  };

  // Filtered stories for Dashboard view
  const filteredStories = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = webStories.filter((s) => {
      const st = s.status || "published";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.slug.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sortBy === "title") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === "slides") return [...list].sort((a, b) => (b.slides?.length || 1) - (a.slides?.length || 1));
    return [...list].sort(
      (a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
    );
  }, [webStories, statusFilter, searchQuery, sortBy]);

  const templateCategories = useMemo(
    () => ["All", ...Array.from(new Set(GOOGLE_WEB_STORY_TEMPLATES.map((t) => t.category)))],
    []
  );

  const filteredTemplates = useMemo(() => {
    const q = tplSearch.toLowerCase().trim();
    return GOOGLE_WEB_STORY_TEMPLATES.filter((t) => {
      if (tplCategory !== "All" && t.category !== tplCategory) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tplCategory, tplSearch]);

  const publishedCount = webStories.filter((s) => (s.status || "published") === "published").length;
  const draftCount = webStories.filter((s) => s.status === "draft").length;

  // ───────────────────────────────────────────────────────────────
  // VIEW 1 & 2: GOOGLE WEB STORIES DASHBOARD (#/ & #/templates-gallery)
  // ───────────────────────────────────────────────────────────────
  if (studioRoute !== "editor" || !editingStory) {
    return (
      <div className="space-y-5">
        {/* Plugin Top Bar matching Google Web Stories WP Plugin */}
        <div className="bg-white border border-[#C3C4C7] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-gradient-to-tr from-[#4285F4] via-[#DB4437] to-[#F4B400] flex items-center justify-center text-white font-bold text-sm shadow-xs">
                S
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1D2327] leading-tight">Web Stories</h2>
                <span className="text-[10px] text-[#646970] font-mono">
                  {studioRoute === "templates" ? "#/templates-gallery" : "#/dashboard"} · AMP Studio
                </span>
              </div>
            </div>

            <nav className="flex items-center gap-1 border border-[#DCDCDE] rounded-sm p-0.5 bg-[#F6F7F7] text-xs">
              <button
                type="button"
                onClick={() => setStudioRoute("dashboard")}
                className={`px-3 py-1.5 rounded-sm font-semibold cursor-pointer ${
                  studioRoute === "dashboard" ? "bg-white text-[#2271B1] shadow-xs" : "text-[#50575E] hover:text-[#1D2327]"
                }`}
              >
                My Stories ({webStories.length})
              </button>
              <button
                type="button"
                onClick={() => setStudioRoute("templates")}
                className={`px-3 py-1.5 rounded-sm font-semibold cursor-pointer ${
                  studioRoute === "templates" ? "bg-white text-[#2271B1] shadow-xs" : "text-[#50575E] hover:text-[#1D2327]"
                }`}
              >
                Explore Templates ({GOOGLE_WEB_STORY_TEMPLATES.length})
              </button>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSyncWpStories && (
              <button
                type="button"
                disabled={isSyncingWp}
                onClick={async () => {
                  setIsSyncingWp(true);
                  setErrorMessage("");
                  setStatusMessage("");
                  try {
                    const res = await onSyncWpStories();
                    setStatusMessage(
                      `Synced WordPress Web Stories: ${res.imported} imported, ${res.updated} slides hydrated.`
                    );
                  } catch (err: any) {
                    setErrorMessage(err?.message || "Could not sync WordPress Web Stories.");
                  } finally {
                    setIsSyncingWp(false);
                  }
                }}
                className="px-3 py-2 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-xs font-medium text-[#1D2327] rounded-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingWp ? "animate-spin" : ""}`} />
                {isSyncingWp ? "Syncing..." : "Sync WP Stories"}
              </button>
            )}
            <button
              type="button"
              onClick={startNewStory}
              className="flex items-center gap-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white px-4 py-2 text-xs font-semibold rounded-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Create New Story
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-3.5 py-2 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* VIEW 2: GOOGLE TEMPLATES GALLERY (#/templates-gallery) */}
        {studioRoute === "templates" ? (
          <div className="space-y-4">
            <div className="bg-white border border-[#C3C4C7] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {templateCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTplCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-sm border cursor-pointer ${
                      tplCategory === cat
                        ? "bg-[#2271B1] text-white border-[#2271B1]"
                        : "bg-[#F6F7F7] text-[#1D2327] border-[#DCDCDE] hover:bg-white"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-[#646970] absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={tplSearch}
                  onChange={(e) => setTplSearch(e.target.value)}
                  placeholder="Search templates..."
                  className="w-full pl-8 pr-3 py-1.5 border border-[#8C8F94] rounded-sm text-xs bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredTemplates.map((tpl) => {
                const sIdx = Math.min(tplSlideIdx[tpl.id] || 0, tpl.slides.length - 1);
                const previewSlide = tpl.slides[sIdx];
                return (
                  <div
                    key={tpl.id}
                    className="bg-white border border-[#C3C4C7] rounded-sm overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition"
                  >
                    {/* Live Multi-Slide Preview Stage inside Gallery Card */}
                    <div
                      className="relative aspect-[9/16] bg-[#0E0E0E] overflow-hidden flex flex-col justify-between group"
                      style={{ backgroundColor: previewSlide.bgColor || "#0E0E0E" }}
                    >
                      {previewSlide.imageUrl && (
                        <img
                          src={previewSlide.imageUrl}
                          alt={tpl.name}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = "/movie_collage.png";
                          }}
                          className="absolute inset-0 w-full h-full object-cover opacity-85"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/50" />

                      {/* Slide progress */}
                      <div className="relative z-10 p-2.5 flex gap-1">
                        {tpl.slides.map((_, idx) => (
                          <div key={idx} className="h-1 flex-1 bg-white/25 rounded-full overflow-hidden">
                            <div className={`h-full bg-[#C5A059] ${idx === sIdx ? "w-full" : "w-0"}`} />
                          </div>
                        ))}
                      </div>

                      {/* Prev/Next mini buttons to flip template pages */}
                      <button
                        type="button"
                        onClick={() =>
                          setTplSlideIdx((p) => ({
                            ...p,
                            [tpl.id]: sIdx > 0 ? sIdx - 1 : tpl.slides.length - 1,
                          }))
                        }
                        title="Previous sample page"
                        className="absolute left-1.5 top-1/2 -translate-y-1/2 z-20 p-1 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setTplSlideIdx((p) => ({
                            ...p,
                            [tpl.id]: (sIdx + 1) % tpl.slides.length,
                          }))
                        }
                        title="Next sample page"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 z-20 p-1 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      <div className="relative z-10 p-4 text-white space-y-1.5">
                        <span
                          className="inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-sm"
                          style={{ backgroundColor: tpl.accentColor }}
                        >
                          {previewSlide.kicker || tpl.category}
                        </span>
                        <h4 className="font-display font-bold text-base leading-snug line-clamp-2">
                          {previewSlide.heading}
                        </h4>
                        {previewSlide.text && (
                          <p className="text-[11px] text-white/80 line-clamp-2">{previewSlide.text}</p>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2.5 bg-white border-t border-[#DCDCDE]">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[10px] text-[#646970]">
                          <span>{tpl.createdBy}</span>
                          <span>Page {sIdx + 1}/{tpl.slides.length}</span>
                        </div>
                        <h3 className="font-semibold text-sm text-[#1D2327] mt-0.5">{tpl.name}</h3>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startFromGoogleTemplate(tpl)}
                          className="flex-1 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm cursor-pointer"
                        >
                          Use Template
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailTemplate(tpl)}
                          className="px-2.5 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-xs text-[#1D2327] rounded-sm cursor-pointer"
                        >
                          See Details
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {detailTemplate && (
              <div
                className="fixed inset-0 z-[75] bg-black/75 flex items-center justify-center p-4"
                onClick={() => setDetailTemplate(null)}
              >
                <div
                  className="bg-white max-w-2xl w-full rounded-sm border border-[#C3C4C7] shadow-2xl p-6 space-y-4 text-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-[#DCDCDE] pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#2271B1]">{detailTemplate.category}</span>
                      <h3 className="text-lg font-bold text-[#1D2327]">{detailTemplate.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDetailTemplate(null)}
                      className="px-3 py-1 border border-[#8C8F94] rounded-sm cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-[#50575E] text-sm">{detailTemplate.description}</p>
                  <div className="grid grid-cols-3 gap-3">
                    {detailTemplate.slides.map((sl, i) => (
                      <div key={i} className="border border-[#DCDCDE] p-2.5 bg-[#F9FAFB] rounded-sm space-y-1">
                        <div className="font-mono text-[10px] text-[#646970]">
                          Page #{i + 1} · {sl.layout}
                        </div>
                        <div className="font-semibold text-[#1D2327] line-clamp-2">{sl.heading}</div>
                        <div className="text-[11px] text-[#50575E] line-clamp-2">{sl.text}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2 pt-3 border-t border-[#DCDCDE]">
                    <button
                      type="button"
                      onClick={() => startFromGoogleTemplate(detailTemplate)}
                      className="px-5 py-2 bg-[#2271B1] hover:bg-[#135E96] text-white font-semibold rounded-sm cursor-pointer"
                    >
                      Use This Template in Studio
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* VIEW 1: MY STORIES DASHBOARD (#/) */
          <div className="space-y-4">
            <div className="bg-white border border-[#C3C4C7] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                {[
                  { k: "all" as const, label: `All Stories (${webStories.length})` },
                  { k: "published" as const, label: `Published (${publishedCount})` },
                  { k: "draft" as const, label: `Drafts (${draftCount})` },
                ].map((tab) => (
                  <button
                    key={tab.k}
                    type="button"
                    onClick={() => setStatusFilter(tab.k)}
                    className={`px-3 py-1.5 rounded-sm font-semibold cursor-pointer ${
                      statusFilter === tab.k
                        ? "bg-[#2271B1] text-white"
                        : "bg-[#F6F7F7] text-[#1D2327] hover:bg-[#EAECEC]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#646970] absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Web Stories..."
                    className="pl-8 pr-3 py-1.5 border border-[#8C8F94] rounded-sm bg-white w-48"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="title">Sort: Title A-Z</option>
                  <option value="slides">Sort: Most Slides</option>
                </select>
                <div className="flex border border-[#8C8F94] rounded-sm overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewLayout("grid")}
                    className={`p-1.5 cursor-pointer ${viewLayout === "grid" ? "bg-[#2271B1] text-white" : "bg-white"}`}
                    title="Grid view"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewLayout("list")}
                    className={`p-1.5 border-l border-[#8C8F94] cursor-pointer ${viewLayout === "list" ? "bg-[#2271B1] text-white" : "bg-white"}`}
                    title="List view"
                  >
                    <ListIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {filteredStories.length === 0 ? (
              <div className="bg-white border border-[#C3C4C7] p-10 text-center space-y-3 text-xs text-[#646970]">
                <p>No Web Stories match this view yet.</p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStudioRoute("templates")}
                    className="px-4 py-2 border border-[#2271B1] text-[#2271B1] font-semibold rounded-sm cursor-pointer"
                  >
                    Browse Google Templates Gallery
                  </button>
                  <button
                    type="button"
                    onClick={startNewStory}
                    className="px-4 py-2 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer"
                  >
                    Create Blank Story
                  </button>
                </div>
              </div>
            ) : viewLayout === "grid" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filteredStories.map((story) => {
                  const slidesCount = story.slides?.length || 1;
                  return (
                    <div
                      key={story.id}
                      className="bg-white border border-[#C3C4C7] p-2.5 flex flex-col justify-between text-xs group hover:border-[#2271B1] transition"
                    >
                      <div>
                        <div
                          onClick={() => startEditStory(story)}
                          className="w-full aspect-[9/16] bg-[#141416] overflow-hidden relative mb-2 border border-[#DCDCDE] cursor-pointer"
                        >
                          {story.posterUrl ? (
                            <img
                              src={story.posterUrl}
                              alt={story.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/30">
                              <Film className="w-8 h-8" />
                            </div>
                          )}
                          <span
                            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9px] font-bold uppercase rounded-sm ${
                              story.status === "draft"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {story.status || "published"}
                          </span>
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-black/80 text-white text-[9px] font-mono rounded-sm">
                            {slidesCount} page{slidesCount === 1 ? "" : "s"}
                          </span>
                        </div>
                        <h4 className="font-semibold text-[#1D2327] line-clamp-2 leading-snug mb-2">
                          {story.title}
                        </h4>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#F0F0F1] text-[11px]">
                        <button
                          type="button"
                          onClick={() => startEditStory(story)}
                          className="text-[#2271B1] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onPreviewStory(story)}
                          className="text-[#1D2327] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" /> Play
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateExistingStory(story)}
                          title="Duplicate story"
                          className="text-[#50575E] hover:text-[#2271B1] cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Delete Web Story "${story.title}"?`)) return;
                            setErrorMessage("");
                            try {
                              await onDeleteStory(story.id);
                              setStatusMessage(`Deleted "${story.title}".`);
                            } catch (err: any) {
                              setErrorMessage(err?.message || "Failed to delete Web Story.");
                            }
                          }}
                          title="Delete story"
                          className="text-red-600 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-[#C3C4C7] divide-y divide-[#F0F0F1] text-xs">
                {filteredStories.map((story) => (
                  <div key={story.id} className="p-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F9FAFB]">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-14 bg-[#141416] overflow-hidden border border-[#DCDCDE] flex-shrink-0">
                        {story.posterUrl && <img src={story.posterUrl} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#1D2327] truncate">{story.title}</div>
                        <div className="text-[11px] text-[#646970] font-mono">
                          /{story.slug} · {story.slides?.length || 1} pages · {story.status || "published"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditStory(story)}
                        className="px-2.5 py-1 bg-[#2271B1] text-white rounded-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewStory(story)}
                        className="px-2.5 py-1 border border-[#8C8F94] bg-white rounded-sm inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" /> Preview
                      </button>
                      {story.slug && (
                        <a
                          href={`/api/web-stories/${encodeURIComponent(story.slug)}/amp`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 border border-[#C3C4C7] bg-[#F6F7F7] rounded-sm inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" /> AMP
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`Delete Web Story "${story.title}"?`)) return;
                          setErrorMessage("");
                          try {
                            await onDeleteStory(story.id);
                            setStatusMessage(`Deleted "${story.title}".`);
                          } catch (err: any) {
                            setErrorMessage(err?.message || "Failed to delete Web Story.");
                          }
                        }}
                        className="px-2.5 py-1 border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 rounded-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────
  // VIEW 3: FULL 3-PANE GOOGLE WEB STORIES EDITOR (#page=<slideId>)
  // ───────────────────────────────────────────────────────────────
  const slides = editingStory.slides || [createBlankSlide(0)];
  const safeSlideIdx = Math.min(activeSlideIdx, slides.length - 1);
  const currentSlide = slides[safeSlideIdx];

  const updateSlide = (idx: number, patch: Partial<WebStorySlide>) => {
    setEditingStory((prev) => {
      if (!prev) return prev;
      const nextSlides = [...(prev.slides || [])];
      nextSlides[idx] = { ...nextSlides[idx], ...patch };
      return { ...prev, slides: nextSlides };
    });
  };

  const addSlide = () => {
    const newSlide = createBlankSlide(slides.length);
    setEditingStory((prev) => {
      if (!prev) return prev;
      const next = [...(prev.slides || []), newSlide];
      return { ...prev, slides: next };
    });
    setActiveSlideIdx(slides.length);
  };

  const duplicateSlide = (idx: number) => {
    const src = slides[idx];
    if (!src) return;
    const copy: WebStorySlide = { ...src, id: createBlankSlide(idx + 1).id };
    setEditingStory((prev) => {
      if (!prev) return prev;
      const next = [...(prev.slides || [])];
      next.splice(idx + 1, 0, copy);
      return { ...prev, slides: next };
    });
    setActiveSlideIdx(idx + 1);
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    setEditingStory((prev) => {
      if (!prev) return prev;
      const next = [...(prev.slides || [])];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...prev, slides: next };
    });
    setActiveSlideIdx(target);
  };

  const deleteSlide = (idx: number) => {
    if (slides.length <= 1) {
      setErrorMessage("A Google Web Story must contain at least 1 page.");
      return;
    }
    setEditingStory((prev) => {
      if (!prev) return prev;
      const next = (prev.slides || []).filter((_, i) => i !== idx);
      return { ...prev, slides: next };
    });
    setActiveSlideIdx(Math.max(0, idx - 1));
  };

  const saveWithStatus = async (nextStatus?: "published" | "draft") => {
    setErrorMessage("");
    if (!editingStory.title || !editingStory.title.trim()) {
      setErrorMessage("Please enter a Story Title in the top bar before saving.");
      return;
    }
    setIsSaving(true);
    try {
      const saved = await onSaveStory({
        ...editingStory,
        status: nextStatus || editingStory.status || "published",
        title: editingStory.title.trim(),
        slides,
      });
      if (saved) {
        setStatusMessage(`Web Story "${saved.title}" saved (${saved.status || "published"}).`);
        setEditingStory(saved);
        setStudioRoute("dashboard");
      } else {
        setErrorMessage("Failed to save Web Story. Check login session and try again.");
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to save Web Story.");
    } finally {
      setIsSaving(false);
    }
  };

  const checklistChecks = [
    { label: "Story title filled (recommended <= 70 chars)", ok: Boolean(editingStory.title?.trim()) },
    { label: "Portrait Cover Poster attached", ok: Boolean(editingStory.posterUrl || currentSlide.imageUrl) },
    { label: "Multiple pages added (>= 2 pages)", ok: slides.length >= 2 },
    { label: "Every page has a headline", ok: slides.every((s) => Boolean(s.heading?.trim())) },
  ];

  const isFramedTop = currentSlide.mediaFrame === "framed-top";
  const slideOverlayAlpha = isFramedTop ? 0 : Math.min(0.95, Math.max(0, (currentSlide.overlayOpacity ?? 80) / 100));
  const slideLayoutJustify = isFramedTop
    ? "justify-end"
    : currentSlide.layout === "top-headline"
      ? "justify-start pt-10"
      : currentSlide.layout === "center-spotlight" || currentSlide.layout === "quote-editorial"
        ? "justify-center"
        : "justify-end";
  const slideTextAlignCls =
    currentSlide.textAlign === "center"
      ? "text-center items-center"
      : currentSlide.textAlign === "right"
        ? "text-right items-end"
        : currentSlide.textAlign === "justify"
          ? "text-justify items-stretch"
          : "text-left items-start";
  const slideHeadingSizeCls =
    currentSlide.fontSize === "lg"
      ? "text-xl"
      : currentSlide.fontSize === "sm"
        ? "text-sm"
        : "text-lg";

  const filteredArticlesForAuto = articles
    .filter((a) => !articleSearch.trim() || a.title.toLowerCase().includes(articleSearch.toLowerCase()))
    .slice(0, 60);

  return (
    <div className="space-y-3">
      {/* Studio Top Bar (Google Web Stories Style) */}
      <div className="bg-[#1D2327] text-white border border-[#3C434A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 rounded-sm">
        <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
          <button
            type="button"
            onClick={() => setStudioRoute("dashboard")}
            className="px-2.5 py-1.5 bg-[#2C3338] hover:bg-[#3C434A] text-white text-xs rounded-sm inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </button>
          <input
            type="text"
            value={editingStory.title || ""}
            onChange={(e) => setEditingStory({ ...editingStory, title: e.target.value })}
            placeholder="Add Web Story Title..."
            className="flex-1 max-w-md bg-[#2C3338] border border-[#4F585F] focus:border-[#72AEE6] text-white px-3 py-1.5 rounded-sm text-xs font-semibold focus:outline-none"
          />
          <span className="hidden xl:inline text-[10px] font-mono text-[#A7AAAD]">
            #page={currentSlide.id.slice(0, 12)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {editingStory.slug && (
            <a
              href={`/api/web-stories/${encodeURIComponent(editingStory.slug)}/amp`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 border border-[#4F585F] bg-[#2C3338] hover:bg-[#3C434A] text-white rounded-sm inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" /> AMP View
            </a>
          )}
          <button
            type="button"
            onClick={() =>
              onPreviewStory({
                id: editingStory.id || "preview",
                title: editingStory.title || "Preview Story",
                slug: editingStory.slug || "preview",
                posterUrl: editingStory.posterUrl || currentSlide.imageUrl || null,
                link: editingStory.link || "/web-stories/preview",
                publisherName: editingStory.publisherName || "Planet of Films",
                slides,
              })
            }
            className="px-3 py-1.5 border border-[#72AEE6] text-[#72AEE6] hover:bg-[#2C3338] rounded-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" /> Preview
          </button>
          <button
            type="button"
            disabled={isSaving || isUploadingImg}
            onClick={() => saveWithStatus("draft")}
            className="px-3 py-1.5 border border-[#4F585F] bg-[#2C3338] hover:bg-[#3C434A] text-white rounded-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={isSaving || isUploadingImg}
            onClick={() => saveWithStatus("published")}
            className="px-4 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white rounded-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {isSaving ? "Saving..." : "Publish"}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-300 text-red-700 px-3.5 py-2 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main 3-Pane Google Web Stories Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        {/* LEFT PANE: Library Rail (Media | Text | Themes | Layouts & Post Auto-Build) */}
        <div className="xl:col-span-3 bg-white border border-[#C3C4C7] flex flex-col text-xs rounded-sm overflow-hidden">
          <div className="grid grid-cols-4 border-b border-[#DCDCDE] bg-[#F6F7F7]">
            {[
              { id: "media" as const, icon: ImageIcon, label: "Media" },
              { id: "text" as const, icon: Type, label: "Text" },
              { id: "styles" as const, icon: Palette, label: "Styles" },
              { id: "layouts" as const, icon: Layers, label: "Templates" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`py-2.5 px-1 flex flex-col items-center gap-1 text-[10px] font-semibold border-b-2 cursor-pointer ${
                  leftTab === t.id
                    ? "border-[#2271B1] bg-white text-[#2271B1]"
                    : "border-transparent text-[#50575E] hover:text-[#1D2327]"
                }`}
              >
                <t.icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="p-3 space-y-3 overflow-y-auto max-h-[580px] flex-1">
            {leftTab === "media" && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  <label className="flex-1 text-center px-2.5 py-1.5 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center justify-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" /> {isUploadingImg ? "Uploading..." : "Upload"}
                    <input
                      type="file"
                      accept={MEDIA_ACCEPT_ATTR}
                      disabled={isUploadingImg}
                      className="hidden"
                      onChange={(e) => {
                        handleDirectUpload(e.target.files?.[0] || null, (url) =>
                          updateSlide(safeSlideIdx, { imageUrl: url })
                        );
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => onOpenMediaPicker((url) => updateSlide(safeSlideIdx, { imageUrl: url }))}
                    className="px-2.5 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white rounded-sm cursor-pointer"
                  >
                    Full Modal
                  </button>
                </div>
                <div className="text-[11px] font-medium text-[#50575E]">
                  Click any photo below to set Slide #{safeSlideIdx + 1} background:
                </div>
                {mediaItems.length === 0 ? (
                  <div className="text-center py-6 text-[#646970] border border-dashed border-[#DCDCDE] rounded-sm">
                    Upload an image or open Full Modal to pick existing media.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {mediaItems.slice(0, 30).map((m) => (
                      <button
                        key={m.filename}
                        type="button"
                        onClick={() => updateSlide(safeSlideIdx, { imageUrl: m.url })}
                        className="aspect-square border border-[#DCDCDE] hover:border-[#2271B1] overflow-hidden rounded-sm bg-[#141416] cursor-pointer relative group"
                        title={`Use ${m.filename}`}
                      >
                        <img src={m.url} alt={m.filename} className="w-full h-full object-cover" loading="lazy" />
                        <span className="absolute inset-x-0 bottom-0 bg-black/75 text-white text-[9px] py-0.5 opacity-0 group-hover:opacity-100">
                          Apply to Page
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {leftTab === "text" && (
              <div className="space-y-2">
                <div className="font-semibold text-[#1D2327]">Google Text Typography Presets</div>
                <p className="text-[11px] text-[#646970]">Click any text block style to apply directly to Page #{safeSlideIdx + 1}.</p>
                {TEXT_STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => updateSlide(safeSlideIdx, preset.patch)}
                    className="w-full text-left p-2.5 border border-[#DCDCDE] hover:border-[#2271B1] bg-[#F9FAFB] hover:bg-[#F0F6FC] rounded-sm cursor-pointer"
                  >
                    <div className="font-semibold text-[#1D2327]">{preset.name}</div>
                    <div className="text-[11px] text-[#646970]">{preset.sample}</div>
                  </button>
                ))}
              </div>
            )}

            {leftTab === "styles" && (
              <div className="space-y-3">
                <div className="font-semibold text-[#1D2327]">1-Click Page Color Themes</div>
                <div className="grid grid-cols-2 gap-2">
                  {COLOR_THEMES.map((theme) => (
                    <button
                      key={theme.name}
                      type="button"
                      onClick={() =>
                        updateSlide(safeSlideIdx, {
                          bgColor: theme.bg,
                          textColor: theme.text,
                          overlayOpacity: theme.scrim,
                        })
                      }
                      className="p-2.5 border border-[#DCDCDE] hover:border-[#2271B1] rounded-sm text-left cursor-pointer"
                      style={{ backgroundColor: theme.bg, color: theme.text }}
                    >
                      <div className="font-bold text-[11px]">{theme.name}</div>
                      <div className="text-[9px] opacity-75">Scrim {theme.scrim}%</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {leftTab === "layouts" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-[#1D2327] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#2271B1]" /> Apply Google Story Template
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) applyGoogleTemplateToOpenStory(e.target.value);
                      e.target.value = "";
                    }}
                    className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm bg-white text-[11px]"
                  >
                    <option value="">Replace slides with template...</option>
                    {GOOGLE_WEB_STORY_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.category}: {tpl.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="border-t border-[#F0F0F1] pt-3 space-y-2">
                  <label className="font-semibold text-[#1D2327] block">
                    Auto-Build Slides from POF Article
                  </label>
                  <input
                    type="text"
                    value={articleSearch}
                    onChange={(e) => setArticleSearch(e.target.value)}
                    placeholder="Filter published articles..."
                    className="w-full border border-[#8C8F94] px-2 py-1 rounded-sm text-[11px]"
                  />
                  <select
                    value={articleTemplateId}
                    onChange={(e) => setArticleTemplateId(e.target.value)}
                    className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm bg-white text-[11px]"
                  >
                    <option value="">Select article...</option>
                    {filteredArticlesForAuto.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title.slice(0, 60)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!articleTemplateId}
                    onClick={() => autoFillFromArticle(articleTemplateId)}
                    className="w-full py-1.5 bg-[#1D2327] text-white font-semibold rounded-sm disabled:opacity-40 cursor-pointer"
                  >
                    Generate Story Slides from Article
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CENTER PANE: Google Web Stories 9:16 Stage + Bottom Filmstrip */}
        <div className="xl:col-span-5 bg-[#1B1C20] border border-[#3C434A] rounded-sm flex flex-col justify-between p-4">
          {/* Stage Top Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#DCDCDE] pb-3">
            <span className="font-mono text-[#A7AAAD]">
              Page {safeSlideIdx + 1} / {slides.length} · {currentSlide.durationSec || 6}s
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowSafeGuides((v) => !v)}
                className={`px-2 py-1 rounded-sm border text-[10px] inline-flex items-center gap-1 cursor-pointer ${
                  showSafeGuides ? "bg-[#2271B1] border-[#2271B1] text-white" : "bg-[#2C3338] border-[#4F585F]"
                }`}
              >
                <Grid className="w-3 h-3" /> Safe Guides
              </button>
              <button
                type="button"
                onClick={() => setStageZoom((z) => (z === 115 ? 100 : 75))}
                className="p-1 bg-[#2C3338] border border-[#4F585F] rounded-sm cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono w-10 text-center">{stageZoom}%</span>
              <button
                type="button"
                onClick={() => setStageZoom((z) => (z === 75 ? 100 : 115))}
                className="p-1 bg-[#2C3338] border border-[#4F585F] rounded-sm cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive 9:16 Stage Canvas */}
          <div className="flex items-center justify-center gap-2 py-2 flex-1">
            <button
              type="button"
              disabled={safeSlideIdx === 0}
              onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
              className="p-2 rounded-full bg-[#2C3338] hover:bg-[#3C434A] text-white disabled:opacity-25 cursor-pointer"
              title="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div
              className="aspect-[9/16] rounded-md overflow-hidden shadow-2xl border border-white/25 relative flex flex-col justify-between transition-all"
              style={{
                width: stageZoom === 75 ? 225 : stageZoom === 115 ? 320 : 275,
                backgroundColor: currentSlide.bgColor || "#0E0E0E",
                fontFamily: currentSlide.fontFamily ? `'${currentSlide.fontFamily}', sans-serif` : undefined,
              }}
            >
              {isFramedTop ? (
                <div key={`st-img-${safeSlideIdx}-${currentSlide.animation || "fade-in"}`} className="absolute inset-x-4 top-8 bottom-[36%] rounded-sm overflow-hidden shadow-md">
                  {currentSlide.imageUrl ? (
                    <img
                      src={currentSlide.imageUrl}
                      alt={currentSlide.heading}
                      className={`w-full h-full object-cover ${
                        currentSlide.animation === "none"
                          ? ""
                          : currentSlide.animation === "zoom-in" || currentSlide.animation === "pulse"
                            ? "ws-bg-zoom-reveal"
                            : "ws-ken-burns"
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-black/25 text-white/30 text-[10px]">
                      Framed Media
                    </div>
                  )}
                </div>
              ) : currentSlide.imageUrl ? (
                <img
                  key={`st-img-${safeSlideIdx}-${currentSlide.animation || "fade-in"}`}
                  src={currentSlide.imageUrl}
                  alt={currentSlide.heading}
                  className={`absolute inset-0 w-full h-full object-cover ${
                    currentSlide.animation === "none"
                      ? ""
                      : currentSlide.animation === "zoom-in" || currentSlide.animation === "pulse"
                        ? "ws-bg-zoom-reveal"
                        : "ws-ken-burns"
                  }`}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-white/30 text-xs text-center px-6">
                  Select media from the left panel or upload an image
                </div>
              )}

              {!isFramedTop && (
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, rgba(0,0,0,${slideOverlayAlpha}), rgba(0,0,0,${(slideOverlayAlpha * 0.4).toFixed(2)}) 55%, rgba(0,0,0,${(slideOverlayAlpha * 0.55).toFixed(2)}))`,
                  }}
                />
              )}

              {showSafeGuides && (
                <div className="absolute inset-3 border border-dashed border-[#72AEE6]/70 z-20 pointer-events-none" />
              )}

              <div className="relative z-10 p-3 flex gap-1">
                {slides.map((s, i) => (
                  <div key={s.id} className="h-1 flex-1 bg-white/25 rounded-full overflow-hidden">
                    <div className={`h-full bg-[#C5A059] ${i <= safeSlideIdx ? "w-full" : "w-0"}`} />
                  </div>
                ))}
              </div>

              <div
                key={`st-txt-${safeSlideIdx}-${currentSlide.animation || "fade-in"}`}
                className={`relative z-10 flex-1 flex flex-col px-4 pb-4 gap-1.5 ${slideLayoutJustify} ${slideTextAlignCls}`}
                style={{ color: currentSlide.textColor || "#FFFFFF" }}
              >
                {!isFramedTop && currentSlide.kicker && (
                  <span
                    className={`inline-block px-2 py-0.5 bg-[#C5A059] text-[#0E0E0E] text-[10px] font-bold uppercase tracking-widest ${
                      currentSlide.animation === "none" ? "" : `ws-${currentSlide.animation || "fade-in"}`
                    }`}
                  >
                    {currentSlide.kicker}
                  </span>
                )}
                <h4
                  className={`font-display font-bold ${slideHeadingSizeCls} leading-tight ${
                    currentSlide.layout === "quote-editorial" ? "italic border-l-2 border-[#C5A059] pl-2.5" : ""
                  } ${currentSlide.animation === "none" ? "" : `ws-${currentSlide.animation || "fade-in"} ws-delay-1`}`}
                >
                  {currentSlide.heading || "Slide Headline"}
                </h4>
                {currentSlide.text && (
                  <p
                    className={`text-[11px] leading-snug line-clamp-4 ${
                      currentSlide.animation === "none" ? "" : `ws-${currentSlide.animation || "fade-in"} ws-delay-2`
                    }`}
                    style={{ color: currentSlide.bodyColor || currentSlide.textColor || "#FFFFFF" }}
                  >
                    {currentSlide.text}
                  </p>
                )}
                {currentSlide.ctaLabel && (
                  <div className={`pt-1 ${currentSlide.animation === "none" ? "" : `ws-${currentSlide.animation || "fade-in"} ws-delay-3`}`}>
                    <span className="inline-block bg-[#C5A059] text-[#0E0E0E] font-bold text-[10px] uppercase tracking-wider px-3 py-1.5">
                      {currentSlide.ctaLabel}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={safeSlideIdx >= slides.length - 1}
              onClick={() => setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
              className="p-2 rounded-full bg-[#2C3338] hover:bg-[#3C434A] text-white disabled:opacity-25 cursor-pointer"
              title="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom Horizontal Page Filmstrip (Google Web Stories Page Switcher) */}
          <div className="border-t border-[#3C434A] pt-3 mt-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={addSlide}
                  className="px-2.5 py-1 bg-[#2271B1] hover:bg-[#135E96] rounded-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> New Page
                </button>
                <button
                  type="button"
                  onClick={() => duplicateSlide(safeSlideIdx)}
                  className="px-2 py-1 bg-[#2C3338] hover:bg-[#3C434A] rounded-sm inline-flex items-center gap-1 cursor-pointer"
                  title="Duplicate page"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safeSlideIdx === 0}
                  onClick={() => moveSlide(safeSlideIdx, -1)}
                  className="p-1 bg-[#2C3338] hover:bg-[#3C434A] rounded-sm disabled:opacity-30 cursor-pointer"
                  title="Move page left"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={safeSlideIdx === slides.length - 1}
                  onClick={() => moveSlide(safeSlideIdx, 1)}
                  className="p-1 bg-[#2C3338] hover:bg-[#3C434A] rounded-sm disabled:opacity-30 cursor-pointer"
                  title="Move page right"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteSlide(safeSlideIdx)}
                  className="p-1 bg-red-900/60 hover:bg-red-700 text-red-100 rounded-sm cursor-pointer ml-1"
                  title="Delete current page"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {slides.map((sl, idx) => (
                <button
                  key={sl.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`flex-shrink-0 w-12 aspect-[9/16] rounded-sm overflow-hidden border-2 relative cursor-pointer ${
                    idx === safeSlideIdx ? "border-[#72AEE6] ring-2 ring-[#72AEE6]/40" : "border-[#3C434A] opacity-75 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: sl.bgColor || "#0E0E0E" }}
                  title={`Page ${idx + 1}: ${sl.heading}`}
                >
                  {sl.imageUrl && <img src={sl.imageUrl} alt="" className="w-full h-full object-cover" />}
                  <span className="absolute bottom-0 inset-x-0 bg-black/80 text-white text-[9px] font-mono py-0.5 text-center">
                    {idx + 1}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Inspector (Design Tab | Document Tab + AMP Checklist) */}
        <div className="xl:col-span-4 bg-white border border-[#C3C4C7] flex flex-col text-xs rounded-sm overflow-hidden">
          <div className="grid grid-cols-2 border-b border-[#DCDCDE] bg-[#F6F7F7]">
            <button
              type="button"
              onClick={() => setRightTab("design")}
              className={`py-2.5 font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
                rightTab === "design"
                  ? "border-[#2271B1] bg-white text-[#2271B1]"
                  : "border-transparent text-[#50575E]"
              }`}
            >
              <Sliders className="w-3.5 h-3.5" /> Design (Page #{safeSlideIdx + 1})
            </button>
            <button
              type="button"
              onClick={() => setRightTab("document")}
              className={`py-2.5 font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
                rightTab === "document"
                  ? "border-[#2271B1] bg-white text-[#2271B1]"
                  : "border-transparent text-[#50575E]"
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Document &amp; Checklist
            </button>
          </div>

          <div className="p-4 space-y-3 overflow-y-auto max-h-[580px] flex-1">
            {rightTab === "design" ? (
              <>
                <div className="border border-[#DCDCDE] bg-[#F6F7F7] p-2.5 rounded-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1D2327]">Page Background Media</span>
                    {currentSlide.imageUrl && (
                      <button
                        type="button"
                        onClick={() => updateSlide(safeSlideIdx, { imageUrl: "" })}
                        className="text-red-600 text-[11px] hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" /> Upload
                      <input
                        type="file"
                        accept={MEDIA_ACCEPT_ATTR}
                        disabled={isUploadingImg}
                        className="hidden"
                        onChange={(e) => {
                          handleDirectUpload(e.target.files?.[0] || null, (url) =>
                            updateSlide(safeSlideIdx, { imageUrl: url })
                          );
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onOpenMediaPicker((url) => updateSlide(safeSlideIdx, { imageUrl: url }))}
                      className="px-2.5 py-1 border border-[#8C8F94] bg-white rounded-sm cursor-pointer"
                    >
                      Media Library
                    </button>
                  </div>
                  <input
                    type="text"
                    value={currentSlide.imageUrl || ""}
                    onChange={(e) => updateSlide(safeSlideIdx, { imageUrl: e.target.value })}
                    placeholder="/uploads/... or https://..."
                    className="w-full border border-[#8C8F94] bg-white px-2 py-1 rounded-sm font-mono text-[11px]"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Slide Kicker / Badge</label>
                  <input
                    type="text"
                    value={currentSlide.kicker || ""}
                    onChange={(e) => updateSlide(safeSlideIdx, { kicker: e.target.value })}
                    placeholder="e.g. BOX OFFICE / EXCLUSIVE"
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Slide Headline *</label>
                  <input
                    type="text"
                    value={currentSlide.heading || ""}
                    onChange={(e) => updateSlide(safeSlideIdx, { heading: e.target.value })}
                    placeholder="Bold slide heading..."
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm text-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Slide Caption / Body</label>
                  <textarea
                    rows={3}
                    value={currentSlide.text || ""}
                    onChange={(e) => updateSlide(safeSlideIdx, { text: e.target.value })}
                    placeholder="Short crisp story caption..."
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#F0F0F1]">
                  <div>
                    <label className="block font-medium mb-1">Media Frame</label>
                    <select
                      value={currentSlide.mediaFrame || "full-bleed"}
                      onChange={(e) =>
                        updateSlide(safeSlideIdx, {
                          mediaFrame: e.target.value as WebStorySlide["mediaFrame"],
                        })
                      }
                      className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm bg-white"
                    >
                      <option value="full-bleed">Full Bleed (Edge-to-Edge)</option>
                      <option value="framed-top">Framed Upper Media (WP Classic)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Font Family</label>
                    <select
                      value={currentSlide.fontFamily || "Roboto"}
                      onChange={(e) =>
                        updateSlide(safeSlideIdx, {
                          fontFamily: e.target.value as WebStorySlide["fontFamily"],
                        })
                      }
                      className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm bg-white"
                    >
                      <option value="Roboto">Roboto (Google Default)</option>
                      <option value="Playfair Display">Playfair Display</option>
                      <option value="Montserrat">Montserrat</option>
                      <option value="Merriweather">Merriweather</option>
                      <option value="Inter">Inter</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium mb-1">Page Layout</label>
                    <select
                      value={currentSlide.layout || "bottom-card"}
                      onChange={(e) =>
                        updateSlide(safeSlideIdx, { layout: e.target.value as WebStorySlide["layout"] })
                      }
                      className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm bg-white"
                    >
                      <option value="bottom-card">Bottom Card</option>
                      <option value="top-headline">Top Headline</option>
                      <option value="center-spotlight">Center Spotlight</option>
                      <option value="quote-editorial">Editorial Pull-Quote</option>
                      <option value="minimal-caption">Minimal Photo Caption</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Align &amp; Font Size</label>
                    <div className="grid grid-cols-2 gap-1">
                      <select
                        value={currentSlide.textAlign || "left"}
                        onChange={(e) =>
                          updateSlide(safeSlideIdx, { textAlign: e.target.value as WebStorySlide["textAlign"] })
                        }
                        className="border border-[#8C8F94] px-1.5 py-1.5 rounded-sm bg-white"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                        <option value="justify">Justify</option>
                      </select>
                      <select
                        value={currentSlide.fontSize || "md"}
                        onChange={(e) =>
                          updateSlide(safeSlideIdx, { fontSize: e.target.value as WebStorySlide["fontSize"] })
                        }
                        className="border border-[#8C8F94] px-1.5 py-1.5 rounded-sm bg-white"
                      >
                        <option value="sm">Small</option>
                        <option value="md">Medium</option>
                        <option value="lg">Large</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium mb-1">Entrance Animation</label>
                    <select
                      value={currentSlide.animation || "fade-in"}
                      onChange={(e) =>
                        updateSlide(safeSlideIdx, { animation: e.target.value as WebStorySlide["animation"] })
                      }
                      className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm bg-white"
                    >
                      <option value="fade-in">Fade In</option>
                      <option value="zoom-in">Ken Burns / Zoom In</option>
                      <option value="fly-in-bottom">Fly In Bottom</option>
                      <option value="fly-in-left">Fly In Left</option>
                      <option value="pulse">Pulse</option>
                      <option value="none">None</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">
                      Overlay ({currentSlide.overlayOpacity ?? 80}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={95}
                      value={currentSlide.overlayOpacity ?? 80}
                      onChange={(e) => updateSlide(safeSlideIdx, { overlayOpacity: Number(e.target.value) })}
                      className="w-full accent-[#2271B1] mt-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <label className="block font-medium mb-1 text-[10px]">Bg Color</label>
                    <input
                      type="color"
                      value={currentSlide.bgColor || "#0E0E0E"}
                      onChange={(e) => updateSlide(safeSlideIdx, { bgColor: e.target.value })}
                      className="w-full h-8 border border-[#8C8F94] rounded-sm cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1 text-[10px]">Heading</label>
                    <input
                      type="color"
                      value={currentSlide.textColor || "#FFFFFF"}
                      onChange={(e) => updateSlide(safeSlideIdx, { textColor: e.target.value })}
                      className="w-full h-8 border border-[#8C8F94] rounded-sm cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1 text-[10px]">Body Text</label>
                    <input
                      type="color"
                      value={currentSlide.bodyColor || currentSlide.textColor || "#FFFFFF"}
                      onChange={(e) => updateSlide(safeSlideIdx, { bodyColor: e.target.value })}
                      className="w-full h-8 border border-[#8C8F94] rounded-sm cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Duration (s)</label>
                    <input
                      type="number"
                      min={3}
                      max={20}
                      value={currentSlide.durationSec || 6}
                      onChange={(e) => updateSlide(safeSlideIdx, { durationSec: Number(e.target.value) || 6 })}
                      className="w-full h-8 border border-[#8C8F94] px-2 rounded-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#F0F0F1]">
                  <div>
                    <label className="block font-medium mb-1">Swipe-Up CTA Label</label>
                    <input
                      type="text"
                      value={currentSlide.ctaLabel || ""}
                      onChange={(e) => updateSlide(safeSlideIdx, { ctaLabel: e.target.value })}
                      placeholder="Read Full Story"
                      className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">CTA URL</label>
                    <input
                      type="text"
                      value={currentSlide.ctaUrl || ""}
                      onChange={(e) => updateSlide(safeSlideIdx, { ctaUrl: e.target.value })}
                      placeholder="/news/my-post"
                      className="w-full border border-[#8C8F94] px-2 py-1.5 rounded-sm font-mono text-[11px]"
                    />
                  </div>
                </div>
              </>
            ) : (
              /* DOCUMENT & PRE-PUBLISH CHECKLIST TAB */
              <div className="space-y-3.5">
                <div>
                  <label className="block font-medium mb-1">Publish Status</label>
                  <select
                    value={editingStory.status || "published"}
                    onChange={(e) =>
                      setEditingStory({ ...editingStory, status: e.target.value as "published" | "draft" })
                    }
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm bg-white"
                  >
                    <option value="published">Published (Live on Website + AMP)</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium mb-1">Permalink Slug</label>
                  <input
                    type="text"
                    value={editingStory.slug || ""}
                    onChange={(e) => setEditingStory({ ...editingStory, slug: e.target.value })}
                    placeholder="auto-generated-from-title"
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm font-mono text-[11px]"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Publisher Name</label>
                  <input
                    type="text"
                    value={editingStory.publisherName || "Planet of Films"}
                    onChange={(e) => setEditingStory({ ...editingStory, publisherName: e.target.value })}
                    className="w-full border border-[#8C8F94] px-2.5 py-1.5 rounded-sm"
                  />
                </div>

                <div className="border border-[#DCDCDE] bg-[#F6F7F7] p-2.5 rounded-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Cover Image (Portrait 3:4 / 9:16)</span>
                    {editingStory.posterUrl && (
                      <button
                        type="button"
                        onClick={() => setEditingStory({ ...editingStory, posterUrl: "" })}
                        className="text-red-600 text-[11px] hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <label className="px-2.5 py-1 bg-[#2271B1] text-white font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" /> Upload Poster
                      <input
                        type="file"
                        accept={MEDIA_ACCEPT_ATTR}
                        className="hidden"
                        onChange={(e) => {
                          handleDirectUpload(e.target.files?.[0] || null, (url) =>
                            setEditingStory((prev) => (prev ? { ...prev, posterUrl: url } : prev))
                          );
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenMediaPicker((url) =>
                          setEditingStory((prev) => (prev ? { ...prev, posterUrl: url } : prev))
                        )
                      }
                      className="px-2.5 py-1 border border-[#8C8F94] bg-white rounded-sm cursor-pointer"
                    >
                      Media Library
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editingStory.posterUrl || ""}
                    onChange={(e) => setEditingStory({ ...editingStory, posterUrl: e.target.value })}
                    placeholder="/uploads/... or https://..."
                    className="w-full border border-[#8C8F94] bg-white px-2 py-1 rounded-sm font-mono text-[11px]"
                  />
                </div>

                {/* Google Web Stories Pre-Publish Checklist */}
                <div className="border-t border-[#F0F0F1] pt-3 space-y-2">
                  <div className="font-semibold text-[#1D2327]">Google AMP Story Checklist</div>
                  {checklistChecks.map((chk) => (
                    <div
                      key={chk.label}
                      className={`flex items-center gap-2 text-[11px] ${chk.ok ? "text-emerald-700" : "text-amber-700"}`}
                    >
                      {chk.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      )}
                      <span>{chk.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
