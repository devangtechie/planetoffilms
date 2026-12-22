// src/components/admin/WpMediaModal.tsx
// WordPress-style 30/70 Media Modal with Actions sidebar, Upload Files, Media Library,
// Create Gallery, Featured Image, Insert from URL, Alt Text, and MS Word Wrap Options.

import React, { useState, useRef } from "react";
import {
  X,
  Upload,
  Image as ImageIcon,
  Images,
  Star,
  Link2,
  Check,
  Search,
  AlignLeft,
  AlignRight,
  AlignCenter,
  Maximize2,
  Trash2,
} from "lucide-react";
import { uploadMedia, deleteMediaItem } from "../../lib/api";
import { MEDIA_ACCEPT_ATTR, isVideoUrl } from "../../lib/mediaAccept";

export type MediaModalAction = "add-media" | "create-gallery" | "featured-image" | "insert-url";
export type ImageWrapMode = "left" | "right" | "center" | "full";

export interface MediaLibraryItem {
  filename: string;
  url: string;
  size: number;
  mtime: string;
}

export interface InsertMediaOptions {
  mode: "single" | "gallery" | "featured";
  url?: string;
  alt?: string;
  wrap?: ImageWrapMode;
  widthPercent?: number;
  galleryItems?: Array<{ url: string; alt: string }>;
}

interface WpMediaModalProps {
  initialAction?: MediaModalAction;
  mediaLibrary: MediaLibraryItem[];
  onRefreshLibrary: () => Promise<void> | void;
  onInsertMedia?: (opts: InsertMediaOptions) => void;
  onSetFeaturedImage?: (url: string) => void;
  onClose: () => void;
}

