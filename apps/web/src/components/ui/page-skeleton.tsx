import { Skeleton } from "./skeleton";

/**
 * Loading fallbacks for the public pages, used from the route-level
 * `loading.tsx` files under src/app/(site).
 *
 * Every public page is `force-dynamic` (see (site)/layout.tsx) and fetches CMS
 * content from the API at request time, so a navigation genuinely waits on the
 * network. Without a fallback the visitor keeps staring at the page they came
 * from and then gets the new one in one jump.
 *
 * The shapes here deliberately mirror the real pages — same container widths,
 * same `aspect-[4/5]` cards in the same 3-up grid, same prose measure — so the
 * swap from skeleton to content does not move anything on screen (the layout
 * shift the brief calls out under loading states). `Skeleton`'s pulse is
 * already neutralised by the global prefers-reduced-motion block in globals.css.
 */

/** Matches `mx-auto max-w-6xl px-6 py-16 md:py-24` used by the list pages. */
const CONTAINER_WIDE = "mx-auto max-w-6xl px-6 py-16 md:py-24";
/** Matches ResourceDetail's narrower reading measure. */
const CONTAINER_READER = "mx-auto max-w-3xl px-6 py-16 md:py-24";

function Head({ wide = true }: { wide?: boolean }) {
  return (
    <div className="mb-12 flex flex-col gap-3">
      <Skeleton className="h-3 w-40" />
      <Skeleton className={`h-11 ${wide ? "w-64" : "w-3/4"} md:w-80`} />
    </div>
  );
}

function CardGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5] w-full" />
      ))}
    </div>
  );
}

function Prose({ lines = 8 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-4 ${i % 4 === 3 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

/** Eyebrow + title + a 3-up grid of cards: programs, resources, search, etc. */
export function CardGridPageSkeleton() {
  return (
    <main className={CONTAINER_WIDE} aria-busy="true">
      <Head />
      <CardGrid />
      <p role="status" className="sr-only">
        Loading content
      </p>
    </main>
  );
}

/** Breadcrumb + title + article body: the [slug] detail pages. */
export function ArticlePageSkeleton() {
  return (
    <main className={CONTAINER_READER} aria-busy="true">
      <div className="flex flex-col gap-6">
        <Skeleton className="h-3 w-48" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-5 w-2/3" />
        </div>
        <Prose lines={10} />
      </div>
      <p role="status" className="sr-only">
        Loading content
      </p>
    </main>
  );
}

/**
 * Generic fallback for the pages that don't match either shape (static legal
 * text, contact, support lab, home) and as the outer boundary for the whole
 * public site, so a slow or unmapped route still shows a skeleton rather than
 * nothing.
 */
export function SitePageSkeleton() {
  return (
    <main className={CONTAINER_WIDE} aria-busy="true">
      <div className="mb-10 flex flex-col gap-3">
        <Skeleton className="h-10 w-56 md:w-72" />
        <Skeleton className="h-4 w-3/4 max-w-2xl" />
      </div>
      <Prose lines={6} />
      <p role="status" className="sr-only">
        Loading content
      </p>
    </main>
  );
}

/**
 * Admin fallbacks. The workspace chrome (sidebar, header, page padding) is already
 * on screen when these paint, so they start at the content region and must not add
 * their own page padding — `AdminChrome`'s `<div className="px-4 py-6 sm:px-6 lg:px-8">`
 * wraps them.
 */

/** KPI row + a tile grid + a wide panel: the dashboard's shape. */
export function AdminDashboardSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="flex flex-col gap-4 rounded-sm border border-stone-200 bg-white p-5 shadow-card sm:p-6">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-72" />
        <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-6 w-28" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-24" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[4.75rem] w-full" />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-20" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-[5.5rem] w-full" />
          ))}
        </div>
      </div>
      <p role="status" className="sr-only">
        Loading dashboard
      </p>
    </div>
  );
}

/**
 * List header + toolbar + a table-shaped block: the twelve admin list pages. The
 * row height matches `DataTable`'s cells (`py-3` around a 4-line row) so the real
 * table arriving does not push the page down.
 */
export function AdminListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <Skeleton className="h-4 w-full max-w-md" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
      <div className="overflow-hidden rounded-sm border border-stone-200 bg-white shadow-card">
        <div className="border-b border-stone-200 bg-stone-50/80 px-4 py-2.5">
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="divide-y divide-stone-100">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center gap-6 px-4 py-3.5">
              <Skeleton className="h-4 w-1/3 max-w-64" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
              <Skeleton className="hidden h-4 w-20 md:block" />
              <Skeleton className="ml-auto h-4 w-16" />
            </div>
          ))}
        </div>
      </div>
      <p role="status" className="sr-only">
        Loading records
      </p>
    </div>
  );
}
