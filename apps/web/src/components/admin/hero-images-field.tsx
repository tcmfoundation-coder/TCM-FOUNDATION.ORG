"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { MediaPicker } from "./media-picker";
import type { HeroImage } from "@/lib/api/site-settings";

export const HERO_IMAGE_LIMIT = 10;

// Mirrors HERO_IMAGE_LIMIT in update-site-settings.dto.ts. Each uploaded image
// is appended as a slide; order here is the order the homepage slideshow plays.
export function HeroImagesField({
  value,
  onChange,
  error,
}: {
  value: HeroImage[];
  onChange: (next: HeroImage[]) => void;
  error?: string;
}) {
  const atLimit = value.length >= HERO_IMAGE_LIMIT;

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function setAlt(index: number, alt: string) {
    onChange(value.map((slide, i) => (i === index ? { ...slide, alt } : slide)));
  }

  function addSlide(media: { secureUrl?: string | null; altText: string } | null) {
    if (!media?.secureUrl) return;
    onChange([...value, { url: media.secureUrl, alt: media.altText }]);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium text-stone-800">Hero Images</span>
        <p className="text-xs text-stone-500">
          Played as an automatic slideshow behind the homepage headline, in this order. Visitors can pause it and
          switch slides. With none added, the homepage keeps its default photograph.
        </p>
      </div>

      {value.length === 0 ? (
        <p className="rounded-sm border border-dashed border-stone-300 px-4 py-5 text-sm text-stone-500">
          No hero images yet.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {value.map((slide, index) => (
            <li
              key={`${slide.url}-${index}`}
              className="flex flex-col gap-3 rounded-sm border border-stone-200 p-3 sm:flex-row sm:items-start"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary-hosted uploaded image, not a static asset */}
              <img
                src={slide.url}
                alt={slide.alt}
                className="h-20 w-full shrink-0 rounded-sm object-cover sm:h-16 sm:w-24"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="text-xs font-medium text-stone-700">Slide {index + 1}</span>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-stone-500">Alt text</span>
                  <input
                    type="text"
                    value={slide.alt}
                    maxLength={300}
                    aria-label={`Alt text for slide ${index + 1}`}
                    onChange={(event) => setAlt(index, event.target.value)}
                    className="rounded-sm border border-stone-300 px-3 py-1.5 text-base text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700 md:text-sm"
                  />
                </label>
              </div>
              <div className="flex shrink-0 gap-1 sm:flex-col">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === 0}
                  aria-label={`Move slide ${index + 1} earlier`}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === value.length - 1}
                  aria-label={`Move slide ${index + 1} later`}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove slide ${index + 1}`}
                  onClick={() => remove(index)}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {error && <p className="text-xs text-error">{error}</p>}

      {atLimit ? (
        <p className="text-xs text-stone-500">
          Maximum of {HERO_IMAGE_LIMIT} hero images reached. Remove one to add another.
        </p>
      ) : (
        <MediaPicker
          label="Add hero image"
          value={null}
          onChange={addSlide}
          mode="image"
          hint={`Uploads to the Media Library and adds a slide (${value.length}/${HERO_IMAGE_LIMIT}).`}
        />
      )}
    </div>
  );
}
