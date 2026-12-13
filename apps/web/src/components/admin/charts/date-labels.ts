// Shared label formatting for the dashboard charts.
//
// Both charts are client components, so every string they render is produced
// twice — once by Node for the initial HTML and again by the browser during
// hydration. `toLocaleDateString(undefined, …)` resolves that `undefined` from
// the host's ICU default, which differs between the two passes: this project's
// Node process formats `14 Nov` while the browser formats `Nov 14`, and React
// throws away the server tree when the texts disagree. Before the charts became
// interactive they were server-only, so the divergence was invisible.
//
// A pinned locale makes the two passes agree and keeps the day-first form the
// rest of the admin surface already shows, independent of the zone or language
// of whichever machine renders it.
const LOCALE = "en-GB";

const SHORT_DATE: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", timeZone: "UTC" };
const LONG_DATE: Intl.DateTimeFormatOptions = {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
};

/** "14 Nov" — the compact form used along the axis. */
export function formatShortDate(iso?: string): string {
  return iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString(LOCALE, SHORT_DATE) : "";
}

/** "Sat, 14 Nov" — the fuller form used in the screen-reader series. */
export function formatLongDate(iso?: string): string {
  return iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString(LOCALE, LONG_DATE) : "";
}

export function formatCount(value: number): string {
  return value.toLocaleString(LOCALE);
}

export function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`;
}
