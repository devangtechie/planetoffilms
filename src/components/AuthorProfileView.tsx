// src/components/AuthorProfileView.tsx
// Author Profile page (/author/:slug) showing bio, photo, and all articles by that author

import React, { useEffect, useState } from "react";
import { Article, Author } from "../types";
import { fetchArticlesPage } from "../lib/api";
import { formatDate, formatCategory } from "../lib/formatters";
import { UserCheck, ArrowLeft, BookOpen } from "lucide-react";

interface AuthorProfileViewProps {
  authorSlug: string;
  authors: Author[];
  articles: Article[];
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

export function slugifyAuthorName(name: string): string {
  return (name || "desk")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function AuthorProfileView({
  authorSlug,
  authors,
  articles,
  onSelectArticle,
  onNavigate,
}: AuthorProfileViewProps) {
  const normSlug = (authorSlug || "").toLowerCase().trim();
  const matchedAuthor =
    authors.find(
      (a) =>
        slugifyAuthorName(a.name) === normSlug ||
        a.id.toLowerCase() === normSlug
    ) || authors[0];

  const [authorArticles, setAuthorArticles] = useState<Article[]>(() =>
    matchedAuthor
      ? articles.filter((art) => art.authorId === matchedAuthor.id)
      : []
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!matchedAuthor) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchArticlesPage({ authorId: matchedAuthor.id, limit: 100, sort: "newest" }).then((res) => {
      if (!active) return;
      if (res && Array.isArray(res.items)) {
        setAuthorArticles(res.items);
      } else {
        setAuthorArticles(articles.filter((art) => art.authorId === matchedAuthor.id));
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [matchedAuthor?.id, articles]);

  if (!matchedAuthor) {
    return (
      <div className="p-12 text-center space-y-4">
        <p className="font-serif text-xl text-white">Author profile not found.</p>
        <button
          type="button"
          onClick={() => onNavigate("editorial")}
          className="bg-accent text-black kicker text-xs font-bold uppercase px-5 py-2.5 cursor-pointer"
        >
          Back to Editorial
        </button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-10">
      <div>
        <button
          type="button"
          onClick={() => onNavigate("editorial")}
          className="kicker text-xs text-accent hover:text-white flex items-center gap-1.5 font-bold uppercase cursor-pointer mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Editorial Directory
        </button>

        {/* Author Hero Bio Card */}
        <div className="bg-[#121216] border border-[#2A2A35] p-6 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center gap-6">
          {matchedAuthor.avatar ? (
            <img
              src={matchedAuthor.avatar}
              alt={matchedAuthor.name}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-2 border-accent flex-shrink-0"
            />
          ) : (
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0E0E0E] text-accent border-2 border-accent flex items-center justify-center font-display font-bold text-4xl flex-shrink-0">
              {matchedAuthor.name.charAt(0)}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs kicker text-accent font-bold uppercase">
              <UserCheck className="w-4 h-4" />
              <span>{matchedAuthor.role || "Editorial Writer"}</span>
            </div>
            <h1 className="masthead-title text-3xl sm:text-5xl text-white font-black">
              {matchedAuthor.name}
            </h1>
            <p className="font-serif text-sm sm:text-base text-[#DDD9D0] max-w-3xl leading-relaxed">
              {matchedAuthor.bio || "Film critic and editorial contributor at Planet of Films."}
            </p>
          </div>
        </div>
      </div>

      {/* Author Articles List */}
      <section className="space-y-6">
        <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-accent" />
            <h2 className="font-display font-bold text-2xl text-white">
              Published Stories by {matchedAuthor.name} ({authorArticles.length})
            </h2>
          </div>
          {loading && <span className="text-xs kicker text-accent">Loading archive...</span>}
        </div>

        {authorArticles.length === 0 && !loading ? (
          <div className="border border-dashed border-[#444] p-10 text-center font-serif italic text-[#AAA]">
            No published stories attributed to this author yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {authorArticles.map((art) => (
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
                  <span>{formatDate(art.publishDate, "medium")}</span>
                  <span className="text-accent font-bold">Read Story →</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
