"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Marks an element `data-scrolled` once its scroller has moved past a threshold,
 * and removes the attribute when it returns. This is the whole "sticky header
 * shrinks / gains a border" mechanism: the visual change lives in CSS
 * (`.tcm-header-bar[data-scrolled]` in globals.css), and nothing here touches React
 * state, so scrolling does not re-render the header, its navigation, or the page
 * underneath it.
 *
 * Returns the callback ref to put on the element that gets marked. The ref is owned
 * here because the effect writes to the node — a `target` passed in as an argument
 * would be a hook parameter reaching the DOM, which is both the wrong ownership and
 * something the React lint rules quite reasonably forbid.
 *
 * `source` is the element that actually scrolls. The public site scrolls the
 * document; the admin workspace scrolls its content region, because the layout is
 * `h-screen overflow-hidden` and that region is the app's only scroller.
 */
export function useScrolledMarker(
  options: { threshold?: number; source?: RefObject<HTMLElement | null> } = {},
) {
  const { threshold = 12, source } = options;
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;

    // Read on every tick rather than captured once: the content region is a sibling
    // of the header, and a remount would otherwise leave this listening to a
    // detached node.
    const offset = () => {
      const scroller = source?.current;
      if (scroller) return scroller.scrollTop;
      return window.scrollY || document.documentElement.scrollTop || 0;
    };

    let frame = 0;
    const apply = () => {
      frame = 0;
      if (offset() > threshold) {
        if (bar.dataset.scrolled === undefined) bar.dataset.scrolled = "";
      } else if (bar.dataset.scrolled !== undefined) {
        delete bar.dataset.scrolled;
      }
    };

    // One frame at most, however many scroll events the compositor fires.
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const listener = source?.current ?? window;
    apply();
    listener.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      listener.removeEventListener("scroll", onScroll);
    };
  }, [source, threshold]);

  return (node: HTMLElement | null) => {
    ref.current = node;
  };
}
