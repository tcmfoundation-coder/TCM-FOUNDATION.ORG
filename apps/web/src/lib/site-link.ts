// The External Links fields (TCM TV, Learning Hub, Donate) may hold either a
// destination off this site or a route on it — `/resources/downloads`, for
// instance — because a foundation without a payment processor or a separate
// hub still needs those calls-to-action to go somewhere real rather than show
// a "Coming Soon" chip. A root-relative value is an on-site path; anything
// else is treated as external. `//host` is excluded: it looks like a path but
// resolves to another domain.
export function isOnSitePath(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}
