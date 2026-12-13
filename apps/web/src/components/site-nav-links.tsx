"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink } from "./ui/external-link";
import type { NavItem } from "./mobile-nav";

// Split out from SiteHeader (a server component fetching SiteSettings) so
// only this small piece needs usePathname() for active-link styling —
// mirrors how MobileNav is already a separate client component fed
// navItems as a prop.
export function SiteNavLinks({ navItems }: { navItems: NavItem[] }) {
  const pathname = usePathname();

  // One underline treatment for both kinds of link so "this is a nav destination"
  // looks the same whether or not it leaves the site. The rule is drawn by a scaled
  // pseudo-element rather than `underline` so it grows instead of flickering, and it
  // costs no layout: nothing below the header shifts when it arrives. `active:` is the
  // press feedback — on touch there is no hover to tell you the link registered.
  const underline =
    "relative transition-colors after:absolute after:inset-x-0 after:-bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-brand-700 after:transition-transform after:duration-(--motion-base) after:ease-soft hover:after:scale-x-100 hover:text-brand-700 active:text-brand-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700";

  return (
    <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
      {navItems.map((item) => {
        if (item.external) {
          return (
            <ExternalLink
              key={item.href}
              href={item.href}
              showIcon={false}
              className={`text-sm text-stone-700 hover:text-brand-700 ${underline}`}
            >
              {item.label}
            </ExternalLink>
          );
        }

        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`text-sm ${
              isActive ? "font-medium text-brand-700 after:scale-x-100" : "text-stone-700 hover:text-brand-700"
            } ${underline}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
