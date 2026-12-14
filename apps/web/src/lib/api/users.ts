import { apiClient } from "../api-client";
import type { MyRoles } from "./roles";

export type PrivilegedRole = "CONTENT_EDITOR" | "ADMINISTRATOR" | "SUPER_ADMINISTRATOR";

export interface StaffUser {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  createdAt: string;
  deactivatedAt: string | null;
  avatarMediaId: string | null;
  roles: MyRoles["roles"];
}

/**
 * The signed-in administrator's own picture. `/me` rather than an id because the
 * route authorises the subject of the token, so a stale id in the UI cannot
 * point it at somebody else.
 *
 * `version` is the media row's id, which changes with every upload and is never
 * reused. That makes the URL content-addressed, so the response can be cached
 * forever and a new picture still appears the moment it is saved — a bare
 * `/me/avatar/file` URL would either need `no-store` (re-pulling the image on
 * every admin navigation) or a stale-looking profile.
 *
 * Without a version there is no address to ask for, and it returns `null` rather
 * than an unversioned URL on purpose: the unversioned route answers 404 for an
 * account that has no picture, so every admin page would spend a doomed request
 * and log a console error to arrive at the initials it could have rendered
 * directly.
 */
export function myAvatarUrl(version: string | null | undefined): string | null {
  return version ? `/api-proxy/users/me/avatar/file?v=${version}` : null;
}

/** Another administrator's picture, for the accounts list. Administrator role required. */
export function staffAvatarUrl(
  userId: string,
  version: string | null | undefined,
): string | null {
  return version ? `/api-proxy/users/${userId}/avatar/file?v=${version}` : null;
}

export interface AvatarResult {
  avatarMediaId: string | null;
  storageRemoved: boolean;
  previousReleased?: boolean;
}

// POST /users/me/avatar — multipart `file`, image bytes only, 2MB cap, and SVG
// is refused outright because a stored picture is rendered on every admin page.
// Errors: 400 (not an image / too large), 401, 502/503 (storage).
export function setMyAvatar(
  file: File,
  onProgress?: (fraction: number | null) => void,
): Promise<AvatarResult> {
  const formData = new FormData();
  formData.append("file", file);
  return apiClient.upload<AvatarResult>("/users/me/avatar", formData, { onProgress });
}

// DELETE /users/me/avatar — idempotent: removing an absent picture succeeds.
export function removeMyAvatar(): Promise<AvatarResult> {
  return apiClient.delete<AvatarResult>("/users/me/avatar");
}

export interface StaffList {
  items: StaffUser[];
  total: number;
  skip: number;
  take: number;
}

export function listStaff(): Promise<StaffList> {
  return apiClient.get<StaffList>("/users?take=100", { revalidateSeconds: 0 });
}

export function createStaffUser(input: {
  email: string;
  temporaryPassword: string;
  initialRole?: PrivilegedRole;
}): Promise<StaffUser & { emailDelivered: boolean }> {
  return apiClient.post<StaffUser & { emailDelivered: boolean }>("/users", input);
}

export function deactivateStaffUser(userId: string): Promise<StaffUser> {
  return apiClient.delete<StaffUser>(`/users/${userId}`);
}

export function reactivateStaffUser(userId: string): Promise<StaffUser> {
  return apiClient.post<StaffUser>(`/users/${userId}/reactivate`);
}
