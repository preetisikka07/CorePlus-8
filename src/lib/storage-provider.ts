import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

export interface StoredMediaResult {
  url: string;
  provider: "local_disk" | "s3_r2_presigned";
  mimeType: string;
  sizeBytes: number;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

export function isCloudObjectStorageConfigured(): boolean {
  return Boolean(process.env.S3_BUCKET && process.env.S3_ENDPOINT);
}

export async function saveDataUrlToObjectStore(dataUrl: string): Promise<StoredMediaResult> {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid media payload");
  }
  const mimeType = match[1].toLowerCase();
  const base64Body = match[2];
  const ext = MIME_TO_EXT[mimeType];
  if (!ext) {
    throw new Error("Unsupported media MIME type");
  }

  const buf = Buffer.from(base64Body, "base64");
  const maxBytes = mimeType.startsWith("video/") ? 25 * 1024 * 1024 : 5 * 1024 * 1024;
  if (buf.byteLength > maxBytes) {
    throw new Error("Media file exceeds size limit");
  }

  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const fullPath = path.join(UPLOAD_ROOT, filename);
  await fs.writeFile(fullPath, buf);

  return {
    url: `/api/uploads/${filename}`,
    provider: "local_disk",
    mimeType,
    sizeBytes: buf.byteLength,
  };
}

export async function readLocalUpload(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const safeName = path.basename(filename);
  const fullPath = path.join(UPLOAD_ROOT, safeName);
  try {
    const buffer = await fs.readFile(fullPath);
    const ext = path.extname(safeName).slice(1).toLowerCase();
    const mimeMap: Record<string, string> = {
      jpg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
      mp4: "video/mp4",
      mov: "video/quicktime",
    };
    return { buffer, mimeType: mimeMap[ext] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}
