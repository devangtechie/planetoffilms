// src/components/EditorialView.tsx
// Dedicated /editorial hub placed next to Web Stories in navigation

import React from "react";
import { Article, Author } from "../types";
import { formatDate, formatCategory } from "../lib/formatters";
import { matchesWpCategoryFilter } from "../lib/wpCategories";
import { PenTool, Users, ArrowRight } from "lucide-react";

interface EditorialViewProps {
  articles: Article[];
  authors: Author[];
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

function toAuthorSlug(name: string): string {
  return (name || "desk")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function EditorialView({
  articles,
  authors,
  onSelectArticle,
  onNavigate,
}: EditorialViewProps) {
  const editorialArticles = articles.filter(
    (a) =>
      a.postType === "blog" ||
      a.category === "features" ||
      a.category === "movie-analysis" ||
      matchesWpCategoryFilter(a, "POF Features") ||
      matchesWpCategoryFilter(a, "Special Feature")
  );
  const feed = (editorialArticles.length > 0 ? editorialArticles : articles).slice(0, 12);
  const getAuthorName = (id: string) => authors.find((a) => a.id === id)?.name || "Editorial Staff";

  return (
    <div className="animate-fade-in space-y-12">
      <div className="border-b border-[#2A2A2A] pb-6">
        <div className="flex items-center gap-2 text-xs kicker text-accent font-bold uppercase mb-2">
          <PenTool className="w-4 h-4" />
          <span>Columns, Opinion Essays &amp; Bureau Voices</span>
        </div>
        <h1 className="masthead-title text-4xl md:text-5xl text-white font-black mb-3 tracking-tight">
          Editorial
        </h1>
        <p className="font-serif text-[#DDD9D0] text-base md:text-lg max-w-3xl">
          Long-form critical essays, staff perspectives, and writer profiles from the Planet of Films editorial bureau.
        </p>
      </div>

      {/* Editorial Authors Strip */}
      {authors.length > 0 && (
        <section className="bg-[#121216] border border-[#26262F] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#26262F] pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-accent" />
              <h2 className="font-display font-bold text-2xl text-white">
                Editorial Staff &amp; Contributing Writers
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("about")}
              className="kicker text-xs text-accent hover:text-white font-bold uppercase cursor-pointer"
            >
              About &amp; Team →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {authors.map((auth) => {
              const slug = toAuthorSlug(auth.name);
              return (
                <button
                  key={auth.id}
                  type="button"
                  onClick={() => onNavigate(`author/${slug}`)}
                  className="bg-[#1A1A20] border border-[#2B2B35] hover:border-accent p-4 text-left flex items-start gap-3 transition cursor-pointer group"
                >
                  {auth.avatar ? (
                    <img
                      src={auth.avatar}
                      alt={auth.name}
                      className="w-12 h-12 rounded-full object-cover border border-[#333] flex-shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#0E0E0E] text-accent flex items-center justify-center font-bold border border-accent/40 flex-shrink-0">
                      {auth.name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base text-white group-hover:text-accent transition truncate">
                      {auth.name}
                    </h3>
                    <span className="text-[11px] kicker text-accent font-semibold block mb-1">
                      {auth.role}
                    </span>
                    <p className="font-serif text-[11px] text-[#AAA] line-clamp-2">
                      {auth.bio}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Editorial Columns & Essays */}
      <section className="space-y-6">
        <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
          <h2 className="font-display font-bold italic text-2xl md:text-3xl text-white">
            Latest Editorial Dispatches
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("articles")}
            className="kicker text-xs text-accent hover:text-white font-bold uppercase flex items-center gap-1 cursor-pointer"
          >
            Full Article Archive <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {feed.map((art) => (
            <article
              key={art.id}
              onClick={() => onSelectArticle(art)}
              className="bg-white border border-[#DDD9D0] p-4 flex flex-col justify-between cursor-pointer group card-hover-lift"
            >
              <div>
                <div className="w-full aspect-[16/9] bg-[#141414] overflow-hidden mb-3">
                  <img
                    src={art.image}
                    alt={art.imageAlt || art.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <span className="kicker text-[10px] text-accent font-bold uppercase block mb-1">
                  {formatCategory(art.subcategory || art.category)}
                </span>
                <h3 className="font-display font-bold text-xl text-[#0E0E0E] group-hover:text-accent transition leading-snug mb-2 line-clamp-2">
                  {art.title}
                </h3>
                <p className="font-serif text-xs text-[#555] line-clamp-3 mb-4">
                  {art.summary}
                </p>
              </div>
              <div className="pt-3 border-t border-[#F0ECE1] flex items-center justify-between text-[11px] kicker text-[#777]">
                <span>By {getAuthorName(art.authorId)}</span>
                <span>{formatDate(art.publishDate, "medium")}</span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
