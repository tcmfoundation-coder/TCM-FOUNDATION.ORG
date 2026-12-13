import { apiClient } from "../api-client";

export interface AuthConfig {
  googleEnabled: boolean;
}

export function getAuthConfig(): Promise<AuthConfig> {
  return apiClient.get<AuthConfig>("/auth/config");
}

export function login(email: string, password: string): Promise<{ mfaRequired: boolean }> {
  return apiClient.post<{ mfaRequired: boolean }>("/auth/login", { email, password });
}

export function mfaLoginVerify(code: string): Promise<{ success: true }> {
  return apiClient.post<{ success: true }>("/auth/mfa/login-verify", { code });
}

export function logout(): Promise<{ success: true }> {
  return apiClient.post<{ success: true }>("/auth/logout");
}

// Always the same response whether or not the email matched an account —
// the backend never reveals account existence through this endpoint.
export function requestPasswordReset(email: string): Promise<{ success: true }> {
  return apiClient.post<{ success: true }>("/auth/request-password-reset", { email });
}

export function resetPassword(token: string, newPassword: string): Promise<{ success: true }> {
  return apiClient.post<{ success: true }>("/auth/reset-password", { token, newPassword });
}

// Requires an active session (JwtAuthGuard). On success the backend revokes
// every refresh token and clears this request's auth cookies, so the
// caller should treat the current session as ended and send the user back
// to login.
export function changePassword(currentPassword: string, newPassword: string): Promise<{ success: true }> {
  return apiClient.post<{ success: true }>("/auth/change-password", { currentPassword, newPassword });
}

// Endpoint: GET /auth/verify-email?token=...
// Authentication: None — the token from the emailed link is the credential.
// Errors: 400 (malformed token, or an unknown/expired/already-used link, which
// the backend reports as one indistinguishable case on purpose so this page
// can't be used to probe whether an address has an account).
export function verifyEmail(token: string): Promise<{ success: true }> {
  const searchParams = new URLSearchParams({ token });
  // revalidateSeconds: 0 because this is a state-changing GET, not a read: a
  // cached response would show a visitor a stale "verified" for a link that no
  // longer works (and never reaches the API at all).
  return apiClient.get<{ success: true }>(`/auth/verify-email?${searchParams.toString()}`, {
    revalidateSeconds: 0,
  });
}
