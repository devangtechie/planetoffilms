// src/lib/domTranslator.ts
// React-safe full-site DOM text-node translator using WeakMap originals + /api/translate batching

const originalTextMap = new WeakMap<Text, string>();
const lastAppliedMap = new WeakMap<Text, string>();
const trackedNodes = new Set<Text>();

const CACHE_PREFIX = "pof_tr_v1_";
const MAX_LOCAL_CACHE_ENTRIES = 1200;
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "SVG", "TEXTAREA", "INPUT", "SELECT", "OPTION"]);

let activeLang = "en";
let activeObserver: MutationObserver | null = null;
let debounceTimer: number | null = null;
let runGeneration = 0;

function loadLangCache(lang: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${lang}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveLangCache(lang: string, cache: Record<string, string>) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > MAX_LOCAL_CACHE_ENTRIES) {
      const trimmed: Record<string, string> = {};
      for (const k of keys.slice(keys.length - MAX_LOCAL_CACHE_ENTRIES)) {
        trimmed[k] = cache[k];
      }
      localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

function isSkippableNode(node: Text): boolean {
  const raw = node.nodeValue || "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2) return true;
  // Skip pure numbers, timestamps, punctuation, URLs
  if (!/[A-Za-z]/.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;

  let el: HTMLElement | null = node.parentElement;
  while (el) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.classList?.contains("notranslate") || el.hasAttribute("data-no-translate")) return true;
    el = el.parentElement;
  }
  return false;
}

function collectVisibleTextNodes(root: HTMLElement): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    const textNode = current as Text;
    if (!isSkippableNode(textNode)) {
      nodes.push(textNode);
    }
    current = walker.nextNode();
  }
  return nodes;
}

function restoreAllNodesToEnglish() {
  for (const node of trackedNodes) {
    if (!node.isConnected) {
      trackedNodes.delete(node);
      continue;
    }
    const orig = originalTextMap.get(node);
    const lastApplied = lastAppliedMap.get(node);
    if (orig !== undefined && lastApplied !== undefined && node.nodeValue === lastApplied) {
      node.nodeValue = orig;
    }
    lastAppliedMap.delete(node);
  }
  trackedNodes.clear();
}

async function translateRootNow(
  root: HTMLElement,
  lang: string,
  gen: number,
  onBusyChange?: (busy: boolean) => void
) {
  const nodes = collectVisibleTextNodes(root);
  if (nodes.length === 0) return;

  const cache = loadLangCache(lang);
  const pendingByTrimmed = new Map<string, Array<{ node: Text; orig: string }>>();

  for (const node of nodes) {
    const currentVal = node.nodeValue || "";
    const prevApplied = lastAppliedMap.get(node);
    // If React changed the underlying text content since our last write, refresh original English snapshot
    if (!originalTextMap.has(node) || (prevApplied !== undefined && currentVal !== prevApplied)) {
      originalTextMap.set(node, currentVal);
    }
    const orig = originalTextMap.get(node) || currentVal;
    trackedNodes.add(node);

    const key = orig.trim();
    const cached = cache[key];
    if (cached) {
      const lead = orig.match(/^\s*/)?.[0] || "";
      const trail = orig.match(/\s*$/)?.[0] || "";
      const applied = `${lead}${cached.trim()}${trail}`;
      if (node.nodeValue !== applied) {
        node.nodeValue = applied;
      }
      lastAppliedMap.set(node, applied);
    } else {
      const list = pendingByTrimmed.get(key) || [];
      list.push({ node, orig });
      pendingByTrimmed.set(key, list);
    }
  }

  const uncachedKeys = Array.from(pendingByTrimmed.keys());
  if (uncachedKeys.length === 0) return;

  onBusyChange?.(true);
  try {
    const CHUNK_SIZE = 50;
    for (let i = 0; i < uncachedKeys.length; i += CHUNK_SIZE) {
      if (gen !== runGeneration || activeLang !== lang) return;
      const chunk = uncachedKeys.slice(i, i + CHUNK_SIZE);
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLang: lang, texts: chunk }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const translatedList: string[] = Array.isArray(data?.translations) ? data.translations : [];

      if (gen !== runGeneration || activeLang !== lang) return;

      let cacheChanged = false;
      chunk.forEach((srcKey, idx) => {
        const translated = String(translatedList[idx] || "").trim();
        if (!translated) return;
        cache[srcKey] = translated;
        cacheChanged = true;

        const targets = pendingByTrimmed.get(srcKey) || [];
        for (const { node, orig } of targets) {
          if (!node.isConnected) continue;
          const lead = orig.match(/^\s*/)?.[0] || "";
          const trail = orig.match(/\s*$/)?.[0] || "";
          const applied = `${lead}${translated}${trail}`;
          node.nodeValue = applied;
          lastAppliedMap.set(node, applied);
        }
      });

      if (cacheChanged) {
        saveLangCache(lang, cache);
      }
    }
  } catch {
    // Silent fallback keeps English text intact
  } finally {
    if (gen === runGeneration) {
      onBusyChange?.(false);
    }
  }
}

export function stopSiteTranslationObserver() {
  if (activeObserver) {
    activeObserver.disconnect();
    activeObserver = null;
  }
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}

export function applySiteTranslation(
  rootId: string,
  lang: string,
  onBusyChange?: (busy: boolean) => void
) {
  runGeneration += 1;
  const gen = runGeneration;
  activeLang = lang;
  stopSiteTranslationObserver();

  const root = document.getElementById(rootId);
  if (!root || lang === "en") {
    restoreAllNodesToEnglish();
    onBusyChange?.(false);
    return;
  }

  // Run immediately after React commit frame
  window.requestAnimationFrame(() => {
    if (gen !== runGeneration) return;
    translateRootNow(root, lang, gen, onBusyChange);
  });

  // Watch DOM updates when user opens articles, filters, modals, or calendar views
  activeObserver = new MutationObserver(() => {
    if (gen !== runGeneration || activeLang !== lang) return;
    if (debounceTimer !== null) {
      window.clearTimeout(debounceTimer);
    }
    debounceTimer = window.setTimeout(() => {
      if (gen === runGeneration && activeLang === lang) {
        translateRootNow(root, lang, gen, onBusyChange);
      }
    }, 180);
  });

  activeObserver.observe(root, { childList: true, subtree: true });
}
