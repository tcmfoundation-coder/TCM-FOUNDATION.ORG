"use client";

import type { ReactNode, RefObject } from "react";
import { useScrolledMarker } from "@/lib/use-scrolled-marker";

/**
 * A header row that knows whether the page has scrolled under it.
 *
 * It renders the element and sets `data-scrolled`; every visual consequence — the
 * public bar's height, frosting and shadow, the workspace bar's separation line — is a
 * CSS rule against that attribute. A client component is unavoidable (scroll position
 * is browser state) but the server still renders the same markup either way, and no
 * React state changes while scrolling, so the navigation and its active-link logic
 * never re-render on a wheel event.
 *
 * `as` exists because the two surfaces need different landmarks: the public bar lives
 * inside a sticky `<header>` shell, while the workspace bar *is* the `<header>`, and
 * replacing it with a `<div>` would drop the banner landmark.
 */
export function HeaderBar({
  children,
  className,
  as: Tag = "div",
  threshold = 8,
  source,
}: {
  children: ReactNode;
  className: string;
  as?: "div" | "header";
  threshold?: number;
  /** The scrolling element, when it is not the document. */
  source?: RefObject<HTMLElement | null>;
}) {
  const setBar = useScrolledMarker({ threshold, source });
  return (
    <Tag ref={setBar} className={className}>
      {children}
    </Tag>
  );
}
