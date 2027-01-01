import React, { useEffect, useState } from "react";
import {
  Article,
  ArticleCategory,
  Author,
  Category,
  PostStatus,
  PostTemplate,
  PostType,
  SectionKey,
} from "../../types";
import RichTextEditor from "./RichTextEditor";
import { InsertMediaOptions, MediaModalAction } from "./WpMediaModal";
import { fetchTags } from "../../lib/api";
import { generatePostSeo, extractSuggestedTags } from "../../lib/seoGenerator";
import { ALL_WP_CATEGORY_OPTIONS } from "../../lib/wpCategories";
import WpPostCategoriesBox from "./WpPostCategoriesBox";
import {
  Eye,
  Save,
  Send,
  Clock,
  CheckCircle2,
  Image as ImageIcon,
  Tag as TagIcon,
  X,
  FileText,
  Edit3,
  Globe,
  Sparkles,
  Wand2,
} from "lucide-react";

interface WpPostEditorProps {
  editingPost: Article | null;
  templates: PostTemplate[];
  authors: Author[];
  categories?: Category[];
  userRole: "admin" | "editor" | "author" | "contributor";
  userAuthorId?: string;
  onSave: (payload: Partial<Article>) => Promise<void>;
  onCancel: () => void;
  onOpenMediaPicker: (
    action: MediaModalAction,
    insertCallback: (opts: InsertMediaOptions) => void,
    setFeaturedCallback?: (url: string) => void
  ) => void;
}

