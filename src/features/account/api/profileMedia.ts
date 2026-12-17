import { supabase, supabaseURL } from "../../../lib/supabase";
import { validateImageFileError } from "../../../shared/utils/mediaValidation";

export const PROFILE_MEDIA_BUCKET = "profile-media";
export const MAX_PROFILE_MEDIA_BYTES = 5 * 1024 * 1024;

export const AVATAR_SIZE = 512;
export const COVER_WIDTH = 1600;
export const COVER_HEIGHT = 600;

const PUBLIC_OBJECT_PATH = `/storage/v1/object/public/${PROFILE_MEDIA_BUCKET}/`;

/**
 * `avatar` and `cover` are the account's two; `logo` is an organizer's mark,
 * stored in the same owner folder so the bucket's one policy covers it.
 */
export type ProfileMediaKind = "avatar" | "cover" | "logo";

/** Stable object paths — replacement overwrites, never accumulates history. */
export function avatarPath(ownerId: string): string {
  return `${ownerId}/avatar.webp`;
}

export function coverPath(ownerId: string): string {
  return `${ownerId}/cover.webp`;
}

export function logoPath(ownerId: string): string {
  return `${ownerId}/logo.webp`;
}

export function mediaPathFor(ownerId: string, kind: ProfileMediaKind): string {
  if (kind === "avatar") return avatarPath(ownerId);
  return kind === "cover" ? coverPath(ownerId) : logoPath(ownerId);
}

/**
 * Pre-upload gate: MIME type (from the file's detected type, never the
 * extension) and byte size. The bucket's own MIME/size limits remain the
 * second enforcement layer. Decodability is checked during normalization.
 */
export function validateProfileImage(file: File): string | null {
  return validateImageFileError(file);
}

export interface CropGeometry {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Pure cover-crop geometry: scale the source to fill the target, then
 * center-crop. Never stretches. Kept pure (no canvas) so it is unit
 * testable without a DOM.
 */
export function computeCoverCrop(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number
): CropGeometry {
  const scale = Math.max(dstWidth / srcWidth, dstHeight / srcHeight);
  const sw = dstWidth / scale;
  const sh = dstHeight / scale;
  return {
    sx: (srcWidth - sw) / 2,
    sy: (srcHeight - sh) / 2,
    sw,
    sh,
  };
}

/**
 * Normalize any supported image to a WebP blob at the target size.
 * If `crop` is provided, use those coordinates (sx, sy, sw, sh) instead of
 * center-cropping. This lets callers supply custom crop geometry (e.g. from
 * a UI drag‑to‑position step).
 */
export async function normalizeToWebp(
  file: File | Blob,
  dstWidth: number,
  dstHeight: number,
  crop?: CropGeometry
): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("We couldn't read this image. Try a different file.");
  }

  const actualCrop = crop ?? computeCoverCrop(bitmap.width, bitmap.height, dstWidth, dstHeight);
  const canvas = document.createElement("canvas");
  canvas.width = dstWidth;
  canvas.height = dstHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("We couldn't process this image. Try a different file.");
  ctx.drawImage(
    bitmap,
    actualCrop.sx,
    actualCrop.sy,
    actualCrop.sw,
    actualCrop.sh,
    0,
    0,
    dstWidth,
    dstHeight
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.85)
  );
  if (!blob) throw new Error("We couldn't process this image. Try a different file.");
  return blob;
}

export function normalizeAvatar(file: File, crop?: CropGeometry): Promise<Blob> {
  return normalizeToWebp(file, AVATAR_SIZE, AVATAR_SIZE, crop);
}

export function normalizeCover(file: File): Promise<Blob> {
  return normalizeToWebp(file, COVER_WIDTH, COVER_HEIGHT);
}

export const LOGO_SIZE = 512;

/** A square mark: the picker frames it, so the stored file is already square. */
export function normalizeLogo(file: File, crop?: CropGeometry): Promise<Blob> {
  return normalizeToWebp(file, LOGO_SIZE, LOGO_SIZE, crop);
}