export default function WpMediaModal({
  initialAction = "add-media",
  mediaLibrary,
  onRefreshLibrary,
  onInsertMedia,
  onSetFeaturedImage,
  onClose,
}: WpMediaModalProps) {
  const [action, setAction] = useState<MediaModalAction>(initialAction);
  const [subTab, setSubTab] = useState<"upload" | "library">(
    mediaLibrary.length > 0 ? "library" : "upload"
  );
  const [search, setSearch] = useState("");
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [altMap, setAltMap] = useState<Record<string, string>>({});
  const [wrapMode, setWrapMode] = useState<ImageWrapMode>("left");
  const [widthPercent, setWidthPercent] = useState<number>(30);
  const [externalUrl, setExternalUrl] = useState("");
  const [externalAlt, setExternalAlt] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [deletingFilename, setDeletingFilename] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploadProgressText, setUploadProgressText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const primaryUrl = selectedUrls[0] || "";
  const activeAlt = altMap[primaryUrl] || "";

  const setPrimaryAlt = (val: string) => {
    if (!primaryUrl) return;
    setAltMap((prev) => ({ ...prev, [primaryUrl]: val }));
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error(`Could not read file "${file.name}".`));
      reader.readAsDataURL(file);
    });

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    setUploadError("");
    const uploadedNewUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgressText(`Uploading ${i + 1} of ${files.length}: ${file.name}...`);
        const b64 = await readFileAsDataUrl(file);
        const res = await uploadMedia(b64, file.name);
        if (!res || !res.url) {
          throw new Error(res?.error || `Failed to upload ${file.name}`);
        }
        uploadedNewUrls.push(res.url);
        const defaultAlt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
        setAltMap((prev) => ({ ...prev, [res.url]: defaultAlt }));
      }

      await onRefreshLibrary();

      if (uploadedNewUrls.length > 0) {
        if (action === "create-gallery") {
          setSelectedUrls((prev) => Array.from(new Set([...prev, ...uploadedNewUrls])));
        } else {
          setSelectedUrls([uploadedNewUrls[0]]);
        }
        setSubTab("library");
      }
    } catch (err: any) {
      setUploadError(err?.message || "Image upload failed. Please try again.");
    } finally {
      setIsUploading(false);
      setUploadProgressText("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleToggleItem = (url: string) => {
    if (action === "create-gallery") {
      setSelectedUrls((prev) =>
        prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
      );
    } else {
      setSelectedUrls([url]);
    }
  };

  const handleDeleteMediaItem = async (
    filename: string,
    url: string,
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    if (!window.confirm(`Delete "${filename}" permanently from Media Library?`)) return;
    setDeletingFilename(filename);
    const ok = await deleteMediaItem(filename);
    setDeletingFilename("");
    if (!ok) {
      setUploadError(`Could not delete "${filename}".`);
      return;
    }
    setSelectedUrls((prev) => prev.filter((u) => u !== url));
    await onRefreshLibrary();
  };

  const handleConfirm = () => {
    if (action === "featured-image") {
      const target = primaryUrl || externalUrl.trim();
      if (!target) return;
      if (onSetFeaturedImage) {
        onSetFeaturedImage(target);
      } else if (onInsertMedia) {
        onInsertMedia({ mode: "featured", url: target, alt: activeAlt || externalAlt });
      }
      onClose();
      return;
    }

    if (action === "create-gallery") {
      if (selectedUrls.length === 0) return;
      onInsertMedia?.({
        mode: "gallery",
        galleryItems: selectedUrls.map((u) => ({
          url: u,
          alt: (altMap[u] || "Editorial gallery photo").trim(),
        })),
      });
      onClose();
      return;
    }

    if (action === "insert-url") {
      const cleanUrl = externalUrl.trim();
      if (!cleanUrl) return;
      if (initialAction === "featured-image" && onSetFeaturedImage && !onInsertMedia) {
        onSetFeaturedImage(cleanUrl);
      } else {
        onInsertMedia?.({
          mode: "single",
          url: cleanUrl,
          alt: (externalAlt || "Editorial media").trim(),
          wrap: wrapMode,
          widthPercent: wrapMode === "full" ? 100 : widthPercent,
        });
      }
      onClose();
      return;
    }

    // Default: Add Media single image into text editor (defaults to 30% width left/right wrap)
    if (!primaryUrl) return;
    onInsertMedia?.({
      mode: "single",
      url: primaryUrl,
      alt: (activeAlt || "Editorial media").trim(),
      wrap: wrapMode,
      widthPercent: wrapMode === "full" ? 100 : widthPercent,
    });
    onClose();
  };

  const filteredLibrary = mediaLibrary.filter(
    (m) => !search.trim() || m.filename.toLowerCase().includes(search.toLowerCase())
  );

  const actionHeading =
    action === "add-media"
      ? "Add Media"
      : action === "create-gallery"
      ? "Create Gallery"
      : action === "featured-image"
      ? "Featured Image"
      : "Insert from URL";

  const showWrapControls = action === "add-media" || action === "insert-url";

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white border border-[#C3C4C7] max-w-5xl w-full h-[88vh] flex flex-col rounded-sm shadow-2xl overflow-hidden text-[#1D2327]">
        {/* Top Modal Header */}
        <div className="px-4 py-2.5 bg-[#1D2327] text-white flex items-center justify-between text-xs font-semibold flex-shrink-0">
          <span className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#72AEE6]" /> Media Manager
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-[#A7AAAD] hover:text-white cursor-pointer p-1"
            aria-label="Close Media Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 30% - 70% Split Body */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-10 overflow-hidden min-h-0">
          {/* LEFT 30% PANEL: ACTIONS */}
          <aside className="md:col-span-3 bg-[#F6F7F7] border-b md:border-b-0 md:border-r border-[#DCDCDE] p-4 flex flex-col justify-between overflow-y-auto">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D2327] pb-2 mb-2 border-b border-[#DCDCDE]">
                Actions
              </h3>
              <nav className="space-y-1 text-xs">
                {[
                  { id: "add-media" as MediaModalAction, label: "Add Media", Icon: ImageIcon },
                  { id: "create-gallery" as MediaModalAction, label: "Create Gallery", Icon: Images },
                  { id: "featured-image" as MediaModalAction, label: "Featured Image", Icon: Star },
                  { id: "insert-url" as MediaModalAction, label: "Insert from URL", Icon: Link2 },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAction(id)}
                    className={`w-full text-left px-3 py-2 rounded-sm flex items-center gap-2 cursor-pointer transition ${
                      action === id
                        ? "bg-[#2271B1] text-white font-semibold shadow-xs"
                        : "text-[#1D2327] hover:bg-[#E5E7EB]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>
            </div>

            <div className="mt-4 pt-3 border-t border-[#DCDCDE] text-[11px] text-[#50575E] space-y-1">
              <div className="font-semibold text-[#1D2327]">Gallery Summary</div>
              <div>Uploaded Photos: <strong>{mediaLibrary.length}</strong></div>
              <div>Selected: <strong>{selectedUrls.length}</strong></div>
              <div className="text-[10px] text-[#646970] pt-1">
                All image formats supported (JPG, PNG, WEBP, GIF, SVG, AVIF, BMP, TIFF, HEIC) with no size cap.
              </div>
            </div>
          </aside>

          {/* RIGHT 70% PANEL: ACTIVE WORKSPACE */}
          <div className="md:col-span-7 flex flex-col overflow-hidden min-h-0 bg-white">
            {/* Heading + Upload / Media Library Tabs */}
            <div className="px-5 pt-4 pb-0 border-b border-[#DCDCDE] flex-shrink-0">
              <h2 className="text-lg font-semibold text-[#1D2327] mb-3">{actionHeading}</h2>
              {action !== "insert-url" && (
                <div className="flex items-center gap-1 -mb-px text-xs">
                  <button
                    type="button"
                    onClick={() => setSubTab("upload")}
                    className={`px-4 py-2 border rounded-t-sm cursor-pointer font-medium ${
                      subTab === "upload"
                        ? "bg-white border-[#DCDCDE] border-b-white text-[#1D2327]"
                        : "bg-[#F6F7F7] border-transparent text-[#2271B1] hover:text-[#135E96]"
                    }`}
                  >
                    Upload Files
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab("library")}
                    className={`px-4 py-2 border rounded-t-sm cursor-pointer font-medium ${
                      subTab === "library"
                        ? "bg-white border-[#DCDCDE] border-b-white text-[#1D2327]"
                        : "bg-[#F6F7F7] border-transparent text-[#2271B1] hover:text-[#135E96]"
                    }`}
                  >
                    Media Library ({mediaLibrary.length})
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable Workspace Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0">
              {action === "insert-url" ? (
                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-[#1D2327] mb-1">Image URL</label>
                    <input
                      type="url"
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="https://example.com/cinema-still.jpg"
                      className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm text-xs text-[#1D2327]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1D2327] mb-1">Alt Text (SEO &amp; Accessibility)</label>
                    <input
                      type="text"
                      value={externalAlt}
                      onChange={(e) => setExternalAlt(e.target.value)}
                      placeholder="Describe the image content..."
                      className="w-full border border-[#8C8F94] px-3 py-2 rounded-sm text-xs text-[#1D2327]"
                    />
                  </div>
                  {externalUrl.trim() && (
                    <div className="border border-[#DCDCDE] p-3 bg-[#FAFAFA] rounded-sm">
                      <div className="text-[11px] font-medium text-[#646970] mb-2">Live Preview</div>
                      {isVideoUrl(externalUrl.trim()) ? (
                        <video
                          src={externalUrl.trim()}
                          controls
                          playsInline
                          preload="metadata"
                          className="max-h-52 w-full bg-black border border-[#DCDCDE]"
                        />
                      ) : (
                        <img
                          src={externalUrl.trim()}
                          alt={externalAlt || "Preview"}
                          className="max-h-52 object-contain border border-[#DCDCDE] bg-white"
                        />
                      )}
                    </div>
                  )}
                </div>
              ) : subTab === "upload" ? (
                <div className="h-full flex flex-col items-center justify-center">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFilesSelected(e.dataTransfer.files);
                    }}
                    className="w-full border-2 border-dashed border-[#C3C4C7] hover:border-[#2271B1] bg-[#FAFAFA] p-10 text-center rounded-sm space-y-3 transition"
                  >
                    <Upload className="w-10 h-10 text-[#2271B1] mx-auto" />
                    <div className="text-sm font-medium text-[#1D2327]">
                      Drop image or video files anywhere to upload to Gallery
                    </div>
                    <p className="text-xs text-[#646970]">
                      Supports any image or video format (JPG/.JPG, JPEG, PNG, WEBP, GIF, SVG, AVIF, BMP, TIFF, HEIC, MP4/.MP4, MOV, WEBM, MKV, AVI, M4V, 3GP, OGV)
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={MEDIA_ACCEPT_ATTR}
                      multiple
                      onChange={(e) => handleFilesSelected(e.target.files)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-5 py-2 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
                    >
                      {isUploading ? uploadProgressText || "Uploading..." : "Select Files"}
                    </button>
                    {uploadError && (
                      <div className="mt-3 p-2.5 bg-red-50 border border-red-300 text-red-700 text-xs rounded-sm">
                        {uploadError}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-[#646970] absolute left-2.5 top-2" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search uploaded gallery photos..."
                        className="w-full border border-[#8C8F94] pl-8 pr-3 py-1.5 text-xs rounded-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubTab("upload")}
                      className="px-3 py-1.5 border border-[#2271B1] text-[#2271B1] hover:bg-[#F0F6FC] text-xs font-medium rounded-sm cursor-pointer"
                    >
                      + Upload More
                    </button>
                  </div>

                  {filteredLibrary.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-[#DCDCDE] bg-[#FAFAFA] text-xs text-[#646970]">
                      No uploaded images found in Media Library yet. Click <strong>Upload Files</strong> to add photos to the gallery.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                      {filteredLibrary.map((m) => {
                        const selIndex = selectedUrls.indexOf(m.url);
                        const isSelected = selIndex !== -1;
                        return (
                          <div
                            key={m.filename}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleToggleItem(m.url)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleToggleItem(m.url);
                              }
                            }}
                            className={`relative group border-2 p-1 text-left rounded-sm transition cursor-pointer bg-[#F6F7F7] ${
                              isSelected ? "border-[#2271B1] ring-2 ring-[#2271B1]/25" : "border-[#DCDCDE] hover:border-[#8C8F94]"
                            }`}
                          >
                            {isVideoUrl(m.url) ? (
                              <video
                                src={m.url}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full aspect-square object-cover bg-black"
                              />
                            ) : (
                              <img
                                src={m.url}
                                alt={altMap[m.url] || m.filename}
                                className="w-full aspect-square object-cover bg-white"
                              />
                            )}
                            <div className="truncate text-[10px] font-mono text-[#50575E] mt-1 px-0.5">
                              {m.filename}
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteMediaItem(m.filename, m.url, e)}
                              disabled={deletingFilename === m.filename}
                              title="Delete image from Media Library"
                              className="absolute top-1.5 left-1.5 bg-red-600/90 hover:bg-red-700 text-white p-1 rounded-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition cursor-pointer shadow"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                            {isSelected && (
                              <span className="absolute top-1.5 right-1.5 bg-[#2271B1] text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow">
                                {action === "create-gallery" ? selIndex + 1 : <Check className="w-3 h-3" />}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Alt Text + MS Word Wrap/Size Panel when an image is ready */}
              {((action !== "insert-url" && subTab === "library" && primaryUrl) ||
                (action === "insert-url" && externalUrl.trim())) && (
                <div className="border border-[#C3C4C7] bg-[#F6F7F7] p-3.5 rounded-sm space-y-3 text-xs">
                  {action !== "insert-url" && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block font-semibold text-[#1D2327]">
                          Alt Text {action === "create-gallery" ? "(for highlighted photo)" : "(SEO & Image Description)"}
                        </label>
                        {(() => {
                          const matchedItem = mediaLibrary.find((item) => item.url === primaryUrl);
                          if (!matchedItem) return null;
                          return (
                            <button
                              type="button"
                              disabled={deletingFilename === matchedItem.filename}
                              onClick={(e) => handleDeleteMediaItem(matchedItem.filename, matchedItem.url, e)}
                              className="text-red-600 hover:bg-red-50 border border-red-300 px-2 py-0.5 rounded-sm text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              {deletingFilename === matchedItem.filename ? "Deleting..." : "Delete from Library"}
                            </button>
                          );
                        })()}
                      </div>
                      <input
                        type="text"
                        value={activeAlt}
                        onChange={(e) => setPrimaryAlt(e.target.value)}
                        placeholder="Write image alt text here..."
                        className="w-full border border-[#8C8F94] bg-white px-2.5 py-1.5 text-xs rounded-sm"
                      />
                    </div>
                  )}

                  {showWrapControls && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[#1D2327] mb-1">
                          Text Wrap &amp; Alignment (MS Word Style)
                        </label>
                        <div className="flex flex-wrap gap-1">
                          {[
                            { id: "left" as ImageWrapMode, label: "Left (Text Right)", Icon: AlignLeft },
                            { id: "right" as ImageWrapMode, label: "Right (Text Left)", Icon: AlignRight },
                            { id: "center" as ImageWrapMode, label: "Center", Icon: AlignCenter },
                            { id: "full" as ImageWrapMode, label: "Full", Icon: Maximize2 },
                          ].map(({ id, label, Icon }) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setWrapMode(id);
                                if (id === "full") setWidthPercent(100);
                                else if (widthPercent === 100) setWidthPercent(30);
                              }}
                              className={`px-2 py-1 border rounded-sm text-[11px] flex items-center gap-1 cursor-pointer ${
                                wrapMode === id
                                  ? "bg-[#2271B1] text-white border-[#2271B1] font-semibold"
                                  : "bg-white text-[#1D2327] border-[#8C8F94]"
                              }`}
                            >
                              <Icon className="w-3 h-3" /> {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block font-semibold text-[#1D2327] mb-1">
                          Image Area Width (Default 30%)
                        </label>
                        <div className="flex flex-wrap gap-1">
                          {[25, 30, 40, 50, 75, 100].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => {
                                setWidthPercent(pct);
                                if (pct === 100) setWrapMode("full");
                                else if (wrapMode === "full") setWrapMode("left");
                              }}
                              className={`px-2 py-1 border rounded-sm text-[11px] font-mono cursor-pointer ${
                                widthPercent === pct
                                  ? "bg-[#1D2327] text-white border-[#1D2327] font-bold"
                                  : "bg-white text-[#1D2327] border-[#8C8F94]"
                              }`}
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Sticky Footer Action */}
            <div className="px-5 py-3 bg-[#F6F7F7] border-t border-[#DCDCDE] flex items-center justify-between gap-3 flex-shrink-0">
              <div className="text-[11px] text-[#50575E]">
                {action === "add-media" && "Tip: Image inserts at 30% width with text wrapping around the remaining 70%."}
                {action === "create-gallery" && "Click multiple photos in order to build a gallery grid."}
                {action === "featured-image" && "Selected image will be used as the article cover image."}
                {action === "insert-url" && "Paste any HTTPS image URL and set Alt Text & wrap options."}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 border border-[#8C8F94] bg-white hover:bg-[#F0F0F1] text-xs rounded-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={
                    action === "insert-url"
                      ? !externalUrl.trim()
                      : selectedUrls.length === 0
                  }
                  className="px-4 py-1.5 bg-[#2271B1] hover:bg-[#135E96] text-white text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-40"
                >
                  {action === "create-gallery"
                    ? `Insert Gallery (${selectedUrls.length})`
                    : action === "featured-image"
                    ? "Set Featured Image"
                    : "Insert into Post"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
