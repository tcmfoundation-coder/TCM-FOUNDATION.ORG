"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

// Click-to-play facade: the homepage loads only a thumbnail until the visitor
// chooses to play, so no YouTube script or cookie is requested on page load.
// Playback then runs in the privacy-enhanced youtube-nocookie embed.
export function YouTubePreview({
  videoId,
  thumbnailUrl,
  title,
}: {
  videoId: string;
  thumbnailUrl: string;
  title: string;
}) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-sm bg-stone-900">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
          title={title}
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <>
          <Image
            src={thumbnailUrl}
            alt=""
            fill
            sizes="(min-width: 768px) 784px, 100vw"
            className="object-cover"
          />
          <span aria-hidden="true" className="absolute inset-0 bg-stone-950/20" />
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play video: ${title}`}
            className="group absolute inset-0 flex items-center justify-center transition-colors duration-(--motion-base) ease-soft hover:bg-stone-950/25 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
          >
            <span className="inline-flex size-14 items-center justify-center rounded-sm bg-white text-brand-700 shadow-overlay transition-transform duration-(--motion-base) ease-soft group-hover:scale-105 group-active:scale-95">
              <Play aria-hidden="true" className="ml-0.5 size-6 fill-current" />
            </span>
          </button>
        </>
      )}
    </div>
  );
}
