import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const LOCAL_UPLOAD_DIR = path.join(SERVER_DIR, "uploads", "products");
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_IMAGE_DIMENSION = 6000;
export const MAX_IMAGE_PIXELS = 25_000_000;
const ALLOWED_MODES = new Set(["local", "cloudinary", "disabled"]);
const SAFE_CLOUDINARY_PUBLIC_ID = /^shopwise-products\/prod_[a-f0-9-]+$/i;

export function parseImageDimensions(buffer, ext) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (ext === "png") {
    if (buffer.length < 24 || buffer.subarray(12, 16).toString("ascii") !== "IHDR") return null;
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (ext === "jpg") {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      if (marker === 0xd9 || marker === 0xda) break;
      if (offset + 4 > buffer.length) break;
      const segmentLength = buffer.readUInt16BE(offset + 2);
      if (segmentLength < 2) break;
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (offset + 9 > buffer.length) return null;
        return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
      }
      offset += 2 + segmentLength;
    }
    return null;
  }
  if (ext === "webp") {
    if (buffer.length < 30) return null;
    const chunk = buffer.subarray(12, 16).toString("ascii");
    if (chunk === "VP8X" && buffer.length >= 30) {
      const width = 1 + buffer.readUIntLE(24, 3);
      const height = 1 + buffer.readUIntLE(27, 3);
      return { width, height };
    }
    if (chunk === "VP8L" && buffer.length >= 25 && buffer[20] === 0x2f) {
      const bits = buffer.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8 " && buffer.length >= 30 && buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      return {
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff
      };
    }
    return null;
  }
  return null;
}

export function getImageStorageMode() {
  const configured = (process.env.IMAGE_STORAGE_MODE || "").trim().toLowerCase();
  if (!configured) {
    return process.env.NODE_ENV === "production" ? "disabled" : "local";
  }
  if (!ALLOWED_MODES.has(configured)) {
    throw new Error(`Unsupported IMAGE_STORAGE_MODE "${configured}". Use "local", "cloudinary", or "disabled".`);
  }
  if (configured === "local" && process.env.NODE_ENV === "production") {
    // Ephemeral container filesystems lose uploaded files across redeploys.
    return "disabled";
  }
  return configured;
}

export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // Reject SVG / XML / HTML / script payloads explicitly.
  const headText = buffer.subarray(0, 64).toString("utf8").trimStart().toLowerCase();
  if (headText.startsWith("<svg") || headText.startsWith("<?xml") || headText.startsWith("<!doctype") || headText.startsWith("<html")) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: RIFF????WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
}

function safeResolveLocalAsset(assetId) {
  if (typeof assetId !== "string" || !assetId.trim()) return null;
  const base = path.basename(assetId.trim());
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(base)) return null;
  const resolved = path.resolve(LOCAL_UPLOAD_DIR, base);
  if (!resolved.startsWith(`${LOCAL_UPLOAD_DIR}${path.sep}`)) return null;
  return { fileName: base, filePath: resolved };
}

export async function saveProductImage(buffer) {
  const mode = getImageStorageMode();
  if (mode === "disabled") {
    const err = new Error("Product image uploads are disabled. Configure Cloudinary for persistent production uploads.");
    err.statusCode = 503;
    throw err;
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const err = new Error("Image file body is required.");
    err.statusCode = 400;
    throw err;
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    const err = new Error(`Image exceeds the maximum allowed size of ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`);
    err.statusCode = 413;
    throw err;
  }

  const detected = detectImageType(buffer);
  if (!detected) {
    const err = new Error("Only valid JPEG, PNG, and WebP images are allowed. SVG and executable files are rejected.");
    err.statusCode = 400;
    throw err;
  }

  const dims = parseImageDimensions(buffer, detected.ext);
  if (dims) {
    if (dims.width < 1 || dims.height < 1) {
      const err = new Error("Malformed image dimensions.");
      err.statusCode = 400;
      throw err;
    }
    if (
      dims.width > MAX_IMAGE_DIMENSION ||
      dims.height > MAX_IMAGE_DIMENSION ||
      dims.width * dims.height > MAX_IMAGE_PIXELS
    ) {
      const err = new Error(`Image dimensions exceed the maximum limit (${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION}).`);
      err.statusCode = 400;
      throw err;
    }
  }

  if (mode === "local") {
    await fs.mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
    const fileName = `${crypto.randomUUID()}.${detected.ext}`;
    const targetPath = path.resolve(LOCAL_UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(`${LOCAL_UPLOAD_DIR}${path.sep}`)) {
      const err = new Error("Invalid storage destination.");
      err.statusCode = 400;
      throw err;
    }
    await fs.writeFile(targetPath, buffer, { flag: "wx" });
    return {
      url: `/uploads/products/${fileName}`,
      assetId: `local:${fileName}`,
      mime: detected.mime,
      size: buffer.length
    };
  }

  // Cloudinary signed REST upload (zero extra dependency).
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();
  if (!cloudName || !apiKey || !apiSecret) {
    const err = new Error("Cloudinary credentials are not configured.");
    err.statusCode = 503;
    throw err;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "shopwise-products";
  const publicId = `prod_${crypto.randomUUID()}`;
  const signPayload = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(signPayload).digest("hex");

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: detected.mime }), `${publicId}.${detected.ext}`);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const err = new Error("Cloud image upload failed. Please try again.");
    err.statusCode = 502;
    throw err;
  }
  const uploaded = await response.json();
  return {
    url: uploaded.secure_url,
    assetId: `cloudinary:${uploaded.public_id}`,
    mime: detected.mime,
    size: buffer.length
  };
}

export async function deleteStoredImage(assetId) {
  if (typeof assetId !== "string" || !assetId) return { deleted: false };

  if (assetId.startsWith("local:")) {
    const resolved = safeResolveLocalAsset(assetId.slice("local:".length));
    if (!resolved) return { deleted: false };
    try {
      await fs.unlink(resolved.filePath);
      return { deleted: true };
    } catch (error) {
      if (error?.code === "ENOENT") return { deleted: false };
      throw error;
    }
  }

  if (assetId.startsWith("cloudinary:")) {
    const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
    const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
    const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();
    if (!cloudName || !apiKey || !apiSecret) return { deleted: false };

    const publicId = assetId.slice("cloudinary:".length);
    if (!SAFE_CLOUDINARY_PUBLIC_ID.test(publicId)) return { deleted: false };
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = crypto
      .createHash("sha1")
      .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
      .digest("hex");

    const form = new FormData();
    form.append("public_id", publicId);
    form.append("api_key", apiKey);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10000)
    });
    return { deleted: response.ok };
  }

  return { deleted: false };
}
