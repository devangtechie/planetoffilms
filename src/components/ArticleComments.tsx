import React, { useEffect, useState } from "react";
import { MessageSquare, Send, CornerDownRight, CheckCircle2, Star } from "lucide-react";
import { Article, ArticleComment } from "../types";
import { fetchArticleComments, postArticleComment } from "../lib/api";
import { formatDate } from "../lib/formatters";

interface ArticleCommentsProps {
  article: Article;
}

export default function ArticleComments({ article }: ArticleCommentsProps) {
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem("pof_commenter_name") || "";
    } catch {
      return "";
    }
  });
  const [email, setEmail] = useState("");
  const [content, setContent] = useState("");
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [website, setWebsite] = useState(""); // honeypot
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");
    setReplyTo(null);

    const identifier = article.slug || article.id;
    fetchArticleComments(identifier).then((list) => {
      if (active) {
        setComments(list);
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [article.id, article.slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const cleanName = name.trim();
    const cleanContent = content.trim();
    if (cleanName.length < 2) {
      setErrorMsg("Please enter your name (at least 2 characters).");
      return;
    }
    if (cleanContent.length < 2) {
      setErrorMsg("Please write a comment before posting.");
      return;
    }

    setSubmitting(true);
    const res = await postArticleComment(article.slug || article.id, {
      name: cleanName,
      email: email.trim() || undefined,
      content: cleanContent,
      parentId: replyTo?.id,
      rating: rating > 0 ? rating : undefined,
      website,
    });
    setSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.error || "Could not post your comment. Please try again.");
      return;
    }

    try {
      localStorage.setItem("pof_commenter_name", cleanName);
    } catch {}

    if (res.comment) {
      setComments((prev) => [res.comment!, ...prev]);
    } else {
      const refreshed = await fetchArticleComments(article.slug || article.id);
      setComments(refreshed);
    }

    setContent("");
    setRating(0);
    setHoverRating(0);
    setReplyTo(null);
    setSuccessMsg(res.heldForModeration ? "Your comment was submitted for moderation." : "Your comment has been published.");
  };

  const ratedComments = comments.filter((c) => typeof c.rating === "number" && c.rating >= 1 && c.rating <= 5);
  const avgRating =
    ratedComments.length > 0
      ? (ratedComments.reduce((sum, c) => sum + (c.rating || 0), 0) / ratedComments.length).toFixed(1)
      : null;

  const topLevel = comments.filter((c) => !c.parentId || !comments.some((p) => p.id === c.parentId));
  const repliesByParent = new Map<string, ArticleComment[]>();
  for (const c of comments) {
    if (c.parentId && comments.some((p) => p.id === c.parentId)) {
      const list = repliesByParent.get(c.parentId) || [];
      list.push(c);
      repliesByParent.set(c.parentId, list);
    }
  }

  return (
    <section
      id="reader-comments"
      aria-label="Reader Comments"
      className="mt-10 pt-8 border-t-2 border-[#0E0E0E]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-[#0E0E0E] text-accent flex items-center justify-center border border-accent/40">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display font-bold text-xl sm:text-2xl text-[#0E0E0E] leading-tight">
              Reader Discussion
            </h3>
            <p className="text-xs text-[#666] font-sans">
              Share your perspective on this story with the Planet of Films community.
            </p>
          </div>
        </div>
        {avgRating && (
          <div className="flex items-center gap-1.5 bg-[#FAF8F5] border border-[#DDD9D0] px-3 py-1.5">
            <Star className="w-4 h-4 text-accent fill-accent" />
            <span className="font-sans font-bold text-sm text-[#0E0E0E]">{avgRating}</span>
            <span className="text-xs text-[#666] font-sans">/ 5</span>
          </div>
        )}
      </div>

      {/* Comment Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#FAF8F5] border border-[#DDD9D0] p-5 sm:p-6 mb-8 space-y-4"
      >
        {replyTo && (
          <div className="flex items-center justify-between bg-white border border-accent/60 px-3 py-2 text-xs">
            <span className="font-sans text-[#0E0E0E]">
              Replying to <strong>{replyTo.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-[#666] hover:text-[#0E0E0E] underline cursor-pointer"
            >
              Cancel Reply
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 border-l-4 border-red-600 text-red-700 px-3.5 py-2.5 text-xs font-sans">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="bg-emerald-50 border-l-4 border-emerald-600 text-emerald-800 px-3.5 py-2.5 text-xs font-sans flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comment-name" className="block text-[11px] font-sans font-bold uppercase tracking-wider text-[#333] mb-1.5">
              Your Name *
            </label>
            <input
              id="comment-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full bg-white border border-[#CCC7BD] focus:border-[#0E0E0E] px-3.5 py-2.5 text-sm font-sans text-[#0E0E0E] outline-none transition"
            />
          </div>
          <div>
            <label htmlFor="comment-email" className="block text-[11px] font-sans font-bold uppercase tracking-wider text-[#333] mb-1.5">
              Email (Optional — Kept Private)
            </label>
            <input
              id="comment-email"
              type="email"
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full bg-white border border-[#CCC7BD] focus:border-[#0E0E0E] px-3.5 py-2.5 text-sm font-sans text-[#0E0E0E] outline-none transition"
            />
          </div>
        </div>

        {/* Honeypot anti-bot field */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        <div>
          <label className="block text-[11px] font-sans font-bold uppercase tracking-wider text-[#333] mb-1.5">
            Your Rating (Optional)
          </label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hoverRating || rating);
              return (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} out of 5 stars`}
                  onClick={() => setRating(rating === star ? 0 : star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-0.5 cursor-pointer transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-6 h-6 transition-colors ${
                      active ? "text-accent fill-accent" : "text-[#CCC7BD]"
                    }`}
                  />
                </button>
              );
            })}
            <span className="text-xs font-sans text-[#666] ml-2">
              {rating > 0 ? `${rating} / 5 stars` : "Click a star to rate"}
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="comment-body" className="block text-[11px] font-sans font-bold uppercase tracking-wider text-[#333]">
              Comment *
            </label>
            <span className="text-[11px] font-sans text-[#777]">
              {content.length}/1500
            </span>
          </div>
          <textarea
            id="comment-body"
            rows={4}
            required
            maxLength={1500}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your thoughts about this film, review, or story..."
            className="w-full bg-white border border-[#CCC7BD] focus:border-[#0E0E0E] px-3.5 py-2.5 text-sm font-serif text-[#1A1A1A] outline-none transition resize-y"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#777] font-sans">
            Please keep discussion respectful and relevant to cinema.
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="bg-[#0E0E0E] hover:bg-neutral-800 text-white px-5 py-2.5 text-xs font-sans font-bold uppercase tracking-widest inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5 text-accent" />
            <span>{submitting ? "Posting..." : replyTo ? "Post Reply" : "Post Comment"}</span>
          </button>
        </div>
      </form>

      {/* Comments Feed */}
      {loading ? (
        <div className="py-8 text-center text-xs font-sans uppercase tracking-widest text-[#777]">
          Loading comments...
        </div>
      ) : topLevel.length === 0 ? (
        <div className="border border-dashed border-[#DDD9D0] bg-white p-8 text-center">
          <p className="font-serif italic text-sm text-[#666]">
            No comments yet. Be the first reader to share your perspective on this post.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {topLevel.map((comment) => {
            const childReplies = (repliesByParent.get(comment.id) || []).slice().reverse();
            return (
              <div key={comment.id} className="bg-white border border-[#DDD9D0] p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#0E0E0E] text-accent font-sans font-bold text-xs flex items-center justify-center flex-shrink-0 border border-accent/40 uppercase">
                    {comment.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-sans font-bold text-sm text-[#0E0E0E]">
                          {comment.name}
                        </span>
                        {typeof comment.rating === "number" && comment.rating >= 1 && (
                          <span className="inline-flex items-center gap-0.5" aria-label={`Rated ${comment.rating} out of 5`}>
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= (comment.rating || 0) ? "text-accent fill-accent" : "text-[#DDD9D0]"
                                }`}
                              />
                            ))}
                          </span>
                        )}
                        <span className="text-[11px] text-[#888] font-sans">
                          {formatDate(comment.createdAt, "short")}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo({ id: comment.id, name: comment.name });
                          const el = document.getElementById("comment-body");
                          el?.focus();
                        }}
                        className="text-[11px] font-sans font-semibold text-[#555] hover:text-accent cursor-pointer inline-flex items-center gap-1"
                      >
                        <CornerDownRight className="w-3 h-3" /> Reply
                      </button>
                    </div>
                    <p className="font-serif text-[15px] text-[#222] leading-relaxed whitespace-pre-line break-words">
                      {comment.content}
                    </p>

                    {childReplies.length > 0 && (
                      <div className="mt-4 pl-4 border-l-2 border-accent/50 space-y-3">
                        {childReplies.map((reply) => (
                          <div key={reply.id} className="bg-[#FAF8F5] p-3 border border-[#EAE6DE]">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-sans font-bold text-xs text-[#0E0E0E]">
                                {reply.name}
                              </span>
                              <span className="text-[10px] text-[#888] font-sans">
                                {formatDate(reply.createdAt, "short")}
                              </span>
                            </div>
                            <p className="font-serif text-sm text-[#222] leading-relaxed whitespace-pre-line break-words">
                              {reply.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
