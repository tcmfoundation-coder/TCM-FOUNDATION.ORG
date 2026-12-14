import Link from "next/link";
import { Search } from "lucide-react";
import { getSiteSettings } from "@/lib/api/site-settings";
import { isOnSitePath } from "@/lib/site-link";
import { buttonStyles } from "./ui/button";
import { HeaderBar } from "./ui/header-bar";
import { Magnetic } from "./ui/magnetic";
import { MobileNav, type NavItem } from "./mobile-nav";
import { SiteNavLinks } from "./site-nav-links";

// Matches the approved V1 route set (see plan section 6) — "Events" and
// "Learning Hub" from the design brief map onto Programs and a conditional
// promo link respectively, not new top-level routes.
const NAV_ITEMS: NavItem[] = [
  { href: "/about", label: "About Us" },
  { href: "/programs", label: "Programs" },
  { href: "/resources", label: "Resources" },
  { href: "/get-involved", label: "Get Involved" },
  { href: "/contact", label: "Contact" },
];

export async function SiteHeader() {
  const settings = await getSiteSettings();

  const navItems: NavItem[] = [
    ...NAV_ITEMS,
    ...(settings.learningHubUrl
      ? [{ href: settings.learningHubUrl, label: "Learning Hub", external: !isOnSitePath(settings.learningHubUrl) }]
      : []),
    ...(settings.tcmTvUrl
      ? [{ href: settings.tcmTvUrl, label: "TCM TV", external: !isOnSitePath(settings.tcmTvUrl) }]
      : []),
  ];

  return (
    <header className="tcm-header-shell">
      {/* `.tcm-header-bar` is out of flow inside a fixed-height shell: the bar shrinks
          and frosts without moving a single element below it. See globals.css. */}
      <HeaderBar className="tcm-header-bar">
        <div className="relative mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-4 px-6">
          <Link href="/" className="flex shrink-0 items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- static
                brand SVG, no benefit from next/image's raster optimization */}
            <img
              src="/brand/tcm-logo-purple.svg"
              alt="TCM Foundation — The Corporate Muslimah Foundation"
              className="tcm-header-logo h-9 w-auto"
            />
          </Link>

          <SiteNavLinks navItems={navItems} />

          {/* Search existed as a built, working route with no link to it anywhere
              — reachable only by typing the URL. An icon keeps the header density
              intact on desktop and stays on screen at phone widths, where the
              Donate button collapses into the menu. */}
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href="/search"
              aria-label="Search the site"
              className="inline-flex size-9 items-center justify-center rounded-sm text-stone-600 transition-[background-color,color] duration-(--motion-base) ease-soft hover:bg-stone-100 hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 max-md:size-11"
            >
              <Search aria-hidden="true" className="size-5" />
            </Link>

            {/* Donate is the one action this header exists to serve, so it is the
                only control here with magnetic feedback. */}
            <div className="hidden md:block">
              <Magnetic>
                <Link href="/get-involved#donate" className={buttonStyles({ variant: "primary", size: "sm" })}>
                  Donate
                </Link>
              </Magnetic>
            </div>
          </div>

          <MobileNav navItems={navItems} donateHref="/get-involved#donate" />
        </div>
      </HeaderBar>
    </header>
  );
}
