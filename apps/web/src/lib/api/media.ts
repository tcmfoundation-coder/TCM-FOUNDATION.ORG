import { apiClient } from "../api-client";
import type { MediaRef, MediaType } from "./media-ref";

export type { MediaRef, MediaType } from "./media-ref";
export { mediaFileUrl, mediaDownloadUrl, formatBytes } from "./media-ref";

// The full library record. `secureUrl` is only meaningful for PUBLIC rows:
// documents and videos are stored privately and their real storage address is
// never sent to the browser, so the backend returns null there on purpose and
// every preview goes through mediaFileUrl() instead.
export interface Media extends MediaRef {
  cloudinaryPublicId: string;
  secureUrl: string | null;
  checksum: string | null;
  uploadedById: string | null;
  uploadedBy: { id: string; email: string } | null;
  createdAt: string;
}

export interface MediaListResponse {
  items: Media[];
  total: number;
  skip: number;
  take: number;
}

export function listMedia(params?: { skip?: number; take?: number; type?: MediaType }): Promise<MediaListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.skip) searchParams.append("skip", params.skip.toString());
  if (params?.take) searchParams.append("take", params.take.toString());
  if (params?.type) searchParams.append("type", params.type);
  const query = searchParams.toString();
  const url = query ? "/media?" + query : "/media";
  return apiClient.get<MediaListResponse>(url);
}

export function getMediaById(id: string): Promise<Media> {
  return apiClient.get<Media>("/media/" + id);
}

// POST /media/upload — multipart with `file` and `altText`.
// Errors: 400 (unusable file), 403 (role), 502/503 (storage), 429 (over quota).
export function uploadMedia(
  file: File,
  altText: string,
  onProgress?: (fraction: number | null) => void,
  signal?: AbortSignal,
): Promise<Media> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("altText", altText);
  return apiClient.upload<Media>("/media/upload", formData, { onProgress, signal });
}

// POST /media/:id/file — new bytes under the same public id, so the storage
// provider overwrites in place and nothing can be left orphaned half-swapped.
export function replaceMediaFile(
  id: string,
  file: File,
  onProgress?: (fraction: number | null) => void,
): Promise<Media> {
  const formData = new FormData();
  formData.append("file", file);
  return apiClient.upload<Media>(`/media/${id}/file`, formData, { onProgress });
}

// PATCH /media/:id — the Media model has no `tags` field to persist.
export function updateMedia(id: string, data: { altText: string }): Promise<Media> {
  return apiClient.patch<Media>("/media/" + id, data);
}

export interface DeleteMediaResult {
  mediaId: string;
  storageRemoved: boolean;
}

// DELETE /media/:id — 200 with what actually happened, because the row can be
// gone while the provider call failed, and pretending otherwise would report a
// clean delete that left the file billable.
// Errors: 403 (role), 404 (not found), 409 (still referenced by content).
export function deleteMedia(id: string): Promise<DeleteMediaResult> {
  return apiClient.delete<DeleteMediaResult>("/media/" + id);
}
