import { GraduationCap, PlayCircle } from "lucide-react";
import { FaYoutube } from "react-icons/fa6";
import { getSiteSettings } from "@/lib/api/site-settings";
import { getYouTubeVideo } from "@/lib/youtube";
import { SiteLink } from "../ui/site-link";
import { Reveal } from "../ui/reveal";
import { buttonStyles } from "../ui/button";
import { YouTubePreview } from "../ui/youtube-preview";

// Learning Hub and TCM TV are configured in Admin → Settings → External Links,
// where the value may be a destination off this site or a route on it. Each gets
// its own standalone section so the TCM TV preview is never boxed in beside a
// second promo card. Either card shows "Coming Soon" if its URL hasn't been set
// yet, same honesty rule as the rest of the homepage: never invent a destination.
// A YouTube video link in either the featured-video field or the TCM TV field adds
// an in-card preview with a Watch on YouTube button; otherwise the card keeps its
// plain link CTA.
export async function ExternalResources() {
  const settings = await getSiteSettings();
  const tcmTvVideo = getYouTubeVideo(settings.tcmTvVideoUrl) ?? getYouTubeVideo(settings.tcmTvUrl);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-16 md:gap-8 md:py-24">
      <section aria-labelledby="learning-hub-heading">
        <Reveal>
          <div className="flex flex-col items-start gap-5 rounded-sm border border-stone-200 p-8">
            <GraduationCap aria-hidden="true" className="size-8 text-brand-700" />
            <div className="flex max-w-2xl flex-col gap-2">
              <h2 id="learning-hub-heading" className="font-display text-2xl font-medium text-stone-900">
                Learn. Grow. Advance.
              </h2>
              <p className="text-stone-600">
                The TCM Learning Hub provides structured learning and professional development opportunities for
                Muslim women building careers, businesses, and leadership skills.
              </p>
            </div>
            {settings.learningHubUrl ? (
              <SiteLink
                href={settings.learningHubUrl}
                showIcon={false}
                className={buttonStyles({ variant: "primary" })}
              >
                Visit Learning Hub
              </SiteLink>
            ) : (
              <span className="rounded-sm border border-stone-200 px-5 py-2.5 text-sm font-medium text-stone-500">
                Coming Soon
              </span>
            )}
          </div>
        </Reveal>
      </section>

      <section aria-labelledby="tcm-tv-heading">
        <Reveal>
          <div className="flex flex-col items-start gap-5 rounded-sm border border-stone-200 p-8">
            {tcmTvVideo ? (
              <YouTubePreview
                videoId={tcmTvVideo.id}
                thumbnailUrl={tcmTvVideo.thumbnailUrl}
                title="TCM TV video preview"
              />
            ) : (
              <PlayCircle aria-hidden="true" className="size-8 text-brand-700" />
            )}
            <div className="flex flex-col gap-2">
              <h2 id="tcm-tv-heading" className="font-display text-2xl font-medium text-stone-900">
                Watch TCM TV
              </h2>
              <p className="text-stone-600">
                Video stories, program highlights, and conversations from TCM Foundation — watch on our YouTube
                channel.
              </p>
            </div>
            {tcmTvVideo ? (
              <SiteLink href={tcmTvVideo.watchUrl} showIcon={false} className={buttonStyles({ variant: "primary" })}>
                <FaYoutube aria-hidden="true" className="size-4" />
                Watch on YouTube
              </SiteLink>
            ) : settings.tcmTvUrl ? (
              <SiteLink href={settings.tcmTvUrl} showIcon={false} className={buttonStyles({ variant: "primary" })}>
                Watch on TCM TV
              </SiteLink>
            ) : (
              <span className="rounded-sm border border-stone-200 px-5 py-2.5 text-sm font-medium text-stone-500">
                Coming Soon
              </span>
            )}
          </div>
        </Reveal>
      </section>
    </div>
  );
}
