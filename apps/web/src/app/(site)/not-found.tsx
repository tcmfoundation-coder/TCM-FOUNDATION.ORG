import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

/**
 * Public 404. Mirrors app/not-found.tsx but lives under (site)/layout.tsx, so
 * the header, footer and skip link stay available — someone who follows a
 * link to an unpublished program slug can keep browsing instead of being
 * stranded on a page with a single button.
 */
export default function SiteNotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-brand-700">404</p>
      <h1 className="font-display text-3xl font-medium tracking-tight text-stone-900 md:text-4xl">
        We couldn&apos;t find that page.
      </h1>
      <p className="leading-relaxed text-stone-600">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonStyles({ variant: "primary" })}>
          Return Home
        </Link>
        <Link href="/programs" className={buttonStyles({ variant: "secondary" })}>
          Browse Programs
        </Link>
        <Link href="/search" className={buttonStyles({ variant: "secondary" })}>
          Search the Site
        </Link>
      </div>
    </main>
  );
}