export default function WpPostEditor({
  editingPost,
  templates,
  authors,
  categories = [],
  userRole,
  userAuthorId,
  onSave,
  onCancel,
  onOpenMediaPicker,
}: WpPostEditorProps) {
  const isContributor = userRole === "contributor";
  const isAuthorOnly = userRole === "author" || isContributor;
  const canFeatureSpotlight = userRole === "admin" || userRole === "editor";

  const [postType, setPostType] = useState<PostType>(editingPost?.postType || "news");
  const [templateId, setTemplateId] = useState<string>(editingPost?.templateId || "");
  const [title, setTitle] = useState(editingPost?.title || "");
  const [subHeadline, setSubHeadline] = useState(editingPost?.subHeadline || "");
  const [slug, setSlug] = useState(editingPost?.slug || "");
  const [isEditingSlug, setIsEditingSlug] = useState(false);
  const [content, setContent] = useState(editingPost?.content || "");
  const [summary, setSummary] = useState(editingPost?.summary || "");

  const [category, setCategory] = useState<ArticleCategory>(editingPost?.category || "news");
  const [subcategory, setSubcategory] = useState(editingPost?.subcategory || "Hollywood News");
  const [wpCategories, setWpCategories] = useState<string[]>(() => {
    if (editingPost?.wpCategories && editingPost.wpCategories.length > 0) {
      return editingPost.wpCategories;
    }
    if (editingPost?.subcategory) {
      return [editingPost.subcategory];
    }
    return ["POF News", "Hollywood News"];
  });
  const [sections, setSections] = useState<SectionKey[]>(
    editingPost?.sections && editingPost.sections.length > 0
      ? editingPost.sections
      : ["home", "news-hollywood"]
  );

  const normalizeTagList = (rawList: string[]) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const entry of rawList) {
      for (const part of String(entry || "").split(/[,;\n]+/)) {
        const cleaned = part.trim().replace(/^#/, "");
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(cleaned);
        }
      }
    }
    return out;
  };

  const [tags, setTags] = useState<string[]>(normalizeTagList(editingPost?.tags || []));
  const [tagInput, setTagInput] = useState("");
  const [tagSuggestions, setTagSuggestions] = useState<Array<{ tag: string; count: number }>>([]);
  const [showTagDropdown, setShowTagDropdown] = useState(false);

  const [image, setImage] = useState(editingPost?.image || "");
  const [imageAlt, setImageAlt] = useState(editingPost?.imageAlt || "");
  const [ogImage, setOgImage] = useState(editingPost?.ogImage || "");
  const [focalPoint, setFocalPoint] = useState<"center" | "top" | "bottom">(editingPost?.focalPoint || "center");

  const [authorId, setAuthorId] = useState(
    editingPost?.authorId || (isAuthorOnly && userAuthorId ? userAuthorId : authors[0]?.id || "auth_1")
  );
  const [coAuthorId, setCoAuthorId] = useState<string>(editingPost?.coAuthorIds?.[0] || "");
  const [isHero, setIsHero] = useState(Boolean(editingPost?.isHero));
  const [isTrending, setIsTrending] = useState(Boolean(editingPost?.isTrending));
  const [isEditorPick, setIsEditorPick] = useState(Boolean(editingPost?.isEditorPick));

  const [status, setStatus] = useState<PostStatus>(editingPost?.status || (isContributor ? "draft" : "published"));
  const [scheduledAt, setScheduledAt] = useState<string>(
    editingPost?.scheduledAt ? editingPost.scheduledAt.slice(0, 16) : ""
  );

  const [metaTitle, setMetaTitle] = useState(editingPost?.metaTitle || "");
  const [metaDescription, setMetaDescription] = useState(editingPost?.metaDescription || "");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  // Sync slug from title automatically when creating new post and slug wasn't manually edited
  useEffect(() => {
    if (!editingPost && !isEditingSlug && title) {
      const auto = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setSlug(auto);
    }
  }, [title, editingPost, isEditingSlug]);

  // Tag Autocomplete lookup
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (tagInput.trim().length >= 1) {
        const res = await fetchTags(tagInput.trim(), 10);
        if (active) {
          setTagSuggestions(res.filter((r) => !tags.some((t) => t.toLowerCase() === r.tag.toLowerCase())));
          setShowTagDropdown(true);
        }
      } else {
        setTagSuggestions([]);
        setShowTagDropdown(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [tagInput, tags]);

  const applyTemplate = (tpl: PostTemplate) => {
    setTemplateId(tpl.id);
    setPostType(tpl.postType);
    setCategory(tpl.defaultCategory);
    if (tpl.defaultSubcategory) setSubcategory(tpl.defaultSubcategory);
    if (tpl.defaultSections?.length) setSections(tpl.defaultSections);
    if (!content.trim() || window.confirm(`Load "${tpl.name}" template layout into the editor body?`)) {
      setContent(tpl.placeholderHtml);
    }
    if (tpl.defaultTags?.length) {
      setTags((prev) => Array.from(new Set([...prev, ...tpl.defaultTags])));
    }
  };

  const toggleWpCategory = (
    catName: string,
    routeCat: ArticleCategory,
    secKey: SectionKey,
    parentName?: string
  ) => {
    setWpCategories((prev) => {
      const exists = prev.includes(catName);
      let next = exists ? prev.filter((c) => c !== catName) : [...prev, catName];
      if (!exists && parentName && !next.includes(parentName)) {
        next = [...next, parentName];
      }
      if (!exists) {
        setCategory(routeCat);
        setSubcategory(catName);
        setSections((sPrev) => (sPrev.includes(secKey) ? sPrev : [...sPrev, secKey]));
        if (canFeatureSpotlight && catName === "Trending") {
          setIsTrending(true);
        }
      } else {
        const remainingOpt = ALL_WP_CATEGORY_OPTIONS.find((o) => next.includes(o.name));
        if (remainingOpt) {
          setCategory(remainingOpt.routeCategory);
          setSubcategory(remainingOpt.name);
        }
      }
      return next;
    });
  };

  const toggleHomeSection = () => {
    setSections((prev) =>
      prev.includes("home") ? prev.filter((k) => k !== "home") : [...prev, "home"]
    );
  };

  const addTagsFromRaw = (raw: string) => {
    const parts = raw
      .split(/[,;\n]+/)
      .map((part) => part.trim().replace(/^#/, ""))
      .filter(Boolean);
    if (parts.length === 0) {
      setTagInput("");
      setShowTagDropdown(false);
      return;
    }
    setTags((prev) => normalizeTagList([...prev, ...parts]));
    setTagInput("");
    setShowTagDropdown(false);
  };

  const addTag = (raw: string) => {
    addTagsFromRaw(raw);
  };

  const handleAutoGenerateSeo = (includeTags = true) => {
    const generated = generatePostSeo({
      title,
      subHeadline,
      summary,
      content,
      category,
      subcategory,
      postType,
      tags,
    });
    setMetaTitle(generated.metaTitle);
    setMetaDescription(generated.metaDescription);
    if (!summary.trim() && generated.excerpt) {
      setSummary(generated.excerpt);
    }
    if (!ogImage.trim() && image.trim()) {
      setOgImage(image.trim());
    }
    if (includeTags && generated.suggestedTags.length > 0) {
      setTags((prev) => Array.from(new Set([...prev, ...generated.suggestedTags.slice(0, 5)])));
    }
  };

  const handleSuggestTags = () => {
    const suggested = extractSuggestedTags({ title, subHeadline, content, subcategory }, 6);
    if (suggested.length === 0) {
      alert("Write headline or body content first so tags can be extracted automatically.");
      return;
    }
    setTags((prev) => Array.from(new Set([...prev, ...suggested])));
  };

  const handleAction = async (targetStatus: PostStatus) => {
    if (!title.trim()) {
      alert("Please enter a headline before saving.");
      return;
    }
    if (targetStatus === "scheduled" && !scheduledAt) {
      alert("Please choose a schedule date & time in the Publish box.");
      return;
    }

    setIsSaving(true);
    setSaveError("");
    try {
      const domEl = typeof document !== "undefined" ? document.getElementById("pof-richtext-visual-surface") : null;
      const domHtml = domEl?.innerHTML ?? "";
      const finalContent = domEl && domHtml.trim() ? domHtml : content;
      const finalTags = tagInput.trim()
        ? normalizeTagList([...tags, tagInput])
        : normalizeTagList(tags);
      if (tagInput.trim()) {
        setTags(finalTags);
        setTagInput("");
      }
      await onSave({
        ...(editingPost ? { id: editingPost.id } : {}),
        title: title.trim(),
        subHeadline: subHeadline.trim(),
        slug: slug.trim() || undefined,
        summary: summary.trim(),
        content: finalContent,
        category,
        subcategory: subcategory.trim() || wpCategories[0] || "Uncategorized",
        wpCategories,
        sections,
        postType,
        templateId: templateId || undefined,
        status: isContributor && (targetStatus === "published" || targetStatus === "scheduled")
          ? "pending_review"
          : targetStatus,
        scheduledAt: targetStatus === "scheduled" && scheduledAt ? new Date(scheduledAt).toISOString() : null,
        publishDate:
          targetStatus === "scheduled" && scheduledAt
            ? new Date(scheduledAt).toISOString()
            : editingPost?.publishDate || new Date().toISOString(),
        tags: finalTags,
        image: image.trim() || "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800",
        imageAlt: imageAlt.trim(),
        ogImage: ogImage.trim() || image.trim(),
        focalPoint,
        authorId,
        coAuthorIds: coAuthorId ? [coAuthorId] : [],
        isHero: canFeatureSpotlight ? isHero : false,
        isTrending: canFeatureSpotlight ? isTrending : false,
        isEditorPick: canFeatureSpotlight ? isEditorPick : false,
        metaTitle: metaTitle.trim() || title.trim(),
        metaDescription: metaDescription.trim() || summary.trim(),
      });
    } catch (err: any) {
      const msg = err?.message || "Could not publish post. Please check your login session and try again.";
      setSaveError(msg);
      alert(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const primaryTemplates = ["news", "article", "blog"] as PostType[];

  return (
    <div className="space-y-4">
      {saveError && (
        <div className="bg-red-50 border border-red-300 border-l-4 border-l-red-600 text-red-800 px-4 py-3 text-xs rounded-sm flex items-center justify-between gap-2">
          <span><strong>Save Failed:</strong> {saveError}</span>
          <button type="button" onClick={() => setSaveError("")} className="text-red-700 hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}
      {/* Top Bar: Header + Template / Post Type Switcher (Brief Section 4) */}
      <div className="bg-white border border-[#C3C4C7] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-[#1D2327]">
            {editingPost ? "Edit Post" : "Add New Post"}
          </h2>
          <span className={`px-2 py-0.5 text-[11px] font-semibold uppercase rounded-sm ${
            status === "published" ? "bg-emerald-100 text-emerald-800" :
            status === "pending_review" ? "bg-amber-100 text-amber-800" :
            status === "scheduled" ? "bg-blue-100 text-blue-800" :
            "bg-neutral-200 text-neutral-700"
          }`}>
            {status.replace("_", " ")}
          </span>
        </div>

        {/* Post Type / Template Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#50575E] flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" /> Post Type / Template:
          </span>
          {primaryTemplates.map((pt) => {
            const matchingTpl = templates.find((t) => t.postType === pt);
            return (
              <button
                key={pt}
                type="button"
                onClick={() => {
                  setPostType(pt);
                  if (matchingTpl && !editingPost) applyTemplate(matchingTpl);
                }}
                className={`px-3 py-1.5 text-xs font-medium border rounded-sm capitalize transition cursor-pointer ${
                  postType === pt
                    ? "bg-[#2271B1] text-white border-[#2271B1]"
                    : "bg-[#F6F7F7] text-[#1D2327] border-[#C3C4C7] hover:bg-[#F0F0F1]"
                }`}
              >
                {pt === "article" ? "Article (Feature)" : pt}
              </button>
            );
          })}
          {templates.length > 0 && (
            <select
              aria-label="Load saved template"
              value={templateId}
              onChange={(e) => {
                const found = templates.find((t) => t.id === e.target.value);
                if (found) applyTemplate(found);
              }}
              className="bg-white border border-[#8C8F94] text-[#1D2327] text-xs px-2.5 py-1.5 rounded-sm cursor-pointer"
            >
              <option value="">Load Saved Template...</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.postType})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="ml-2 px-3 py-1.5 text-xs border border-[#C3C4C7] bg-white hover:bg-[#F6F7F7] text-[#50575E] rounded-sm cursor-pointer"
          >
            Back to All Posts
          </button>
        </div>
      </div>

      {/* Main 2-Column WordPress Layout: Left Content (~70%) | Right Metaboxes (~30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (8/12) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Title + Permalink */}
          <div className="bg-white border border-[#C3C4C7] p-4 space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add title / headline"
              className="w-full text-2xl font-serif font-bold text-[#1D2327] border border-[#8C8F94] px-3 py-2.5 rounded-sm focus:outline-none focus:border-[#2271B1]"
            />

            {/* Sub-headline */}
            <input
              type="text"
              value={subHeadline}
              onChange={(e) => setSubHeadline(e.target.value)}
              placeholder="Sub-headline / Deck (optional)"
              className="w-full text-sm font-serif text-[#50575E] border border-[#DCDCDE] px-3 py-1.5 rounded-sm focus:outline-none focus:border-[#2271B1]"
            />

            {/* Permalink Bar */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#50575E] pt-1">
              <strong className="text-[#1D2327]">Permalink:</strong>
              <span className="font-mono text-[#2271B1]">
                https://planetoffilms.com/{category}/
              </span>
              {isEditingSlug ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="border border-[#2271B1] px-2 py-0.5 text-xs font-mono text-[#1D2327] rounded-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setIsEditingSlug(false)}
                    className="px-2 py-0.5 bg-[#2271B1] text-white rounded-sm text-[11px] cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              ) : (
                <>
                  <span className="font-mono bg-[#F0F0F1] px-1.5 py-0.5 rounded-sm text-[#1D2327]">
                    {slug || "auto-generated-from-title"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingSlug(true)}
                    className="px-2 py-0.5 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white rounded-sm text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Rich-Text Body Editor */}
          <RichTextEditor
            value={content}
            onChange={setContent}
            onOpenMediaPicker={(act, cb) => onOpenMediaPicker(act, cb, (u) => setImage(u))}
            onSetFeaturedImage={(u) => setImage(u)}
          />

          {/* Excerpt Box */}
          <div className="bg-white border border-[#C3C4C7] rounded-sm">
            <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] font-semibold text-xs text-[#1D2327]">
              Excerpt / Summary
            </div>
            <div className="p-4">
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Write a concise editorial summary shown on homepage cards and search results..."
                className="w-full border border-[#8C8F94] p-2.5 text-sm text-[#1D2327] rounded-sm focus:outline-none focus:border-[#2271B1]"
              />
            </div>
          </div>

          {/* SEO, Auto-Sitemap & Open Graph Box */}
          <div className="bg-white border border-[#C3C4C7] rounded-sm">
            <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-xs text-[#1D2327] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#2271B1]" /> SEO, SERP Preview &amp; Auto-Sitemap
              </div>
              <button
                type="button"
                onClick={() => handleAutoGenerateSeo(true)}
                className="px-3 py-1 bg-[#2271B1] hover:bg-[#135E96] text-white text-[11px] font-semibold rounded-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" /> Auto-Generate SEO &amp; Tags from Content
              </button>
            </div>
            <div className="p-4 space-y-3">
              {/* Live Google SERP Preview */}
              <div className="bg-[#FAFAFA] border border-[#DCDCDE] p-3 rounded-sm">
                <div className="text-[10px] uppercase tracking-wider text-[#646970] mb-1">Google Search Preview</div>
                <div className="text-xs text-[#1D2327] truncate">
                  https://planetoffilms.com/{category}/{slug || "your-post-slug"}
                </div>
                <div className="text-base text-[#1A0DAB] font-medium leading-snug line-clamp-1">
                  {metaTitle || title || "Your Article SEO Headline | Planet of Films"}
                </div>
                <div className="text-xs text-[#4D5156] line-clamp-2 mt-0.5">
                  {metaDescription || summary || "Meta description auto-generates from your article topic and opening paragraphs on Publish."}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-[#50575E] mb-1">
                  <label className="font-medium text-[#1D2327]">Meta Title (auto-generated if blank)</label>
                  <span>{(metaTitle || title).length} / 60 chars</span>
                </div>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="Leave blank to auto-generate from topic, or click Auto-Generate"
                  className="w-full border border-[#8C8F94] px-3 py-1.5 text-sm text-[#1D2327] rounded-sm focus:outline-none focus:border-[#2271B1]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-[#50575E] mb-1">
                  <label className="font-medium text-[#1D2327]">Meta Description (auto-generated from content if blank)</label>
                  <span>{(metaDescription || summary).length} / 160 chars</span>
                </div>
                <textarea
                  rows={2}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder="Leave blank to auto-extract from article content on Save/Publish"
                  className="w-full border border-[#8C8F94] px-3 py-1.5 text-sm text-[#1D2327] rounded-sm focus:outline-none focus:border-[#2271B1]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1D2327] mb-1">
                  Open Graph Social Image URL (defaults to Featured Image)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ogImage}
                    onChange={(e) => setOgImage(e.target.value)}
                    placeholder="https://... or choose from Media Library"
                    className="flex-1 border border-[#8C8F94] px-3 py-1.5 text-xs text-[#1D2327] rounded-sm focus:outline-none focus:border-[#2271B1]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMediaPicker(
                        "featured-image",
                        (opts) => {
                          if (opts.url) setOgImage(opts.url);
                        },
                        (url) => setOgImage(url)
                      )
                    }
                    className="px-3 py-1.5 bg-[#F6F7F7] border border-[#8C8F94] text-xs text-[#1D2327] hover:bg-white rounded-sm cursor-pointer"
                  >
                    Select Media
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#F0F0F1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#50575E]">
                <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Auto-Sitemap Enabled: Published posts automatically update /sitemap.xml, /post-sitemap.xml, /news-sitemap.xml &amp; create their own post sitemap
                </span>
                <div className="flex flex-wrap items-center gap-3 font-mono">
                  <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-[#2271B1] hover:underline">
                    /sitemap.xml
                  </a>
                  {slug && status === "published" && (
                    <a
                      href={`/post-sitemap/${encodeURIComponent(slug)}.xml`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:underline"
                    >
                      /post-sitemap/{slug}.xml
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: WordPress Metaboxes (4/12) */}
        <div className="lg:col-span-4 space-y-4">
          {/* 1. PUBLISH METABOX */}
          <div className="bg-white border border-[#C3C4C7] rounded-sm shadow-xs">
            <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] font-semibold text-xs text-[#1D2327]">
              Publish
            </div>
            <div className="p-4 space-y-3 text-xs text-[#1D2327]">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleAction("draft")}
                  className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] bg-[#F6F7F7] hover:bg-[#F0F6FC] rounded-sm font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" /> Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className="px-3 py-1.5 border border-[#8C8F94] text-[#1D2327] bg-[#F6F7F7] hover:bg-white rounded-sm font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> Preview
                </button>
              </div>

              <div className="pt-2 border-t border-[#F0F0F1] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[#50575E]">Current Status:</span>
                  <strong className="uppercase text-[11px]">{status.replace("_", " ")}</strong>
                </div>

                {!isContributor && (
                  <div>
                    <label className="block text-[#50575E] mb-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Schedule Date / Time:
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="w-full border border-[#8C8F94] px-2 py-1 text-xs rounded-sm text-[#1D2327]"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#DCDCDE] flex flex-wrap items-center justify-between gap-2">
                {isContributor ? (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleAction("pending_review")}
                    className="w-full py-2 bg-[#2271B1] hover:bg-[#135E96] text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" /> {isSaving ? "Submitting..." : "Submit for Review"}
                  </button>
                ) : (
                  <>
                    {scheduledAt && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleAction("scheduled")}
                        className="px-3 py-2 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] font-semibold rounded-sm cursor-pointer disabled:opacity-50"
                      >
                        Schedule
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleAction("published")}
                      className="flex-1 py-2 px-4 bg-[#2271B1] hover:bg-[#135E96] text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isSaving ? "Saving..." : editingPost?.status === "published" ? "Update" : "Publish"}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 2. CLEAR 3-STEP PLACEMENT: Step 1 (Primary Page/Category) + Step 2 (Home) + Step 3 (Auto-Distribution) */}
          <div className="space-y-2.5">
            {/* Simple Live Summary: Where Will This Post Show? */}
            <div className="bg-[#EEF5FC] border border-[#2271B1] px-3.5 py-3 rounded-sm space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#135E96]">
                Where will this post show?
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#B6C7D8] font-semibold text-[#1D2327]">
                  Main Page:{" "}
                  {category === "news"
                    ? "News"
                    : category === "features"
                    ? "Features"
                    : category === "trade"
                    ? "Box Office & Trade"
                    : category === "movie-analysis"
                    ? "Review Round Up"
                    : category === "festivals-awards"
                    ? "Festivals & Awards"
                    : category}
                </span>
                {sections.includes("home") && (
                  <span className="px-2 py-0.5 rounded-full bg-[#2271B1] text-white font-semibold">
                    Home Page
                  </span>
                )}
                {isHero && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-black font-semibold">
                    Top Hero Slider
                  </span>
                )}
                {isTrending && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-semibold">
                    Trending Now
                  </span>
                )}
                {isEditorPick && (
                  <span className="px-2 py-0.5 rounded-full bg-purple-700 text-white font-semibold">
                    Editor&apos;s Pick
                  </span>
                )}
                {tags.some((t) => t.toLowerCase() === "golden-gem") && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-semibold">
                    Golden Gem
                  </span>
                )}
              </div>
            </div>

            <div className="bg-[#F0F6FC] border border-[#2271B1]/30 border-l-4 border-l-[#2271B1] px-3.5 py-2 rounded-sm">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#2271B1]">
                Step 1 — Primary Page / Category
              </div>
              <p className="text-[11px] text-[#50575E]">
                Controls which website page and URL section the post belongs to.
              </p>
            </div>
            <WpPostCategoriesBox
              categories={categories}
              wpCategories={wpCategories}
              subcategory={subcategory}
              sections={sections}
              onToggleCategory={toggleWpCategory}
              onToggleHomeSection={toggleHomeSection}
              onSetPrimary={(val, opt) => {
                setSubcategory(val);
                if (opt) {
                  setCategory(opt.routeCategory);
                  setSections((sPrev) => (sPrev.includes(opt.sectionKey) ? sPrev : [...sPrev, opt.sectionKey]));
                  if (opt.parentName && !wpCategories.includes(opt.parentName)) {
                    setWpCategories((prev) => Array.from(new Set([...prev, opt.parentName!, val])));
                    return;
                  }
                }
                if (!wpCategories.includes(val)) {
                  setWpCategories((prev) => [...prev, val]);
                }
              }}
              onClearAll={() => setWpCategories([])}
            />

            {/* Step 2 — Home Page Placement (Secondary) */}
            <div className="bg-white border border-[#C3C4C7] rounded-sm shadow-xs">
              <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#2271B1]" />
                <div>
                  <div className="font-semibold text-xs text-[#1D2327]">
                    Step 2 — Home Page Placement (Secondary)
                  </div>
                </div>
              </div>
              <div className="p-4 space-y-2 text-xs text-[#1D2327]">
                {canFeatureSpotlight && (
                  <div className="pb-2 mb-2 border-b border-[#E5E7EB] space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#646970]">
                      Quick Placement Presets
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCategory("news");
                          setSubcategory("Top News");
                          setIsHero(false);
                          setIsTrending(true);
                          setIsEditorPick(false);
                          setSections((prev) => Array.from(new Set([...prev, "home", "news-world"])));
                        }}
                        className="text-left px-2.5 py-1.5 rounded-sm border border-[#C3C4C7] bg-[#F6F7F7] hover:border-[#2271B1] hover:bg-[#F0F6FC] text-[11px] font-medium cursor-pointer"
                      >
                        News → Home Trending &amp; News Top
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCategory("features");
                          setSubcategory("Top Feature");
                          setIsHero(true);
                          setIsTrending(false);
                          setIsEditorPick(true);
                          setSections((prev) => Array.from(new Set([...prev, "home", "features"])));
                        }}
                        className="text-left px-2.5 py-1.5 rounded-sm border border-[#C3C4C7] bg-[#F6F7F7] hover:border-[#2271B1] hover:bg-[#F0F6FC] text-[11px] font-medium cursor-pointer"
                      >
                        Feature → Home Top + Editor&apos;s Pick
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCategory("features");
                          setSubcategory("Special Feature");
                          setIsHero(true);
                          setIsTrending(false);
                          setIsEditorPick(false);
                          setSections((prev) => Array.from(new Set([...prev, "home", "features"])));
                        }}
                        className="text-left px-2.5 py-1.5 rounded-sm border border-[#C3C4C7] bg-[#F6F7F7] hover:border-[#2271B1] hover:bg-[#F0F6FC] text-[11px] font-medium cursor-pointer"
                      >
                        Editorial → Home Top &amp; Editorial Top
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCategory("features");
                          setSubcategory("Special Feature");
                          setIsHero(false);
                          setIsTrending(false);
                          setIsEditorPick(true);
                          setSections((prev) => Array.from(new Set([...prev, "home", "features"])));
                          setTags((prev) => (prev.some((t) => t.toLowerCase() === "golden-gem") ? prev : [...prev, "golden-gem"]));
                        }}
                        className="text-left px-2.5 py-1.5 rounded-sm border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-900 cursor-pointer"
                      >
                        Special Article → Home Golden Gem (Not Top)
                      </button>
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sections.includes("home")}
                    onChange={toggleHomeSection}
                    className="accent-[#2271B1]"
                  />
                  <span>Show on Home Page</span>
                </label>
                {canFeatureSpotlight && (
                  <>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isHero}
                        onChange={(e) => setIsHero(e.target.checked)}
                        className="accent-[#2271B1]"
                      />
                      <span>Hero Carousel Spotlight</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isTrending}
                        onChange={(e) => setIsTrending(e.target.checked)}
                        className="accent-[#2271B1]"
                      />
                      <span>Trending Now</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isEditorPick}
                        onChange={(e) => setIsEditorPick(e.target.checked)}
                        className="accent-[#2271B1]"
                      />
                      <span>Editor&apos;s Pick</span>
                    </label>
                  </>
                )}
              </div>
            </div>

            {/* Step 3 — Auto-Distribution Helper Note */}
            <div className="bg-[#F6F7F7] border border-[#C3C4C7] border-l-4 border-l-emerald-600 px-3.5 py-2.5 rounded-sm text-[11px] text-[#50575E]">
              <div className="font-bold text-emerald-800 uppercase tracking-wide mb-0.5">
                Step 3 — Auto-Distribution
              </div>
              <p>Automatically appears in Latest feeds on Home, its Primary Page, and reading templates.</p>
            </div>
          </div>

          {/* 3. TAGS METABOX (Free-text + Live Autocomplete - Brief Section 5.3) */}
          <div className="bg-white border border-[#C3C4C7] rounded-sm shadow-xs">
            <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] font-semibold text-xs text-[#1D2327] flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <TagIcon className="w-3.5 h-3.5 text-[#2271B1]" /> Tags
              </span>
              <button
                type="button"
                onClick={handleSuggestTags}
                className="text-[10px] text-[#2271B1] hover:underline font-medium flex items-center gap-1 cursor-pointer"
              >
                <Wand2 className="w-3 h-3" /> Auto-Extract
              </button>
            </div>
            <div className="p-4 space-y-2.5 relative">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTagsFromRaw(tagInput);
                    }
                  }}
                  onBlur={() => {
                    if (tagInput.trim()) addTagsFromRaw(tagInput);
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData("text");
                    if (pasted && (pasted.includes(",") || pasted.includes(";") || pasted.includes("\n"))) {
                      e.preventDefault();
                      addTagsFromRaw(`${tagInput ? `${tagInput},` : ""}${pasted}`);
                    }
                  }}
                  placeholder="bollywood, srk, king, box office"
                  className="flex-1 border border-[#8C8F94] px-2.5 py-1.5 text-xs text-[#1D2327] rounded-sm focus:outline-none focus:border-[#2271B1]"
                />
                <button
                  type="button"
                  onClick={() => addTagsFromRaw(tagInput)}
                  className="px-3 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-xs text-[#1D2327] rounded-sm cursor-pointer"
                >
                  Add
                </button>
              </div>
              <p className="text-[10px] text-[#646970]">
                Separate tags with commas (e.g. <strong>bollywood, srk, king</strong>). Auto-splits on Enter, Add, blur, or Save.
              </p>

              {showTagDropdown && tagSuggestions.length > 0 && (
                <div className="border border-[#C3C4C7] bg-white shadow-md rounded-sm max-h-40 overflow-y-auto divide-y divide-[#F0F0F1]">
                  {tagSuggestions.map((s) => (
                    <button
                      key={s.tag}
                      type="button"
                      onClick={() => addTag(s.tag)}
                      className="w-full text-left px-3 py-1.5 text-xs text-[#1D2327] hover:bg-[#F0F6FC] flex items-center justify-between cursor-pointer"
                    >
                      <span>{s.tag}</span>
                      <span className="text-[10px] text-[#646970]">{s.count} posts</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F0F0F1] border border-[#C3C4C7] text-[#1D2327] text-xs rounded-full"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => setTags(tags.filter((x) => x !== t))}
                      className="text-[#646970] hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {tags.length === 0 && (
                  <p className="text-[11px] text-[#646970]">
                    Add actor, director, or franchise tags to power automatic sidebar recommendations.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 4. FEATURED IMAGE METABOX */}
          <div className="bg-white border border-[#C3C4C7] rounded-sm shadow-xs">
            <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] font-semibold text-xs text-[#1D2327] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#2271B1]" /> Featured Image
            </div>
            <div className="p-4 space-y-2.5">
              {image && (
                <div className="w-full aspect-video bg-[#F0F0F1] border border-[#DCDCDE] overflow-hidden rounded-sm">
                  <img src={image} alt={imageAlt || title || "Featured preview"} className="w-full h-full object-cover" />
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  onOpenMediaPicker(
                    "featured-image",
                    (opts) => {
                      if (opts.url) setImage(opts.url);
                      if (opts.alt && !imageAlt.trim()) setImageAlt(opts.alt);
                    },
                    (url) => setImage(url)
                  )
                }
                className="w-full py-1.5 px-3 border border-[#2271B1] text-[#2271B1] bg-[#F6F7F7] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm cursor-pointer"
              >
                {image ? "Replace Featured Image" : "Set Featured Image"}
              </button>
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="Or paste Image URL (https://...)"
                className="w-full border border-[#8C8F94] px-2.5 py-1 text-xs text-[#1D2327] rounded-sm"
              />
              <div>
                <label className="block text-[11px] font-medium text-[#50575E] mb-1">
                  Featured Image Alt Text (SEO &amp; Accessibility)
                </label>
                <input
                  type="text"
                  value={imageAlt}
                  onChange={(e) => setImageAlt(e.target.value)}
                  placeholder="Describe image for screen readers & Google News..."
                  className="w-full border border-[#8C8F94] px-2.5 py-1 text-xs text-[#1D2327] rounded-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#50575E] mb-1">Crop Focal Point</label>
                <select
                  value={focalPoint}
                  onChange={(e) => setFocalPoint(e.target.value as any)}
                  className="w-full border border-[#8C8F94] px-2 py-1 text-xs text-[#1D2327] rounded-sm bg-white"
                >
                  <option value="center">Center (Default)</option>
                  <option value="top">Top (Faces / Portraits)</option>
                  <option value="bottom">Bottom</option>
                </select>
              </div>
            </div>
          </div>

          {/* 5. AUTHORS (PRIMARY & CO-AUTHOR) */}
          <div className="bg-white border border-[#C3C4C7] rounded-sm shadow-xs">
            <div className="px-4 py-2.5 border-b border-[#DCDCDE] bg-[#F6F7F7] font-semibold text-xs text-[#1D2327] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#2271B1]" /> Author &amp; Co-Author
            </div>
            <div className="p-4 space-y-3 text-xs text-[#1D2327]">
              <div>
                <label className="block text-[11px] font-medium text-[#50575E] mb-1">Primary Author</label>
                <select
                  value={authorId}
                  onChange={(e) => {
                    const nextPrimary = e.target.value;
                    setAuthorId(nextPrimary);
                    if (coAuthorId === nextPrimary) setCoAuthorId("");
                  }}
                  disabled={isAuthorOnly && Boolean(userAuthorId)}
                  className="w-full border border-[#8C8F94] px-2 py-1.5 text-xs text-[#1D2327] rounded-sm bg-white disabled:bg-[#F0F0F1]"
                >
                  {authors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#50575E] mb-1">
                  Second Writer (Co-Author) <span className="text-[#8C8F94] font-normal">(Optional)</span>
                </label>
                <select
                  value={coAuthorId}
                  onChange={(e) => setCoAuthorId(e.target.value)}
                  className="w-full border border-[#8C8F94] px-2 py-1.5 text-xs text-[#1D2327] rounded-sm bg-white"
                >
                  <option value="">None (Single Author)</option>
                  {authors
                    .filter((a) => a.id !== authorId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.role})
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LIVE ARTICLE PREVIEW MODAL */}
      {showPreview && (
        <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white max-w-4xl w-full max-h-[90vh] overflow-y-auto rounded-sm shadow-2xl border border-[#C3C4C7]">
            <div className="sticky top-0 bg-[#1D2327] text-white px-5 py-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Live Article Preview ({postType.toUpperCase()} — {status.replace("_", " ").toUpperCase()})
              </span>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="px-3 py-1 bg-[#2271B1] text-white text-xs rounded-sm cursor-pointer"
              >
                Close Preview
              </button>
            </div>
            <div className="p-6 md:p-10 space-y-5">
              <span className="inline-block bg-[#0E0E0E] text-white text-[11px] font-bold uppercase px-2.5 py-1">
                {subcategory || category}
              </span>
              <h1 className="font-serif font-bold text-3xl md:text-4xl text-[#0E0E0E] leading-tight">
                {title || "Untitled Story"}
              </h1>
              {subHeadline && (
                <p className="font-serif italic text-lg text-[#555]">{subHeadline}</p>
              )}
              {image && (
                <img src={image} alt={title} className="w-full max-h-[420px] object-cover border border-[#DDD9D0]" />
              )}
              {summary && (
                <p className="font-serif italic text-[#444] border-l-4 border-[#C5A059] pl-4">{summary}</p>
              )}
              <div
                className="font-serif text-[17px] leading-relaxed text-[#222] prose-article"
                dangerouslySetInnerHTML={{ __html: content || "<p>No content written yet.</p>" }}
              />
              {tags.length > 0 && (
                <div className="pt-4 border-t border-[#DDD9D0] flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <span key={t} className="text-xs px-2 py-0.5 bg-[#F3F0E8] text-[#0E0E0E] rounded-sm">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
