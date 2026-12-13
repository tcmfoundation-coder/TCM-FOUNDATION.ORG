"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { isFinePointer, prefersReducedMotion } from "@/lib/motion";

/**
 * The magnetic hover: an eligible call to action drifts a few pixels toward the
 * pointer and settles back when it leaves.
 *
 * Three things make this safe rather than a gimmick that eats clicks:
 *
 * - It transforms a wrapper `<span>`, never the button. The control keeps its own
 *   hover/active/focus styling, and because `transform` takes no part in layout the
 *   neighbouring elements, the surrounding text and the click target all move
 *   together — a button that has drifted 6px is still under the cursor that was
 *   over it.
 * - Listeners are attached in an effect only for `(hover: hover) and (pointer: fine)`,
 *   so the SSR markup and the first client render are identical (no hydration
 *   mismatch) and a touch device gets an ordinary button. On touch there is no
 *   cursor to follow, and an element that moves under a thumb is a control that
 *   misfires.
 * - Reduced-motion visitors get no movement at all, which also means no
 *   `prefers-reduced-motion` CSS override is relying on a collapsed duration here:
 *   the effect simply never arms.
 *
 * Deliberately not applied to every button, and never to a destructive one — see
 * docs/design-system.md, "Motion".
 */
export function Magnetic({
  children,
  className,
  strength = 0.32,
  max = 7,
}: {
  children: ReactNode;
  className?: string;
  /** Fraction of the distance from the centre the button travels. */
  strength?: number;
  /** Hard cap in px, so a long button cannot slide out from under the pointer. */
  max?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !isFinePointer() || prefersReducedMotion()) return;

    let pressed = false;

    const clamp = (value: number) => Math.max(-max, Math.min(max, value));

    // Arrow consts rather than `function` declarations, because TypeScript re-widens a
    // narrowed capture inside a hoisted function and `el` is only non-null past the guard.
    const move = (event: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const dx = clamp((event.clientX - (box.left + box.width / 2)) * strength);
      const dy = clamp((event.clientY - (box.top + box.height / 2)) * strength);
      el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)${pressed ? " scale(0.97)" : ""}`;
    };

    const enter = (event: PointerEvent) => {
      el.dataset.magnet = "active";
      move(event);
    };

    const leave = () => {
      delete el.dataset.magnet;
      el.style.transform = "";
      pressed = false;
    };

    const down = () => {
      pressed = true;
      const current = el.style.transform.replace(/ scale\([\d.]+\)/, "");
      el.style.transform = `${current} scale(0.97)`;
    };

    const up = () => {
      if (!pressed) return;
      pressed = false;
      el.style.transform = el.style.transform.replace(/ scale\([\d.]+\)/, "");
    };

    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", leave);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", leave);
      leave();
    };
  }, [strength, max]);

  return (
    <span ref={ref} className={`tcm-magnetic ${className ?? ""}`}>
      {children}
    </span>
  );
}
