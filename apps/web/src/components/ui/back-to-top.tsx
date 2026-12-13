"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowUp } from "lucide-react";
import { scrollBehavior } from "@/lib/motion";

/**
 * Floating back-to-top control for long pages.
 *
 * It appears once the visitor is far enough down that scrolling back by hand is
 * tedious — four-fifths of a viewport, never less than 360px — and is fully out of
 * the way otherwise: `aria-hidden` plus `tabindex="-1"` when hidden, so a keyboard
 * user never tabs through an invisible control, and the transform/opacity fade is the
 * only thing that moves.
 *
 * `source` exists because the two surfaces scroll differently. The public site
 * scrolls the document; the admin workspace scrolls its content region, and a
 * control that scrolled `window` there would do nothing at all.
 *
 * Default placement is bottom-right. Pass `align="left"` where that corner already
 * belongs to something — in the admin workspace the toast stack lives there.
 */
export function BackToTop({
  source,
  align = "right",
}: {
  source?: RefObject<HTMLElement | null>;
  align?: "right" | "left";
}) {
  const [visible, setVisible] = useState(false);
  const frame = useRef(0);

  useEffect(() => {
    const scroller = source?.current ?? null;
    if (source && !scroller) return;

    const apply = () => {
      frame.current = 0;
      const height = scroller ? scroller.clientHeight : window.innerHeight;
      const top = scroller ? scroller.scrollTop : window.scrollY || document.documentElement.scrollTop;
      setVisible(top > Math.max(360, height * 0.8));
    };

    const onScroll = () => {
      if (!frame.current) frame.current = requestAnimationFrame(apply);
    };

    apply();
    (scroller ?? window).addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      (scroller ?? window).removeEventListener("scroll", onScroll);
    };
  }, [source]);

  return (
    <button
      type="button"
      data-visible={visible || undefined}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      aria-label="Back to top"
      onClick={() => {
        const scroller = source?.current ?? null;
        if (scroller) scroller.scrollTo({ top: 0, behavior: scrollBehavior() });
        else window.scrollTo({ top: 0, behavior: scrollBehavior() });
      }}
      className={`tcm-back-to-top${align === "left" ? " tcm-back-to-top--left" : ""} inline-flex size-11 items-center justify-center rounded-sm border border-stone-200 bg-white text-stone-600 shadow-raised hover:border-brand-300 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700`}
    >
      <ArrowUp aria-hidden="true" className="size-5" />
    </button>
  );
}
