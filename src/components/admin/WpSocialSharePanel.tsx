// src/components/admin/WpSocialSharePanel.tsx
// Direct Social Media Share Hub allowing staff to promote newly published posts directly across platforms

import React, { useEffect, useState } from "react";
import { Article, AuditLog } from "../../types";
import { Share2, ExternalLink, Copy, Check, Send, RefreshCw } from "lucide-react";
import { logSocialShare } from "../../lib/api";
import { formatDateTime } from "../../lib/formatters";

interface WpSocialSharePanelProps {
  posts: Article[];
  auditLogs?: AuditLog[];
  initialPostId?: string;
  onShared?: () => void;
}

export default function WpSocialSharePanel({
  posts,
  auditLogs = [],
  initialPostId,
  onShared,
}: WpSocialSharePanelProps) {
  const publishedPosts = posts
    .filter((p) => (p.status || "published") === "published")
    .sort((a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime());

  const [selectedId, setSelectedId] = useState<string>(
    initialPostId || publishedPosts[0]?.id || posts[0]?.id || ""
  );
  const [search, setSearch] = useState("");
  const [copiedMsg, setCopiedMsg] = useState("");
  const [customCaption, setCustomCaption] = useState("");

  const activePost =
    publishedPosts.find((p) => p.id === selectedId) ||
    posts.find((p) => p.id === selectedId) ||
    publishedPosts[0] ||
    posts[0];

  const getOrigin = () =>
    typeof window !== "undefined" ? window.location.origin : "https://planetoffilms.com";

  const getPostUrl = (art?: Article) => {
    if (!art) return "https://planetoffilms.com";
    return `${getOrigin()}/${art.category}/${art.slug}`;
  };

  const buildDefaultCaption = (art?: Article) => {
    if (!art) return "";
    const hashTags = (art.tags || [])
      .slice(0, 5)
      .map((t) => `#${t.replace(/[^a-zA-Z0-9]/g, "")}`)
      .filter((t) => t.length > 1)
      .join(" ");
    const lines = [art.title];
    if (art.summary) lines.push("", art.summary.slice(0, 180));
    if (hashTags) lines.push("", hashTags);
    return lines.join("\n");
  };

  useEffect(() => {
    if (initialPostId) setSelectedId(initialPostId);
  }, [initialPostId]);

  useEffect(() => {
    setCustomCaption(buildDefaultCaption(activePost));
  }, [activePost?.id]);

  const postUrl = getPostUrl(activePost);
  const fullShareText = `${customCaption}\n\n${postUrl}`.trim();

  const handleSharePlatform = async (platform: string, intentUrl?: string) => {
    if (!activePost) return;
    if (intentUrl) {
      window.open(intentUrl, "_blank", "noopener,noreferrer,width=680,height=560");
    }
    await logSocialShare({
      articleId: activePost.id,
      title: activePost.title,
      platform,
      url: postUrl,
    });
    onShared?.();
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(label);
      setTimeout(() => setCopiedMsg(""), 2500);
    } catch {}
  };

  const handleNativeShare = async () => {
    if (!activePost) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: activePost.title,
          text: customCaption,
          url: postUrl,
        });
        await handleSharePlatform("Native Share Sheet");
      } catch {}
    } else {
      await handleCopy(fullShareText, "Copied full post caption & URL!");
    }
  };

  const filteredPosts = (publishedPosts.length > 0 ? publishedPosts : posts).filter(
    (p) => !search.trim() || p.title.toLowerCase().includes(search.toLowerCase())
  );

  const shareLogs = auditLogs.filter((l) => l.action === "social_share").slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#C3C4C7] pb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-normal text-[#1D2327]">Social Media Direct Share</h2>
          <p className="text-xs text-[#646970]">
            Select any new or published post, customize caption &amp; hashtags, and push straight to social channels.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: POST PICKER */}
        <div className="lg:col-span-5 bg-white border border-[#C3C4C7] rounded-sm overflow-hidden">
          <div className="p-3 bg-[#F6F7F7] border-b border-[#DCDCDE] space-y-2">
            <div className="text-xs font-semibold text-[#1D2327]">Choose Post to Share</div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search post headline..."
              className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 text-xs rounded-sm"
            />
          </div>
          <div className="max-h-[460px] overflow-y-auto divide-y divide-[#F0F0F1]">
            {filteredPosts.slice(0, 40).map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => setSelectedId(art.id)}
                className={`w-full text-left p-3 flex items-start gap-3 cursor-pointer transition ${
                  activePost?.id === art.id ? "bg-[#F0F6FC] border-l-4 border-[#2271B1]" : "hover:bg-[#FAFAFA]"
                }`}
              >
                <img
                  src={art.image}
                  alt={art.title}
                  className="w-14 h-10 object-cover bg-[#EAE6DE] flex-shrink-0 border border-[#DCDCDE]"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#1D2327] line-clamp-2">{art.title}</div>
                  <div className="text-[10px] text-[#646970] mt-0.5 uppercase">
                    {art.subcategory || art.category} · {formatDateTime(art.publishDate)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: COMPOSER, PREVIEW & 1-CLICK PLATFORM LAUNCHERS */}
        <div className="lg:col-span-7 space-y-5">
          {activePost ? (
            <>
              {/* Social Link Card Preview */}
              <div className="bg-white border border-[#C3C4C7] rounded-sm overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F6F7F7] border-b border-[#DCDCDE] text-xs font-semibold text-[#1D2327]">
                  Social Link Preview Card
                </div>
                <div className="p-4 flex flex-col sm:flex-row gap-4 items-center bg-[#FAFAFA]">
                  <img
                    src={activePost.ogImage || activePost.image}
                    alt={activePost.title}
                    className="w-full sm:w-44 aspect-[16/10] object-cover border border-[#DCDCDE] bg-white"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-[10px] uppercase tracking-wider text-[#646970] font-mono">
                      planetoffilms.com/{activePost.category}
                    </div>
                    <h3 className="text-sm font-bold text-[#1D2327] leading-snug">{activePost.title}</h3>
                    <p className="text-xs text-[#50575E] line-clamp-2">{activePost.summary}</p>
                    <div className="pt-1 flex flex-wrap gap-2 text-[11px]">
                      <a
                        href={postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2271B1] hover:underline flex items-center gap-1"
                      >
                        Open Live Post <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Caption Editor + Share Buttons */}
              <div className="bg-white border border-[#C3C4C7] p-4 rounded-sm space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-[#1D2327]">Post Caption &amp; Hashtags</label>
                  <button
                    type="button"
                    onClick={() => setCustomCaption(buildDefaultCaption(activePost))}
                    className="text-[#2271B1] hover:underline flex items-center gap-1 text-[11px] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Reset Caption
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={customCaption}
                  onChange={(e) => setCustomCaption(e.target.value)}
                  className="w-full border border-[#8C8F94] p-3 text-xs text-[#1D2327] rounded-sm font-sans leading-relaxed"
                />

                {copiedMsg && (
                  <div className="p-2 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-sm flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" /> {copiedMsg}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="font-semibold text-[#1D2327]">Share Directly To:</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleSharePlatform(
                          "X / Twitter",
                          `https://twitter.com/intent/tweet?text=${encodeURIComponent(customCaption)}&url=${encodeURIComponent(postUrl)}`
                        )
                      }
                      className="px-3 py-2 bg-[#0E0E0E] hover:bg-neutral-800 text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> X / Twitter
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSharePlatform(
                          "Facebook",
                          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(postUrl)}&quote=${encodeURIComponent(customCaption)}`
                        )
                      }
                      className="px-3 py-2 bg-[#1877F2] hover:bg-[#1465D1] text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Facebook
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSharePlatform(
                          "WhatsApp",
                          `https://wa.me/?text=${encodeURIComponent(fullShareText)}`
                        )
                      }
                      className="px-3 py-2 bg-[#25D366] hover:bg-[#1EBE5D] text-black font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> WhatsApp
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSharePlatform(
                          "LinkedIn",
                          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(postUrl)}`
                        )
                      }
                      className="px-3 py-2 bg-[#0A66C2] hover:bg-[#08539E] text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> LinkedIn
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSharePlatform(
                          "Telegram",
                          `https://t.me/share/url?url=${encodeURIComponent(postUrl)}&text=${encodeURIComponent(customCaption)}`
                        )
                      }
                      className="px-3 py-2 bg-[#229ED9] hover:bg-[#1A87BC] text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> Telegram
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSharePlatform(
                          "Threads",
                          `https://www.threads.net/intent/post?text=${encodeURIComponent(fullShareText)}`
                        )
                      }
                      className="px-3 py-2 bg-[#2C3338] hover:bg-black text-white font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Threads
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F0F0F1]">
                    <button
                      type="button"
                      onClick={async () => {
                        await handleCopy(fullShareText, "Caption + link copied! Opening Instagram...");
                        await handleSharePlatform("Instagram", "https://www.instagram.com/");
                      }}
                      className="px-3 py-1.5 bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] text-white font-semibold rounded-sm cursor-pointer"
                    >
                      Copy Caption &amp; Open Instagram
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(fullShareText, "Full post text & URL copied!")}
                      className="px-3 py-1.5 border border-[#8C8F94] bg-[#F6F7F7] hover:bg-white text-[#1D2327] font-medium rounded-sm flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Text &amp; Link
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] bg-[#F0F6FC] hover:bg-[#2271B1] hover:text-white font-semibold rounded-sm flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Device Share Menu
                    </button>
                  </div>
                </div>
              </div>

              {/* Recent Share History */}
              {shareLogs.length > 0 && (
                <div className="bg-white border border-[#C3C4C7] rounded-sm overflow-hidden text-xs">
                  <div className="px-4 py-2 bg-[#F6F7F7] border-b border-[#DCDCDE] font-semibold text-[#1D2327]">
                    Recent Social Media Shares
                  </div>
                  <div className="divide-y divide-[#F0F0F1]">
                    {shareLogs.map((log) => (
                      <div key={log.id} className="px-4 py-2 flex items-center justify-between gap-2">
                        <span className="truncate text-[#1D2327]">{log.details}</span>
                        <span className="text-[11px] text-[#646970] whitespace-nowrap">
                          {formatDateTime(log.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="bg-white border border-[#C3C4C7] p-8 text-center text-xs text-[#646970]">
              Publish a post first to share it on social media.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