export function profileMediaPublicUrl(path: string): string {
  const { data } = supabase.storage.from(PROFILE_MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Stable object names are cached by browsers/CDNs after replacement, so
 * every fresh upload URL carries a version query param. The stored value
 * stays a plain public URL plus `?v=<millis>`.
 */
export function withCacheBust(url: string, version: number = Date.now()): string {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}v=${version}`;
}

type UploadProfileMediaInput = {
  blob: Blob;
  ownerId: string;
  kind: ProfileMediaKind;
};

export async function uploadProfileMedia({
  blob,
  ownerId,
  kind,
}: UploadProfileMediaInput): Promise<{ path: string; url: string }> {
  const path = mediaPathFor(ownerId, kind);
  const { error } = await supabase.storage.from(PROFILE_MEDIA_BUCKET).upload(path, blob, {
    contentType: "image/webp",
    upsert: true,
  });

  if (error) {
    throw new Error(error.message);
  }

  return { path, url: withCacheBust(profileMediaPublicUrl(path)) };
}

/**
 * Validate → normalize → upload → versioned public URL. One call per kind
 * so avatar and cover keep their own target geometry.
 */
export async function uploadAvatarFile(
  file: File,
  ownerId: string,
  crop?: CropGeometry
): Promise<string> {
  const validationError = validateProfileImage(file);
  if (validationError) throw new Error(validationError);
  const blob = await normalizeAvatar(file, crop);
  const { url } = await uploadProfileMedia({ blob, ownerId, kind: "avatar" });
  return url;
}

export async function uploadCoverFile(file: File, ownerId: string): Promise<string> {
  const validationError = validateProfileImage(file);
  if (validationError) throw new Error(validationError);
  const blob = await normalizeCover(file);
  const { url } = await uploadProfileMedia({ blob, ownerId, kind: "cover" });
  return url;
}

/**
 * Remove a stored object from a known stable path. The path must be exactly
 * `<ownerId>/avatar.webp` or `<ownerId>/cover.webp` — traversal-free by
 * construction, validated again before any delete is issued.
 */
export async function removeProfileMediaByPath(path: string | null | undefined): Promise<void> {
  if (!path) return;
  if (path.startsWith("/") || path.includes("../")) return;
  const segments = path.split("/");
  if (segments.length !== 2) return;
  const [ownerId, filename] = segments;
  if (!ownerId || (filename !== "avatar.webp" && filename !== "cover.webp" && filename !== "logo.webp")) return;

  const { error } = await supabase.storage.from(PROFILE_MEDIA_BUCKET).remove([path]);
  if (error) {
    throw new Error(error.message);
  }
}

export async function removeAvatarFile(ownerId: string): Promise<void> {
  await removeProfileMediaByPath(avatarPath(ownerId));
}

export async function removeCoverFile(ownerId: string): Promise<void> {
  await removeProfileMediaByPath(coverPath(ownerId));
}

export async function removeLogoFile(ownerId: string): Promise<void> {
  await removeProfileMediaByPath(logoPath(ownerId));
}

/** Gallery photos keep their own numbered objects so a replace never overwrites another row. */
export function galleryPath(ownerId: string, photoId: string): string {
  return `${ownerId}/gallery/${photoId}.webp`;
}

export const GALLERY_MAX = 3;
export const GALLERY_WIDTH = 1200;
export const GALLERY_HEIGHT = 900;

export function normalizeGalleryPhoto(file: File): Promise<Blob> {
  return normalizeToWebp(file, GALLERY_WIDTH, GALLERY_HEIGHT);
}

/**
 * Validate → normalize → upload one gallery photo under
 * {ownerId}/gallery/<photoId>.webp. Returns the versioned public URL the
 * metadata RPC stores.
 */
export async function uploadGalleryPhoto(
  file: File,
  ownerId: string,
  photoId: string = crypto.randomUUID()
): Promise<string> {
  const validationError = validateProfileImage(file);
  if (validationError) throw new Error(validationError);
  const blob = await normalizeGalleryPhoto(file);
  const path = galleryPath(ownerId, photoId);
  const { error } = await supabase.storage.from(PROFILE_MEDIA_BUCKET).upload(path, blob, {
    contentType: "image/webp",
    upsert: true,
  });
  if (error) throw new Error(error.message);
  return withCacheBust(profileMediaPublicUrl(path));
}

/**
 * Remove a gallery object. Only accepts an object under the caller's own
 * {ownerId}/gallery/ prefix, so a stored URL can never delete another
 * member's file.
 */
export async function removeGalleryPhoto(ownerId: string, url: string): Promise<void> {
  const path = parseProfileMediaPath(url);
  if (!path) return;
  const prefix = `${ownerId}/gallery/`;
  if (!path.startsWith(prefix) || path.includes("../")) return;
  const { error } = await supabase.storage.from(PROFILE_MEDIA_BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}

/**
 * Extract a storage path from a public `profile-media` object URL, or null
 * when the URL is not a same-origin object inside the bucket. Query params
 * (cache-busting `?v=`) are stripped. Guards against deleting objects in
 * other buckets or other origins.
 */
export function parseProfileMediaPath(url: string): string | null {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }

  if (parsedUrl.origin !== supabaseURL || !parsedUrl.pathname.startsWith(PUBLIC_OBJECT_PATH)) {
    return null;
  }

  const path = decodeURIComponent(parsedUrl.pathname.slice(PUBLIC_OBJECT_PATH.length));
  if (!path || path.startsWith("/") || path.includes("../")) {
    return null;
  }

  return path;
}

/** Map raw Storage/processing failures to readable user-facing messages. */
export function profileMediaErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/row-level security|permission|policy|unauthorized|not authorized/i.test(message)) {
    return "You don't have permission to change this photo. Sign in again and try once more.";
  }
  if (/Bucket not found|bucket/i.test(message)) {
    return "Photo storage isn't ready yet. Try again in a moment.";
  }
  if (/too large|maximum|file size|5 MB/i.test(message)) {
    return "Image must be 5 MB or smaller.";
  }
  if (/JPEG, PNG, or WebP|mime|format/i.test(message)) {
    return "Choose a JPEG, PNG, or WebP image.";
  }
  if (/couldn't read|couldn't process/i.test(message)) {
    return message;
  }
  return "We couldn't save this photo. Try again.";
}
