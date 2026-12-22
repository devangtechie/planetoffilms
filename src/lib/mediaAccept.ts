// src/lib/mediaAccept.ts
// Shared accept attribute & video detector supporting all lowercase/uppercase image, RAW, and video formats.

export const MEDIA_ACCEPT_ATTR = [
  "image/*",
  "video/*",
  ".jpg", ".JPG", ".jpeg", ".JPEG", ".jpe", ".JPE", ".jfif", ".JFIF", ".pjpeg", ".PJPEG", ".pjp", ".PJP",
  ".png", ".PNG", ".apng", ".APNG", ".webp", ".WEBP", ".gif", ".GIF", ".svg", ".SVG", ".svgz", ".SVGZ",
  ".avif", ".AVIF", ".heic", ".HEIC", ".heif", ".HEIF", ".bmp", ".BMP", ".dib", ".DIB",
  ".tif", ".TIF", ".tiff", ".TIFF", ".ico", ".ICO", ".cur", ".CUR", ".psd", ".PSD",
  ".raw", ".RAW", ".dng", ".DNG", ".cr2", ".CR2", ".cr3", ".CR3", ".nef", ".NEF", ".arw", ".ARW", ".orf", ".ORF", ".rw2", ".RW2",
  ".mp4", ".MP4", ".m4v", ".M4V", ".mov", ".MOV", ".qt", ".QT", ".webm", ".WEBM", ".mkv", ".MKV",
  ".avi", ".AVI", ".wmv", ".WMV", ".asf", ".ASF", ".flv", ".FLV", ".f4v", ".F4V",
  ".3gp", ".3GP", ".3g2", ".3G2", ".ogv", ".OGV", ".ogg", ".OGG",
  ".mpeg", ".MPEG", ".mpg", ".MPG", ".mpe", ".MPE", ".mpv", ".MPV", ".m2v", ".M2V",
  ".ts", ".TS", ".mts", ".MTS", ".m2ts", ".M2TS", ".vob", ".VOB", ".rm", ".RM", ".rmvb", ".RMVB", ".divx", ".DIVX", ".xvid", ".XVID",
].join(",");

const VIDEO_EXT_RE = /\.(mp4|m4v|mov|qt|webm|mkv|avi|wmv|asf|flv|f4v|3gp|3g2|ogv|ogg|mpeg|mpg|mpe|mpv|m2v|ts|mts|m2ts|vob|rm|rmvb|divx|xvid)(?:[?#].*)?$/i;

export function isVideoUrl(urlOrFilename?: string | null): boolean {
  if (!urlOrFilename) return false;
  return VIDEO_EXT_RE.test(String(urlOrFilename).trim()) || String(urlOrFilename).startsWith("data:video/");
}
