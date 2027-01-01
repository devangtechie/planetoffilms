import React, { useEffect, useMemo, useState } from "react";
import { Article, Author, WebStory, AdSlotsConfig } from "../types";
import { Facebook, Link2, ChevronRight, BookOpen, TrendingUp, ArrowRight, Clock } from "lucide-react";
import { Translations } from "../i18n";
import { formatDate, formatCategory, getReadingTime, getImageFocalClass } from "../lib/formatters";
import { fetchRelatedPosts } from "../lib/api";
import AdSlotBanner from "./AdSlotBanner";
import ArticleComments from "./ArticleComments";
import WebStoryPlayerModal from "./WebStoryPlayerModal";

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

interface ArticleDetailViewProps {
  article: Article;
  authors: Author[];
  articles: Article[];
  webStories?: WebStory[];
  adSlots?: AdSlotsConfig | null;
  onSelectArticle: (art: Article) => void;
  onNavigate?: (page: string) => void;
  t: Translations;
  lang: string;
}

export default function ArticleDetailView({
  article,
  authors,
  articles,
  webStories,
  adSlots,
  onSelectArticle,
  onNavigate,
  t,
  lang
}: ArticleDetailViewProps) {

  const [esRelatedPosts, setEsRelatedPosts] = useState<Article[]>([]);
  const [playingStory, setPlayingStory] = useState<WebStory | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    if (article.slug) {
      fetchRelatedPosts(article.slug, 8).then((items) => {
        if (active && Array.isArray(items) && items.length > 0) {
          setEsRelatedPosts(items);
        } else if (active) {
          setEsRelatedPosts([]);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [article.id, article.slug]);

  const authorList = useMemo(() => {
    const ids = [article.authorId, ...(article.coAuthorIds || [])].filter(Boolean);
    const uniqueIds = Array.from(new Set(ids));
    const resolved = uniqueIds
      .map((id) => authors.find((a) => a.id === id))
      .filter((a): a is Author => Boolean(a));
    if (resolved.length > 0) return resolved;
    return [
      {
        id: article.authorId || "editorial-staff",
        name: "Editorial Staff",
        role: "Contributor",
        avatar: "",
        bio: "",
      },
    ];
  }, [article.authorId, article.coAuthorIds, authors]);

  const toAuthorSlug = (name: string) =>
    (name || "desk")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  // Related: same category (Memoized)
  const relatedStories = useMemo(
    () => articles.filter((a) => a.id !== article.id && a.category === article.category).slice(0, 4),
    [articles, article.id, article.category]
  );

  // More from category (different from related)
  const moreSuggestions = useMemo(
    () =>
      articles
        .filter(
          (a) =>
            a.id !== article.id &&
            a.category === article.category &&
            !relatedStories.some((r) => r.id === a.id)
        )
        .slice(0, 3),
    [articles, article.id, article.category, relatedStories]
  );

  // Trending This Week
  const trendingArticles = useMemo(
    () => articles.filter((a) => a.id !== article.id && a.isTrending).slice(0, 3),
    [articles, article.id]
  );

  // Recommended for You
  const recommendedArticles = useMemo(
    () =>
      articles
        .filter(
          (a) =>
            a.id !== article.id &&
            !relatedStories.some((r) => r.id === a.id) &&
            !trendingArticles.some((r) => r.id === a.id)
        )
        .sort((a, b) => b.views - a.views)
        .slice(0, 4),
    [articles, article.id, relatedStories, trendingArticles]
  );

  const handleShareCopy = () => {
    navigator.clipboard.writeText(article.canonicalUrl || window.location.href);
    alert("Link Copied!");
  };

  return (
    <div className="animate-fade-in bg-white w-full py-6 px-4 md:px-8">
      <div className="max-w-[1300px] mx-auto">
        {/* Breadcrumb */}
        <div className="flex items-center space-x-2 text-xs font-sans font-bold tracking-widest uppercase text-[#888] mb-6 py-4 border-b border-[#DDD9D0]">
          <button 
            type="button" 
            onClick={() => onNavigate ? onNavigate("home") : window.history.back()} 
            className="cursor-pointer hover:text-accent transition-colors text-[#0E0E0E]"
          >
            {t.home}
          </button>
          <ChevronRight className="w-3.5 h-3.5" />
          <span 
            onClick={() => onNavigate?.(article.category === "movie-analysis" ? "review-round-up" : article.category)} 
            className="cursor-pointer hover:text-accent transition-colors capitalize"
          >
            {formatCategory(article.category)}
          </span>
          {article.subcategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-[#888]">{formatCategory(article.subcategory)}</span>
            </>
          )}
        </div>

      {/* Main Two-Column Layout (70% Article Left, 30% Spotlight Right on Desktop & Mobile Desktop View) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 xl:gap-14 w-full mx-auto items-start">
        {/* Left Column: Full Article Content (Spans 8 out of 12 = ~70%) */}
        <article className="w-full md:col-span-8 min-w-0">
          {/* Category Kicker */}
          <div className="flex items-center gap-2 mb-3">
            <span className="bg-[#0E0E0E] text-white kicker px-3 py-1 uppercase font-bold text-xs tracking-wider">
              {formatCategory(article.subcategory || article.category).toUpperCase()}
            </span>
            {article.isTrending && (
              <span className="text-accent kicker font-bold text-xs uppercase tracking-wider">
                Trending
              </span>
            )}
          </div>

          {/* Article Title & Optional Sub-headline */}
          <h1 className="font-serif font-bold text-2xl sm:text-3xl md:text-4xl text-[#0E0E0E] leading-tight mb-2">
            {article.title}
          </h1>
          {article.subHeadline && (
            <p className="font-serif italic text-base sm:text-lg text-[#555] mb-3 leading-snug">
              {article.subHeadline}
            </p>
          )}

          {/* Author Box directly below Title (Supports Single & Multiple Co-Authors) */}
          <div className="flex items-center gap-3.5 my-4 pb-4 border-b border-[#DDD9D0] w-full text-left">
            <div className="flex items-center -space-x-2.5 flex-shrink-0">
              {authorList.map((auth) => {
                const slug = toAuthorSlug(auth.name);
                return (
                  <button
                    key={auth.id}
                    type="button"
                    onClick={() => onNavigate?.(`author/${slug}`)}
                    title={auth.name}
                    className="rounded-full ring-2 ring-white cursor-pointer flex-shrink-0"
                  >
                    {auth.avatar ? (
                      <img
                        src={auth.avatar}
                        alt={auth.name}
                        className="w-11 h-11 rounded-full object-cover border border-[#DDD9D0]"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#0E0E0E] text-accent flex items-center justify-center font-sans font-bold text-sm border border-accent/40">
                        {auth.name.charAt(0)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="min-w-0">
              <p className="font-sans font-bold text-[#0E0E0E] text-sm tracking-wide flex flex-wrap items-center gap-x-1">
                <span className="font-normal text-[#666]">By</span>
                {authorList.map((auth, idx) => {
                  const slug = toAuthorSlug(auth.name);
                  const isLast = idx === authorList.length - 1;
                  const isSecondLast = idx === authorList.length - 2;
                  return (
                    <React.Fragment key={auth.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate?.(`author/${slug}`)}
                        className="hover:text-accent transition-colors cursor-pointer underline-offset-2 hover:underline"
                      >
                        {auth.name}
                      </button>
                      {!isLast && (
                        <span className="font-normal text-[#666]">
                          {isSecondLast ? " &" : ","}
                        </span>
                      )}
                    </React.Fragment>
                  );
                })}
              </p>
              <span className="text-accent font-semibold text-xs block truncate">
                {authorList.map((a) => a.role || "Contributor").join(" · ")}
              </span>
            </div>
          </div>

          {/* Featured Image with Alt Text & Caption */}
          <figure className="my-6 w-full bg-[#EAE6DE] overflow-hidden border border-[#DDD9D0] relative group">
            <div className="w-full aspect-[16/9] md:aspect-[21/10] overflow-hidden">
              <img 
                src={article.image} 
                alt={article.imageAlt || article.title} 
                className={`w-full h-full object-cover ${getImageFocalClass(article.image, article.focalPoint)}`}
              />
            </div>
            {article.imageAlt && (
              <figcaption className="px-3 py-1.5 bg-[#FAF8F5] border-t border-[#DDD9D0] text-[11px] font-sans text-[#666] italic">
                {article.imageAlt}
              </figcaption>
            )}
          </figure>

          {/* Date & Reading Time */}
          <div className="flex items-center gap-2 text-xs font-sans font-bold text-[#777] uppercase tracking-wider mb-8 pb-3 border-b border-[#DDD9D0]">
            <span className="text-black">{formatDate(article.publishDate, "full")}</span>
            <span>•</span>
            <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-[#888]" /> {getReadingTime(article.content || article.summary)}</span>
          </div>

          {/* Article Main Body HTML with Proper Image Wrapping & Readable Font Size */}
          <div className="font-serif text-[16px] md:text-[17px] text-[#222] leading-[1.8] prose-article article-body clearfix">
            {article.content && /<[a-z][\s\S]*>/i.test(article.content) ? (
              <div 
                dangerouslySetInnerHTML={{ __html: article.content }} 
                className="prose-article article-content clearfix"
              />
            ) : (
              (article.content || article.summary).split(/\n+/).filter(Boolean).map((para, idx) => (
                <p key={idx} className="mb-5 leading-[1.8] text-[17px]">
                  {para}
                </p>
              ))
            )}
          </div>

          {/* Tags */}
          {article.tags && article.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-8 mt-10 border-t border-[#DDD9D0]">
              <span className="kicker text-[#888] text-xs self-center mr-2">Tags:</span>
              {Array.from(
                new Set(
                  article.tags
                    .flatMap((t) => String(t || "").split(/[,;\n]+/))
                    .map((t) => t.trim().replace(/^#/, ""))
                    .filter(Boolean)
                )
              ).map((tag, idx) => (
                <span
                  key={`${tag}-${idx}`}
                  className="tag-pill text-[#0E0E0E] cursor-pointer hover:border-black"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* "Share this post :" Section matching reference */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-8 pt-6 border-t-2 border-[#0E0E0E] bg-[#FAF8F5] p-5 border border-[#DDD9D0]">
            <span className="font-sans font-bold text-sm uppercase tracking-wider text-[#0E0E0E]">
              Share this post :
            </span>
            <div className="flex items-center gap-2">
              <a href="https://facebook.com/planetoffilms" target="_blank" rel="noopener noreferrer"
                className="px-3 py-1.5 border border-[#DDD9D0] bg-white hover:bg-[#0E0E0E] hover:text-white transition-colors flex items-center gap-1.5 text-xs font-bold font-sans"
                title="Share on Facebook">
                <Facebook className="w-3.5 h-3.5 text-blue-600" />
                <span>Facebook</span>
              </a>
              <a href="https://x.com/planetoffilms" target="_blank" rel="noopener noreferrer"
                className="px-3 py-1.5 border border-[#DDD9D0] bg-white hover:bg-[#0E0E0E] hover:text-white transition-colors flex items-center gap-1.5 text-xs font-bold font-sans"
                title="Share on X">
                <XIcon className="w-3.5 h-3.5 text-black" />
                <span>X-twitter</span>
              </a>
              <button onClick={handleShareCopy}
                className="px-3 py-1.5 border border-[#DDD9D0] bg-white hover:bg-accent hover:text-black transition-colors flex items-center gap-1.5 text-xs font-bold font-sans cursor-pointer"
                title="Copy Link">
                <Link2 className="w-3.5 h-3.5 text-accent" />
                <span>Copy Link</span>
              </button>
            </div>
          </div>

          {/* In-Feed Native Ad Slot inside Article Page */}
          <AdSlotBanner adSlots={adSlots} placement="inFeed" className="mt-8" />

          {/* Viewer Comments Section for Every Article / Post / Blog */}
          <ArticleComments article={article} />
        </article>

        {/* Right Column: Sticky Sidebar matching reference (SPOT LIGHT + WEB STORIES) (Spans 4 out of 12 = ~30%) */}
        <aside className="w-full md:col-span-4 space-y-10 sticky top-24 min-w-0">
          {/* SPOT LIGHT / AUTO RELATED POSTS Section */}
          <div className="bg-white border border-[#DDD9D0] p-6 shadow-sm">
            <div className="border-b-2 border-accent pb-3 mb-5 flex items-center justify-between">
              <h3 className="font-display font-black text-xl uppercase tracking-wider text-[#0E0E0E]">
                {esRelatedPosts.length > 0 ? "RELATED STORIES" : "SPOT LIGHT"}
              </h3>
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
            </div>

            <div className="space-y-5">
              {(esRelatedPosts.length > 0
                ? esRelatedPosts
                : articles.filter((a) => a.id !== article.id)
              ).slice(0, 7).map((art) => (
                <div
                  key={art.id}
                  onClick={() => onSelectArticle(art)}
                  className="group cursor-pointer flex gap-3.5 pb-4 border-b border-[#F0ECE1] last:border-b-0 last:pb-0"
                >
                  <div className="w-20 h-16 flex-shrink-0 bg-[#0E0E0E] overflow-hidden relative">
                    <img src={art.image} alt={art.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="kicker text-accent text-[9px] uppercase font-bold block mb-1">
                      {art.subcategory || art.category}
                    </span>
                    <h4 className="font-display font-bold text-xs text-[#0E0E0E] group-hover:text-accent transition-colors line-clamp-2 leading-snug mb-1">
                      {art.title}
                    </h4>
                    <span className="kicker text-[10px] text-[#888]">
                      {formatDate(art.publishDate, "short")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar Rectangle Ad Slot (300x250) */}
          <AdSlotBanner adSlots={adSlots} placement="sidebar" />

          {/* WEB STORIES Section */}
          <div className="bg-[#0E0E0E] text-white p-6 border border-[#222]">
            <div className="border-b border-[#333] pb-3 mb-4 flex items-center justify-between">
              <h3 className="font-display font-black text-lg uppercase tracking-wider text-accent">
                WEB STORIES
              </h3>
              <button 
                type="button"
                onClick={() => onNavigate ? onNavigate("web-stories") : (window.location.href = "/web-stories")} 
                className="kicker text-[10px] text-white/70 hover:text-accent flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3 text-accent" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(webStories && webStories.length > 0
                ? webStories.slice(0, 4)
                : articles.filter(a => a.category === "movie-analysis" || a.isEditorPick).slice(0, 4)
              ).map((item: any) => {
                const isStory = Boolean(item.link && (item.posterUrl || item.image));
                const isNativeStory = Boolean(item.slides && item.slides.length > 0) || (item.link || "").startsWith("/web-stories/");
                return isNativeStory ? (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPlayingStory(item)}
                    className="group cursor-pointer bg-neutral-900 border border-[#333] p-1.5 flex flex-col card-hover-lift block text-left w-full"
                  >
                    <div className="w-full aspect-[9/16] bg-neutral-800 overflow-hidden mb-2 relative">
                      <img 
                        src={item.posterUrl || item.image} 
                        alt={item.title} 
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300" 
                      />
                    </div>
                    <h5 className="font-sans font-bold text-[10px] text-white line-clamp-2 leading-tight group-hover:text-accent">
                      {item.title}
                    </h5>
                  </button>
                ) : (
                  <a
                    key={item.id}
                    href={isStory ? item.link : undefined}
                    target={isStory ? "_blank" : undefined}
                    rel={isStory ? "noopener noreferrer" : undefined}
                    onClick={!isStory ? () => onSelectArticle(item) : undefined}
                    className="group cursor-pointer bg-neutral-900 border border-[#333] p-1.5 flex flex-col card-hover-lift block"
                  >
                    <div className="w-full aspect-[9/16] bg-neutral-800 overflow-hidden mb-2 relative">
                      <img 
                        src={item.posterUrl || item.image} 
                        alt={item.title} 
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300" 
                      />
                    </div>
                    <h5 className="font-sans font-bold text-[10px] text-white line-clamp-2 leading-tight group-hover:text-accent">
                      {item.title}
                    </h5>
                  </a>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
      </div>

      {/* Related Stories — Up Next */}
      <div className="mt-14 border-t border-[#DDD9D0] pt-12 bg-[#FAF9F5] pb-16 w-full -mx-4 md:-mx-8 px-4 md:px-8">
        <div className="max-w-[1300px] mx-auto space-y-14">
          {/* Related Articles */}
          <div>
            <div className="flex items-center justify-between mb-8">
              <h3 className="font-sans font-bold text-2xl md:text-3xl uppercase tracking-tight text-[#0E0E0E] border-l-4 border-accent pl-3.5 leading-none">
                {t.relatedArticles}
              </h3>
              <span className="kicker text-[#888] text-xs">
                {t.moreFrom} {article.category}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedStories.map((story) => (
                <div
                  key={story.id}
                  onClick={() => onSelectArticle(story)}
                  className="group cursor-pointer flex flex-col card-hover-lift bg-white border border-[#DDD9D0] p-3"
                >
                  <div className="w-full aspect-[16/10] hover-image-zoom relative mb-3 bg-[#EAE6DE] overflow-hidden">
                    <img src={story.image} alt={story.title} className="w-full h-full object-cover" />
                  </div>
                  <span className="kicker text-accent mb-1.5 block text-xs">{story.category}</span>
                  <h4 className="font-display font-bold text-base leading-snug text-[#0E0E0E] headline-hover line-clamp-2">
                    {story.title}
                  </h4>
                  <p className="font-serif text-xs text-[#666] mt-2 line-clamp-2 leading-relaxed">
                    {story.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Recommended for You */}
          <div>
            <div className="flex items-center justify-between mb-8">
              <h3 className="font-sans font-bold text-2xl md:text-3xl uppercase tracking-tight text-[#0E0E0E] border-l-4 border-[#0E0E0E] pl-3.5 leading-none">
                Recommended for You
              </h3>
              <span className="kicker text-[#888] text-xs">
                Hand-picked selections
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {recommendedArticles.map((story) => (
                <div
                  key={story.id}
                  onClick={() => onSelectArticle(story)}
                  className="group cursor-pointer flex flex-col card-hover-lift border border-[#DDD9D0] bg-white p-4"
                >
                  <span className="kicker text-[#0E0E0E] mb-2 block border-b border-[#DDD9D0] pb-2 text-xs">{story.category}</span>
                  <h4 className="font-display font-bold text-base leading-snug text-[#0E0E0E] headline-hover line-clamp-2 mb-3">
                    {story.title}
                  </h4>
                  <div className="mt-auto pt-3 flex items-center justify-between text-xs text-[#888] uppercase tracking-widest font-sans font-bold">
                    <span>Read Article</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {playingStory && (
        <WebStoryPlayerModal story={playingStory} onClose={() => setPlayingStory(null)} />
      )}
    </div>
  );
}
