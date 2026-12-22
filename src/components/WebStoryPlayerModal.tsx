import React, { useEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight, Pause, Play, ExternalLink, Film, RotateCcw } from "lucide-react";
import { WebStory, WebStorySlide } from "../types";

interface WebStoryPlayerModalProps {
  story: WebStory;
  onClose: () => void;
}

export default function WebStoryPlayerModal({ story, onClose }: WebStoryPlayerModalProps) {
  const slides: WebStorySlide[] =
    story.slides && story.slides.length > 0
      ? story.slides
      : [
          {
            id: "cover",
            imageUrl: story.posterUrl || "/movie_collage.png",
            kicker: "Google Web Story",
            heading: story.title,
            text: "Planet of Films visual feature story.",
            ctaLabel: story.link && story.link.startsWith("http") ? "Open Full Story" : undefined,
            ctaUrl: story.link && story.link.startsWith("http") ? story.link : undefined,
            bgColor: "#0E0E0E",
            textColor: "#FFFFFF",
            durationSec: 6,
          },
        ];

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // Ignore predominantly vertical micro-scrolls
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        setIndex((i) => (i < slides.length - 1 ? i + 1 : 0));
      } else {
        setIndex((i) => Math.max(0, i - 1));
      }
    } else if (dy > 90 && Math.abs(dx) < 50) {
      onClose();
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
  };

  const activeSlide = slides[Math.min(Math.max(0, index), slides.length - 1)] || slides[0];
  const durationMs = Math.min(20, Math.max(3, Number(activeSlide?.durationSec) || 6)) * 1000;
  const animType = activeSlide?.animation || "fade-in";
  const textAnimCls =
    animType === "none"
      ? ""
      : animType === "zoom-in"
        ? "ws-zoom-in"
        : animType === "fly-in-bottom"
          ? "ws-fly-in-bottom"
          : animType === "fly-in-left"
            ? "ws-fly-in-left"
            : animType === "pulse"
              ? "ws-pulse"
              : "ws-fade-in";
  const imgAnimCls =
    animType === "none"
      ? ""
      : animType === "zoom-in" || animType === "pulse"
        ? "ws-bg-zoom-reveal"
        : "ws-ken-burns";
  const imgAnimDuration = animType === "zoom-in" || animType === "pulse" ? "2000ms" : `${durationMs}ms`;
  const slideKey = `${story.id}-${index}-${activeSlide.id || index}-${animType}-${replayNonce}`;
  const isFramedTop = activeSlide?.mediaFrame === "framed-top";
  const overlayAlpha = isFramedTop ? 0 : Math.min(0.95, Math.max(0, (activeSlide?.overlayOpacity ?? 80) / 100));
  const layoutJustify = isFramedTop
    ? "justify-end"
    : activeSlide?.layout === "top-headline"
      ? "justify-start pt-16"
      : activeSlide?.layout === "center-spotlight" || activeSlide?.layout === "quote-editorial"
        ? "justify-center"
        : "justify-end";
  const textAlignCls =
    activeSlide?.textAlign === "center"
      ? "text-center items-center"
      : activeSlide?.textAlign === "right"
        ? "text-right items-end"
        : activeSlide?.textAlign === "justify"
          ? "text-justify items-stretch"
          : "text-left items-start";
  const headingSizeCls =
    activeSlide?.fontSize === "lg"
      ? "text-2xl sm:text-3xl"
      : activeSlide?.fontSize === "sm"
        ? "text-lg"
        : "text-xl";

  useEffect(() => {
    setIndex(0);
  }, [story.id]);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      if (index < slides.length - 1) {
        setIndex((i) => i + 1);
      } else {
        setIndex(0);
      }
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [index, paused, durationMs, slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setIndex((i) => Math.min(slides.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, slides.length]);

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/95 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[400px] aspect-[9/16] max-h-[92vh] rounded-md overflow-hidden shadow-2xl border border-white/20 flex flex-col justify-between select-none touch-pan-y"
        style={{
          backgroundColor: activeSlide.bgColor || "#0E0E0E",
          fontFamily: activeSlide.fontFamily ? `'${activeSlide.fontFamily}', sans-serif` : undefined,
        }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
      >
        {/* Background Media (Full Bleed vs Google Framed Upper Portrait) */}
        {isFramedTop ? (
          <div key={`img-${slideKey}`} className="absolute inset-x-5 top-12 bottom-[34%] rounded-sm overflow-hidden shadow-md">
            {activeSlide.imageUrl ? (
              <img
                src={activeSlide.imageUrl}
                alt={activeSlide.heading || story.title}
                className={`w-full h-full object-cover ${imgAnimCls}`}
                style={{ animationDuration: imgAnimDuration, animationPlayState: paused ? "paused" : "running" }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-black/25 text-white/20">
                <Film className="w-12 h-12" />
              </div>
            )}
          </div>
        ) : activeSlide.imageUrl ? (
          <img
            key={`img-${slideKey}`}
            src={activeSlide.imageUrl}
            alt={activeSlide.heading || story.title}
            className={`absolute inset-0 w-full h-full object-cover ${imgAnimCls}`}
            style={{ animationDuration: imgAnimDuration, animationPlayState: paused ? "paused" : "running" }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-white/20">
            <Film className="w-16 h-16" />
          </div>
        )}
        {!isFramedTop && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(to top, rgba(0,0,0,${overlayAlpha}), rgba(0,0,0,${(overlayAlpha * 0.4).toFixed(2)}) 55%, rgba(0,0,0,${(overlayAlpha * 0.55).toFixed(2)}))`,
            }}
          />
        )}

        {/* Top Progress Bars + Controls */}
        <div className="relative z-20 p-3 space-y-2.5">
          <div className="flex gap-1">
            {slides.map((s, i) => (
              <div key={s.id || i} className="h-1 flex-1 bg-white/25 rounded-full overflow-hidden">
                {i < index ? (
                  <div className="h-full bg-[#C5A059] w-full" />
                ) : i === index ? (
                  <div
                    key={`prog-${slideKey}`}
                    className="h-full bg-[#C5A059] ws-progress-bar"
                    style={{
                      animationDuration: `${durationMs}ms`,
                      animationPlayState: paused ? "paused" : "running",
                    }}
                  />
                ) : (
                  <div className="h-full bg-[#C5A059] w-0" />
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A059] truncate">
                {story.publisherName || "Planet of Films"}
              </span>
              <span className="text-[10px] text-white/60 font-mono">
                {index + 1}/{slides.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {story.slug && story.id !== "preview" && (
                <a
                  href={`/api/web-stories/${encodeURIComponent(story.slug)}/amp`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open AMP Web Story"
                  className="p-1.5 bg-black/50 hover:bg-black/80 rounded-full text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setReplayNonce((n) => n + 1)}
                title="Replay slide animation"
                className="p-1.5 bg-black/50 hover:bg-black/80 rounded-full text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                title={paused ? "Resume" : "Pause"}
                className="p-1.5 bg-black/50 hover:bg-black/80 rounded-full text-white cursor-pointer"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close Story"
                className="p-1.5 bg-black/50 hover:bg-black/80 rounded-full text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Invisible Tap Left / Right Zones (easy mobile tap navigation) */}
        <button
          type="button"
          aria-label="Previous slide zone"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="absolute left-0 top-14 bottom-24 w-1/4 z-10 cursor-pointer"
        />
        <button
          type="button"
          aria-label="Next slide zone"
          onClick={() => setIndex((i) => (i < slides.length - 1 ? i + 1 : 0))}
          className="absolute right-0 top-14 bottom-24 w-1/4 z-10 cursor-pointer"
        />

        {/* Always-Visible Side Arrow Buttons */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous slide"
              disabled={index === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/70 hover:bg-[#C5A059] text-white hover:text-[#0E0E0E] border border-white/35 shadow-xl flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setIndex((i) => (i < slides.length - 1 ? i + 1 : 0))}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/70 hover:bg-[#C5A059] text-white hover:text-[#0E0E0E] border border-white/35 shadow-xl flex items-center justify-center transition-all cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Slide Content (Layout, Alignment & Entrance Animation Aware) */}
        <div
          key={`txt-${slideKey}`}
          className={`relative z-20 flex-1 flex flex-col px-6 pb-5 ${layoutJustify} ${textAlignCls} gap-2`}
          style={{ color: activeSlide.textColor || "#FFFFFF" }}
        >
          {!isFramedTop && activeSlide.kicker && (
            <span className={`inline-block px-2 py-0.5 bg-[#C5A059] text-[#0E0E0E] text-[10px] font-bold uppercase tracking-widest ${textAnimCls}`}>
              {activeSlide.kicker}
            </span>
          )}
          <h3 className={`font-display font-bold ${headingSizeCls} leading-tight drop-shadow ${activeSlide.layout === "quote-editorial" ? "italic border-l-2 border-[#C5A059] pl-3" : ""} ${textAnimCls} ws-delay-1`}>
            {activeSlide.heading || story.title}
          </h3>
          {activeSlide.text && (
            <p
              className={`text-sm leading-relaxed drop-shadow ${textAnimCls} ws-delay-2`}
              style={{ color: activeSlide.bodyColor || activeSlide.textColor || "#FFFFFF" }}
            >
              {activeSlide.text}
            </p>
          )}
          {activeSlide.ctaLabel && activeSlide.ctaUrl && (
            <div className={`pt-2 ${textAnimCls} ws-delay-3`}>
              <a
                href={activeSlide.ctaUrl}
                target={activeSlide.ctaUrl.startsWith("http") ? "_blank" : undefined}
                rel={activeSlide.ctaUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                className="inline-flex items-center gap-1.5 bg-[#C5A059] hover:bg-white text-[#0E0E0E] font-sans font-bold text-xs uppercase tracking-wider px-4 py-2 transition"
              >
                <span>{activeSlide.ctaLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
