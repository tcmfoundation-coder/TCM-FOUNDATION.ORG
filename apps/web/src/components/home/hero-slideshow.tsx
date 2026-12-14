"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { HeroImage } from "@/lib/api/site-settings";

const AUTOPLAY_MS = 6000;
// Past this many slides, dot buttons (44px targets) stop fitting on a phone
// row, so the controls switch to prev/next with a counter.
const MAX_DOTS = 6;

const CONTROL_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors duration-(--motion-fast) ease-soft hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

// Background photo layer for the homepage hero. Crossfades through the
// admin-configured slides on a timer; visitors can pause it, and anyone with
// prefers-reduced-motion starts paused. The scrims match the original single-
// photo treatment, measured for headline contrast, and sit above every slide
// so each photo gets the same legibility.
export function HeroSlideshow({ images }: { images: HeroImage[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const multiple = images.length > 1;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (media.matches) setPaused(true);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!multiple || paused) return;
    const timer = window.setTimeout(() => {
      setActive((index) => (index + 1) % images.length);
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [active, images.length, multiple, paused]);

  return (
    <>
      <div aria-hidden="true" className="absolute inset-0 bg-brand-950">
        {images.map((image, index) => (
          <div
            key={`${image.url}-${index}`}
            className={`absolute inset-0 transition-opacity duration-[1200ms] ease-soft motion-reduce:transition-none ${
              index === active ? "opacity-100" : "opacity-0"
            }`}
          >
            <Image src={image.url} alt="" fill priority={index === 0} sizes="100vw" className="object-cover" />
          </div>
        ))}
        {/* Two different treatments, because the copy has two different shapes.
            Contrast was measured against the real composited pixels at both
            widths, not estimated — the first attempt at a single shared gradient
            passed on desktop and failed badly on mobile.

            Mobile: the copy runs to ~94% of the viewport, so there is no clear
            column to shape around and a bottom-weighted scrim is what keeps it
            readable. */}
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(12,10,9,0.88)_0%,rgba(12,10,9,0.74)_55%,rgba(12,10,9,0.45)_100%)] md:hidden" />
        {/* Desktop: the copy is bounded to a left column, so the scrim can stay
            strong across exactly that column and then release. The right-hand
            side of the room stays a photograph rather than sitting under a flat
            overlay. Explicit stops because Tailwind's default via-50% put the
            falloff in the middle of the headline, and the plateau is held to 58%
            because that is where the copy column actually ends — measured, not
            guessed. Straddling the falloff instead cost ~5 points of contrast. */}
        <div className="absolute inset-0 hidden md:block md:bg-[linear-gradient(to_right,rgba(12,10,9,0.86)_0%,rgba(12,10,9,0.78)_58%,rgba(12,10,9,0.30)_74%,rgba(12,10,9,0)_90%)]" />
        <div className="absolute inset-0 hidden md:block md:bg-gradient-to-t md:from-stone-950/45 md:via-transparent md:to-stone-950/25" />
      </div>

      {multiple && (
        <div className="absolute right-4 bottom-4 z-10 flex items-center gap-1 md:right-6 md:bottom-6">
          {images.length <= MAX_DOTS ? (
            <div className="flex items-center" role="group" aria-label="Hero image slides">
              {images.map((image, index) => (
                <button
                  key={`${image.url}-${index}`}
                  type="button"
                  onClick={() => setActive(index)}
                  aria-label={`Show hero image ${index + 1} of ${images.length}`}
                  aria-current={index === active ? "true" : undefined}
                  className={CONTROL_BUTTON}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 rounded-full transition-all duration-(--motion-base) ease-soft motion-reduce:transition-none ${
                      index === active ? "w-6 bg-white" : "w-1.5 bg-white/55"
                    }`}
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActive((index) => (index - 1 + images.length) % images.length)}
                aria-label="Previous hero image"
                className={CONTROL_BUTTON}
              >
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>
              <span className="min-w-10 text-center text-xs font-medium text-white tabular-nums">
                {active + 1} / {images.length}
              </span>
              <button
                type="button"
                onClick={() => setActive((index) => (index + 1) % images.length)}
                aria-label="Next hero image"
                className={CONTROL_BUTTON}
              >
                <ChevronRight aria-hidden="true" className="size-5" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? "Play hero slideshow" : "Pause hero slideshow"}
            className={CONTROL_BUTTON}
          >
            {paused ? (
              <Play aria-hidden="true" className="size-4" />
            ) : (
              <Pause aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>
      )}
    </>
  );
}
