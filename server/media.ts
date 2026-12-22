// server/media.ts
// Secure Media Upload Handler and file storage supporting any image format without strict size caps

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp" : process.cwd());
const UPLOADS_DIR = path.resolve(DATA_DIR, "uploads");
const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/pjpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/avif": ".avif",
  "image/bmp": ".bmp",
  "image/x-ms-bmp": ".bmp",
  "image/tiff": ".tiff",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "image/apng": ".png",
  // Video formats
  "video/mp4": ".mp4",
  "video/x-m4v": ".m4v",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
  "video/x-matroska": ".mkv",
  "video/x-msvideo": ".avi",
  "video/avi": ".avi",
  "video/msvideo": ".avi",
  "video/x-ms-wmv": ".wmv",
  "video/x-flv": ".flv",
  "video/3gpp": ".3gp",
  "video/3gpp2": ".3g2",
  "video/ogg": ".ogv",
  "video/mpeg": ".mpeg",
  "video/mp2t": ".ts",
};

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".jpe": "image/jpeg",
  ".jfif": "image/jpeg",
  ".png": "image/png",
  ".apng": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".tif": "image/tiff",
  ".tiff": "image/tiff",
  ".ico": "image/x-icon",
  ".heic": "image/heic",
  ".heif": "image/heif",
  // Video formats
  ".mp4": "video/mp4",
  ".m4v": "video/x-m4v",
  ".mov": "video/quicktime",
  ".qt": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
  ".wmv": "video/x-ms-wmv",
  ".flv": "video/x-flv",
  ".3gp": "video/3gpp",
  ".3g2": "video/3gpp2",
  ".ogv": "video/ogg",
  ".ogg": "video/ogg",
  ".mpeg": "video/mpeg",
  ".mpg": "video/mpeg",
  ".ts": "video/mp2t",
  ".mts": "video/mp2t",
};

export function ensureUploadsDir() {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {}
}

export interface UploadResult {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

const ALLOWED_IMAGE_EXTS = new Set([
  ".jpg",
  ".jpeg",
  ".jpe",
  ".jfif",
  ".pjpeg",
  ".pjp",
  ".png",
  ".webp",
  ".gif",
  ".svg",
  ".svgz",
  ".avif",
  ".bmp",
  ".dib",
  ".tif",
  ".tiff",
  ".ico",
  ".cur",
  ".heic",
  ".heif",
  ".apng",
  ".psd",
  ".raw",
  ".dng",
  ".cr2",
  ".cr3",
  ".nef",
  ".arw",
  ".orf",
  ".rw2",
]);

const ALLOWED_VIDEO_EXTS = new Set([
  ".mp4",
  ".m4v",
  ".mov",
  ".qt",
  ".webm",
  ".mkv",
  ".avi",
  ".wmv",
  ".asf",
  ".flv",
  ".f4v",
  ".3gp",
  ".3g2",
  ".ogv",
  ".ogg",
  ".mpeg",
  ".mpg",
  ".mpe",
  ".mpv",
  ".m2v",
  ".ts",
  ".mts",
  ".m2ts",
  ".vob",
  ".rm",
  ".rmvb",
  ".divx",
  ".xvid",
]);

function inspectJpegBuffer(buffer: Buffer): { valid: boolean; isCmyk: boolean; reason?: string } {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
    return {
      valid: false,
      isCmyk: false,
      reason: "Invalid or corrupt JPG/JPEG file: missing standard JPEG SOI header.",
    };
  }

  let offset = 2;
  let foundSof = false;
  let sofComponents = 0;
  let hasAdobeCmykTransform = false;

  while (offset + 1 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      // Allow trailing scan entropy once a valid SOF + SOS was encountered
      if (foundSof) break;
      return {
        valid: false,
        isCmyk: false,
        reason: "Corrupt JPG/JPEG image structure: unexpected marker alignment before image frame.",
      };
    }

