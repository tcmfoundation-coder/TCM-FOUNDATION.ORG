"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";

export interface GalleryItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  /** Optional metadata — every field is rendered only when present. */
  category?: string;
  date?: string;
  description?: string;
}

// Mirrors --ease-soft and --motion-slow from globals.css.
const SLIDE_MS = 340;
const easeSoft = cubicBezier(0.22, 1, 0.36, 1);

// Layout proportions taken from the reference carousel: one featured card,
// then cards shrinking to ~16%, ~8%, ~4% and finally a sliver, with the gap
// narrowing on the deeper cards. Values are fractions of the track width.
const FEATURE_RATIO = 0.6485;
const PEEK_WIDTHS = [0.6485, 0.1583, 0.0787, 0.039, 0.0065];
const GAP_MAIN_RATIO = 0.0122;
const GAP_TINY_RATIO = 0.0065;
// How many cards ahead of the featured one stay reachable with Tab.
const TAB_REACH = 3;

function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-4) break;
      const slope = sampleDX(t);
      if (Math.abs(slope) < 1e-6) break;
      t -= err / slope;
    }
    return sampleY(Math.min(1, Math.max(0, t)));
  };
}

function mod(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

interface SlideFrame {
  x: number;
  width: number;
}

/**
 * Positions every card for a continuous track offset `p`.
 *
 * `p` is the slide index currently in front (fractional while moving). The
 * card leaving to the left keeps its full width and slides off, while the
 * cards on the right shift forward and widen into the next slot — the whole
 * row squeezes horizontally rather than translating rigidly.
 */
function computeFrames(p: number, trackWidth: number, count: number): SlideFrame[] {
  const widths = [
    trackWidth * PEEK_WIDTHS[0],
    trackWidth * PEEK_WIDTHS[1],
    trackWidth * PEEK_WIDTHS[2],
    trackWidth * PEEK_WIDTHS[3],
    Math.max(6, trackWidth * PEEK_WIDTHS[4]),
  ];
  const gapMain = Math.max(8, trackWidth * GAP_MAIN_RATIO);
  const gapTiny = Math.max(4, trackWidth * GAP_TINY_RATIO);
  const gaps = [gapMain, gapMain, gapMain, gapTiny, gapTiny];

  const widthAt = (distance: number) => {
    if (distance <= 0) return widths[0];
    if (distance >= 4) return widths[4];
    const base = Math.floor(distance);
    const fraction = distance - base;
    return widths[base] + (widths[base + 1] - widths[base]) * fraction;
  };
  const gapAt = (distance: number) => {
    if (distance <= 0) return gapMain;
    if (distance >= 4) return gaps[4];
    const base = Math.floor(distance);
    const fraction = distance - base;
    return gaps[base] + (gaps[base + 1] - gaps[base]) * fraction;
  };

  const slots: { index: number; distance: number }[] = [];
  for (let i = 0; i < count; i++) {
    const raw = mod(i - p, count);
    // Exactly one card can sit just left of the front slot while in motion.
    const distance = raw > count - 1 ? raw - count : raw;
    slots.push({ index: i, distance });
  }
  slots.sort((a, b) => a.distance - b.distance);

  const frames: SlideFrame[] = new Array(count);
  let prevX = 0;
  let prevDistance = 0;
  for (let k = 0; k < slots.length; k++) {
    const { index, distance } = slots[k];
    const x =
      k === 0
        ? distance <= 0
          ? distance * (widths[0] + gapMain)
          : 0
        : prevX + widthAt(prevDistance) + gapAt(prevDistance);
    frames[index] = { x, width: widthAt(distance) };
    prevX = x;
    prevDistance = distance;
  }
  return frames;
}

// Server-rendered resting arrangement, replaced with measured pixel frames
// once the track width is known.
function restingStyle(index: number, count: number) {
  if (count <= 1) return { left: "0%", width: "100%", visibility: "visible" as const };
  const widthPct = PEEK_WIDTHS.map((ratio) => ratio * 100);
  const round = (value: number) => Math.round(value * 1000) / 1000;
  let x = 0;
  for (let i = 0; i < index; i++) {
    x += widthPct[Math.min(i, 4)] + (i <= 2 ? GAP_MAIN_RATIO * 100 : GAP_TINY_RATIO * 100);
  }
  return {
    left: `${round(x)}%`,
    width: `${round(widthPct[Math.min(index, 4)])}%`,
    visibility: x >= 100 ? ("hidden" as const) : ("visible" as const),
  };
}

/**
 * Looping squeeze carousel.
 *
 * The featured card is large and the following cards fan out to its right as
 * progressively narrower peeks. Navigation (arrows, keyboard, swipe or a click
 * on a peek) animates a single continuous offset: the leaving card slides off
 * left at full width while the others widen and shift into their new slots, so
 * movement always follows the chosen direction. The track loops infinitely
 * because card positions are computed cyclically from the offset.
 */
export function EditorialGallery({ items }: { items: GalleryItem[] }) {
  const count = items.length;
  const multi = count > 1;
  const [active, setActive] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLLIElement | null)[]>([]);
  const widthRef = useRef(0);
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const animRef = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const pointer = useRef<{
    id: number;
    startX: number;
    dragging: boolean;
    baseP: number;
    baseInt: number;
    stepPx: number;
    lastX: number;
    lastT: number;
    vx: number;
  } | null>(null);

  const cancelAnim = useCallback(() => {
    if (animRef.current !== null) {
      window.cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  const applyLayout = useCallback(
    (p: number) => {
      const trackWidth = widthRef.current;
      if (trackWidth <= 0) return;
      const elements = slideRefs.current;
      if (!multi) {
        const only = elements[0];
        if (only) {
          only.style.left = "0px";
          only.style.width = `${trackWidth}px`;
          only.style.transform = "translate3d(0px, 0px, 0px)";
          only.style.visibility = "visible";
        }
        return;
      }
      const frames = computeFrames(p, trackWidth, count);
      const focused = document.activeElement;
      for (let i = 0; i < count; i++) {
        const el = elements[i];
        if (!el) continue;
        const frame = frames[i];
        el.style.left = "0px";
        el.style.width = `${frame.width}px`;
        el.style.transform = `translate3d(${frame.x}px, 0px, 0px)`;
        const hidden = frame.x >= trackWidth - 0.5 || frame.x + frame.width <= 0.5;
        el.style.visibility = hidden ? "hidden" : "visible";
        if (hidden) {
          // Never hide a card that currently holds keyboard focus.
          if (!focused || !el.contains(focused)) el.setAttribute("aria-hidden", "true");
        } else {
          el.removeAttribute("aria-hidden");
        }
      }
    },
    [count, multi],
  );

  const animateTo = useCallback(
    (target: number) => {
      if (!multi) return;
      cancelAnim();
      const start = posRef.current;
      const delta = target - start;
      if (Math.abs(delta) < 0.0005) {
        posRef.current = target;
        applyLayout(target);
        return;
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        posRef.current = target;
        applyLayout(target);
        return;
      }
      const duration = Math.min(700, SLIDE_MS + Math.max(0, Math.abs(delta) - 1) * 90);
      const startedAt = performance.now();
      const tick = (now: number) => {
        const elapsed = Math.max(0, now - startedAt);
        const k = Math.min(1, elapsed / duration);
        const p = start + delta * easeSoft(k);
        posRef.current = p;
        applyLayout(p);
        if (k < 1) {
          animRef.current = window.requestAnimationFrame(tick);
        } else {
          animRef.current = null;
          posRef.current = target;
          applyLayout(target);
        }
      };
      animRef.current = window.requestAnimationFrame(tick);
    },
    [applyLayout, cancelAnim, multi],
  );

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const trackWidth = el.clientWidth;
      if (trackWidth <= 0) return;
      widthRef.current = trackWidth;
      applyLayout(posRef.current);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnim();
    };
  }, [applyLayout, cancelAnim]);

  function step(direction: number) {
    if (!multi) return;
    targetRef.current += direction;
    setActive(mod(targetRef.current, count));
    animateTo(targetRef.current);
  }

  function jumpTo(realIndex: number, forward = false) {
    if (!multi) return;
    const current = mod(targetRef.current, count);
    let delta = mod(realIndex - current, count);
    if (!forward && delta > count / 2) delta -= count;
    if (delta === 0) return;
    targetRef.current += delta;
    setActive(mod(targetRef.current, count));
    animateTo(targetRef.current);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!multi) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    cancelAnim();
    const baseInt = Math.round(posRef.current);
    if (baseInt !== targetRef.current) {
      targetRef.current = baseInt;
      setActive(mod(baseInt, count));
    }
    const trackWidth = widthRef.current || event.currentTarget.clientWidth;
    pointer.current = {
      id: event.pointerId,
      startX: event.clientX,
      dragging: false,
      baseP: posRef.current,
      baseInt,
      stepPx: trackWidth * FEATURE_RATIO + Math.max(8, trackWidth * GAP_MAIN_RATIO),
      lastX: event.clientX,
      lastT: event.timeStamp,
      vx: 0,
    };
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const state = pointer.current;
    if (!state || state.id !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    if (!state.dragging) {
      if (Math.abs(dx) < 6) return;
      state.dragging = true;
      suppressClick.current = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // The pointer can already be gone on some synthetic or cancelled events.
      }
    }
    const now = event.timeStamp;
    const dt = now - state.lastT;
    if (dt > 0) {
      state.vx = (event.clientX - state.lastX) / dt;
      state.lastX = event.clientX;
      state.lastT = now;
    }
    const raw = state.baseP - dx / state.stepPx;
    const p = Math.max(state.baseInt - 0.98, Math.min(state.baseInt + 0.98, raw));
    posRef.current = p;
    applyLayout(p);
  }

  function handlePointerEnd(event: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const state = pointer.current;
    if (!state || state.id !== event.pointerId) return;
    pointer.current = null;
    if (!state.dragging) return;
    const dx = cancelled ? 0 : event.clientX - state.startX;
    const vx = event.timeStamp - state.lastT > 100 ? 0 : state.vx;
    const threshold = Math.max(44, state.stepPx * 0.16);
    let direction = 0;
    if (!cancelled) {
      if (dx <= -threshold || (dx < -8 && vx <= -0.35)) direction = 1;
      else if (dx >= threshold || (dx > 8 && vx >= 0.35)) direction = -1;
    }
    targetRef.current = state.baseInt + direction;
    setActive(mod(targetRef.current, count));
    animateTo(targetRef.current);
    // Let the click that follows a drag be swallowed, then re-arm.
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    }
  }

  if (count === 0) return null;

  const featured = items[active] ?? items[0];

  return (
    // Negative margins let the gallery breathe wider than the surrounding
    // prose column, which is what gives it the reference's presence. Capped
    // and only applied where there is room, so it can never overflow the page.
    <div className="flex flex-col lg:-mx-12 xl:-mx-48">
      {/* Controls sit above the imagery, right-aligned with the section
          heading, so they never cover a photograph. */}
      {multi && (
        <div className="mb-4 flex items-center justify-end gap-2">
          <ArrowButton direction="previous" onClick={() => step(-1)} />
          <ArrowButton direction="next" onClick={() => step(1)} />
        </div>
      )}

      <div
        ref={viewportRef}
        // Clipped, not scrolled: the page never gains a sideways scrollbar and
        // horizontal drags are handled here while vertical touches still pan.
        className="relative h-72 touch-pan-y select-none overflow-hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700 sm:h-[23rem] lg:h-[32rem]"
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="Programme and event photographs"
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => handlePointerEnd(event, false)}
        onPointerCancel={(event) => handlePointerEnd(event, true)}
      >
        <ul>
          {items.map((item, i) => {
            const isActive = !multi || i === active;
            const reach = multi ? mod(i - active, count) : 0;
            const tabbable = !multi || reach <= TAB_REACH;
            return (
              <li
                key={item.id}
                ref={(node) => {
                  slideRefs.current[i] = node;
                }}
                className="absolute left-0 top-0 h-full will-change-transform"
                // First-paint resting layout only; measured frames are applied
                // directly to these elements from `applyLayout`.
                style={restingStyle(i, count)}
              >
                <button
                  type="button"
                  tabIndex={tabbable ? undefined : -1}
                  onClick={() => {
                    if (suppressClick.current) return;
                    if (isActive) setLightboxIndex(i);
                    else jumpTo(i, true);
                  }}
                  onFocus={(event) => {
                    // Pointer presses focus the card too; only keyboard focus
                    // should bring a card forward, or a click on a peek would
                    // activate it in time for the click to open the lightbox.
                    if (!isActive && event.currentTarget.matches(":focus-visible")) jumpTo(i);
                  }}
                  aria-label={
                    isActive
                      ? `Open image ${i + 1} of ${count} full screen: ${item.alt}`
                      : `Show image ${i + 1} of ${count}: ${item.alt}`
                  }
                  className="group relative block h-full w-full overflow-hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                >
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    sizes="(min-width: 1024px) 66vw, 80vw"
                    priority={i === 0}
                    loading={i === 0 ? undefined : i < 4 ? "eager" : "lazy"}
                    draggable={false}
                    className="object-cover"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Caption for the featured item, below the imagery. Keyed on the active
          index so assistive tech announces the change when you navigate. */}
      <div
        key={featured.id}
        className="tcm-caption-in mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
        aria-live="polite"
      >
        <div className="flex min-w-0 flex-col gap-1.5">
          {(featured.category || featured.date) && (
            <p className="truncate text-xs font-medium uppercase tracking-wide text-brand-700">
              {[featured.category, featured.date].filter(Boolean).join(" · ")}
            </p>
          )}
          <p className="max-w-2xl text-base leading-relaxed text-stone-900">
            <span className="font-medium">{featured.title}</span>
            {featured.description && (
              <span className="text-stone-600"> {featured.description}</span>
            )}
          </p>
        </div>

        <p className="shrink-0 text-sm tabular-nums text-stone-500 sm:pt-1">
          {active + 1} / {count}
        </p>
      </div>

      {lightboxIndex !== null && (
        <Lightbox
          items={items}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => {
            const closingAt = lightboxIndex;
            setLightboxIndex(null);
            jumpTo(closingAt);
          }}
        />
      )}
    </div>
  );
}

