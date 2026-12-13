"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import { Skeleton } from "../ui/skeleton";

export interface Column<T> {
  key: string;
  label: string;
  sortable?: boolean;
  /**
   * `right` for numeric columns so the digits line up for scanning, `center`
   * for status pills. Defaults to left.
   */
  align?: "left" | "right" | "center";
  /**
   * Tailwind width hint. Without one, a long free-text column can crowd out a
   * date column, so the narrow columns declare their share explicitly.
   */
  width?: string;
  /** Wrap instead of truncating. Truncated cells need a title, which is invisible to touch users. */
  truncate?: boolean;
  render?: (value: unknown, row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onSort?: (key: string, direction: "asc" | "desc") => void;
  sortKey?: string;
  sortDirection?: "asc" | "desc";
  rowActions?: (row: T) => React.ReactNode;
  /** Screen-reader description of what the table contains. */
  caption?: string;
  /**
   * Minimum table width in pixels, applied as an inline style because a
   * `min-w-[${n}px]` class is assembled at runtime and Tailwind never compiles
   * it. Left unset by default so a table with few columns fits a phone instead
   * of forcing a sideways scroll; set it only for genuinely wide tables (media,
   * submissions) where the columns cannot be squeezed further.
   */
  minWidth?: number;
  /** "Showing 1–20 of 143" — rendered under the table when the caller paginates. */
  rangeLabel?: string;
}

// Declared on both the loaded header and the loading placeholder, so the header row is the
// same height in each. Left to content, a sort button's line box (20px) makes the row grow
// ~7px the moment data lands, and every body row below it moves.
const HEAD_GEOM = "h-10 px-4 py-2.5";
const HEAD_CELL = `${HEAD_GEOM} text-xs font-semibold uppercase tracking-wide text-stone-500`;

const ALIGN = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
} as const;

export function DataTable<T>({
  columns,
  data,
  loading = false,
  empty = false,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  emptyAction,
  onSort,
  sortKey,
  sortDirection,
  rowActions,
  caption,
  minWidth,
  rangeLabel,
}: DataTableProps<T>) {
  const minWidthStyle = minWidth ? { minWidth: `${minWidth}px` } : undefined;

  if (loading) return <LoadingTable columns={columns} hasActions={Boolean(rowActions)} minWidth={minWidth} />;

  if (empty || data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-sm border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-stone-100 text-stone-400">
          <Inbox aria-hidden="true" className="size-5" />
        </span>
        <p className="font-display text-base font-medium text-stone-800">{emptyTitle}</p>
        {emptyDescription && <p className="max-w-sm text-sm leading-relaxed text-stone-500">{emptyDescription}</p>}
        {emptyAction}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-sm border border-stone-200 bg-white shadow-card">
        <table className="w-full text-left text-sm" style={minWidthStyle}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="border-b border-stone-200 bg-stone-50/80">
            <tr>
              {columns.map((column) => {
                const isSorted = onSort && sortKey === column.key;
                const canSort = Boolean(column.sortable && onSort);
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      isSorted ? (sortDirection === "asc" ? "ascending" : "descending") : canSort ? "none" : undefined
                    }
                    className={`${HEAD_CELL} ${ALIGN[column.align ?? "left"]} ${column.width ?? ""}`}
                  >
                    {canSort ? (
                      <SortButton
                        label={column.label}
                        align={column.align ?? "left"}
                        direction={isSorted ? (sortDirection === "asc" ? "asc" : "desc") : undefined}
                        onClick={() =>
                          onSort!(column.key, isSorted && sortDirection === "asc" ? "desc" : "asc")
                        }
                      />
                    ) : (
                      column.label
                    )}
                  </th>
                );
              })}
              {rowActions && (
                <th
                  scope="col"
                  className={`${HEAD_CELL} text-right`}
                >
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {data.map((row, index) => {
              const rowId = (row as { id?: string }).id || index.toString();
              return (
                <tr key={rowId} className="transition-colors duration-(--motion-fast) ease-soft hover:bg-stone-50/70">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-4 py-3 align-middle ${ALIGN[column.align ?? "left"]} ${
                        column.truncate ? "max-w-[22rem] truncate" : ""
                      } ${column.width ?? ""}`}
                    >
                      {column.render
                        ? column.render((row as Record<string, unknown>)[column.key], row)
                        : String((row as Record<string, unknown>)[column.key] ?? "—")}
                    </td>
                  ))}
                  {rowActions && (
                    <td className="px-3 py-2.5 align-middle">
                      {/* gap-0.5 plus the buttons' own size-9 hit area keeps the
                          targets ≥36px (44 on touch) without a visually cramped
                          row of icons. */}
                      <div className="flex items-center justify-end gap-0.5">{rowActions(row)}</div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rangeLabel && (
        <p className="text-xs text-stone-500 tabular-nums">
          {rangeLabel}
        </p>
      )}
    </div>
  );
}

function SortButton({
  label,
  direction,
  align,
  onClick,
}: {
  label: string;
  direction?: "asc" | "desc";
  align: "left" | "right" | "center";
  onClick: () => void;
}) {
  const Icon = direction ? (direction === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={onClick}
      // A header cell is not focusable, so sorting used to be reachable only by
      // mouse: the <th> had onClick and nothing else. This button is the keyboard
      // and screen-reader path, and aria-sort on the parent <th> carries the state.
      className={`inline-flex items-center gap-1 rounded-sm hover:text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${
        direction ? "text-stone-800" : ""
      } ${align === "right" ? "flex-row-reverse" : ""}`}
    >
      {label}
      <Icon aria-hidden="true" className={`size-3.5 ${direction ? "" : "text-stone-400"}`} />
    </button>
  );
}

function LoadingTable<T>({
  columns,
  hasActions,
  minWidth,
}: {
  columns: Column<T>[];
  hasActions: boolean;
  minWidth?: number;
}) {
  // Same geometry as the loaded table — identical cell padding, column set, and the
  // `shadow-card` the real container carries — so the swap from skeleton to rows moves
  // nothing. Five rows because that is what a short page renders; a tall page grows
  // downward from an already-correct top edge rather than jumping.
  return (
    <div
      className="overflow-x-auto rounded-sm border border-stone-200 bg-white shadow-card"
      role="status"
      aria-label="Loading"
    >
      <table className="w-full text-left text-sm" style={minWidth ? { minWidth: `${minWidth}px` } : undefined}>
        <thead className="border-b border-stone-200 bg-stone-50/80">
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={HEAD_GEOM}>
                <Skeleton className="h-3 w-16" />
              </th>
            ))}
            {hasActions && <th scope="col" className={HEAD_GEOM} />}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {[1, 2, 3, 4, 5].map((i) => (
            <tr key={i}>
              {columns.map((_, j) => (
                <td key={j} className="px-4 py-3">
                  <Skeleton className="h-4 w-full max-w-40" />
                </td>
              ))}
              {hasActions && (
                <td className="px-3 py-2.5">
                  {/* Matches the real action button's size-9 hit area so the row height
                      is the skeleton's height too. */}
                  <span className="ml-auto flex size-9 items-center justify-center">
                    <Skeleton className="size-4" />
                  </span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only">Loading rows…</span>
    </div>
  );
}
