import Link from "next/link";
import { ArrowRight, Briefcase, HandHeart, Handshake, Users } from "lucide-react";
import { ArabicAccent } from "../content/arabic-accent";
import { RevealGroup } from "../ui/reveal";

// Only the actions in the approved V1 "Get Involved" scope (Donate,
// Partnerships, Volunteer, Careers) — no "Become a Member" or similar, which
// isn't part of the approved scope.
//
// The supporting lines are reused verbatim from the Get Involved page rather
// than written here: each tile can say what it is without introducing an
// organizational claim TCM has not supplied. Donate stays visually primary
// through size, contrast and position, not through louder copy.
const PRIMARY_ACTION = {
  href: "/get-involved#donate",
  verb: "Give",
  label: "Donate",
  description:
    "Your support helps TCM Foundation equip Muslim women with the knowledge, opportunities, and networks to thrive.",
  cta: "Go to Donate",
  icon: HandHeart,
};

const PARTNER_ACTION = {
  href: "/get-involved#partner",
  verb: "Collaborate",
  label: "Partner With Us",
  description: "Organizations and businesses can partner with TCM Foundation to expand our reach and impact.",
  icon: Handshake,
};

const PATHWAY_ACTIONS = [
  {
    href: "/get-involved#volunteer",
    verb: "Contribute",
    label: "Volunteer",
    description: "Share your time and skills to support TCM Foundation's programs and community.",
    icon: Users,
  },
  {
    href: "/get-involved#careers",
    verb: "Build",
    label: "Careers",
    description: "Explore career opportunities with TCM Foundation.",
    icon: Briefcase,
  },
];

export function GetInvolvedBand() {
  return (
    <section className="relative overflow-hidden bg-brand-900 px-6 py-16 text-white md:py-24">
      {/* Retained rub el hizb motif — the existing subtle Arabic-inspired
          accent, unchanged. */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full opacity-10">
        <defs>
          <pattern id="cta-star" width="72" height="72" patternUnits="userSpaceOnUse">
            <g stroke="white" strokeWidth="1" fill="none">
              <rect x="16" y="16" width="40" height="40" />
              <rect x="16" y="16" width="40" height="40" transform="rotate(45 36 36)" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#cta-star)" />
      </svg>

      <div className="relative mx-auto flex max-w-6xl flex-col gap-10">
        {/* The pivot from "what TCM does" to "how you take part". The phrase is
            placed here because knowing one another is what this section asks
            for — not as ornament. */}
        <div className="flex flex-col items-center gap-6 text-center">
          <ArabicAccent tone="light" />
          <h2 className="max-w-2xl font-display text-3xl font-medium tracking-tight md:text-4xl">
            Be Part of the Change.
          </h2>
        </div>

        {/* Bento grid: Donate spans the left five columns and stretches to the
            full block height, so its copy and CTA fill the card rather than
            leaving dead space. The right seven columns stack Partner above a
            two-up Volunteer/Careers row, keeping every tile purposeful at
            desktop width and a single Donate-first column on phones. */}
        <RevealGroup className="grid gap-4 lg:grid-cols-12">
          <Link
            href={PRIMARY_ACTION.href}
            className="group flex flex-col justify-between gap-8 rounded-sm bg-white p-6 text-brand-950 transition-transform duration-(--motion-base) ease-soft hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:col-span-5 lg:p-8"
          >
            <div className="flex flex-col items-start gap-3">
              <span className="inline-flex size-11 items-center justify-center rounded-sm bg-brand-50 text-brand-700">
                <PRIMARY_ACTION.icon aria-hidden="true" className="size-6" />
              </span>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand-700">{PRIMARY_ACTION.verb}</p>
              <p className="font-display text-3xl font-medium lg:text-4xl">{PRIMARY_ACTION.label}</p>
              <p className="mt-1 max-w-sm text-base leading-relaxed text-stone-700">{PRIMARY_ACTION.description}</p>
            </div>
            <span className="inline-flex items-center gap-2 self-start rounded-sm bg-brand-600 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-(--motion-fast) ease-soft group-hover:bg-brand-700">
              {PRIMARY_ACTION.cta}
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform duration-(--motion-base) ease-soft group-hover:translate-x-1"
              />
            </span>
          </Link>

          <div className="flex flex-col gap-4 lg:col-span-7">
            <Link
              href={PARTNER_ACTION.href}
              className="group flex items-start gap-4 rounded-sm border border-white/20 bg-white/5 p-5 transition-colors duration-(--motion-base) ease-soft hover:border-white/40 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:items-center lg:p-6"
            >
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm border border-white/10 bg-white/5 text-white/80">
                <PARTNER_ACTION.icon aria-hidden="true" className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-xs font-medium uppercase tracking-[0.14em] text-white/60">
                  {PARTNER_ACTION.verb}
                </span>
                <span className="font-display text-xl font-medium">{PARTNER_ACTION.label}</span>
                <span className="text-sm leading-relaxed text-white/70">{PARTNER_ACTION.description}</span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-white/60 transition-transform duration-(--motion-base) ease-soft group-hover:translate-x-1 sm:mt-0"
              />
            </Link>

            <div className="grid gap-4 sm:grid-cols-2">
              {PATHWAY_ACTIONS.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex flex-col gap-5 rounded-sm border border-white/20 bg-white/5 p-5 transition-colors duration-(--motion-base) ease-soft hover:border-white/40 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:p-6"
                >
                  <span className="flex items-center justify-between">
                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm border border-white/10 bg-white/5 text-white/80">
                      <action.icon aria-hidden="true" className="size-5" />
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-white/60 transition-transform duration-(--motion-base) ease-soft group-hover:translate-x-1"
                    />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-xs font-medium uppercase tracking-[0.14em] text-white/60">{action.verb}</span>
                    <span className="font-display text-xl font-medium">{action.label}</span>
                    <span className="mt-1 text-sm leading-relaxed text-white/70">{action.description}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </RevealGroup>
      </div>
    </section>
  );
}
