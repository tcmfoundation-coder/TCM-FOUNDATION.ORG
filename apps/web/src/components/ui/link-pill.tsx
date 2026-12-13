import type { ReactNode } from "react";
import Link from "next/link";

/**
 * The filter pill used by the resource list pages (Articles categories,
 * Opportunities type). Three hand-written copies of the same class string had
 * drifted apart: the rows wrapped on some pages and not others, none of them
 * carried a focus ring of their own, and every one of them was ~32px tall —
 * under the 44px touch target the rest of the UI was raised to.
 *
 * `inline-flex` + `max-md:min-h-11` mirrors `button.tsx`: desktop keeps the
 * density the site was designed at, phones and tablets get a thumb-sized target.
 */
export function LinkPill({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`inline-flex items-center rounded-sm px-3.5 py-1.5 text-sm font-medium max-md:min-h-11 transition-colors duration-(--motion-fast) ease-soft active:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${
        active
          ? "bg-brand-600 text-white"
          : "border border-stone-200 text-stone-600 hover:border-brand-300"
      }`}
    >
      {children}
    </Link>
  );
}

/** The row the pills sit in: wraps instead of overflowing on narrow screens. */
export function LinkPillRow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-wrap gap-2 ${className}`}>{children}</div>;
}
