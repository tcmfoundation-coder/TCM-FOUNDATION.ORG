import type { ReactNode } from "react";

/**
 * The strip above every admin list: what the page is for on the left, what you
 * can do about it on the right.
 *
 * The page's own heading deliberately lives in AdminHeader instead of here, so
 * the breadcrumb, the title and the browser tab can never disagree with each
 * other. Twelve lists had grown a byte-identical flex row by hand; this is that
 * row, once.
 */
export function ListHeader({ description, children }: { description: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
      <p className="max-w-2xl text-sm leading-relaxed text-stone-600">{description}</p>
      {children && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{children}</div>}
    </div>
  );
}

/**
 * Section label inside a page (KPI group, role list, chart group). Uppercase
 * caption style, matching the type roles in docs/design-system.md.
 *
 * `h2`, not `h3`: AdminHeader renders the page's single `h1`, so a section
 * label is the next level down. Heading jumps (h1 → h3) make the outline
 * unusable for anyone navigating by headings.
 */
export function SectionHeading({
  children,
  action,
  id,
}: {
  children: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 id={id} className="text-xs font-medium uppercase tracking-wide text-stone-500">
        {children}
      </h2>
      {action}
    </div>
  );
}
