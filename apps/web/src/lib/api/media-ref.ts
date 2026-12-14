// Mirrors the closed `MediaType` enum in apps/api/prisma/schema.prisma.
export type MediaType = "IMAGE" | "DOCUMENT" | "VIDEO";

/**
 * Shared shape for the nested media relation returned by admin SELECTs across
 * content/resource services (logo, photo, coverImage, heroImage, file).
 *
 * `secureUrl` is optional and nullable because the storage address is withheld
 * for anything kept privately — see MediaService.serialize. `mediaFileUrl()` is
 * the renderer's answer for those rows: the API streams the bytes after the
 * role check, so one code path covers public images, private videos and
 * documents alike.
 */
export interface MediaRef {
  id: string;
  type: MediaType;
  altText: string;
  visibility?: "PUBLIC" | "SIGNED";
  secureUrl?: string | null;
  filename?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  width?: number | null;
  height?: number | null;
}

/**
 * Same-origin path that streams a library file through the API.
 *
 * Not the stored Cloudinary URL: documents and videos are uploaded privately
 * and answer 401 when fetched directly, and an application route is the only
 * place the role check can happen. `/api-proxy` is rewritten to the API in
 * next.config.ts, so the session cookies ride along like any other request.
 */
export function mediaFileUrl(id: string): string {
  return `/api-proxy/media/${id}/file`;
}

export function mediaDownloadUrl(id: string): string {
  return `/api-proxy/media/${id}/download`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}
