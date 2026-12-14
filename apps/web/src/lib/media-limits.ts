import type { MediaType } from "./api/media-ref";

export type { MediaType };

/**
 * Client-side mirror of apps/api/src/modules/media/media.constants.ts.
 *
 * These checks exist to stop an obviously doomed file before it spends the
 * upload bandwidth, not to be the security boundary — the server re-derives the
 * category from the bytes and applies its own limits, because a browser's
 * claimed MIME type and extension are both under the user's control. Keep the
 * two tables in step so nobody learns about a 15MB ceiling by watching a
 * progress bar reach 100% and then fail.
 */
export const MEDIA_SIZE_LIMITS: Record<MediaType, number> = {
  IMAGE: 5 * 1024 * 1024,
  DOCUMENT: 15 * 1024 * 1024,
  VIDEO: 15 * 1024 * 1024,
};

export const MAX_MEDIA_UPLOAD_BYTES = Math.max(...Object.values(MEDIA_SIZE_LIMITS));

/** A profile picture is drawn at ~40px; anything above this is wasted storage. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
export const DOCUMENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

export const IMAGE_ACCEPT = IMAGE_TYPES.join(",");
export const DOCUMENT_ACCEPT = DOCUMENT_TYPES.join(",");
export const VIDEO_ACCEPT = VIDEO_TYPES.join(",");

const CATEGORIES: Record<MediaType, string[]> = {
  IMAGE: IMAGE_TYPES,
  DOCUMENT: DOCUMENT_TYPES,
  VIDEO: VIDEO_TYPES,
};

export const CATEGORY_LABELS: Record<MediaType, string> = {
  IMAGE: "JPEG, PNG, WebP, GIF or SVG image",
  DOCUMENT: "PDF or Word document",
  VIDEO: "MP4, MOV or WebM video",
};

export function formatSizeLimit(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))}MB`;
}

/**
 * The category a file belongs to, by what the browser reported. SVG is treated
 * as an image here; the server additionally refuses it for profile pictures.
 */
export function categoryOf(file: File): MediaType | null {
  for (const [category, types] of Object.entries(CATEGORIES) as [MediaType, string[]][]) {
    if (types.includes(file.type)) return category;
  }
  return null;
}

/**
 * `null` when the file is worth uploading. `allowed` narrows which categories
 * make sense for the field — a hero image and a downloadable document accept
 * different things, and the server enforces the same split.
 */
export function validateMediaFile(
  file: File,
  allowed: MediaType[] = ["IMAGE", "DOCUMENT", "VIDEO"],
  maxBytes?: number,
): string | null {
  const category = categoryOf(file);
  if (!category || !allowed.includes(category)) {
    const supported = allowed.map((c) => CATEGORY_LABELS[c]).join(", ");
    return `Unsupported file type. Upload a ${supported}.`;
  }
  const limit = maxBytes ?? MEDIA_SIZE_LIMITS[category];
  if (file.size === 0) {
    return "That file is empty. Choose a different file.";
  }
  if (file.size > limit) {
    const noun = category.toLowerCase();
    const article = /^[aeiou]/.test(noun) ? "an" : "a";
    return `“${file.name}” is too large. The limit for ${article} ${noun} is ${formatSizeLimit(limit)}.`;
  }
  return null;
}

/**
 * A profile picture is a face, not a diagram: SVG is refused here exactly as
 * `MediaService.storeAvatar` refuses it, because a stored picture is rendered
 * on every admin page and an SVG is the one image type that can carry script.
 */
export function validateAvatarFile(file: File): string | null {
  const problem = validateMediaFile(file, ["IMAGE"], AVATAR_MAX_BYTES);
  if (problem) return problem;
  if (file.type === "image/svg+xml") {
    return "Choose a photo — drawings in SVG format aren’t accepted for profile pictures.";
  }
  return null;
}

