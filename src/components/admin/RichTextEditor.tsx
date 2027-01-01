import React, { useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  Link2,
  Image as ImageIcon,
  Code,
  Eye,
  Youtube,
  Eraser,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { ImageWrapMode, InsertMediaOptions, MediaModalAction } from "./WpMediaModal";
import { isVideoUrl } from "../../lib/mediaAccept";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  onOpenMediaPicker?: (
    action: MediaModalAction,
    insertCallback: (opts: InsertMediaOptions) => void
  ) => void;
  onSetFeaturedImage?: (url: string) => void;
  placeholder?: string;
}

const TEXT_COLOR_SWATCHES = [
  "#1D2327",
  "#000000",
  "#C5A059",
  "#B91C1C",
  "#1D4ED8",
  "#047857",
  "#6D28D9",
  "#646970",
];

function escapeAttr(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildWrappedImageStyle(wrap: ImageWrapMode, widthPercent: number): { style: string; className: string } {
  const safePct = Math.min(100, Math.max(15, widthPercent || 30));
  if (wrap === "right") {
    return {
      style: `float: right; width: ${safePct}%; height: auto; margin: 4px 0 12px 18px; display: block;`,
      className: "pof-img-right",
    };
  }
  if (wrap === "center") {
    return {
      style: `float: none; width: ${safePct}%; height: auto; margin: 14px auto; display: block;`,
      className: "pof-img-center",
    };
  }
  if (wrap === "full" || safePct >= 100) {
    return {
      style: "float: none; width: 100%; height: auto; margin: 14px 0; display: block;",
      className: "pof-img-full",
    };
  }
  // Default: Left 30% so remaining 70% flows beside it (MS Word Square Wrap)
  return {
    style: `float: left; width: ${safePct}%; height: auto; margin: 4px 18px 12px 0; display: block;`,
    className: "pof-img-left",
  };
}

export default function RichTextEditor({
  value,
  onChange,
  onOpenMediaPicker,
  onSetFeaturedImage,
  placeholder = "Start writing your story here...",
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"visual" | "html">("visual");
  const lastExternalValue = useRef<string>(value);
  const [textColor, setTextColor] = useState<string>("#1D2327");
  const [showColorPalette, setShowColorPalette] = useState(false);

  // MS Word contextual image controls when user clicks an <img> inside editor
  const [selectedImg, setSelectedImg] = useState<HTMLImageElement | null>(null);
  const [imgAlt, setImgAlt] = useState("");
  const [imgWrap, setImgWrap] = useState<ImageWrapMode>("left");
  const [imgWidthPct, setImgWidthPct] = useState<number>(30);

  useEffect(() => {
    if (mode === "visual" && editorRef.current) {
      const isFocused = document.activeElement === editorRef.current || editorRef.current.contains(document.activeElement);
      if (!isFocused && editorRef.current.innerHTML !== value && value !== lastExternalValue.current) {
        editorRef.current.innerHTML = value || "";
      }
      if (!editorRef.current.innerHTML && value) {
        editorRef.current.innerHTML = value;
      }
    }
    lastExternalValue.current = value;
  }, [value, mode]);

  const emitChange = () => {
    if (editorRef.current) {
      const next = editorRef.current.innerHTML;
      lastExternalValue.current = next;
      onChange(next);
    }
  };

  const switchMode = (nextMode: "visual" | "html") => {
    if (mode === "visual" && editorRef.current) {
      emitChange();
    }
    setMode(nextMode);
  };

  const livePlainText = (value || "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const liveWordCount = livePlainText ? livePlainText.split(/\s+/).filter(Boolean).length : 0;
  const liveCharCount = livePlainText.length;

  const exec = (cmd: string, arg?: string) => {
    if (mode !== "visual") return;
    editorRef.current?.focus();
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {}
    document.execCommand(cmd, false, arg);
    emitChange();
  };

  const applyColor = (color: string) => {
    setTextColor(color);
    setShowColorPalette(false);
    exec("foreColor", color);
  };

  const insertHtmlAtCursor = (html: string) => {
    if (mode === "html") {
      onChange((value || "") + "\n" + html);
      return;
    }
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, html);
    emitChange();
  };

  const handleInsertLink = () => {
    const raw = window.prompt("Enter link URL (https://... or /path):", "https://");
    const url = (raw || "").trim();
    if (!url || (!/^https?:\/\//i.test(url) && !url.startsWith("/") && !url.startsWith("#"))) return;
    exec("createLink", url);
    if (editorRef.current) {
      const links = editorRef.current.querySelectorAll("a");
      links.forEach((a) => {
        a.style.color = "#1D4ED8";
        a.style.textDecoration = "underline";
        a.style.fontWeight = "500";
        if (/^https?:\/\//i.test(a.getAttribute("href") || "") && !a.getAttribute("target")) {
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener noreferrer");
        }
      });
      emitChange();
    }
  };

  const handleMediaInsertOptions = (opts: InsertMediaOptions) => {
    if (opts.mode === "featured" && opts.url) {
      onSetFeaturedImage?.(opts.url);
      return;
    }
    if (opts.mode === "gallery" && opts.galleryItems && opts.galleryItems.length > 0) {
      const imgsHtml = opts.galleryItems
        .map(
          (item) =>
            `<img src="${escapeAttr(item.url)}" alt="${escapeAttr(item.alt || "Gallery image")}" loading="lazy" />`
        )
        .join("");
      insertHtmlAtCursor(`<div class="pof-gallery-grid">${imgsHtml}</div><p></p>`);
      return;
    }
    if (opts.url) {
      const wrap = opts.wrap || "left";
      const pct = opts.widthPercent || 30;
      const { style, className } = buildWrappedImageStyle(wrap, pct);
      if (isVideoUrl(opts.url)) {
        insertHtmlAtCursor(
          `<video src="${escapeAttr(opts.url)}" controls playsinline preload="metadata" class="${className}" data-align="${wrap}" data-width="${pct}" style="${style}"></video><p></p>`
        );
      } else {
        insertHtmlAtCursor(
          `<img src="${escapeAttr(opts.url)}" alt="${escapeAttr(opts.alt || "Editorial media")}" class="${className}" data-align="${wrap}" data-width="${pct}" style="${style}" />`
        );
      }
    }
  };

  const handleInsertImage = () => {
    if (onOpenMediaPicker) {
      onOpenMediaPicker("add-media", handleMediaInsertOptions);
      return;
    }
    const url = window.prompt("Enter Image URL (https://...):", "https://");
    if (!url) return;
    const alt = window.prompt("Enter Alt Text:", "Editorial media") || "Editorial media";
    const { style, className } = buildWrappedImageStyle("left", 30);
    insertHtmlAtCursor(
      `<img src="${escapeAttr(url)}" alt="${escapeAttr(alt)}" class="${className}" data-align="left" data-width="30" style="${style}" />`
    );
  };

  const handleInsertYoutube = () => {
    const url = window.prompt("Enter YouTube Video URL (e.g. https://www.youtube.com/watch?v=...):");
    if (!url) return;
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (!match) {
      alert("Please enter a valid YouTube URL.");
      return;
    }
    insertHtmlAtCursor(
      `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;margin:1rem 0;"><iframe src="https://www.youtube.com/embed/${match[1]}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen></iframe></div><p></p>`
    );
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && target.tagName === "IMG") {
      const img = target as HTMLImageElement;
      setSelectedImg(img);
      setImgAlt(img.alt || "");
      const attrAlign = img.getAttribute("data-align") as ImageWrapMode | null;
      const attrW = parseInt(img.getAttribute("data-width") || "", 10);
      const floatStyle = img.style.float || "";
      const detectedWrap: ImageWrapMode =
        attrAlign ||
        (floatStyle === "right" ? "right" : floatStyle === "left" ? "left" : img.style.width === "100%" ? "full" : "center");
      setImgWrap(detectedWrap);
      if (!Number.isNaN(attrW) && attrW > 0) {
        setImgWidthPct(attrW);
      } else if (img.style.width?.endsWith("%")) {
        setImgWidthPct(parseInt(img.style.width, 10) || 30);
      } else {
        setImgWidthPct(30);
      }
    } else if (selectedImg) {
      setSelectedImg(null);
    }
  };

  const updateSelectedImageLayout = (nextWrap: ImageWrapMode, nextWidthPct: number) => {
    if (!selectedImg) return;
    const { style, className } = buildWrappedImageStyle(nextWrap, nextWidthPct);
    selectedImg.setAttribute("style", style);
    selectedImg.setAttribute("class", className);
    selectedImg.setAttribute("data-align", nextWrap);
    selectedImg.setAttribute("data-width", String(nextWidthPct));
    setImgWrap(nextWrap);
    setImgWidthPct(nextWidthPct);
    emitChange();
  };

  const updateSelectedImageAlt = (altVal: string) => {
    setImgAlt(altVal);
    if (!selectedImg) return;
    selectedImg.alt = altVal;
    emitChange();
  };

  const removeSelectedImage = () => {
    if (!selectedImg) return;
    selectedImg.remove();
    setSelectedImg(null);
    emitChange();
  };

  const moveSelectedImage = (direction: "up" | "down") => {
    if (!selectedImg || !editorRef.current) return;
    const root = editorRef.current;

    // Locate the direct child block inside editorRef that contains selectedImg
    let node: HTMLElement | null = selectedImg;
    while (node && node.parentElement && node.parentElement !== root) {
      node = node.parentElement;
    }
    if (!node || node.parentElement !== root) return;

    if (direction === "up") {
      const prev = node.previousElementSibling;
      if (!prev) return;
      root.insertBefore(node, prev);
    } else {
      const next = node.nextElementSibling;
      if (!next) return;
      root.insertBefore(next, node);
    }

    selectedImg.scrollIntoView({ block: "nearest", behavior: "smooth" });
    emitChange();
  };

  return (
    <div className="border border-[#C3C4C7] bg-white rounded-sm overflow-hidden shadow-xs">
      {/* Top Toolbar (WordPress + MS Word Style) */}
      <div className="bg-[#F6F7F7] border-b border-[#DCDCDE] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <select
            aria-label="Block format"
            onChange={(e) => {
              if (e.target.value) exec("formatBlock", e.target.value);
              e.target.value = "";
            }}
            defaultValue=""
            disabled={mode !== "visual"}
            className="bg-white border border-[#8C8F94] text-[#1D2327] text-xs px-2 py-1 rounded-sm cursor-pointer disabled:opacity-50"
          >
            <option value="" disabled>Paragraph / Heading</option>
            <option value="P">Paragraph</option>
            <option value="H2">Heading 2</option>
            <option value="H3">Heading 3</option>
            <option value="H4">Heading 4</option>
          </select>

          <div className="w-px h-5 bg-[#DCDCDE] mx-1" />

          <button type="button" onClick={() => exec("bold")} disabled={mode !== "visual"} title="Bold"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <Bold className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => exec("italic")} disabled={mode !== "visual"} title="Italic"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <Italic className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => exec("underline")} disabled={mode !== "visual"} title="Underline"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <Underline className="w-4 h-4" />
          </button>

          {/* Text Color Picker (MS Word Style) */}
          <div className="relative flex items-center">
            <button
              type="button"
              disabled={mode !== "visual"}
              onClick={() => setShowColorPalette((v) => !v)}
              title="Text Color"
              className="px-2 py-1 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer flex items-center gap-1 text-xs font-bold"
            >
              <span>A</span>
              <span className="w-3.5 h-1 rounded-xs block" style={{ backgroundColor: textColor }} />
            </button>
            {showColorPalette && mode === "visual" && (
              <div className="absolute top-full left-0 mt-1 z-30 bg-white border border-[#C3C4C7] shadow-lg p-2 rounded-sm w-44 space-y-2">
                <div className="text-[10px] font-semibold uppercase text-[#50575E]">Text Color</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {TEXT_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => applyColor(swatch)}
                      title={swatch}
                      className="w-7 h-6 rounded-sm border border-[#C3C4C7] cursor-pointer hover:scale-105 transition"
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
                <label className="flex items-center justify-between gap-2 text-[11px] text-[#1D2327] pt-1 border-t border-[#F0F0F1] cursor-pointer">
                  <span>Custom Color:</span>
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => applyColor(e.target.value)}
                    className="w-7 h-6 p-0 border-0 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="w-px h-5 bg-[#DCDCDE] mx-1" />

          {/* Text Alignment Options: Left, Center, Right, Justify */}
          <button type="button" onClick={() => exec("justifyLeft")} disabled={mode !== "visual"} title="Align Left"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <AlignLeft className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => exec("justifyCenter")} disabled={mode !== "visual"} title="Align Center"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <AlignCenter className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => exec("justifyRight")} disabled={mode !== "visual"} title="Align Right"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <AlignRight className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => exec("justifyFull")} disabled={mode !== "visual"} title="Justify"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <AlignJustify className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-[#DCDCDE] mx-1" />

          <button type="button" onClick={() => exec("formatBlock", "BLOCKQUOTE")} disabled={mode !== "visual"} title="Blockquote"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <Quote className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => exec("insertUnorderedList")} disabled={mode !== "visual"} title="Bulleted list"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <List className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => exec("insertOrderedList")} disabled={mode !== "visual"} title="Numbered list"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <ListOrdered className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-[#DCDCDE] mx-1" />

          <button type="button" onClick={handleInsertLink} disabled={mode !== "visual"} title="Insert Link"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <Link2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={handleInsertImage} title="Add Media / Gallery"
            className="flex items-center gap-1 px-2.5 py-1 bg-white border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] rounded-sm text-xs font-semibold cursor-pointer">
            <ImageIcon className="w-3.5 h-3.5" /> Add Media
          </button>
          <button type="button" onClick={handleInsertYoutube} title="Embed YouTube"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] cursor-pointer">
            <Youtube className="w-4 h-4 text-red-600" />
          </button>
          <button type="button" onClick={() => exec("removeFormat")} disabled={mode !== "visual"} title="Clear Formatting"
            className="p-1.5 rounded-sm hover:bg-[#DCDCDE] text-[#1D2327] disabled:opacity-40 cursor-pointer">
            <Eraser className="w-4 h-4" />
          </button>
        </div>

        {/* Visual / Code Tab Toggle */}
        <div className="flex border border-[#C3C4C7] rounded-sm overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => switchMode("visual")}
            className={`px-2.5 py-1 flex items-center gap-1 cursor-pointer ${
              mode === "visual" ? "bg-white text-[#1D2327] font-semibold" : "bg-[#F0F0F1] text-[#50575E]"
            }`}
          >
            <Eye className="w-3 h-3" /> Visual
          </button>
          <button
            type="button"
            onClick={() => switchMode("html")}
            className={`px-2.5 py-1 flex items-center gap-1 border-l border-[#C3C4C7] cursor-pointer ${
              mode === "html" ? "bg-white text-[#1D2327] font-semibold" : "bg-[#F0F0F1] text-[#50575E]"
            }`}
          >
            <Code className="w-3 h-3" /> Code
          </button>
        </div>
      </div>

      {/* MS Word Picture Format Contextual Bar (appears when clicking any image inside text area) */}
      {mode === "visual" && selectedImg && (
        <div className="bg-[#F0F6FC] border-b border-[#2271B1]/30 px-3 py-2 flex flex-wrap items-center gap-3 text-xs text-[#1D2327]">
          <span className="font-bold text-[11px] uppercase text-[#2271B1]">Image Tools:</span>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-[#50575E] mr-1">Position:</span>
            {[
              { id: "left" as ImageWrapMode, label: "Align Left (Wrap)" },
              { id: "right" as ImageWrapMode, label: "Align Right (Wrap)" },
              { id: "center" as ImageWrapMode, label: "Center Block (No Wrap)" },
              { id: "full" as ImageWrapMode, label: "Full Width (100%)" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  updateSelectedImageLayout(
                    opt.id,
                    opt.id === "full" ? 100 : imgWidthPct === 100 ? 50 : imgWidthPct
                  )
                }
                className={`px-2 py-0.5 border rounded-sm text-[11px] cursor-pointer ${
                  imgWrap === opt.id
                    ? "bg-[#2271B1] text-white border-[#2271B1] font-semibold"
                    : "bg-white text-[#1D2327] border-[#8C8F94]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[11px] text-[#50575E] mr-1">Size:</span>
            {[30, 50, 75, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() =>
                  updateSelectedImageLayout(pct === 100 ? "full" : imgWrap === "full" ? "center" : imgWrap, pct)
                }
                className={`px-1.5 py-0.5 border rounded-sm text-[11px] font-mono cursor-pointer ${
                  imgWidthPct === pct
                    ? "bg-[#1D2327] text-white border-[#1D2327] font-bold"
                    : "bg-white text-[#1D2327] border-[#8C8F94]"
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[11px] text-[#50575E] mr-1">Move:</span>
            <button
              type="button"
              onClick={() => moveSelectedImage("up")}
              title="Move image up above previous paragraph"
              className="px-2 py-0.5 border border-[#8C8F94] bg-white hover:bg-[#E5E7EB] rounded-sm text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <ArrowUp className="w-3 h-3" /> Move Up
            </button>
            <button
              type="button"
              onClick={() => moveSelectedImage("down")}
              title="Move image down below next paragraph"
              className="px-2 py-0.5 border border-[#8C8F94] bg-white hover:bg-[#E5E7EB] rounded-sm text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <ArrowDown className="w-3 h-3" /> Move Down
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
            <span className="text-[11px] text-[#50575E] whitespace-nowrap">Alt Text:</span>
            <input
              type="text"
              value={imgAlt}
              onChange={(e) => updateSelectedImageAlt(e.target.value)}
              placeholder="Image alt text..."
              className="flex-1 border border-[#8C8F94] bg-white px-2 py-0.5 text-[11px] rounded-sm"
            />
          </div>

          <button
            type="button"
            onClick={removeSelectedImage}
            className="text-red-600 hover:bg-red-50 px-2 py-0.5 border border-red-300 rounded-sm text-[11px] flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" /> Remove
          </button>
        </div>
      )}

      {/* Editor Surface */}
      {mode === "visual" ? (
        <div
          id="pof-richtext-visual-surface"
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onBlur={emitChange}
          onKeyUp={emitChange}
          onPaste={() => setTimeout(emitChange, 15)}
          onCut={() => setTimeout(emitChange, 15)}
          onClick={handleEditorClick}
          data-placeholder={placeholder}
          className="min-h-[380px] max-h-[640px] overflow-y-auto p-5 text-[#1D2327] font-serif text-[16px] leading-relaxed focus:outline-none prose-article [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:my-3 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:my-2 [&_blockquote]:border-l-4 [&_blockquote]:border-[#C5A059] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2 [&_p]:mb-3 [&_img]:cursor-pointer"
        />
      ) : (
        <textarea
          rows={18}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full p-4 font-mono text-xs text-[#1D2327] bg-[#F9F9F9] focus:outline-none min-h-[380px]"
          placeholder="<p>Write or paste HTML here...</p>"
        />
      )}

      {/* Live Word & Character Count Footer */}
      <div className="bg-[#F6F7F7] border-t border-[#DCDCDE] px-3 py-1.5 flex items-center justify-between text-[11px] text-[#50575E]">
        <span>
          Word count: <strong className="text-[#1D2327]">{liveWordCount}</strong> words ·{" "}
          <span>{liveCharCount} chars</span>
        </span>
        <span className="text-[10px] text-[#646970]">Full article body is saved automatically on every edit</span>
      </div>
    </div>
  );
}
