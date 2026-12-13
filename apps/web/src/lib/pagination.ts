export type PageItem = number | "gap-before" | "gap-after";

/**
 * The page numbers a pager should show, with ellipsis markers where it jumps.
 *
 * Rendering every page number is fine at 3 pages and unreadable at 40: the
 * admin lists paginate 100+ rows and the row of links simply overflows a phone
 * width. This keeps the current page, its immediate neighbours, and both ends,
 * which is enough to jump anywhere in two taps without ever growing the row.
 */
export function pageWindow(current: number, total: number, siblings = 1): PageItem[] {
  if (total <= 1) return [];
  // 1 … 4 5 6 … 20 is (2 siblings + 2 ends + current + 2 gaps) = 7 items wide;
  // below that the plain list is narrower than the windowed one, so show it all.
  if (total <= 5 + siblings * 2) return Array.from({ length: total }, (_, i) => i + 1);

  const from = Math.max(2, current - siblings);
  const to = Math.min(total - 1, current + siblings);
  const items: PageItem[] = [1];

  if (from > 2) items.push("gap-before");
  for (let page = from; page <= to; page += 1) items.push(page);
  if (to < total - 1) items.push("gap-after");
  items.push(total);

  return items;
}
