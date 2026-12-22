// src/lib/seoGenerator.ts
// Shared Topic + Content SEO Generator used by both the WordPress Post Editor (live preview & 1-click generate)
// and the Backend DB Service (automatic fallback SEO enrichment on Save/Publish).

export interface SeoInput {
  title: string;
  subHeadline?: string;
  summary?: string;
  content?: string;
  category?: string;
  subcategory?: string;
  postType?: string;
  tags?: string[];
}

export interface GeneratedSeo {
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  focusKeywords: string[];
  suggestedTags: string[];
  seoScore: number;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "about", "after", "before",
  "over", "under", "between", "their", "there", "these", "those", "will", "have", "has",
  "had", "been", "were", "was", "are", "is", "in", "on", "at", "to", "of", "by", "as",
  "an", "a", "or", "be", "it", "its", "more", "than", "also", "which", "when", "where",
  "while", "could", "would", "should", "what", "said", "says", "now", "new", "first",
  "last", "lead", "paragraph", "opening", "article", "news", "story", "blog",
]);

export function stripHtmlToText(html: string): string {
  return (html || "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote)>/gi, ". ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#8217;/gi, "'")
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/\.\s*\./g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateClean(text: string, maxLen: number): string {
  if (!text) return "";
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(maxLen * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,:;.\-]+$/, "")}...`;
}

/**
 * Extracts multi-word Proper Nouns (actors, directors, film titles) and high-signal keywords.
 */
export function extractSuggestedTags(input: SeoInput, maxTags = 6): string[] {
  const plainBody = stripHtmlToText(input.content || "");
  const combined = `${input.title || ""}. ${input.subHeadline || ""}. ${plainBody}`;

  const candidates = new Map<string, number>();

  // 1. Multi-word Capitalized Entities (e.g., "Salman Khan", "Christopher Nolan", "Box Office")
  const entityRegex = /\b([A-Z][a-zA-Z0-9']+(?:\s+(?:of|the|de|van|la|[A-Z][a-zA-Z0-9']+)){1,2})\b/g;
  let match: RegExpExecArray | null;
  while ((match = entityRegex.exec(combined)) !== null) {
    const phrase = match[1].trim();
    if (phrase.length < 4 || phrase.length > 36) continue;
    const lower = phrase.toLowerCase();
    if (lower.startsWith("the ") && phrase.split(" ").length === 2 && STOP_WORDS.has(lower.slice(4))) continue;
    const isInTitle = (input.title || "").toLowerCase().includes(lower);
    candidates.set(phrase, (candidates.get(phrase) || 0) + (isInTitle ? 5 : 2));
  }

  // 2. Single-word strong keywords from headline + body
  const words = `${input.title || ""} ${plainBody}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));

  const wordFreq = new Map<string, number>();
  for (const w of words) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  }
  for (const [w, count] of wordFreq.entries()) {
    const inTitle = (input.title || "").toLowerCase().includes(w);
    if (inTitle || count >= 2) {
      const titled = w.charAt(0).toUpperCase() + w.slice(1);
      // Avoid duplicating if already covered by multi-word entity
      const alreadyCovered = Array.from(candidates.keys()).some((k) => k.toLowerCase().includes(w));
      if (!alreadyCovered) {
        candidates.set(titled, (candidates.get(titled) || 0) + count + (inTitle ? 3 : 0));
      }
    }
  }

  // Include subcategory if meaningful
  if (input.subcategory && input.subcategory.toLowerCase() !== "general") {
    candidates.set(input.subcategory, (candidates.get(input.subcategory) || 0) + 3);
  }

  return Array.from(candidates.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxTags)
    .map(([tag]) => tag);
}

/**
 * Generates high-CTR Meta Title (50-60 chars), Meta Description (135-158 chars),
 * clean Excerpt, and Focus Keywords purely from topic & article body.
 */
export function generatePostSeo(input: SeoInput): GeneratedSeo {
  const rawTitle = (input.title || "Planet of Films Story").trim();
  const sub = (input.subHeadline || "").trim();
  const plainBody = stripHtmlToText(input.content || "");
  const rawSummary = (input.summary || "").trim();

  // 1. Clean Excerpt (first 1-2 meaningful sentences from content or summary)
  let excerpt = rawSummary;
  if (!excerpt && plainBody) {
    const sentences = plainBody.split(/(?<=[.!?])\s+/).filter((s) => s.length > 25);
    const joined = sentences.slice(0, 2).join(" ");
    excerpt = truncateClean(joined || plainBody, 195);
  }
  if (!excerpt) {
    excerpt = sub || rawTitle;
  }

  // 2. Meta Title (target ~55-60 chars, keep core headline words intact)
  const topicSuffix =
    input.subcategory && input.subcategory.toLowerCase() !== "general"
      ? ` | ${input.subcategory}`
      : "";
  let metaTitle = rawTitle;
  if (rawTitle.length <= 42 && topicSuffix) {
    metaTitle = `${rawTitle}${topicSuffix}`;
  } else if (rawTitle.length > 60) {
    metaTitle = truncateClean(rawTitle, 60);
  }

  // 3. Meta Description (target 135-158 chars combining topic + content insight + keywords)
  let descSource = "";
  if (sub && excerpt && !excerpt.toLowerCase().includes(sub.toLowerCase().slice(0, 20))) {
    descSource = `${sub} — ${excerpt}`;
  } else if (excerpt && excerpt.toLowerCase() !== rawTitle.toLowerCase()) {
    descSource = excerpt;
  } else if (plainBody) {
    descSource = `${rawTitle}: ${plainBody}`;
  } else {
    const catLabel = input.subcategory || input.category || "Cinema";
    descSource = `${rawTitle}. Read full ${catLabel} coverage, analysis, and latest updates on Planet of Films.`;
  }
  const metaDescription = truncateClean(descSource, 158);

  // 4. Suggested Tags / Focus Keywords
  const existingTags = (input.tags || []).map((t) => t.trim()).filter(Boolean);
  const extracted = extractSuggestedTags(input, 6);
  const focusKeywords = Array.from(new Set([...existingTags, ...extracted])).slice(0, 8);
  const suggestedTags = extracted.filter(
    (t) => !existingTags.some((e) => e.toLowerCase() === t.toLowerCase())
  );

  // 5. Simple SEO Score (0-100)
  let seoScore = 30;
  if (rawTitle.length >= 20 && rawTitle.length <= 75) seoScore += 20;
  if (metaTitle.length >= 30 && metaTitle.length <= 65) seoScore += 15;
  if (metaDescription.length >= 90 && metaDescription.length <= 165) seoScore += 20;
  if (focusKeywords.length >= 2) seoScore += 15;

  return {
    metaTitle,
    metaDescription,
    excerpt,
    focusKeywords,
    suggestedTags,
    seoScore: Math.min(100, seoScore),
  };
}
