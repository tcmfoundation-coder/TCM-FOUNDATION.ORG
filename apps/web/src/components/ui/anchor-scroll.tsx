"use client";

import { useEffect } from "react";
import { scrollBehavior } from "@/lib/motion";

/**
 * Smooth in-page scrolling for same-document anchor links — the header's Donate
 * (`/get-involved#donate`), the skip link, a table-of-contents jump.
 *
 * Implemented as one delegated listener rather than `html { scroll-behavior: smooth }`
 * because that property is not selective: it also animates the scroll-to-top that the
 * router performs on an ordinary navigation, so every page change turns into a glide
 * to the header. Here only a click that genuinely targets an element in this document is
 * intercepted; a cross-page hash still lands instantly on arrival.
 *
 * The sticky-header offset is handled once, in CSS (`html { scroll-padding-top }`),
 * so this works for any future anchor without repeating a magic number.
 *
 * Registered on the *capture* phase, which is not cosmetic. The header Donate is a
 * Next `<Link>`, and the router's own handler runs at the React root — earlier in
 * bubble order than a document-level listener. Attaching here in the bubble phase
 * meant `event.defaultPrevented` was already true by the time this saw the click, so
 * the intercept was skipped for exactly the links it exists for: the router refetched
 * the current route for a hash-only change and jumped instantly, while a plain `<a>`
 * glided. Capture runs before any handler on the page, so the same-document case is
 * claimed here and the router never sees it.
 */
export function AnchorScroll() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      // Opt out where arriving instantly is the point (the skip link).
      if (anchor.hasAttribute("data-no-smooth")) return;

      const href = anchor.getAttribute("href");
      if (!href || !href.includes("#")) return;

      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || `${url.pathname}${url.search}` !== `${window.location.pathname}${window.location.search}`) {
        return;
      }

      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;

      event.preventDefault();
      target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      // Keep the hash shareable, and make the back button undo the jump rather than
      // the whole page.
      if (window.location.hash !== url.hash) {
        window.history.replaceState(window.history.state, "", url);
      }
    }

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
