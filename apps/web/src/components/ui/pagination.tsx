import Link from "next/link";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import { pageWindow } from "@/lib/pagination";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  /** Given a page number, return the URL for that page (e.g. `?page=2`). */
  hrefForPage: (page: number) => string;
}

export function Pagination({ currentPage, totalPages, hrefForPage }: PaginationProps) {
  if (totalPages <= 1) return null;

  const prevDisabled = currentPage <= 1;
  const nextDisabled = currentPage >= totalPages;

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1">
      <PaginationLink href={hrefForPage(currentPage - 1)} disabled={prevDisabled} aria-label="Previous page">
        <ChevronLeft aria-hidden="true" className="size-4" />
      </PaginationLink>

      {pageWindow(currentPage, totalPages).map((item) =>
        typeof item === "number" ? (
          <Link
            key={item}
            href={hrefForPage(item)}
            aria-current={item === currentPage ? "page" : undefined}
            className={`flex size-9 max-md:size-11 shrink-0 items-center justify-center rounded-sm text-sm font-medium tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700 ${
              item === currentPage ? "bg-brand-600 text-white" : "text-stone-700 transition-colors duration-(--motion-fast) ease-soft hover:bg-stone-100 active:bg-stone-200"
            }`}
          >
            {item}
          </Link>
        ) : (
          <span key={item} aria-hidden="true" className="flex size-9 items-center justify-center text-stone-400">
            <Ellipsis className="size-4" />
          </span>
        ),
      )}

      <PaginationLink href={hrefForPage(currentPage + 1)} disabled={nextDisabled} aria-label="Next page">
        <ChevronRight aria-hidden="true" className="size-4" />
      </PaginationLink>
    </nav>
  );
}

function PaginationLink({
  href,
  disabled,
  children,
  ...props
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
  "aria-label": string;
}) {
  if (disabled) {
    return (
      <span aria-disabled="true" className="flex size-9 max-md:size-11 shrink-0 items-center justify-center rounded-sm text-stone-300">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="flex size-9 max-md:size-11 shrink-0 items-center justify-center rounded-sm text-stone-700 transition-colors duration-(--motion-fast) ease-soft hover:bg-stone-100 active:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700"
      {...props}
    >
      {children}
    </Link>
  );
}