function ArrowButton({
  direction,
  onClick,
}: {
  direction: "previous" | "next";
  onClick: () => void;
}) {
  const Icon = direction === "previous" ? ArrowLeft : ArrowRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${direction === "previous" ? "Previous" : "Next"} image`}
      className="flex size-10 items-center justify-center rounded-sm bg-brand-50 text-brand-700 transition-colors hover:bg-brand-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}

/**
 * Full-screen viewer. Built on <dialog> for the same reasons ui/modal.tsx is:
 * focus containment, Escape-to-close and a ::backdrop without hand-rolled
 * ARIA.
 */
function Lightbox({
  items,
  index,
  onIndexChange,
  onClose,
}: {
  items: GalleryItem[];
  index: number;
  onIndexChange: (next: number) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchStartX = useRef<number | null>(null);
  const item = items[index];
  const count = items.length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const go = useCallback(
    (next: number) => {
      if (next < 0 || next >= count) return;
      onIndexChange(next);
    },
    [count, onIndexChange],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        go(index + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(index - 1);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go, index]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={onClose}
      onClick={(event) => {
        // Clicking the backdrop — the dialog element itself — closes.
        if (event.target === dialogRef.current) onClose();
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchStartX.current;
        const end = event.changedTouches[0]?.clientX;
        touchStartX.current = null;
        if (start == null || end == null) return;
        const delta = end - start;
        // Generous threshold so a vertical scroll attempt isn't read as a swipe.
        if (Math.abs(delta) < 60) return;
        go(delta < 0 ? index + 1 : index - 1);
      }}
      aria-label={`Image ${index + 1} of ${count}: ${item.alt}`}
      className="h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-stone-950/92"
    >
      <div className="relative flex h-full w-full flex-col">
        <div className="flex items-center justify-between gap-4 p-4 text-white sm:p-6">
          <p className="text-sm tabular-nums text-white/80" aria-live="polite">
            {index + 1} / {count}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            className="flex size-10 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="relative flex-1">
          <Image
            src={item.src}
            alt={item.alt}
            fill
            sizes="100vw"
            className="object-contain"
            priority
          />
        </div>

        <div className="flex items-center justify-between gap-4 p-4 sm:p-6">
          <LightboxArrow direction="previous" disabled={index === 0} onClick={() => go(index - 1)} />
          <div className="min-w-0 px-2 text-center">
            <p className="truncate font-display text-base font-medium text-white">{item.title}</p>
            {(item.category || item.date) && (
              <p className="truncate text-xs uppercase tracking-wide text-white/70">
                {[item.category, item.date].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
          <LightboxArrow
            direction="next"
            disabled={index === count - 1}
            onClick={() => go(index + 1)}
          />
        </div>
      </div>
    </dialog>
  );
}

function LightboxArrow({
  direction,
  disabled,
  onClick,
}: {
  direction: "previous" | "next";
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${direction === "previous" ? "Previous" : "Next"} image`}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}
