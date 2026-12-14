import Link from "next/link";
import { cookies } from "next/headers";
import { buttonStyles } from "../ui/button";
import { HeroCtaLink } from "./hero-cta-link";
import { HeroSlideshow } from "./hero-slideshow";
import { getSiteSettings, type HeroImage } from "@/lib/api/site-settings";

// Real TCM Foundation event photography (community members at a foundation
// event, uploaded to Media as part of the site's real-photo curation) — used
// whenever no hero images are configured in Admin → Settings → Home Hero.
const DEFAULT_HERO_IMAGE: HeroImage = {
  url: "https://res.cloudinary.com/s3kbkz8l/image/upload/v1787238243/rjnoouap1mokc1komvby.jpg",
  alt: "TCM Foundation community members at a foundation event",
};

function resolveHeroImages(configured: HeroImage[] | null): HeroImage[] {
  const slides = (configured ?? [])
    .filter((image) => typeof image?.url === "string" && image.url.trim().length > 0)
    .map((image) => ({ url: image.url, alt: typeof image.alt === "string" ? image.alt : "" }));
  return slides.length > 0 ? slides : [DEFAULT_HERO_IMAGE];
}

// Real A/B experiment (variant assigned by middleware.ts, read here
// server-side) rather than a fake framework — variant B tests alternate
// CTA wording, both leading to the same real destination.
const CTA_LABELS = { A: "Explore Our Programs", B: "Discover Our Programs" } as const;

export async function Hero() {
  const cookieStore = await cookies();
  const variant = cookieStore.get("ab-hero-cta")?.value === "B" ? "B" : "A";
  const settings = await getSiteSettings();

  return (
    <section className="relative overflow-hidden">
      <HeroSlideshow images={resolveHeroImages(settings.heroImages)} />
      <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-6 py-28 md:py-44">
        <div className="flex max-w-2xl flex-col gap-6">
          <h1 className="font-display text-4xl font-medium tracking-tight text-white md:text-6xl">
            Empowering Muslim Women in Business and Career.
          </h1>
          <p className="text-lg leading-relaxed text-white/85">
            TCM Foundation equips Muslim women with knowledge, opportunities, networks, and support to grow in their
            careers, businesses, leadership, and communities.
          </p>
          <div className="flex flex-wrap gap-4">
            <HeroCtaLink href="/programs" label={CTA_LABELS[variant]} variant={variant} buttonVariant="solid-inverse" />
            <Link href="/about" className={buttonStyles({ variant: "outline-inverse" })}>
              Learn About TCM
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