    // Skip fill bytes (0xFF padding)
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset++;
    }
    if (offset >= buffer.length) break;

    const marker = buffer[offset];
    offset++;

    // EOI (0xD9) or SOS (0xDA -> compressed scan data follows)
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    // Standalone RST / TEM / SOI markers without 2-byte length
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      continue;
    }

    if (offset + 1 >= buffer.length) {
      if (foundSof) break;
      return {
        valid: false,
        isCmyk: false,
        reason: "Corrupt or truncated JPG/JPEG file header.",
      };
    }

    const segLen = buffer.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buffer.length) {
      if (foundSof) break;
      return {
        valid: false,
        isCmyk: false,
        reason: "Corrupt or incomplete JPG/JPEG file (truncated segment).",
      };
    }

    // APP14 ("Adobe") color transform marker (0 = CMYK when 4 channels)
    if (marker === 0xee && segLen >= 14) {
      const tag = buffer.toString("ascii", offset + 2, offset + 7);
      if (tag === "Adobe") {
        const colorTransform = buffer[offset + 13];
        if (colorTransform === 0 || colorTransform === 2) {
          hasAdobeCmykTransform = true;
        }
      }
    }

    // Start of Frame (SOF) markers contain component count
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && segLen >= 8 && offset + 7 < buffer.length) {
      foundSof = true;
      sofComponents = buffer[offset + 7];
    }

    offset += segLen;
  }

  if (foundSof && (sofComponents === 4 || (sofComponents >= 4 && hasAdobeCmykTransform))) {
    return {
      valid: false,
      isCmyk: true,
      reason:
        "CMYK JPEG color mode detected (4 channels). Please convert the JPEG to RGB / sRGB color profile and upload again.",
    };
  }

  return { valid: true, isCmyk: false };
}

