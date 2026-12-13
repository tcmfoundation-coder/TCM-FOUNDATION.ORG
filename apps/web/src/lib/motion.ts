/**
 * Media-query guards shared by every pointer- and scroll-driven effect.
 *
 * Each one is written so the *server* render and the first client render agree:
 * nothing here is consulted while rendering. A hook calls these from an effect and
 * then attaches (or skips) its listeners, so the HTML stays identical and there is
 * no hydration mismatch to chase — the failure mode is simply an effect that never
 * armed, which is also the correct behaviour when the capability is missing.
 */

function matches(query: string): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches;
}

/**
 * `prefers-reduced-motion: reduce` disables the motion layers. The global CSS rule
 * in globals.css collapses every duration as well, so a missed check shortens the
 * animation rather than removing it — but anything that *hides* content (the scroll
 * reveal starts at opacity 0) has to opt out here, not only in CSS.
 */
export function prefersReducedMotion(): boolean {
  return matches("(prefers-reduced-motion: reduce)");
}

/**
 * True only for a mouse or trackpad. Phones report `hover: none`/`pointer: coarse`
 * even when a stylus is nearby, and a magnetic button on touch is a control that
 * moves away from the finger that is about to tap it.
 */
export function isFinePointer(): boolean {
  return matches("(hover: hover) and (pointer: fine)");
}

/** Programmatic scrolling only as smooth as the visitor's preference allows. */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}
