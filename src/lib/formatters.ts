// src/lib/formatters.ts
// Standardized Magazine Formatters for Planet of Films

/**
 * Consistently format date strings with full year according to publication standards.
 * Never outputs raw slashes (29/10/2026). Always returns AP/Magazine date with 4-digit year.
 */
export function formatDate(
  dateStr: string | null | undefined, 
  variant: "full" | "short" | "badge" | "medium" | "long" = "full"
): string {
  if (!dateStr) return "TBD";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;

  if (variant === "badge") {
    const day = d.getDate();
    const month = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  }

  if (variant === "short" || variant === "medium") {
    // e.g. "Oct 29, 2026"
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  // e.g. "October 29, 2026" ("full" or "long")
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Consistently format date AND time for Admin Panel tables, logs, comments & activity feeds.
 * Example: "Dec 22, 2026, 09:51 AM"
 */
export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Normalizes category slugs to prestige magazine masthead labels.
 * Prevents raw uppercase slugs like "MOVIE-ANALYSIS" or "FESTIVALS-AWARDS".
 */
export function formatCategory(cat: string | null | undefined): string {
  if (!cat) return "Cinema News";
  const normalized = cat.toLowerCase().trim();

  const labels: Record<string, string> = {
    "movie-analysis": "Review Round Up",
    "festivals-awards": "Festivals & Awards",
    "news": "News",
    "trade": "Box Office & Trade",
    "features": "Special Features",
    "article": "Article",
    "editorials": "Editorials",
  };

  if (labels[normalized]) return labels[normalized];

  // Title-case fallback without hyphens
  return normalized
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface ReviewConsensus {
  badge: string;
  badgeStyle: string;
  verdict: string;
  isRetrospective?: boolean;
}

/**
 * Dynamically computes a realistic, nuanced critical consensus from headline and summary
 * so that divisive / mixed reviews never get slapped with a contradictory "Verdict: Recommended".
 */
export function getReviewConsensus(title: string, summary = ""): ReviewConsensus {
  const blob = `${title} ${summary}`.toLowerCase();
  const isRetrospective = blob.includes("retrospective") || blob.includes("classic") || blob.includes("revisit") || blob.includes("legacy");

  if (
    blob.includes("divided") || 
    blob.includes("split") || 
    blob.includes("mixed") || 
    blob.includes("polarizing") ||
    blob.includes("controversial") ||
    blob.includes("questioning")
  ) {
    return {
      badge: "Polarizing Consensus",
      badgeStyle: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
      verdict: "Verdict: Divided Consensus",
      isRetrospective,
    };
  }

  if (
    blob.includes("praised") || 
    blob.includes("rave") || 
    blob.includes("backs") || 
    blob.includes("triumph") || 
    blob.includes("masterpiece") || 
    blob.includes("acclaimed") ||
    blob.includes("stellar")
  ) {
    return {
      badge: "Critics' Pick",
      badgeStyle: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
      verdict: "Verdict: Highly Recommended",
      isRetrospective,
    };
  }

  if (
    blob.includes("panned") || 
    blob.includes("disaster") || 
    blob.includes("falters") || 
    blob.includes("disappoints")
  ) {
    return {
      badge: "Critical Disapproval",
      badgeStyle: "bg-rose-500/20 text-rose-400 border border-rose-500/30",
      verdict: "Verdict: Not Recommended",
      isRetrospective,
    };
  }

  return {
    badge: "Critical Assessment",
    badgeStyle: "bg-neutral-800 text-[#DDD] border border-[#444]",
    verdict: "Verdict: Read Critical Assessment",
    isRetrospective,
  };
}

/**
 * Calculates estimated reading time for article content.
 */
export function getReadingTime(content: string = ""): string {
  if (!content) return "3 min read";
  const words = content.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
  const mins = Math.max(1, Math.ceil(words / 220));
  return `${mins} min read`;
}

/**
 * Standardized focal-point alignment to prevent face cropping on prestige photography.
 */
export function getImageFocalClass(src = "", focal?: string): string {
  if (focal === "top") return "object-top";
  if (focal === "bottom") return "object-bottom";
  if (focal === "center") return "object-center";
  const lower = src.toLowerCase();
  if (
    lower.includes("ramcharan") ||
    lower.includes("rc17") ||
    lower.includes("portrait") ||
    lower.includes("faces") ||
    lower.includes("person") ||
    lower.includes("team") ||
    lower.includes("actor") ||
    lower.includes("director")
  ) {
    return "object-top";
  }
  return "object-center";
}
