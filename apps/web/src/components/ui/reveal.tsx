"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Scroll-triggered reveals, in two shapes:
 *
 * - `Reveal` fades one block up as it enters the viewport.
 * - `RevealGroup` does the same for a container's children, staggered by the
 *   `:nth-child()` rules in globals.css, so a 6-up card grid needs one observer and
 *   no wrapper element per card.
 *
 * The mechanism is an attribute flip driven by IntersectionObserver, never React
 * state: a reveal must not re-render the content it is animating, and it must not
 * replay as the visitor nudges the page up and down. Disconnecting after the first
 * intersection is what makes each block reveal once.
 *
 * Nothing is hidden in the server markup. The element is armed (set to `pending`,
 * which is what the CSS fades in from) inside a layout effect, immediately before
 * paint, so:
 *   - with JavaScript off, or before the bundle arrives, the content is simply there;
 *   - content already on screen when the page loads is never animated at all — the
 *     heading you land on should not fade in under your eyes;
 *   - reduced-motion visitors never see the `pending` state, and the CSS rule for it
 *     is neutralised as well in case a component forgets to ask.
 */
function useReveal(ref: RefObject<HTMLElement | null>, group: boolean, distance?: number) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;

    // Already within the viewport on first render — show it exactly as it is.
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    const attr = group ? "data-reveal-group" : "data-reveal";
    el.setAttribute(attr, "pending");
    if (distance) el.style.setProperty("--reveal-distance", `${distance}px`);

    let settle = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        el.setAttribute(attr, "shown");
        // Group children animate after their stagger delay, so the attribute and the
        // custom distance must outlast the slowest of them (340ms + 225ms). Removing
        // them once the last transition ends is what stops the reveal's transition
        // delay and easing from also governing the element's later hover states.
        settle = window.setTimeout(() => {
          el.removeAttribute(attr);
          el.style.removeProperty("--reveal-distance");
        }, 800);
        observer.disconnect();
      },
      { threshold: 0.1, rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      window.clearTimeout(settle);
    };
  }, [ref, group, distance]);
}

export function Reveal({
  children,
  className,
  distance,
}: {
  children: ReactNode;
  className?: string;
  /** Travel distance in px, for a block that wants less than the token. */
  distance?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, false, distance);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * Wraps the *existing* grid or list container rather than each item. Pass the class
 * list that element already had; this element replaces it one-for-one.
 *
 * `as` is here because two of the admin grids are `<ul>`s whose children are `<li>`.
 * Substituting a `<div>` for the list would quietly drop the list semantics, and the
 * whole point of the group reveal is that it changes nothing about the markup it
 * animates except one attribute.
 */
export function RevealGroup({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "ul";
}) {
  const ref = useRef<HTMLElement | null>(null);
  useReveal(ref, true);
  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        ref.current = node;
      }}
      className={className}
    >
      {children}
    </Tag>
  );
}
