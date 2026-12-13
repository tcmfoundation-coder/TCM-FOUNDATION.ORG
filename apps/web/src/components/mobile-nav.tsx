"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { buttonStyles } from "./ui/button";

export interface NavItem {
  label: string;
  href: string;
  external?: boolean;
}

export function MobileNav({ navItems, donateHref }: { navItems: NavItem[]; donateHref: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      // Focus has nowhere to go if the trigger is skipped over: the panel is
      // unmounted, so without this the next Tab restarts at the top of the page.
      trigger?.focus();
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        aria-label={open ? "Close menu" : "Open menu"}
        className="relative z-50 flex size-11 items-center justify-center rounded-sm text-stone-700 transition-colors duration-(--motion-fast) hover:bg-stone-100 active:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700"
      >
        {open ? <X aria-hidden="true" className="size-6" /> : <Menu aria-hidden="true" className="size-6" />}
      </button>

      {open && (
        <>
          {/* Backdrop — dims and blocks the page behind the panel, and
              closing on click gives touch users an obvious way out beyond
              re-tapping the menu button. */}
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-stone-900/40"
          />
          <div
            id="mobile-nav-panel"
            className="tcm-pop-in absolute inset-x-0 top-full z-40 border-b border-stone-200 bg-white shadow-raised"
          >
            <nav aria-label="Primary" className="flex flex-col px-6 py-4">
              {navItems.map((item) => {
                if (item.external) {
                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="border-b border-stone-100 py-3 text-sm font-medium text-stone-700 transition-colors duration-(--motion-fast) hover:text-brand-700 active:bg-stone-50"
                      onClick={() => setOpen(false)}
                    >
                      {item.label}
                    </a>
                  );
                }

                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`border-b border-stone-100 py-3 text-sm font-medium transition-colors duration-(--motion-fast) active:bg-stone-50 ${
                      isActive ? "text-brand-700" : "text-stone-700"
                    }`}
                    onClick={() => setOpen(false)}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href={donateHref}
                className={buttonStyles({ variant: "primary", className: "mt-4 justify-center" })}
                onClick={() => setOpen(false)}
              >
                Donate
              </Link>
            </nav>
          </div>
        </>
      )}
    </div>
  );
}
