// server/sanitize.ts
// Robust HTML Sanitizer using an allow-list of safe tags and attributes

const ALLOWED_TAGS = new Set([
  "a", "b", "blockquote", "br", "caption", "cite", "code", "col", "colgroup",
  "dd", "div", "dl", "dt", "em", "figcaption", "figure", "h1", "h2", "h3",
  "h4", "h5", "h6", "hr", "i", "iframe", "img", "li", "ol", "p", "pre", "q",
  "s", "small", "source", "span", "strike", "strong", "sub", "sup", "font", "table", "tbody",
  "td", "tfoot", "th", "thead", "tr", "u", "ul", "video"
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel", "class", "style"]),
  img: new Set(["src", "alt", "title", "width", "height", "class", "style", "loading", "data-align", "data-width"]),
  video: new Set(["src", "poster", "controls", "muted", "loop", "playsinline", "preload", "width", "height", "class", "style", "data-align", "data-width"]),
  source: new Set(["src", "type"]),
  figure: new Set(["class", "style", "data-align", "data-width"]),
  figcaption: new Set(["class", "style"]),
  iframe: new Set(["src", "width", "height", "frameborder", "allow", "allowfullscreen", "class", "style"]),
  div: new Set(["class", "id", "style"]),
  span: new Set(["class", "style"]),
  p: new Set(["class", "style"]),
  h1: new Set(["class", "style"]),
  h2: new Set(["class", "style"]),
  h3: new Set(["class", "style"]),
  h4: new Set(["class", "style"]),
  h5: new Set(["class", "style"]),
  h6: new Set(["class", "style"]),
  blockquote: new Set(["class", "style"]),
  ul: new Set(["class", "style"]),
  ol: new Set(["class", "style"]),
  li: new Set(["class", "style"]),
  font: new Set(["color", "size", "face"]),
  table: new Set(["class", "border", "style"]),
  td: new Set(["colspan", "rowspan", "class", "style"]),
  th: new Set(["colspan", "rowspan", "class", "style"]),
};

const ALLOWED_IFRAME_DOMAINS = [
  "youtube.com",
  "www.youtube.com",
  "youtube-nocookie.com",
  "player.vimeo.com",
  "open.spotify.com"
];

export function sanitizeHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== "string") return "";

  // 1. Strip script, object, embed, applet, form tags completely along with their inner content
  let cleaned = rawHtml.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
  cleaned = cleaned.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, "");
  cleaned = cleaned.replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, "");
  cleaned = cleaned.replace(/<applet\b[^<]*(?:(?!<\/applet>)<[^<]*)*<\/applet>/gi, "");

  // 2. Parse and filter tags (never match across an unclosed '<')
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)([^<>]*)>/gi, (match, tagName, rawAttrs) => {
    const tag = tagName.toLowerCase();
    const isClosing = match.startsWith("</");

    if (!ALLOWED_TAGS.has(tag)) {
      return ""; // Disallowed tag stripped
    }

    if (isClosing) {
      return `</${tag}>`;
    }

    // Filter attributes
    const allowedForTag = ALLOWED_ATTRS[tag] || new Set(["class", "id"]);
    const safeAttrs: string[] = [];

    // Parse attributes key="value"
    const attrRegex = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/gi;
    let attrMatch;

    while ((attrMatch = attrRegex.exec(rawAttrs)) !== null) {
      const attrName = attrMatch[1].toLowerCase();
      const attrVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";

      // Disallow all 'on*' event handlers (onload, onerror, onclick, etc.)
      if (attrName.startsWith("on")) continue;

      // Disallow javascript: or vbscript: or data: URIs (except safe data:image)
      const valLower = attrVal.trim().toLowerCase();
      if (valLower.startsWith("javascript:") || valLower.startsWith("vbscript:")) continue;
      if (valLower.startsWith("data:") && !valLower.startsWith("data:image/")) continue;

      // Special check for iframe src
      if (tag === "iframe" && attrName === "src") {
        try {
          const u = new URL(attrVal);
          const isAllowedDomain = ALLOWED_IFRAME_DOMAINS.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`));
          if (!isAllowedDomain) continue;
        } catch {
          continue;
        }
      }

      if (allowedForTag.has(attrName)) {
        let safeVal = attrVal;
        if (attrName === "style") {
          // Block dangerous CSS expressions or script URLs while keeping alignment, color, float & width
          if (/expression\s*\(|javascript:|vbscript:|-moz-binding|@import/i.test(safeVal)) {
            continue;
          }
        }
        safeAttrs.push(`${attrName}="${safeVal.replace(/"/g, "&quot;")}"`);
      }
    }

    // Force secure rel for links opening in new tab
    if (tag === "a" && safeAttrs.some((a) => a.includes('target="_blank"'))) {
      if (!safeAttrs.some((a) => a.startsWith("rel="))) {
        safeAttrs.push('rel="noopener noreferrer"');
      }
    }

    const attrsString = safeAttrs.length > 0 ? " " + safeAttrs.join(" ") : "";
    return `<${tag}${attrsString}>`;
  });

  return cleaned;
}
