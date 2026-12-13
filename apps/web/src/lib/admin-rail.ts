/**
 * Cookie holding the admin sidebar's collapsed/expanded preference.
 *
 * Lives here, rather than beside `AdminChrome`, because both sides of the
 * preference need one definition: `AdminChrome` writes it in the browser,
 * `app/admin/layout.tsx` reads it while rendering. A Server Component cannot
 * import a *value* out of a `"use client"` module — it receives a client
 * reference, so the constant arrives as `undefined` and the read silently misses
 * the cookie it is named for. Module boundaries, not lint, enforce that here.
 *
 * This is a working-style preference only. It says nothing about who may open
 * what: the session and the API's role checks remain the whole answer to that.
 */
export const RAIL_COLLAPSED_COOKIE = "tcm-admin-rail";

/** One year — a working-style preference that outlives the session itself. */
export const RAIL_COOKIE_MAX_AGE = 31_536_000;
