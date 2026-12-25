import React, { useMemo } from "react";
import {
  Newspaper,
  Sparkles,
  BarChart3,
  Tv,
  Calendar,
  Film,
  PenTool,
  Search,
  ChevronRight,
  Facebook,
  Instagram,
  Linkedin,
  ExternalLink,
} from "lucide-react";
import { Article } from "../types";
import { formatDate, formatCategory } from "../lib/formatters";

const XIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

interface LinkInBioViewProps {
  articles: Article[];
  onSelectArticle: (art: Article) => void;
  onNavigate: (page: string) => void;
}

const QUICK_LINKS = [
  { label: "Latest News", page: "news", icon: Newspaper, desc: "Breaking cinema reports" },
  { label: "Features", page: "features", icon: Sparkles, desc: "In-depth essays & interviews" },
  { label: "Box Office & Trade", page: "trade", icon: BarChart3, desc: "Grosses & market reports" },
  { label: "What to Watch", page: "what-to-watch", icon: Tv, desc: "Top OTT picks & streams" },
  { label: "Movie Calendar", page: "calendar", icon: Calendar, desc: "Upcoming global releases" },
  { label: "Web Stories", page: "web-stories", icon: Film, desc: "Visual tap-through stories" },
  { label: "Editorial", page: "editorial", icon: PenTool, desc: "Columns & critical opinion" },
  { label: "Search", page: "search", icon: Search, desc: "Find films, authors & stories" },
];

export default function LinkInBioView({
  articles,
  onSelectArticle,
  onNavigate,
}: LinkInBioViewProps) {
  const latestFive = useMemo(() => {
    return [...articles]
      .sort((a, b) => new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime())
      .slice(0, 5);
  }, [articles]);

  return (
    <div className="min-h-screen bg-[#07070A] text-white px-4 py-10 sm:py-14">
      <div className="max-w-lg mx-auto space-y-8 animate-fade-in">
        {/* Profile Header */}
        <header className="text-center space-y-4">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="mx-auto block w-20 h-20 rounded-full overflow-hidden border-2 border-accent shadow-lg shadow-accent/10 cursor-pointer"
          >
            <img
              src="/icons/logo.png"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/pof-logo.png";
              }}
              alt="Planet of Films Logo"
              className="w-full h-full object-cover"
            />
          </button>

          <div className="bg-[#FAF8F5] inline-block px-4 py-2 rounded-sm border border-[#DDD9D0]">
            <img
              src="/icons/header.jpeg"
              alt="Planet of Films"
              className="h-7 sm:h-8 w-auto object-contain mix-blend-multiply mx-auto"
            />
          </div>

          <p className="kicker text-accent text-xs tracking-[0.22em] uppercase font-bold">
            Home planet for Cinephiles
          </p>

          {/* Social Row */}
          <div className="flex items-center justify-center gap-3 pt-1">
            {[
              { href: "https://www.facebook.com/share/19EJsdbd7m/", Icon: Facebook, label: "Facebook" },
              { href: "https://x.com/planetoffilms", Icon: XIcon, label: "X (Twitter)" },
              { href: "https://www.instagram.com/planetoffilms?dlrf=MXdydHZjNDE2enUxbQ==", Icon: Instagram, label: "Instagram" },
              { href: "https://www.linkedin.com/company/planet-of-films/", Icon: Linkedin, label: "LinkedIn" },
            ].map(({ href, Icon, label }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className="w-10 h-10 rounded-full border border-[#2F2F38] bg-[#121218] flex items-center justify-center text-[#DDD] hover:text-accent hover:border-accent transition-colors"
              >
                <Icon className="w-4 h-4" />
              </a>
            ))}
          </div>
        </header>

        {/* Quick Navigation Buttons */}
        <section className="space-y-3" aria-label="Quick Links">
          {QUICK_LINKS.map(({ label, page, icon: Icon, desc }) => (
            <button
              key={page}
              type="button"
              onClick={() => onNavigate(page)}
              className="w-full group bg-[#121218] hover:bg-[#191922] border border-[#2B2B35] hover:border-accent rounded-lg px-4 py-3.5 flex items-center gap-3.5 transition-all cursor-pointer text-left"
            >
              <div className="w-10 h-10 rounded-md bg-accent/15 text-accent flex items-center justify-center flex-shrink-0 group-hover:bg-accent group-hover:text-black transition-colors">
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-sans font-bold text-sm text-white group-hover:text-accent transition-colors block">
                  {label}
                </span>
                <span className="font-serif text-xs text-[#AAA] block truncate">
                  {desc}
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#666] group-hover:text-accent group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </button>
          ))}
        </section>

        {/* Top 5 Latest Articles */}
        {latestFive.length > 0 && (
          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b border-[#262630] pb-2">
              <h2 className="kicker text-accent text-xs font-bold uppercase tracking-[0.18em]">
                Latest 5 Stories
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("articles")}
                className="kicker text-[10px] text-[#AAA] hover:text-accent transition-colors cursor-pointer"
              >
                All Articles →
              </button>
            </div>

            <div className="space-y-3">
              {latestFive.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => onSelectArticle(art)}
                  className="w-full group bg-[#121218] hover:bg-[#191922] border border-[#262630] hover:border-accent rounded-lg p-3 flex items-center gap-3 text-left transition-all cursor-pointer"
                >
                  <div className="w-20 h-16 rounded overflow-hidden bg-[#1D1D25] flex-shrink-0">
                    <img
                      src={art.image}
                      alt={art.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="kicker text-accent text-[9px] uppercase block mb-0.5">
                      {formatCategory(art.subcategory || art.category)}
                    </span>
                    <h3 className="font-display font-bold text-sm text-white group-hover:text-accent transition-colors leading-snug line-clamp-2">
                      {art.title}
                    </h3>
                    <span className="kicker text-[9px] text-[#888] mt-1 block">
                      {formatDate(art.publishDate, "short")}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Footer Link */}
        <footer className="pt-4 text-center space-y-3 border-t border-[#1E1E26]">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="inline-flex items-center gap-1.5 kicker text-xs text-accent hover:text-white transition-colors cursor-pointer"
          >
            <span>Open Full Website</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <p className="kicker text-[10px] text-[#777]">
            © {new Date().getFullYear()} Planet of Films
          </p>
        </footer>
      </div>
    </div>
  );
}