function validateImageBuffer(
  buffer: Buffer,
  rawExt: string,
  detectedMime: string
): { ext: string; mimeType: string } {
  const normExt = rawExt.toLowerCase();
  const isDeclaredVideo = ALLOWED_VIDEO_EXTS.has(normExt) || detectedMime.startsWith("video/");
  const isDeclaredImage = ALLOWED_IMAGE_EXTS.has(normExt) || detectedMime.startsWith("image/");

  if (normExt && !isDeclaredImage && !isDeclaredVideo) {
    throw new Error(
      `Unsupported file type "${rawExt}". Please upload any image (JPG/.JPG, JPEG, PNG, WEBP, GIF, SVG, AVIF, HEIC, BMP, TIFF) or video (MP4, MOV, WEBM, MKV, AVI, M4V, 3GP, OGV).`
    );
  }

  // Video magic-byte signatures
  const headAscii12 = buffer.subarray(0, 12).toString("ascii");
  const isIsoBmffSig = buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp";
  const isEbmlSig =
    buffer.length >= 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3;
  const isAviSig = headAscii12.startsWith("RIFF") && buffer.subarray(8, 12).toString("ascii") === "AVI ";
  const isFlvSig = buffer.length >= 3 && headAscii12.startsWith("FLV");
  const isAsfSig =
    buffer.length >= 8 &&
    buffer[0] === 0x30 &&
    buffer[1] === 0x26 &&
    buffer[2] === 0xb2 &&
    buffer[3] === 0x75 &&
    buffer[4] === 0x8e &&
    buffer[5] === 0x66 &&
    buffer[6] === 0xcf &&
    buffer[7] === 0x11;
  const isOggSig = headAscii12.startsWith("OggS");
  const isMpegPsSig =
    buffer.length >= 4 &&
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    buffer[2] === 0x01 &&
    (buffer[3] === 0xba || buffer[3] === 0xb3);
  const isMpegTsSig = buffer.length >= 1 && buffer[0] === 0x47 && (normExt === ".ts" || normExt === ".mts" || detectedMime === "video/mp2t");

  if (isEbmlSig || isAviSig || isFlvSig || isAsfSig || isOggSig || isMpegPsSig || isMpegTsSig || (isIsoBmffSig && isDeclaredVideo)) {
    let fallbackExt = ".mp4";
    if (isEbmlSig) fallbackExt = normExt === ".mkv" || detectedMime.includes("matroska") ? ".mkv" : ".webm";
    else if (isAviSig) fallbackExt = ".avi";
    else if (isFlvSig) fallbackExt = ".flv";
    else if (isAsfSig) fallbackExt = ".wmv";
    else if (isOggSig) fallbackExt = ".ogv";
    else if (isMpegPsSig) fallbackExt = ".mpeg";
    else if (isMpegTsSig) fallbackExt = normExt === ".mts" ? ".mts" : ".ts";
    else if (isIsoBmffSig) {
      const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase();
      if (brand.includes("qt")) fallbackExt = ".mov";
      else if (brand.includes("3gp")) fallbackExt = ".3gp";
      else if (brand.includes("m4v")) fallbackExt = ".m4v";
      else fallbackExt = ".mp4";
    }
    const targetExt = ALLOWED_VIDEO_EXTS.has(normExt) ? normExt : (MIME_TO_EXT[detectedMime] || fallbackExt);
    const targetMime = detectedMime.startsWith("video/") ? detectedMime : (EXT_TO_MIME[targetExt] || "video/mp4");
    return { ext: targetExt, mimeType: targetMime };
  }

  // Image magic-byte signatures
  const isJpegSig = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPngSig =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isGifSig = headAscii12.startsWith("GIF87a") || headAscii12.startsWith("GIF89a");
  const isWebpSig = headAscii12.startsWith("RIFF") && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  const isBmpSig = buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d;
  const isTiffSig =
    buffer.length >= 4 &&
    ((buffer[0] === 0x49 && buffer[1] === 0x49 && buffer[2] === 0x2a && buffer[3] === 0x00) ||
      (buffer[0] === 0x4d && buffer[1] === 0x4d && buffer[2] === 0x00 && buffer[3] === 0x2a));
  const isIcoSig =
    buffer.length >= 4 &&
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    (buffer[2] === 0x01 || buffer[2] === 0x02) &&
    buffer[3] === 0x00;
  const headText = buffer.subarray(0, 512).toString("utf8").trimStart().toLowerCase();
  const isSvgSig = headText.startsWith("<svg") || (headText.startsWith("<?xml") && headText.includes("<svg"));

  // Check if ISO BMFF is actually an AVIF/HEIC image vs video
  if (isIsoBmffSig) {
    const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase();
    if (!brand.includes("avif") && !brand.includes("avis") && !brand.includes("heic") && !brand.includes("heix") && !brand.includes("mif1") && !brand.includes("msf1") && !brand.includes("heif")) {
      const targetExt = ALLOWED_VIDEO_EXTS.has(normExt) ? normExt : (brand.includes("qt") ? ".mov" : ".mp4");
      return { ext: targetExt, mimeType: EXT_TO_MIME[targetExt] || "video/mp4" };
    }
  }

  // Reject explicitly mismatched / corrupt JPGs
  const expectsJpeg =
    normExt === ".jpg" ||
    normExt === ".jpeg" ||
    normExt === ".jpe" ||
    detectedMime === "image/jpeg" ||
    detectedMime === "image/jpg";

  if (isJpegSig) {
    const check = inspectJpegBuffer(buffer);
    if (!check.valid) {
      throw new Error(check.reason || "Invalid or corrupt JPG/JPEG image.");
    }
    const targetExt = normExt === ".jpeg" ? ".jpeg" : ".jpg";
    return { ext: targetExt, mimeType: "image/jpeg" };
  }

  let detectedFallbackExt = "";
  let detectedFallbackMime = "";
  if (isPngSig) { detectedFallbackExt = ".png"; detectedFallbackMime = "image/png"; }
  else if (isWebpSig) { detectedFallbackExt = ".webp"; detectedFallbackMime = "image/webp"; }
  else if (isGifSig) { detectedFallbackExt = ".gif"; detectedFallbackMime = "image/gif"; }
  else if (isBmpSig) { detectedFallbackExt = ".bmp"; detectedFallbackMime = "image/bmp"; }
  else if (isTiffSig) { detectedFallbackExt = ".tiff"; detectedFallbackMime = "image/tiff"; }
  else if (isIcoSig) { detectedFallbackExt = ".ico"; detectedFallbackMime = "image/x-icon"; }
  else if (isSvgSig) { detectedFallbackExt = ".svg"; detectedFallbackMime = "image/svg+xml"; }
  else if (isIsoBmffSig) {
    const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase();
    detectedFallbackExt = brand.includes("avif") ? ".avif" : (normExt === ".heif" ? ".heif" : ".heic");
    detectedFallbackMime = brand.includes("avif") ? "image/avif" : (normExt === ".heif" ? "image/heif" : "image/heic");
  }

  if (detectedFallbackExt) {
    const preservedExt =
      MIME_TO_EXT[detectedMime] ||
      (normExt && ALLOWED_IMAGE_EXTS.has(normExt) ? normExt : "") ||
      detectedFallbackExt;
    const preservedMime =
      (detectedMime && detectedMime.startsWith("image/") ? detectedMime : "") ||
      EXT_TO_MIME[preservedExt] ||
      detectedFallbackMime;
    return { ext: preservedExt, mimeType: preservedMime };
  }

  if ((isDeclaredVideo || (isDeclaredImage && !expectsJpeg)) && !headText.startsWith("<!doctype") && !headText.startsWith("<html") && !headText.startsWith("<script")) {
    const targetExt = ALLOWED_VIDEO_EXTS.has(normExt)
      ? normExt
      : ALLOWED_IMAGE_EXTS.has(normExt)
      ? normExt
      : (MIME_TO_EXT[detectedMime] || (isDeclaredVideo ? ".mp4" : ".png"));
    const targetMime = detectedMime.startsWith("video/") || detectedMime.startsWith("image/")
      ? detectedMime
      : (EXT_TO_MIME[targetExt] || (isDeclaredVideo ? "video/mp4" : "application/octet-stream"));
    return { ext: targetExt, mimeType: targetMime };
  }

  if (expectsJpeg) {
    throw new Error(
      "Invalid or corrupt JPG/JPEG file. The uploaded file does not contain valid image data."
    );
  }

  throw new Error(
    "Invalid or corrupt media file. Please upload a valid image (JPG/.JPG, JPEG, PNG, WEBP, GIF, SVG, AVIF, HEIC, BMP, TIFF) or video (MP4, MOV, WEBM, MKV, AVI, M4V, 3GP, OGV)."
  );
}

