import Link from "next/link";
import { ChevronRight } from "lucide-react";

/**
 * `singleLine` is for a host that cannot grow: the workspace header is a fixed 4rem
 * row, so a trail that wraps there pushes the block past the bar's own box and the
 * first crumb is cut off at phone widths. Below `sm` only the root and the current
 * page survive, which is the shortest trail that still says where you are — the
 * section name is repeated by the page title on every screen that has one.
 *
 * The default keeps wrapping, because the public detail pages trail an arbitrary
 * title ("Downloadable Materials › <a 90-character heading>") and ellipsising that
 * would hide what the visitor is reading.
 */
export function Breadcrumbs({
  items,
  singleLine = false,
}: {
  items: { label: string; href?: string }[];
  singleLine?: boolean;
}) {
  const last = items.length - 1;
  return (
    <nav aria-label="Breadcrumb">
      <ol className={`flex items-center gap-1.5 text-sm text-stone-500 ${singleLine ? "min-w-0 flex-nowrap" : "flex-wrap"}`}>
        {items.map((item, index) => {
          const isLast = index === last;
          return (
            <li
              key={item.label}
              className={`flex items-center gap-1.5 ${isLast ? "min-w-0" : "shrink-0"} ${
                singleLine && index !== 0 && !isLast ? "max-sm:hidden" : ""
              }`}
            >
              {item.href && !isLast ? (
                <Link href={item.href} className="hover:text-brand-700">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? "page" : undefined} className={isLast ? (singleLine ? "truncate text-stone-800" : "text-stone-800") : undefined}>
                  {item.label}
                </span>
              )}
              {!isLast && <ChevronRight aria-hidden="true" className="size-3.5 text-stone-300" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