/**
 * Saves an uploaded image (including .JPG/.JPEG, PNG, WEBP, GIF, SVG, etc.) cleanly to uploads/.
 */
export async function saveBase64Media(
  base64Data: string,
  originalFilename = "upload.jpg",
  maxBytes = Number.MAX_SAFE_INTEGER
): Promise<UploadResult> {
  ensureUploadsDir();

  let cleanBase64 = base64Data;
  let detectedMime = "";

  const prefixMatch = base64Data.match(/^data:([^;,]+)(?:;[^,]*)?;base64,/i);
  if (prefixMatch) {
    detectedMime = prefixMatch[1].toLowerCase().trim();
    cleanBase64 = base64Data.slice(prefixMatch[0].length);
  }

  const rawExt = path.extname(originalFilename || "").toLowerCase();

  const buffer = Buffer.from(cleanBase64, "base64");
  if (!buffer.length) {
    throw new Error("Uploaded file is empty or corrupted.");
  }
  if (Number.isFinite(maxBytes) && buffer.length > maxBytes) {
    throw new Error(`File size ${(buffer.length / (1024 * 1024)).toFixed(2)} MB exceeds configured limit.`);
  }

  const validated = validateImageBuffer(buffer, rawExt, detectedMime);
  const ext = validated.ext;
  detectedMime = validated.mimeType;

  const baseName = path
    .basename(originalFilename || "media", rawExt || undefined)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32);

  const randomHash = crypto.randomBytes(6).toString("hex");
  const safeFilename = `${baseName || "img"}_${Date.now()}_${randomHash}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, safeFilename);

  await fs.promises.writeFile(targetPath, buffer);

  return {
    url: `/uploads/${safeFilename}`,
    filename: safeFilename,
    size: buffer.length,
    mimeType: detectedMime,
  };
}

export async function readUploadedFileBuffer(filename: string): Promise<Buffer | null> {
  const safeName = path.basename(String(filename || "").trim());
  if (!safeName || safeName === "." || safeName === "..") return null;
  for (const dir of [UPLOADS_DIR, LOCAL_UPLOADS_DIR]) {
    const full = path.resolve(dir, safeName);
    try {
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        return await fs.promises.readFile(full);
      }
    } catch {}
  }
  return null;
}

export function listUploadedMedia(
  deletedFilenames?: Set<string>
): Array<{ filename: string; url: string; size: number; mtime: string }> {
  ensureUploadsDir();
  const dirsToScan = Array.from(new Set([UPLOADS_DIR, LOCAL_UPLOADS_DIR]));
  const seen = new Map<string, { filename: string; url: string; size: number; mtime: string }>();

  for (const dir of dirsToScan) {
    try {
      if (!fs.existsSync(dir)) continue;
      const files = fs.readdirSync(dir);
      for (const f of files) {
        if (f.startsWith(".")) continue;
        if (deletedFilenames && deletedFilenames.has(f)) continue;
        const full = path.resolve(dir, f);
        try {
          const stat = fs.statSync(full);
          if (!stat.isFile()) continue;
          if (!seen.has(f)) {
            seen.set(f, {
              filename: f,
              url: `/uploads/${f}`,
              size: stat.size,
              mtime: stat.mtime.toISOString(),
            });
          }
        } catch {}
      }
    } catch {}
  }

  return Array.from(seen.values()).sort((a, b) => b.mtime.localeCompare(a.mtime));
}

const CHUNKS_ROOT_DIR = path.resolve(os.tmpdir(), "pof_upload_chunks");

export async function saveMediaChunk(params: {
  uploadId: string;
  chunkIndex: number;
  totalChunks: number;
  chunkData: string;
  filename?: string;
  mimeType?: string;
}): Promise<{ done: false; chunkIndex: number } | ({ done: true } & UploadResult)> {
  const safeId = String(params.uploadId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId || params.totalChunks < 1 || params.chunkIndex < 0 || params.chunkIndex >= params.totalChunks) {
    throw new Error("Invalid chunk upload metadata.");
  }

  const chunkDir = path.resolve(CHUNKS_ROOT_DIR, safeId);
  fs.mkdirSync(chunkDir, { recursive: true });
  const chunkPath = path.resolve(chunkDir, `chunk_${params.chunkIndex}.part`);
  await fs.promises.writeFile(chunkPath, String(params.chunkData || ""), "utf8");

  if (params.chunkIndex < params.totalChunks - 1) {
    return { done: false, chunkIndex: params.chunkIndex };
  }

  // Final chunk: assemble all chunks in order
  const parts: string[] = [];
  for (let i = 0; i < params.totalChunks; i++) {
    const p = path.resolve(chunkDir, `chunk_${i}.part`);
    if (!fs.existsSync(p)) {
      const err: any = new Error(`Missing upload chunk ${i} on server.`);
      err.code = "CHUNK_CONTAINER_MISS";
      throw err;
    }
    parts.push(await fs.promises.readFile(p, "utf8"));
  }

  // Cleanup temp chunks safely
  try {
    fs.rmSync(chunkDir, { recursive: true, force: true });
  } catch {}

  const mimePrefix = params.mimeType ? `data:${params.mimeType};base64,` : "";
  const fullData = `${mimePrefix}${parts.join("")}`;
  const saved = await saveBase64Media(fullData, params.filename || "upload.png");
  return { done: true, ...saved };
}

export function deleteUploadedMedia(filename: string): boolean {
  const safeName = path.basename(String(filename || "").trim());
  if (!safeName || safeName === "." || safeName === "..") return false;
  if (safeName !== String(filename || "").trim() && !String(filename || "").startsWith("/uploads/")) {
    return false;
  }

  const dirsToScan = Array.from(new Set([UPLOADS_DIR, LOCAL_UPLOADS_DIR]));
  let removed = false;
  let seenOnDisk = false;

  for (const dir of dirsToScan) {
    const full = path.resolve(dir, safeName);
    try {
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        seenOnDisk = true;
        try {
          fs.unlinkSync(full);
          removed = true;
        } catch (err: any) {
          // On Vercel /var/task/uploads is read-only (EROFS/EPERM); allow DB tombstone removal
          if (err?.code === "EROFS" || err?.code === "EPERM" || err?.code === "EACCES" || process.env.VERCEL) {
            removed = true;
          }
        }
      }
    } catch {}
  }

  // On Vercel serverless multi-container environments, the file may live in another
  // warm instance's /tmp/uploads; allow tombstone deletion for valid uploaded filenames.
  if (!removed && !seenOnDisk && process.env.VERCEL && /^[a-zA-Z0-9._-]+$/.test(safeName)) {
    removed = true;
  }

  return removed;
}
